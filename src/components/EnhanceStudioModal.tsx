import React, { useEffect, useRef, useState } from 'react';
import { Check, Download, RotateCcw, Sparkles, Upload, X } from 'lucide-react';
import { DEFAULT_ADJUSTMENTS, ENHANCE_PRESETS } from '../data/presets';
import { ColorAdjustments, MediaItem, TimelineClip } from '../types/editor';
import { MediaCacheEntry } from '../utils/canvasRenderer';
import { processPixelPipeline } from '../utils/imageEnhance';

interface EnhanceStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetClip: TimelineClip | null;
  mediaItems: MediaItem[];
  mediaCache: Map<string, MediaCacheEntry>;
  onApplyToClip: (clipId: string, adj: ColorAdjustments) => void;
  onImportAndAddImage: (file: File) => Promise<void>;
}

export const EnhanceStudioModal: React.FC<EnhanceStudioModalProps> = ({
  isOpen,
  onClose,
  targetClip,
  mediaItems,
  mediaCache,
  onApplyToClip,
  onImportAndAddImage,
}) => {
  const [adj, setAdj] = useState<ColorAdjustments>({ ...DEFAULT_ADJUSTMENTS });
  const [splitPos, setSplitPos] = useState<number>(50);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [uploadedImg, setUploadedImg] = useState<HTMLImageElement | null>(null);

  const canvasOrigRef = useRef<HTMLCanvasElement>(null);
  const canvasEnhRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && targetClip) {
      setAdj({ ...DEFAULT_ADJUSTMENTS, ...targetClip.adjustments });
    } else if (isOpen) {
      setAdj({ ...DEFAULT_ADJUSTMENTS, ...ENHANCE_PRESETS[0].adjustments });
    }
  }, [isOpen, targetClip]);

  const sourceElement = (() => {
    if (uploadedImg) return uploadedImg;
    if (targetClip?.mediaId) {
      const entry = mediaCache.get(targetClip.mediaId);
      if (entry?.loaded) return entry.element;
    }
    const firstMedia = mediaItems.find((m) => m.type === 'image' || m.type === 'video');
    if (firstMedia) {
      const entry = mediaCache.get(firstMedia.id);
      if (entry?.loaded) return entry.element;
    }
    return null;
  })();

  useEffect(() => {
    if (!isOpen || !sourceElement) return;

    const srcW =
      sourceElement instanceof HTMLVideoElement
        ? sourceElement.videoWidth
        : sourceElement.naturalWidth;
    const srcH =
      sourceElement instanceof HTMLVideoElement
        ? sourceElement.videoHeight
        : sourceElement.naturalHeight;
    if (!srcW || !srcH) return;

    const maxDim = 680;
    const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
    const w = Math.max(120, Math.round(srcW * scale));
    const h = Math.max(120, Math.round(srcH * scale));

    const cOrig = canvasOrigRef.current;
    const cEnh = canvasEnhRef.current;
    if (!cOrig || !cEnh) return;

    cOrig.width = w;
    cOrig.height = h;
    cEnh.width = w;
    cEnh.height = h;

    const ctxO = cOrig.getContext('2d');
    const ctxE = cEnh.getContext('2d', { willReadFrequently: true });
    if (!ctxO || !ctxE) return;

    ctxO.clearRect(0, 0, w, h);
    ctxO.drawImage(sourceElement, 0, 0, w, h);

    ctxE.clearRect(0, 0, w, h);
    const b = 1 + adj.brightness / 100;
    const c = 1 + adj.contrast / 100;
    const s = Math.max(0, 1 + adj.saturation / 100);
    const sepia = adj.temperature > 0 ? (adj.temperature / 100) * 0.4 : 0;
    const hue = adj.temperature < 0 ? (adj.temperature / 100) * 28 : 0;
    ctxE.filter = `brightness(${b}) contrast(${c}) saturate(${s}) sepia(${sepia}) hue-rotate(${hue}deg)`;
    ctxE.drawImage(sourceElement, 0, 0, w, h);
    ctxE.filter = 'none';

    processPixelPipeline(ctxE, w, h, adj);
  }, [isOpen, sourceElement, adj, uploadedImg]);

  if (!isOpen) return null;

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setUploadedPreviewUrl(url);
    if (file.type.startsWith('image/')) {
      const img = new Image();
      img.onload = () => setUploadedImg(img);
      img.src = url;
    }
    await onImportAndAddImage(file);
    e.target.value = '';
  };

  const handleDownload2x = () => {
    if (!sourceElement) return;
    const srcW =
      sourceElement instanceof HTMLVideoElement
        ? sourceElement.videoWidth
        : sourceElement.naturalWidth;
    const srcH =
      sourceElement instanceof HTMLVideoElement
        ? sourceElement.videoHeight
        : sourceElement.naturalHeight;
    if (!srcW || !srcH) return;

    const outW = Math.min(2560, srcW * 2);
    const outH = Math.min(2560, srcH * 2);
    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    const ctx = out.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const b = 1 + adj.brightness / 100;
    const c = 1 + adj.contrast / 100;
    const s = Math.max(0, 1 + adj.saturation / 100);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.filter = `brightness(${b}) contrast(${c}) saturate(${s})`;
    ctx.drawImage(sourceElement, 0, 0, outW, outH);
    ctx.filter = 'none';

    processPixelPipeline(ctx, outW, outH, adj);

    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = `EditAI_Enhanced_HD_${Date.now()}.png`;
    a.click();
  };

  const SLIDERS: { key: keyof ColorAdjustments; label: string; min: number; max: number }[] = [
    { key: 'sharpen', label: 'HD Sharpen', min: 0, max: 100 },
    { key: 'clarity', label: 'Clarity / Detail', min: 0, max: 100 },
    { key: 'skinSmooth', label: 'Skin Smooth / Retouch', min: 0, max: 100 },
    { key: 'vibrance', label: 'Vibrance', min: -100, max: 100 },
    { key: 'highlights', label: 'Highlights', min: -100, max: 100 },
    { key: 'shadows', label: 'Shadows Lift', min: -100, max: 100 },
    { key: 'brightness', label: 'Brightness', min: -60, max: 60 },
    { key: 'contrast', label: 'Contrast', min: -60, max: 80 },
    { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
    { key: 'temperature', label: 'Warmth / Temp', min: -60, max: 60 },
  ];

  void uploadedPreviewUrl;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl h-[86vh] bg-[#18181D] border border-[#2F2F3B] rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="h-12 px-5 border-b border-[#272732] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-[#00E5D4]" />
            <h3 className="text-sm font-semibold text-white">
              Pro Photo & Video Enhancer
            </h3>
            {targetClip && (
              <span className="text-xs text-[#8F94A3]">· {targetClip.name}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/*"
              className="hidden"
              onChange={handleUploadPhoto}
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
          {/* Before/After Comparison Stage */}
          <div className="flex-1 bg-[#0E0E12] flex flex-col items-center justify-center p-5 relative overflow-hidden">
            <div className="relative max-w-full max-h-full rounded-lg overflow-hidden border border-[#2C2C38] shadow-2xl">
              <canvas ref={canvasOrigRef} className="max-w-full max-h-[62vh] block" />
              <div
                style={{ clipPath: `inset(0 0 0 ${splitPos}%)` }}
                className="absolute inset-0 pointer-events-none"
              >
                <canvas ref={canvasEnhRef} className="w-full h-full block" />
              </div>

              {/* Split Line */}
              <div
                style={{ left: `${splitPos}%` }}
                className="absolute top-0 bottom-0 w-0.5 bg-[#00E5D4] pointer-events-none shadow"
              >
                <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-[#00E5D4] text-[#0A1114] flex items-center justify-center text-[10px] font-bold shadow">
                  ↔
                </div>
              </div>

              <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/70 text-[10px] font-semibold text-white">
                Before
              </span>
              <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-[#00E5D4]/90 text-[10px] font-bold text-[#0A1114]">
                Enhanced
              </span>
            </div>

            {/* Split Comparison Slider */}
            <div className="mt-4 w-72 flex items-center gap-3">
              <span className="text-[11px] text-[#8F94A3]">Compare</span>
              <input
                type="range"
                min={0}
                max={100}
                value={splitPos}
                onChange={(e) => setSplitPos(Number(e.target.value))}
                className="flex-1 studio-slider"
              />
            </div>
          </div>

          {/* Right Controls */}
          <div className="w-80 bg-[#1B1B21] border-l border-[#272732] flex flex-col overflow-hidden shrink-0">
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {/* 1-Click Presets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">1-Click Enhance</span>
                  <button
                    onClick={() => setAdj({ ...DEFAULT_ADJUSTMENTS })}
                    className="text-[11px] text-[#00E5D4] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {ENHANCE_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setAdj({ ...DEFAULT_ADJUSTMENTS, ...p.adjustments })}
                      className="p-2 rounded-md bg-[#24242D] hover:border-[#00E5D4] border border-[#32323E] text-left transition-colors cursor-pointer"
                    >
                      <div className="text-[11px] font-semibold text-white">{p.name}</div>
                      <div className="text-[10px] text-[#8F94A3] mt-0.5 leading-tight">{p.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Fine Sliders */}
              <div className="space-y-3 pt-2 border-t border-[#272732]">
                {SLIDERS.map(({ key, label, min, max }) => (
                  <div key={key} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#B8BCC8]">{label}</span>
                      <span className="font-mono tabular-nums text-white">{adj[key]}</span>
                    </div>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      value={adj[key]}
                      onChange={(e) =>
                        setAdj((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                      }
                      className="w-full studio-slider"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="p-3.5 border-t border-[#272732] bg-[#16161B] space-y-2 shrink-0">
              <button
                onClick={handleDownload2x}
                className="w-full py-2 rounded-md bg-[#262632] hover:bg-[#323242] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#00E5D4]" />
                Download 2x HD Enhanced Photo
              </button>

              {targetClip && (
                <button
                  onClick={() => {
                    onApplyToClip(targetClip.id, adj);
                    onClose();
                  }}
                  className="w-full py-2 rounded-md bg-[#00E5D4] hover:bg-[#19F2E2] text-[#0A1114] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  Apply Enhancement to Timeline Clip
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
