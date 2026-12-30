import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Grid,
  Maximize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { ASPECT_RATIOS } from '../data/presets';
import { AspectRatio, MediaItem, TimelineClip, TrackType } from '../types/editor';
import {
  formatTimecode,
  MediaCacheEntry,
  RenderedBox,
  renderFrameToCanvas,
} from '../utils/canvasRenderer';
import {
  applyTransformPatch,
  evaluateClipKeyframes,
  getLocalTimeForClip,
} from '../utils/keyframes';
import { AppLanguage, getTranslations } from '../utils/i18n';
import { useRafThrottledCallback } from '../utils/perf';

interface VideoPreviewProps {
  clips: TimelineClip[];
  mediaItems: MediaItem[];
  mediaCache: Map<string, MediaCacheEntry>;
  playheadTime: number;
  totalDuration: number;
  isPlaying: boolean;
  fastMode: boolean;
  lang: AppLanguage;
  aspectRatio: AspectRatio;
  fps: number;
  bgColor: string;
  selectedClipId: string | null;
  masterMuted: boolean;
  trackOrder?: TrackType[];
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onSelectClip: (clipId: string | null) => void;
  onTapClip?: (clipId: string) => void;
  onUpdateClip: (clipId: string, patch: Partial<TimelineClip>, recordHistory?: boolean) => void;
  onChangeAspectRatio: (ar: AspectRatio) => void;
  onToggleMasterMute: () => void;
}

const VideoPreviewInner: React.FC<VideoPreviewProps> = ({
  clips,
  mediaItems,
  mediaCache,
  playheadTime,
  totalDuration,
  isPlaying,
  fastMode,
  lang,
  aspectRatio,
  fps,
  bgColor,
  selectedClipId,
  masterMuted,
  trackOrder,
  onTogglePlay,
  onSeek,
  onSelectClip,
  onTapClip,
  onUpdateClip,
  onChangeAspectRatio,
  onToggleMasterMute,
}) => {
  const t = getTranslations(lang);
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxesRef = useRef<RenderedBox[]>([]);

  const [showGuides, setShowGuides] = useState(false);
  const [stageSize, setStageSize] = useState({ width: 520, height: 292 });
  const dragRef = useRef<{
    clipId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const ratioSpec = ASPECT_RATIOS[aspectRatio];

  // Smart proxy resolution during live preview & scrubbing (Full HD stays untouched for Export)
  const proxySize = useMemo(() => {
    const maxPreviewDim = fastMode ? 560 : 960;
    const scale = Math.min(fastMode ? 0.56 : 0.85, maxPreviewDim / Math.max(ratioSpec.width, ratioSpec.height));
    const pw = Math.max(240, Math.round((ratioSpec.width * scale) / 2) * 2);
    const ph = Math.max(200, Math.round((ratioSpec.height * scale) / 2) * 2);
    return { width: pw, height: ph };
  }, [ratioSpec.width, ratioSpec.height, fastMode]);

  const { throttled: throttledUpdatePos, flush: flushPos } = useRafThrottledCallback(
    (clipId: string, nx: number, ny: number) => {
      const clip = clips.find((c) => c.id === clipId);
      if (!clip) return;
      onUpdateClip(
        clipId,
        applyTransformPatch(clip, playheadTime, { x: nx, y: ny }),
        false
      );
    }
  );

  // Fit canvas cleanly within available stage space
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const padW = Math.max(120, rect.width - 6);
      const padH = Math.max(120, rect.height - 6);
      const targetRatio = ratioSpec.width / ratioSpec.height;
      let w = padW;
      let h = w / targetRatio;
      if (h > padH) {
        h = padH;
        w = h * targetRatio;
      }
      setStageSize({ width: Math.floor(w), height: Math.floor(h) });
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ratioSpec.width, ratioSpec.height]);

  // Render proxy canvas frame whenever state updates
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    boxesRef.current = renderFrameToCanvas(
      ctx,
      canvas.width,
      canvas.height,
      playheadTime,
      clips,
      mediaItems,
      mediaCache,
      bgColor,
      {
        selectedClipId,
        showGuides,
        isExporting: false,
        fastMode,
        trackOrder,
      }
    );
  }, [
    playheadTime,
    clips,
    mediaItems,
    mediaCache,
    bgColor,
    selectedClipId,
    showGuides,
    proxySize,
    fastMode,
    trackOrder,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;

    const boxes = boxesRef.current;
    let hit: RenderedBox | null = null;
    for (let i = boxes.length - 1; i >= 0; i--) {
      const b = boxes[i];
      if (cx >= b.bx && cx <= b.bx + b.bw && cy >= b.by && cy <= b.by + b.bh) {
        hit = b;
        break;
      }
    }

    if (hit) {
      onSelectClip(hit.clipId);
      const clip = clips.find((c) => c.id === hit!.clipId);
      if (clip) {
        const kf = evaluateClipKeyframes(clip, getLocalTimeForClip(clip, playheadTime));
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = {
          clipId: clip.id,
          startClientX: e.clientX,
          startClientY: e.clientY,
          origX: kf.x,
          origY: kf.y,
          moved: false,
        };
      }
    } else {
      const activeMain = clips.find(
        (c) =>
          c.trackType === 'video' &&
          playheadTime >= c.startTime &&
          playheadTime < c.startTime + c.duration
      );
      if (activeMain) {
        onSelectClip(activeMain.id);
        onTapClip?.(activeMain.id);
      } else {
        onSelectClip(null);
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    const canvas = canvasRef.current;
    if (!drag || !canvas) return;
    if (
      Math.abs(e.clientX - drag.startClientX) >= 5 ||
      Math.abs(e.clientY - drag.startClientY) >= 5
    ) {
      drag.moved = true;
    }
    const rect = canvas.getBoundingClientRect();
    const dx = (e.clientX - drag.startClientX) / rect.width;
    const dy = (e.clientY - drag.startClientY) / rect.height;

    let nx = drag.origX + dx;
    let ny = drag.origY + dy;

    if (Math.abs(nx) < 0.015) nx = 0;
    if (Math.abs(ny) < 0.015) ny = 0;

    throttledUpdatePos(drag.clipId, Number(nx.toFixed(3)), Number(ny.toFixed(3)));
  };

  const handlePointerUp = () => {
    if (dragRef.current) {
      const { moved, clipId } = dragRef.current;
      flushPos();
      dragRef.current = null;
      if (!moved) {
        onTapClip?.(clipId);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (!selectedClipId) return;
    const clip = clips.find((c) => c.id === selectedClipId);
    if (!clip || clip.trackType === 'audio') return;
    e.preventDefault();
    const kf = evaluateClipKeyframes(clip, getLocalTimeForClip(clip, playheadTime));
    const delta = e.deltaY < 0 ? 0.05 : -0.05;
    const nextScale = Math.max(0.15, Math.min(3, Number((kf.scale + delta).toFixed(2))));
    onUpdateClip(clip.id, applyTransformPatch(clip, playheadTime, { scale: nextScale }), false);
  };

  const handleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      void containerRef.current.requestFullscreen().catch(() => {});
    } else {
      void document.exitFullscreen().catch(() => {});
    }
  };

  return (
    <section
      ref={containerRef}
      className="flex-1 min-w-0 min-h-[280px] sm:min-h-[360px] lg:min-h-0 flex flex-col bg-[#121215] select-none overflow-hidden"
    >
      {/* Top Preview Mini-Header */}
      <div className="h-8 sm:h-9 px-3 border-b border-[#22222A] flex items-center justify-between shrink-0 bg-[#151519]">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium text-[#8F94A3]">{t.player}</span>
          {fastMode && (
            <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-amber-300/90">
              <Zap className="w-2.5 h-2.5 fill-amber-300" />
              {proxySize.width}×{proxySize.height}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowGuides((s) => !s)}
            title="Toggle Grid & Safe Guides"
            className={`px-2 py-1 rounded text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
              showGuides
                ? 'bg-[#00E5D4]/15 text-[#00E5D4]'
                : 'text-[#8F94A3] hover:text-white hover:bg-[#22222A]'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.guides}</span>
          </button>

          <button
            onClick={onToggleMasterMute}
            title={masterMuted ? 'Unmute Player' : 'Mute Player'}
            className={`p-1.5 rounded transition-colors cursor-pointer ${
              masterMuted
                ? 'bg-rose-500/15 text-rose-400'
                : 'text-[#8F94A3] hover:text-white hover:bg-[#22222A]'
            }`}
          >
            {masterMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Canvas Stage */}
      <div
        ref={stageRef}
        className="flex-1 min-h-0 flex items-center justify-center p-1 sm:p-2 bg-[#0D0D10] relative overflow-hidden"
      >
        <div
          style={{ width: stageSize.width, height: stageSize.height }}
          className="gpu-layer relative shadow-2xl ring-1 ring-[#2B2B35] bg-black overflow-hidden"
        >
          <canvas
            ref={canvasRef}
            width={proxySize.width}
            height={proxySize.height}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onWheel={handleWheel}
            className="gpu-layer w-full h-full block cursor-move touch-none"
          />
        </div>
      </div>

      {/* Transport Bar */}
      <div className="h-10 sm:h-11 px-2 sm:px-3 border-t border-[#22222A] bg-[#16161B] flex items-center justify-between gap-1.5 sm:gap-3 shrink-0 overflow-hidden">
        {/* Timecode */}
        <div className="flex items-center gap-1 font-mono text-[10.5px] sm:text-xs tabular-nums min-w-0 sm:min-w-[136px] shrink-0">
          <span className="text-[#00E5D4] font-semibold">{formatTimecode(playheadTime)}</span>
          <span className="hidden sm:inline text-[#525666]">/</span>
          <span className="text-[#8F94A3] hidden sm:inline">{formatTimecode(totalDuration)}</span>
        </div>

        {/* Playback Buttons */}
        <div className="flex items-center gap-0.5 sm:gap-1">
          <button
            onClick={() => onSeek(0)}
            title="Jump to Start"
            className="p-1.5 rounded text-[#A0A5B5] hover:text-white hover:bg-[#24242C] transition-colors cursor-pointer"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onSeek(Math.max(0, playheadTime - 1 / fps))}
            title="Previous Frame"
            className="hidden sm:inline-flex p-1.5 rounded text-[#A0A5B5] hover:text-white hover:bg-[#24242C] transition-colors cursor-pointer"
          >
            <StepBack className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={onTogglePlay}
            title="Play / Pause (Space)"
            className="w-8 h-8 rounded-full bg-[#00E5D4] hover:bg-[#19F2E2] text-[#0A1114] flex items-center justify-center mx-1 transition-transform active:scale-95 cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <button
            onClick={() => onSeek(Math.min(totalDuration, playheadTime + 1 / fps))}
            title="Next Frame"
            className="hidden sm:inline-flex p-1.5 rounded text-[#A0A5B5] hover:text-white hover:bg-[#24242C] transition-colors cursor-pointer"
          >
            <StepForward className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onSeek(totalDuration)}
            title="Jump to End"
            className="p-1.5 rounded text-[#A0A5B5] hover:text-white hover:bg-[#24242C] transition-colors cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Aspect Ratio & Fullscreen */}
        <div className="flex items-center gap-1 sm:gap-2 min-w-0 sm:min-w-[136px] justify-end shrink-0">
          <select
            value={aspectRatio}
            onChange={(e) => onChangeAspectRatio(e.target.value as AspectRatio)}
            aria-label="Canvas Aspect Ratio"
            className="bg-[#22222A] border border-[#32323E] text-[10.5px] sm:text-xs font-medium text-[#E2E4E9] rounded px-1.5 sm:px-2 py-1 outline-none hover:border-[#00E5D4] cursor-pointer max-w-[82px] sm:max-w-none"
          >
            {(Object.keys(ASPECT_RATIOS) as AspectRatio[]).map((ar) => (
              <option key={ar} value={ar}>
                {ar} · {ASPECT_RATIOS[ar].tag}
              </option>
            ))}
          </select>

          <button
            onClick={handleFullscreen}
            title="Fullscreen Preview"
            className="p-1.5 rounded text-[#A0A5B5] hover:text-white hover:bg-[#24242C] transition-colors cursor-pointer shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
};

export const VideoPreview = React.memo(VideoPreviewInner);
