import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Eraser,
  RotateCcw,
  Sparkles,
  Undo2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  MediaItem,
  ObjectEraserStroke,
  ObjectRemoverSettings,
  TimelineClip,
} from '../types/editor';
import { MediaCacheEntry } from '../utils/canvasRenderer';
import { processPixelPipeline } from '../utils/imageEnhance';
import { DEFAULT_ADJUSTMENTS } from '../data/presets';

interface MagicBrushModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetClip: TimelineClip | null;
  mediaItems: MediaItem[];
  mediaCache: Map<string, MediaCacheEntry>;
  onApplyObjectRemover: (clipId: string, config: ObjectRemoverSettings) => void;
  onImportFile: (file: File) => Promise<void>;
}

export const MagicBrushModal: React.FC<MagicBrushModalProps> = ({
  isOpen,
  onClose,
  targetClip,
  mediaItems,
  mediaCache,
  onApplyObjectRemover,
  onImportFile,
}) => {
  const [mode, setMode] = useState<'heal' | 'erase'>('heal');
  const [brushSize, setBrushSize] = useState<number>(0.045);
  const [strokes, setStrokes] = useState<ObjectEraserStroke[]>([]);
  const [showOverlay, setShowOverlay] = useState<boolean>(true);
  const [uploadedElement, setUploadedElement] = useState<HTMLImageElement | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const isDrawingRef = useRef(false);
  const strokeBatchCountsRef = useRef<number[]>([]);
  const currentBatchRef = useRef(0);

  useEffect(() => {
    if (isOpen && targetClip?.objectRemover) {
      setMode(targetClip.objectRemover.mode || 'heal');
      setStrokes(targetClip.objectRemover.strokes || []);
      strokeBatchCountsRef.current = [];
    } else if (isOpen) {
      setMode('heal');
      setStrokes([]);
      strokeBatchCountsRef.current = [];
    }
  }, [isOpen, targetClip]);

  const sourceElement = (() => {
    if (uploadedElement) return uploadedElement;
    if (targetClip?.mediaId) {
      const entry = mediaCache.get(targetClip.mediaId);
      if (entry?.loaded) return entry.element;
    }
    const first = mediaItems.find((m) => m.type === 'image' || m.type === 'video');
    if (first) {
      const entry = mediaCache.get(first.id);
      if (entry?.loaded) return entry.element;
    }
    return null;
  })();

  const activeConfig: ObjectRemoverSettings = {
    enabled: strokes.length > 0,
    mode,
    strokes,
  };

  useEffect(() => {
    if (!isOpen || !sourceElement) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const srcW =
      sourceElement instanceof HTMLVideoElement
        ? sourceElement.videoWidth
        : sourceElement.naturalWidth;
    const srcH =
      sourceElement instanceof HTMLVideoElement
        ? sourceElement.videoHeight
        : sourceElement.naturalHeight;
    if (!srcW || !srcH) return;

    const maxDim = 660;
    const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
    const w = Math.max(120, Math.round(srcW * scale));
    const h = Math.max(120, Math.round(srcH * scale));
    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(sourceElement, 0, 0, w, h);

    if (strokes.length > 0) {
      processPixelPipeline(
        ctx,
        w,
        h,
        { ...DEFAULT_ADJUSTMENTS },
        undefined,
        undefined,
        undefined,
        activeConfig
      );
    }

    if (showOverlay && strokes.length > 0) {
      ctx.save();
      ctx.strokeStyle = mode === 'heal' ? 'rgba(0, 229, 212, 0.45)' : 'rgba(244, 63, 94, 0.5)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < strokes.length; i += 2) {
        const st = strokes[i];
        ctx.beginPath();
        ctx.arc(st.x * w, st.y * h, st.radius * Math.min(w, h), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }, [isOpen, sourceElement, mode, strokes, showOverlay, uploadedElement]);

  if (!isOpen) return null;

  const getNormPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0.5, y: 0.5 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    isDrawingRef.current = true;
    currentBatchRef.current = 1;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pos = getNormPos(e);
    setStrokes((prev) => [...prev, { x: pos.x, y: pos.y, radius: brushSize }]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    currentBatchRef.current += 1;
    const pos = getNormPos(e);
    setStrokes((prev) => [...prev, { x: pos.x, y: pos.y, radius: brushSize }]);
  };

  const handlePointerUp = () => {
    if (isDrawingRef.current && currentBatchRef.current > 0) {
      strokeBatchCountsRef.current.push(currentBatchRef.current);
      currentBatchRef.current = 0;
    }
    isDrawingRef.current = false;
  };

  const handleUndoStroke = () => {
    const lastCount = strokeBatchCountsRef.current.pop();
    if (lastCount && lastCount > 0) {
      setStrokes((prev) => prev.slice(0, Math.max(0, prev.length - lastCount)));
    } else {
      setStrokes((prev) => prev.slice(0, Math.max(0, prev.length - 8)));
    }
  };

  const handleUploadSource = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => setUploadedElement(img);
      img.src = url;
    }
    await onImportFile(file);
    e.target.value = '';
  };

  const handleDownloadClean = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `EditAI_ObjectRemover_${Date.now()}.png`;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl h-[86vh] bg-[#18181D] border border-[#2F2F3B] rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="h-12 px-5 border-b border-[#272732] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-[#00E5D4]" />
            <h3 className="text-sm font-semibold text-white">
              Magic Brush & Object Remover (Offline)
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/*"
              className="hidden"
              onChange={handleUploadSource}
            />
            <button
              onClick={() => fileRef.current?.click()}
              className="px-3 py-1.5 rounded bg-[#25252F] hover:bg-[#30303D] text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-[#00E5D4]" />
              Upload Photo / Video
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded text-[#8F94A3] hover:text-white hover:bg-[#282832] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          <div className="flex-1 bg-[#0E0E12] flex flex-col items-center justify-center p-5 overflow-hidden">
            <div className="mb-3 flex items-center gap-2 bg-[#1A1A22] border border-[#2C2C38] px-3 py-1.5 rounded-lg">
              <button
                onClick={() => setMode('heal')}
                className={`px-2.5 py-1 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                  mode === 'heal'
                    ? 'bg-[#00E5D4] text-[#0A1114] font-bold'
                    : 'text-[#B8BCC8] hover:text-white'
                }`}
              >
                <Wand2 className="w-3.5 h-3.5" />
                Smart Smooth-Fill
              </button>
              <button
                onClick={() => setMode('erase')}
                className={`px-2.5 py-1 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                  mode === 'erase'
                    ? 'bg-rose-500 text-white font-bold'
                    : 'text-[#B8BCC8] hover:text-white'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
                Erase Transparent
              </button>

              <div className="w-px h-4 bg-[#32323E] mx-1" />

              <button
                onClick={handleUndoStroke}
                disabled={strokes.length === 0}
                className="px-2 py-1 rounded text-xs text-[#9CA1B0] hover:text-white disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo
              </button>
              <button
                onClick={() => {
                  setStrokes([]);
                  strokeBatchCountsRef.current = [];
                }}
                disabled={strokes.length === 0}
                className="px-2 py-1 rounded text-xs text-[#9CA1B0] hover:text-white disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Clear
              </button>
            </div>

            <div
              className="relative rounded-lg overflow-hidden border border-[#2C2C38] shadow-2xl"
              style={{
                backgroundImage:
                  'linear-gradient(45deg, #1b1b22 25%, transparent 25%), linear-gradient(-45deg, #1b1b22 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1b1b22 75%), linear-gradient(-45deg, transparent 75%, #1b1b22 75%)',
                backgroundSize: '18px 18px',
                backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0px',
                backgroundColor: '#121216',
              }}
            >
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                className="max-w-full max-h-[58vh] block cursor-crosshair"
              />
            </div>

            <p className="mt-2.5 text-[11px] text-[#8F94A3]">
              Brush over any watermark, person, wire, or unwanted object to smoothly fill or erase it directly in your browser.
            </p>
          </div>

          {/* Right Settings */}
          <div className="w-76 bg-[#1B1B21] border-l border-[#272732] flex flex-col overflow-hidden shrink-0">
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#B8BCC8] font-medium">Brush Radius</span>
                  <span className="font-mono tabular-nums text-white">
                    {Math.round(brushSize * 1000)}px
                  </span>
                </div>
                <input
                  type="range"
                  min={0.012}
                  max={0.14}
                  step={0.004}
                  value={brushSize}
                  onChange={(e) => setBrushSize(parseFloat(e.target.value))}
                  className="w-full studio-slider"
                />
              </div>

              <div className="p-3 rounded-lg bg-[#22222B] border border-[#2F2F3B] space-y-1.5">
                <div className="text-xs font-semibold text-white">
                  {mode === 'heal' ? 'Smart Smooth-Fill Active' : 'Transparent Erase Active'}
                </div>
                <p className="text-[11px] text-[#9CA1B0] leading-relaxed">
                  {mode === 'heal'
                    ? 'Samples surrounding textures & inward gradients to seamlessly remove watermarks, spots, and objects.'
                    : 'Erases brushed regions cleanly to alpha transparency so background layers show through.'}
                </p>
              </div>

              <label className="flex items-center justify-between text-xs text-[#B8BCC8] cursor-pointer">
                <span>Show Brush Outline</span>
                <input
                  type="checkbox"
                  checked={showOverlay}
                  onChange={(e) => setShowOverlay(e.target.checked)}
                  className="accent-[#00E5D4]"
                />
              </label>

              <div className="text-[11px] text-[#7E8291]">
                Painted points: <span className="text-white font-mono">{strokes.length}</span>
              </div>
            </div>

            <div className="p-3.5 border-t border-[#272732] bg-[#16161B] space-y-2 shrink-0">
              <button
                onClick={handleDownloadClean}
                className="w-full py-2 rounded-md bg-[#262632] hover:bg-[#323242] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#00E5D4]" />
                Save Clean Photo (PNG)
              </button>

              {targetClip && (
                <button
                  onClick={() => {
                    onApplyObjectRemover(targetClip.id, activeConfig);
                    onClose();
                  }}
                  className="w-full py-2 rounded-md bg-[#00E5D4] hover:bg-[#19F2E2] text-[#0A1114] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  Apply to Active Clip
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
