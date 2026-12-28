import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Eraser,
  Footprints,
  Glasses,
  HardHat,
  Paintbrush,
  Pipette,
  RotateCcw,
  Shirt,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { DRESS_COLOR_PALETTE, OUTFIT_TEMPLATES, OutfitOverlayTemplate } from '../data/presets';
import { DressMaskStroke, DressSwapConfig, MediaItem, TimelineClip } from '../types/editor';
import { MediaCacheEntry } from '../utils/canvasRenderer';
import { AppLanguage, getTranslations } from '../utils/i18n';
import { processPixelPipeline } from '../utils/imageEnhance';
import { getOutfitOverlayDataUrl } from '../utils/outfitGraphics';

interface DressStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: AppLanguage;
  targetClip: TimelineClip | null;
  mediaItems: MediaItem[];
  mediaCache: Map<string, MediaCacheEntry>;
  onApplyDressToClip: (clipId: string, config: DressSwapConfig) => void;
  onAddOutfitOverlay: (name: string, dataUrl: string) => void;
  onImportFile: (file: File) => Promise<void>;
}

const ITEM_COLOR_SWATCHES = [
  '#18181B',
  '#F8FAFC',
  '#DC2626',
  '#1D4ED8',
  '#047857',
  '#D97706',
  '#7C3AED',
  '#DB2777',
  '#00E5D4',
];

export const DressStudioModal: React.FC<DressStudioModalProps> = ({
  isOpen,
  onClose,
  lang,
  targetClip,
  mediaItems,
  mediaCache,
  onApplyDressToClip,
  onAddOutfitOverlay,
  onImportFile,
}) => {
  const t = getTranslations(lang);
  const [mode, setMode] = useState<'recolor' | 'overlay'>('overlay');
  const [itemCategory, setItemCategory] = useState<'all' | OutfitOverlayTemplate['kind']>('all');
  const [customItemColor, setCustomItemColor] = useState<string>('');
  const [tool, setTool] = useState<'brush' | 'eraser' | 'eyedropper'>('brush');
  const [brushSize, setBrushSize] = useState<number>(0.055);
  const [targetHex, setTargetHex] = useState<string>('#7F1D1D');
  const [fabric, setFabric] = useState<DressSwapConfig['fabricPattern']>('silk');
  const [blendStrength, setBlendStrength] = useState<number>(0.9);
  const [strokes, setStrokes] = useState<DressMaskStroke[]>([]);
  const [colorSeeds, setColorSeeds] = useState<{ r: number; g: number; b: number; tolerance: number }[]>([]);
  const [uploadedElement, setUploadedElement] = useState<HTMLImageElement | null>(null);
  const [showMaskOverlay, setShowMaskOverlay] = useState<boolean>(true);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const customOutfitRef = useRef<HTMLInputElement>(null);
  const isDrawingRef = useRef(false);

  useEffect(() => {
    if (isOpen && targetClip?.dressSwap) {
      setTargetHex(targetClip.dressSwap.targetHex);
      setFabric(targetClip.dressSwap.fabricPattern);
      setBlendStrength(targetClip.dressSwap.blendStrength);
      setStrokes(targetClip.dressSwap.strokes || []);
      setColorSeeds(targetClip.dressSwap.colorSampleSeeds || []);
    } else if (isOpen) {
      setStrokes([]);
      setColorSeeds([]);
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

  const activeConfig: DressSwapConfig = {
    enabled: strokes.length > 0 || colorSeeds.length > 0,
    targetHex,
    blendStrength,
    fabricPattern: fabric,
    strokes,
    colorSampleSeeds: colorSeeds,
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

    if (activeConfig.enabled) {
      processPixelPipeline(
        ctx,
        w,
        h,
        {
          brightness: 0,
          exposure: 0,
          contrast: 0,
          saturation: 0,
          temperature: 0,
          blur: 0,
          vignette: 0,
          sharpen: 0,
          clarity: 0,
          highlights: 0,
          shadows: 0,
          skinSmooth: 0,
          vibrance: 0,
        },
        undefined,
        activeConfig
      );
    }

    if (showMaskOverlay && strokes.length > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 229, 212, 0.32)';
      ctx.lineWidth = 1.5;
      for (const st of strokes) {
        if (st.erase) continue;
        ctx.beginPath();
        ctx.arc(st.x * w, st.y * h, st.radius * Math.min(w, h), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }, [isOpen, sourceElement, targetHex, fabric, blendStrength, strokes, colorSeeds, showMaskOverlay, uploadedElement]);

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
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pos = getNormPos(e);

    if (tool === 'eyedropper') {
      const ctx = canvas.getContext('2d');
      if (!ctx || !sourceElement) return;
      // Sample original image pixel at clicked point
      const tmp = document.createElement('canvas');
      tmp.width = canvas.width;
      tmp.height = canvas.height;
      const tctx = tmp.getContext('2d');
      if (!tctx) return;
      tctx.drawImage(sourceElement, 0, 0, tmp.width, tmp.height);
      const px = Math.min(tmp.width - 1, Math.floor(pos.x * tmp.width));
      const py = Math.min(tmp.height - 1, Math.floor(pos.y * tmp.height));
      const p = tctx.getImageData(px, py, 1, 1).data;
      setColorSeeds((prev) => [...prev, { r: p[0], g: p[1], b: p[2], tolerance: 52 }]);
      return;
    }

    isDrawingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    setStrokes((prev) => [
      ...prev,
      { x: pos.x, y: pos.y, radius: brushSize, erase: tool === 'eraser' },
    ]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const pos = getNormPos(e);
    setStrokes((prev) => [
      ...prev,
      { x: pos.x, y: pos.y, radius: brushSize, erase: tool === 'eraser' },
    ]);
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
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

  const handleCustomOutfitUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    onAddOutfitOverlay(file.name, url);
    onClose();
    e.target.value = '';
  };

  const handleDownloadDressed = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `EditAI_DressChange_${Date.now()}.png`;
    a.click();
  };

  const filteredTemplates =
    itemCategory === 'all'
      ? OUTFIT_TEMPLATES
      : OUTFIT_TEMPLATES.filter((tpl) => tpl.kind === itemCategory);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-5xl h-[90vh] sm:h-[86vh] bg-[#18181D] border border-[#2F2F3B] rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-3 sm:px-5 py-2.5 border-b border-[#272732] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <Shirt className="w-4 h-4 text-[#00E5D4] shrink-0" />
            <h3 className="text-xs sm:text-sm font-semibold text-white">
              {t.dressTitle}
            </h3>
            <div className="flex items-center gap-1 bg-[#121216] p-0.5 rounded-md border border-[#2A2A34]">
              <button
                onClick={() => setMode('overlay')}
                className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                  mode === 'overlay'
                    ? 'bg-[#00E5D4] text-[#0A1114] font-bold'
                    : 'text-[#9CA1B0] hover:text-white'
                }`}
              >
                {t.virtualMode}
              </button>
              <button
                onClick={() => setMode('recolor')}
                className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                  mode === 'recolor'
                    ? 'bg-[#00E5D4] text-[#0A1114] font-bold'
                    : 'text-[#9CA1B0] hover:text-white'
                }`}
              >
                {t.recolorMode}
              </button>
            </div>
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
              className="px-2.5 sm:px-3 py-1.5 rounded bg-[#25252F] hover:bg-[#30303D] text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-[#00E5D4]" />
              <span className="hidden sm:inline">{t.uploadPhotoVideo}</span>
              <span className="sm:hidden">Upload</span>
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
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {mode === 'recolor' ? (
            <>
              {/* Interactive Mask & Preview Stage */}
              <div className="flex-1 bg-[#0E0E12] flex flex-col items-center justify-center p-5 relative overflow-hidden">
                <div className="mb-3 flex items-center gap-2 bg-[#1A1A22] border border-[#2C2C38] px-3 py-1.5 rounded-lg">
                  <button
                    onClick={() => setTool('brush')}
                    className={`px-2.5 py-1 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                      tool === 'brush'
                        ? 'bg-[#00E5D4] text-[#0A1114] font-bold'
                        : 'text-[#B8BCC8] hover:text-white'
                    }`}
                  >
                    <Paintbrush className="w-3.5 h-3.5" />
                    Brush Dress
                  </button>
                  <button
                    onClick={() => setTool('eyedropper')}
                    className={`px-2.5 py-1 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                      tool === 'eyedropper'
                        ? 'bg-[#00E5D4] text-[#0A1114] font-bold'
                        : 'text-[#B8BCC8] hover:text-white'
                    }`}
                  >
                    <Pipette className="w-3.5 h-3.5" />
                    Smart Click Dress
                  </button>
                  <button
                    onClick={() => setTool('eraser')}
                    className={`px-2.5 py-1 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                      tool === 'eraser'
                        ? 'bg-rose-500 text-white font-bold'
                        : 'text-[#B8BCC8] hover:text-white'
                    }`}
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    Erase
                  </button>

                  <div className="w-px h-4 bg-[#32323E] mx-1" />

                  <button
                    onClick={() => {
                      setStrokes([]);
                      setColorSeeds([]);
                    }}
                    className="px-2 py-1 rounded text-xs text-[#9CA1B0] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Clear
                  </button>
                </div>

                <div className="relative rounded-lg overflow-hidden border border-[#2C2C38] shadow-2xl">
                  <canvas
                    ref={canvasRef}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    className="max-w-full max-h-[58vh] block cursor-crosshair"
                  />
                </div>

                <p className="mt-2.5 text-[11px] text-[#8F94A3]">
                  Paint over the dress/shirt or use Smart Click Dress to select the garment color, then pick a new color & fabric on the right.
                </p>
              </div>

              {/* Right Controls */}
              <div className="w-full md:w-80 bg-[#1B1B21] border-t md:border-t-0 md:border-l border-[#272732] flex flex-col overflow-hidden shrink-0 max-h-[42vh] md:max-h-none">
                <div className="flex-1 overflow-y-auto p-4 space-y-5">
                  {/* Brush Size */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#B8BCC8] font-medium">Brush Size</span>
                      <span className="font-mono tabular-nums text-white">
                        {Math.round(brushSize * 1000)}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.02}
                      max={0.14}
                      step={0.005}
                      value={brushSize}
                      onChange={(e) => setBrushSize(parseFloat(e.target.value))}
                      className="w-full studio-slider"
                    />
                  </div>

                  {/* Dress Color Palette */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">New Dress Color</span>
                      <input
                        type="color"
                        value={targetHex}
                        onChange={(e) => setTargetHex(e.target.value)}
                        className="w-6 h-6 rounded bg-transparent border border-[#383846] cursor-pointer"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {DRESS_COLOR_PALETTE.map((c) => (
                        <button
                          key={c.name}
                          onClick={() => {
                            setTargetHex(c.hex);
                            setFabric(c.fabric);
                          }}
                          className={`p-1.5 rounded border text-left transition-colors cursor-pointer ${
                            targetHex.toLowerCase() === c.hex.toLowerCase()
                              ? 'border-[#00E5D4] bg-[#00E5D4]/10'
                              : 'border-[#2E2E3A] bg-[#24242D] hover:border-[#464656]'
                          }`}
                        >
                          <div
                            style={{ backgroundColor: c.hex }}
                            className="w-full h-4 rounded-sm mb-1 border border-white/15"
                          />
                          <div className="text-[10px] text-[#E2E4E9] truncate">{c.name}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Fabric Texture */}
                  <div className="space-y-2 pt-2 border-t border-[#272732]">
                    <span className="text-xs font-semibold text-white block">Fabric Texture</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['none', 'silk', 'zari', 'denim', 'velvet'] as const).map((fb) => (
                        <button
                          key={fb}
                          onClick={() => setFabric(fb)}
                          className={`py-1.5 px-2 rounded border text-[11px] capitalize cursor-pointer ${
                            fabric === fb
                              ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4] font-semibold'
                              : 'bg-[#24242D] border-[#2E2E3A] text-[#C8CCD6]'
                          }`}
                        >
                          {fb === 'none' ? 'Natural' : fb === 'zari' ? 'Gold Zari' : fb}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Blend Strength */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#B8BCC8]">Color Intensity</span>
                      <span className="font-mono tabular-nums text-white">
                        {Math.round(blendStrength * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={1}
                      step={0.05}
                      value={blendStrength}
                      onChange={(e) => setBlendStrength(parseFloat(e.target.value))}
                      className="w-full studio-slider"
                    />
                  </div>

                  <label className="flex items-center justify-between text-xs text-[#B8BCC8] cursor-pointer">
                    <span>Show Brush Guide Circles</span>
                    <input
                      type="checkbox"
                      checked={showMaskOverlay}
                      onChange={(e) => setShowMaskOverlay(e.target.checked)}
                      className="accent-[#00E5D4]"
                    />
                  </label>
                </div>

                {/* Actions */}
                <div className="p-3.5 border-t border-[#272732] bg-[#16161B] space-y-2 shrink-0">
                  <button
                    onClick={handleDownloadDressed}
                    className="w-full py-2 rounded-md bg-[#262632] hover:bg-[#323242] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#00E5D4]" />
                    Save Dressed Photo (PNG)
                  </button>

                  {targetClip && (
                    <button
                      onClick={() => {
                        onApplyDressToClip(targetClip.id, activeConfig);
                        onClose();
                      }}
                      className="w-full py-2 rounded-md bg-[#00E5D4] hover:bg-[#19F2E2] text-[#0A1114] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      Apply to Video / Image Clip
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : (
            /* VIRTUAL DRESS, SHOES, CAP & GLASSES MODE */
            <div className="flex-1 p-4 sm:p-6 overflow-y-auto bg-[#121216]">
              <div className="max-w-4xl mx-auto space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-semibold text-white">
                      {t.virtualMode}
                    </h4>
                    <p className="text-xs text-[#8F94A3] mt-0.5">
                      Tap any Dress, Shoes, Cap or Glasses — then drag, resize & rotate directly on your photo or video.
                    </p>
                  </div>
                  <input
                    ref={customOutfitRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleCustomOutfitUpload}
                  />
                  <button
                    onClick={() => customOutfitRef.current?.click()}
                    className="px-3.5 py-2 rounded-md bg-[#00E5D4] hover:bg-[#19F2E2] text-[#0A1114] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Upload Custom PNG
                  </button>
                </div>

                {/* Category Filter Tabs + Custom Item Color */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#262630]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: t.all, Icon: Sparkles },
                        { id: 'dress', label: t.dress, Icon: Shirt },
                        { id: 'shoes', label: t.shoes, Icon: Footprints },
                        { id: 'cap', label: t.cap, Icon: HardHat },
                        { id: 'glasses', label: t.glasses, Icon: Glasses },
                      ] as const
                    ).map(({ id, label, Icon }) => {
                      const active = itemCategory === id;
                      return (
                        <button
                          key={id}
                          onClick={() => setItemCategory(id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#00E5D4] text-[#0A1114] font-bold'
                              : 'bg-[#1D1D25] text-[#B8BCC8] hover:text-white border border-[#2C2C38]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Quick Color Swatch Recolor for All Items */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-[#8F94A3]">{t.itemColor}:</span>
                    <button
                      type="button"
                      onClick={() => setCustomItemColor('')}
                      className={`px-2 py-1 rounded text-[10px] font-medium cursor-pointer border ${
                        !customItemColor
                          ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4]'
                          : 'bg-[#1D1D25] border-[#2C2C38] text-[#9CA1B0]'
                      }`}
                    >
                      Auto
                    </button>
                    {ITEM_COLOR_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setCustomItemColor(hex)}
                        title={hex}
                        style={{ backgroundColor: hex }}
                        className={`w-5 h-5 rounded-full border cursor-pointer transition-transform hover:scale-110 ${
                          customItemColor.toLowerCase() === hex.toLowerCase()
                            ? 'border-[#00E5D4] ring-2 ring-[#00E5D4]/40'
                            : 'border-white/25'
                        }`}
                      />
                    ))}
                    <input
                      type="color"
                      value={customItemColor || '#00E5D4'}
                      onChange={(e) => setCustomItemColor(e.target.value)}
                      title="Pick any color"
                      className="w-6 h-6 rounded bg-transparent border border-[#383846] cursor-pointer"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {filteredTemplates.map((tpl) => {
                    const url = getOutfitOverlayDataUrl(tpl, customItemColor || undefined);
                    return (
                      <button
                        key={`${tpl.id}-${customItemColor}`}
                        onClick={() => {
                          onAddOutfitOverlay(tpl.name, url);
                          onClose();
                        }}
                        className="group p-3.5 rounded-xl bg-[#1B1B22] border border-[#2D2D38] hover:border-[#00E5D4] transition-colors flex flex-col items-center text-center cursor-pointer"
                      >
                        <div className="w-28 h-28 flex items-center justify-center mb-2.5">
                          <img
                            src={url}
                            alt={tpl.name}
                            className="max-w-full max-h-full object-contain group-hover:scale-105 transition-transform"
                          />
                        </div>
                        <span className="text-xs font-semibold text-white leading-snug">
                          {tpl.name}
                        </span>
                        <span className="text-[10px] text-[#8F94A3] mt-1 inline-flex items-center gap-1">
                          {tpl.category} · {t.addToOverlay}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
