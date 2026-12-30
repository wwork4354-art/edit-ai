import React, { useMemo, useRef, useState } from 'react';
import {
  AudioLines,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Diamond,
  Film,
  Layers,
  Magnet,
  Maximize,
  Redo2,
  Scissors,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Sticker,
  Trash2,
  Type,
  Undo2,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { MediaItem, TimelineClip, TrackType } from '../types/editor';
import { formatTimecode } from '../utils/canvasRenderer';
import { findKeyframeNearTime, getLocalTimeForClip } from '../utils/keyframes';
import { AppLanguage, getTranslations } from '../utils/i18n';
import { useRafThrottledCallback } from '../utils/perf';

interface TimelineProps {
  clips: TimelineClip[];
  mediaItems: MediaItem[];
  playheadTime: number;
  totalDuration: number;
  selectedClipId: string | null;
  canUndo: boolean;
  canRedo: boolean;
  snapEnabled: boolean;
  pixelsPerSecond: number;
  lang: AppLanguage;
  onSeek: (time: number) => void;
  onSelectClip: (clipId: string | null) => void;
  onUpdateClip: (clipId: string, patch: Partial<TimelineClip>, recordHistory?: boolean) => void;
  onSplitAtPlayhead: () => void;
  onDeleteSelected: () => void;
  onDuplicateSelected: () => void;
  onFreezeFrame: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleSnap: () => void;
  onChangeZoom: (pxPerSec: number) => void;
  onFitZoom: () => void;
  onDropMediaToTrack: (mediaId: string, trackType: TrackType, startTime: number) => void;
  onOpenTransitionForClip: (clipId: string) => void;
  onToggleKeyframe: () => void;
  onTapClip?: (clipId: string) => void;
  scrollToTarget?: { time: number; token: number } | null;
  trackOrder?: TrackType[];
  onMoveTrack?: (trackType: TrackType, direction: 'up' | 'down') => void;
}

const TRACK_CONFIG: {
  type: TrackType;
  label: string;
  height: number;
  Icon: React.FC<{ className?: string }>;
  clipBg: string;
  clipBorder: string;
  accentText: string;
}[] = [
  {
    type: 'text',
    label: 'Text',
    height: 38,
    Icon: Type,
    clipBg: 'bg-[#3D2E14]/90',
    clipBorder: 'border-amber-500/60',
    accentText: 'text-amber-300',
  },
  {
    type: 'sticker',
    label: 'Stickers',
    height: 36,
    Icon: Sticker,
    clipBg: 'bg-[#3B192B]/90',
    clipBorder: 'border-pink-500/60',
    accentText: 'text-pink-300',
  },
  {
    type: 'adjustment',
    label: 'Adjust',
    height: 34,
    Icon: SlidersHorizontal,
    clipBg: 'bg-[#2D1B4E]/90',
    clipBorder: 'border-violet-400/70',
    accentText: 'text-violet-200',
  },
  {
    type: 'overlay',
    label: 'Overlay',
    height: 44,
    Icon: Layers,
    clipBg: 'bg-[#252A4A]/90',
    clipBorder: 'border-indigo-400/60',
    accentText: 'text-indigo-200',
  },
  {
    type: 'video',
    label: 'Main Track',
    height: 58,
    Icon: Film,
    clipBg: 'bg-[#17363B]',
    clipBorder: 'border-[#00E5D4]/60',
    accentText: 'text-[#E6FFFC]',
  },
  {
    type: 'audio',
    label: 'Audio',
    height: 46,
    Icon: AudioLines,
    clipBg: 'bg-[#133328]/95',
    clipBorder: 'border-emerald-500/60',
    accentText: 'text-emerald-200',
  },
];

const DEFAULT_TRACK_ORDER: TrackType[] = ['text', 'sticker', 'adjustment', 'overlay', 'video', 'audio'];

const TimelineInner: React.FC<TimelineProps> = ({
  clips,
  mediaItems,
  playheadTime,
  totalDuration,
  selectedClipId,
  canUndo,
  canRedo,
  snapEnabled,
  pixelsPerSecond,
  lang,
  onSeek,
  onSelectClip,
  onUpdateClip,
  onSplitAtPlayhead,
  onDeleteSelected,
  onDuplicateSelected,
  onFreezeFrame,
  onUndo,
  onRedo,
  onToggleSnap,
  onChangeZoom,
  onFitZoom,
  onDropMediaToTrack,
  onOpenTransitionForClip,
  onToggleKeyframe,
  onTapClip,
  scrollToTarget,
  trackOrder,
  onMoveTrack,
}) => {
  const tr = getTranslations(lang);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const pixelsPerSecondRef = useRef<number>(pixelsPerSecond);
  pixelsPerSecondRef.current = pixelsPerSecond;
  const [mutedTracks, setMutedTracks] = useState<Record<string, boolean>>({});
  const [headersExpanded, setHeadersExpanded] = useState<boolean>(false);
  const headerSwipeStartXRef = useRef<number | null>(null);
  const movedRef = useRef<boolean>(false);
  const lastTapAtRef = useRef<number>(0);

  React.useEffect(() => {
    if (!scrollToTarget) return;
    const el = scrollAreaRef.current;
    if (!el) return;
    const targetX = scrollToTarget.time * pixelsPerSecondRef.current;
    const desiredScrollLeft = Math.max(0, targetX - Math.min(80, el.clientWidth * 0.25));
    if (typeof el.scrollTo === 'function') {
      el.scrollTo({ left: desiredScrollLeft, behavior: 'smooth' });
    } else {
      el.scrollLeft = desiredScrollLeft;
    }
  }, [scrollToTarget]);

  const { throttled: throttledSeek, flush: flushSeek } = useRafThrottledCallback(
    (t: number) => onSeek(t)
  );
  const { throttled: throttledClipUpdate, flush: flushClipUpdate } = useRafThrottledCallback(
    (clipId: string, patch: Partial<TimelineClip>) => onUpdateClip(clipId, patch, false)
  );
  const { throttled: throttledZoom, flush: flushZoom } = useRafThrottledCallback(
    (px: number) => onChangeZoom(px)
  );

  const dragStateRef = useRef<{
    mode: 'move' | 'trimLeft' | 'trimRight' | 'scrub';
    clipId?: string;
    startClientX: number;
    startClientY: number;
    origStart: number;
    origDuration: number;
    origTrimStart: number;
    sourceDuration: number;
  } | null>(null);

  const selectedClip = clips.find((c) => c.id === selectedClipId) || null;
  const activeClipForEdit =
    selectedClip ||
    clips.find(
      (c) =>
        c.trackType === 'video' &&
        playheadTime >= c.startTime &&
        playheadTime < c.startTime + c.duration
    ) ||
    clips[0] ||
    null;
  const canKeyframeSelected = Boolean(selectedClip && selectedClip.trackType !== 'audio');
  const activeKeyframeAtPlayhead =
    selectedClip && canKeyframeSelected
      ? findKeyframeNearTime(selectedClip, getLocalTimeForClip(selectedClip, playheadTime))
      : undefined;
  const timelineDuration = Math.max(totalDuration + 10, 30);
  const timelineWidth = Math.ceil(timelineDuration * pixelsPerSecond);

  // Memoized lookups for fast lag-free timeline rendering
  const orderedTracks = useMemo(() => {
    const order = trackOrder && trackOrder.length > 0 ? trackOrder : DEFAULT_TRACK_ORDER;
    const byType = new Map(TRACK_CONFIG.map((t) => [t.type, t]));
    const result: typeof TRACK_CONFIG = [];
    for (const type of order) {
      const cfg = byType.get(type);
      if (cfg) {
        result.push(cfg);
        byType.delete(type);
      }
    }
    for (const cfg of byType.values()) result.push(cfg);
    return result;
  }, [trackOrder]);

  const visualTrackTypes = useMemo(
    () => orderedTracks.map((t) => t.type).filter((t) => t !== 'audio'),
    [orderedTracks]
  );

  const mediaMap = useMemo(() => {
    const map = new Map<string, MediaItem>();
    for (const m of mediaItems) map.set(m.id, m);
    return map;
  }, [mediaItems]);

  const clipsByTrack = useMemo(() => {
    const map = new Map<TrackType, TimelineClip[]>();
    for (const c of clips) {
      const arr = map.get(c.trackType);
      if (arr) arr.push(c);
      else map.set(c.trackType, [c]);
    }
    for (const arr of map.values()) {
      arr.sort((a, b) => a.startTime - b.startTime);
    }
    return map;
  }, [clips]);

  // Ruler tick spacing
  const tickStep =
    pixelsPerSecond >= 80 ? 1 : pixelsPerSecond >= 40 ? 2 : pixelsPerSecond >= 20 ? 5 : 10;
  const ticks = useMemo(() => {
    const arr: number[] = [];
    for (let t = 0; t <= timelineDuration; t += tickStep) {
      arr.push(t);
    }
    return arr;
  }, [timelineDuration, tickStep]);

  const snapTimeValue = (rawTime: number, ignoreClipId?: string): number => {
    if (!snapEnabled) return Math.max(0, rawTime);
    const snapThresholdSec = 8 / pixelsPerSecond;
    const candidates = [0, playheadTime];
    for (const c of clips) {
      if (c.id === ignoreClipId) continue;
      candidates.push(c.startTime, c.startTime + c.duration);
    }
    let best = rawTime;
    let bestDist = snapThresholdSec;
    for (const cand of candidates) {
      const dist = Math.abs(rawTime - cand);
      if (dist < bestDist) {
        bestDist = dist;
        best = cand;
      }
    }
    return Math.max(0, Number(best.toFixed(3)));
  };

  const clientXToTime = (clientX: number): number => {
    const el = scrollAreaRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left + el.scrollLeft;
    return Math.max(0, x / pixelsPerSecond);
  };

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const t = clientXToTime(e.clientX);
    onSeek(Number(t.toFixed(3)));
    dragStateRef.current = {
      mode: 'scrub',
      startClientX: e.clientX,
      startClientY: e.clientY,
      origStart: 0,
      origDuration: 0,
      origTrimStart: 0,
      sourceDuration: 0,
    };
  };

  const handleClipPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    clip: TimelineClip,
    mode: 'move' | 'trimLeft' | 'trimRight'
  ) => {
    e.stopPropagation();
    movedRef.current = false;
    onSelectClip(clip.id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStateRef.current = {
      mode,
      clipId: clip.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origStart: clip.startTime,
      origDuration: clip.duration,
      origTrimStart: clip.trimStart,
      sourceDuration: clip.sourceDuration,
    };
  };

  const handlePointerMoveGlobal = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragStateRef.current;
    if (!d) return;

    if (Math.hypot(e.clientX - d.startClientX, e.clientY - d.startClientY) >= 10) {
      movedRef.current = true;
    }

    if (d.mode === 'scrub') {
      const t = clientXToTime(e.clientX);
      throttledSeek(Number(t.toFixed(3)));
      return;
    }

    if (!d.clipId) return;
    const deltaSec = (e.clientX - d.startClientX) / pixelsPerSecond;

    if (d.mode === 'move') {
      const rawStart = Math.max(0, d.origStart + deltaSec);
      const snappedStart = snapTimeValue(rawStart, d.clipId);
      throttledClipUpdate(d.clipId, { startTime: snappedStart });
    } else if (d.mode === 'trimLeft') {
      const maxDelta = d.origDuration - 0.25;
      const minDelta = -Math.min(d.origStart, d.origTrimStart);
      const clampedDelta = Math.max(minDelta, Math.min(maxDelta, deltaSec));
      const newStart = Number((d.origStart + clampedDelta).toFixed(3));
      const newDuration = Number((d.origDuration - clampedDelta).toFixed(3));
      const newTrim = Number((d.origTrimStart + clampedDelta).toFixed(3));
      throttledClipUpdate(d.clipId, {
        startTime: newStart,
        duration: newDuration,
        trimStart: Math.max(0, newTrim),
      });
    } else if (d.mode === 'trimRight') {
      const maxDur = Math.max(0.5, d.sourceDuration - d.origTrimStart);
      const rawEnd = Math.max(d.origStart + 0.25, Math.min(d.origStart + maxDur, d.origStart + d.origDuration + deltaSec));
      const snappedEnd = snapTimeValue(rawEnd, d.clipId);
      const newDur = Math.max(0.25, Number((snappedEnd - d.origStart).toFixed(3)));
      throttledClipUpdate(d.clipId, { duration: newDur });
    }
  };

  const handlePointerUpGlobal = () => {
    const d = dragStateRef.current;
    flushSeek();
    flushClipUpdate();
    if (d && d.mode === 'move' && d.clipId && !movedRef.current) {
      lastTapAtRef.current = performance.now();
      onTapClip?.(d.clipId);
    }
    dragStateRef.current = null;
  };

  const handlePointerCancelGlobal = () => {
    flushSeek();
    flushClipUpdate();
    dragStateRef.current = null;
  };

  return (
    <section
      onPointerMove={handlePointerMoveGlobal}
      onPointerUp={handlePointerUpGlobal}
      onPointerCancel={handlePointerCancelGlobal}
      className="h-[180px] sm:h-[215px] lg:h-[260px] mb-[calc(3.5rem+env(safe-area-inset-bottom))] lg:mb-0 shrink-0 bg-[#151519] border-t border-[#2A2A32] flex flex-col select-none"
    >
      {/* Timeline Action Toolbar */}
      <div className="h-9 sm:h-10 px-2 sm:px-3 border-b border-[#25252D] bg-[#18181D] flex items-center justify-between gap-2 shrink-0 overflow-x-auto touch-scroll-x no-scrollbar">
        <div className="flex items-center gap-1">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            className="p-1.5 rounded text-[#B8BCC8] hover:text-white hover:bg-[#26262F] disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
            className="p-1.5 rounded text-[#B8BCC8] hover:text-white hover:bg-[#26262F] disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <div className="w-px h-4 bg-[#2D2D37] mx-1.5" />

          <button
            onClick={onSplitAtPlayhead}
            title="Split clip at playhead (S)"
            className="px-2.5 py-1 rounded text-xs font-medium text-[#E2E4E9] hover:text-white hover:bg-[#26262F] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Scissors className="w-3.5 h-3.5 text-[#00E5D4]" />
            <span>{tr.split}</span>
          </button>

          <button
            onClick={onDuplicateSelected}
            disabled={!selectedClip}
            title="Duplicate selected clip (Ctrl+D)"
            className="px-2 py-1 rounded text-xs font-medium text-[#B8BCC8] hover:text-white hover:bg-[#26262F] disabled:opacity-30 disabled:pointer-events-none inline-flex items-center gap-1 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{tr.duplicate}</span>
          </button>

          <button
            onClick={onFreezeFrame}
            disabled={!selectedClip || (selectedClip.trackType !== 'video' && selectedClip.trackType !== 'overlay')}
            title="Insert Freeze Frame"
            className="px-2 py-1 rounded text-xs font-medium text-[#B8BCC8] hover:text-white hover:bg-[#26262F] disabled:opacity-30 disabled:pointer-events-none inline-flex items-center gap-1 cursor-pointer"
          >
            <Snowflake className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{tr.freeze}</span>
          </button>

          <button
            onClick={onToggleKeyframe}
            disabled={!canKeyframeSelected}
            title="Add / Remove Keyframe at Playhead (K)"
            className={`px-2 py-1 rounded text-xs font-medium inline-flex items-center gap-1 transition-colors disabled:opacity-30 disabled:pointer-events-none cursor-pointer whitespace-nowrap ${
              activeKeyframeAtPlayhead
                ? 'bg-[#00E5D4]/20 text-[#00E5D4]'
                : 'text-[#B8BCC8] hover:text-white hover:bg-[#26262F]'
            }`}
          >
            <Diamond
              className={`w-3.5 h-3.5 ${
                activeKeyframeAtPlayhead ? 'fill-[#00E5D4] text-[#00E5D4]' : 'text-amber-400'
              }`}
            />
            <span className="hidden lg:inline">{tr.keyframe}</span>
          </button>

          <button
            onClick={() => {
              if (activeClipForEdit) {
                onTapClip?.(activeClipForEdit.id);
              }
            }}
            disabled={!activeClipForEdit}
            title="Edit Clip (Basic, Mask, Enhance, Cutout, Speed, Anim)"
            className="px-2 py-1 rounded text-xs font-semibold bg-[#00E5D4]/15 hover:bg-[#00E5D4]/25 text-[#00E5D4] disabled:opacity-30 disabled:pointer-events-none inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{tr.editClip}</span>
          </button>

          <button
            onClick={onDeleteSelected}
            disabled={!selectedClip}
            title="Delete selected clip (Del)"
            className="px-2 py-1 rounded text-xs font-medium text-[#B8BCC8] hover:text-rose-400 hover:bg-[#26262F] disabled:opacity-30 disabled:pointer-events-none inline-flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{tr.deleteBtn}</span>
          </button>
        </div>

        {/* Right Timeline Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={onToggleSnap}
            title="Toggle Magnetic Snapping"
            className={`px-2 py-1 rounded text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
              snapEnabled
                ? 'bg-[#00E5D4]/15 text-[#00E5D4]'
                : 'text-[#8F94A3] hover:text-white hover:bg-[#26262F]'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{tr.snap}</span>
          </button>

          <div className="w-px h-4 bg-[#2D2D37]" />

          <button
            onClick={() => onChangeZoom(Math.max(15, pixelsPerSecond - 15))}
            title="Zoom Out"
            className="p-1 rounded text-[#9CA1B0] hover:text-white hover:bg-[#26262F] cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          <input
            type="range"
            min={15}
            max={140}
            value={pixelsPerSecond}
            onPointerUp={flushZoom}
            onChange={(e) => throttledZoom(Number(e.target.value))}
            aria-label="Timeline Zoom"
            className="w-16 sm:w-24 studio-slider"
          />

          <button
            onClick={() => onChangeZoom(Math.min(140, pixelsPerSecond + 15))}
            title="Zoom In"
            className="p-1 rounded text-[#9CA1B0] hover:text-white hover:bg-[#26262F] cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={onFitZoom}
            title="Fit Timeline"
            className="p-1 rounded text-[#9CA1B0] hover:text-white hover:bg-[#26262F] cursor-pointer"
          >
            <Maximize className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Timeline Grid: Track Headers (Left) + Scrollable Tracks (Right) */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Track Headers (Collapsible & Swipeable on mobile) */}
        <div
          onPointerDown={(e) => {
            headerSwipeStartXRef.current = e.clientX;
          }}
          onPointerMove={(e) => {
            if (headerSwipeStartXRef.current === null) return;
            const dx = e.clientX - headerSwipeStartXRef.current;
            if (dx > 24) {
              setHeadersExpanded(true);
              headerSwipeStartXRef.current = null;
            } else if (dx < -24) {
              setHeadersExpanded(false);
              headerSwipeStartXRef.current = null;
            }
          }}
          onPointerUp={() => {
            headerSwipeStartXRef.current = null;
          }}
          onPointerCancel={() => {
            headerSwipeStartXRef.current = null;
          }}
          className={`${
            headersExpanded ? 'w-36' : 'w-11'
          } lg:w-40 shrink-0 bg-[#18181D] border-r border-[#272730] flex flex-col transition-[width] duration-150 touch-none lg:touch-auto`}
        >
          {/* Ruler corner with Mobile Expand/Collapse button */}
          <div className="h-7 border-b border-[#25252D] px-1 lg:px-2.5 flex items-center justify-between text-[10px] font-mono tabular-nums text-[#7E8291]">
            <span className={headersExpanded ? 'truncate' : 'hidden lg:inline truncate'}>
              {formatTimecode(playheadTime)}
            </span>
            <button
              type="button"
              onClick={() => setHeadersExpanded((e) => !e)}
              title={headersExpanded ? 'Collapse track labels' : 'Expand track labels'}
              className="lg:hidden w-full h-5 rounded flex items-center justify-center text-[#9CA1B0] hover:text-white hover:bg-[#24242E] cursor-pointer"
            >
              {headersExpanded ? (
                <ChevronLeft className="w-3.5 h-3.5 ml-auto" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {/* Track Labels */}
          <div className="flex-1 overflow-y-auto no-scrollbar">
            {orderedTracks.map(({ type, label, height, Icon }) => {
              const isMuted = !!mutedTracks[type];
              const vIdx = type === 'audio' ? -1 : visualTrackTypes.indexOf(type);
              const canMoveUp = Boolean(onMoveTrack && type !== 'audio' && vIdx > 0);
              const canMoveDown = Boolean(
                onMoveTrack && type !== 'audio' && vIdx !== -1 && vIdx < visualTrackTypes.length - 1
              );
              return (
                <div
                  key={type}
                  title={label}
                  onClick={() => {
                    if (!headersExpanded) setHeadersExpanded(true);
                  }}
                  style={{ height }}
                  className={`${
                    headersExpanded ? 'px-1.5 justify-between' : 'px-0.5 justify-center'
                  } lg:px-2 lg:justify-between border-b border-[#212128] flex items-center gap-1 text-[11px] text-[#9CA1B0]`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Icon className="w-3.5 h-3.5 shrink-0 text-[#7E8291]" />
                    <span
                      className={`${
                        headersExpanded ? 'inline' : 'hidden'
                      } lg:inline truncate font-medium`}
                    >
                      {label}
                    </span>
                  </div>
                  {type === 'audio' ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setMutedTracks((prev) => ({ ...prev, [type]: !prev[type] }));
                      }}
                      title="Mute Audio Track Preview"
                      className={`${
                        headersExpanded ? 'inline-flex' : 'hidden'
                      } lg:inline-flex p-1 rounded hover:bg-[#262630] text-[#858A99] hover:text-white cursor-pointer`}
                    >
                      {isMuted ? (
                        <VolumeX className="w-3 h-3 text-rose-400" />
                      ) : (
                        <Volume2 className="w-3 h-3" />
                      )}
                    </button>
                  ) : (
                    onMoveTrack && (
                      <div
                        className={`${
                          headersExpanded ? 'flex' : 'hidden'
                        } lg:flex items-center gap-0.5 shrink-0`}
                      >
                        <button
                          type="button"
                          disabled={!canMoveUp}
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveTrack(type, 'up');
                          }}
                          title={`Move ${label} layer up`}
                          aria-label={`Move ${label} up`}
                          className="p-0.5 rounded bg-[#23232D] hover:bg-[#00E5D4] text-[#B8BCC8] hover:text-[#0A1114] disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
                        >
                          <ChevronUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={!canMoveDown}
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveTrack(type, 'down');
                          }}
                          title={`Move ${label} layer down`}
                          aria-label={`Move ${label} down`}
                          className="p-0.5 rounded bg-[#23232D] hover:bg-[#00E5D4] text-[#B8BCC8] hover:text-[#0A1114] disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
                        >
                          <ChevronDown className="w-3 h-3" />
                        </button>
                      </div>
                    )
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Scrollable Ruler + Tracks */}
        <div
          ref={scrollAreaRef}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onSelectClip(null);
            }
          }}
          className="flex-1 overflow-x-auto overflow-y-auto touch-scroll-x relative bg-[#121216]"
        >
          <div style={{ width: timelineWidth }} className="gpu-layer relative min-h-full flex flex-col">
            {/* Time Ruler */}
            <div
              onPointerDown={handleRulerPointerDown}
              className="h-7 border-b border-[#25252D] bg-[#16161B] relative cursor-pointer shrink-0"
            >
              {ticks.map((t) => (
                <div
                  key={t}
                  style={{ left: t * pixelsPerSecond }}
                  className="absolute top-0 bottom-0 flex flex-col justify-end pointer-events-none"
                >
                  <span className="text-[10px] font-mono tabular-nums text-[#7E8291] pl-1 leading-none mb-1">
                    {formatTimecode(t).slice(0, 5)}
                  </span>
                  <div className="w-px h-2 bg-[#3A3A46]" />
                </div>
              ))}
            </div>

            {/* Track Lanes */}
            <div className="flex-1 relative">
              {orderedTracks.map(({ type, height, clipBg, clipBorder, accentText }) => {
                const trackClips = clipsByTrack.get(type) || [];

                return (
                  <div
                    key={type}
                    style={{ height }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const mediaId = e.dataTransfer.getData('application/clipcut-media');
                      if (mediaId) {
                        const dropTime = clientXToTime(e.clientX);
                        onDropMediaToTrack(mediaId, type, Number(dropTime.toFixed(2)));
                      }
                    }}
                    onClick={(e) => {
                      if (e.target === e.currentTarget) onSelectClip(null);
                    }}
                    className="relative border-b border-[#202027] hover:bg-[#18181E]/50 transition-colors"
                  >
                    {trackClips.map((clip, idx) => {
                      const left = clip.startTime * pixelsPerSecond;
                      const width = Math.max(20, clip.duration * pixelsPerSecond);
                      const isSelected = clip.id === selectedClipId;
                      const media = clip.mediaId ? mediaMap.get(clip.mediaId) : undefined;
                      const prevClip = idx > 0 ? trackClips[idx - 1] : null;
                      const isAdjacentToPrev =
                        type === 'video' &&
                        prevClip &&
                        Math.abs(prevClip.startTime + prevClip.duration - clip.startTime) < 0.25;

                      return (
                        <React.Fragment key={clip.id}>
                          <div
                            onPointerDown={(e) => handleClipPointerDown(e, clip, 'move')}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!movedRef.current && performance.now() - lastTapAtRef.current > 180) {
                                onTapClip?.(clip.id);
                              }
                            }}
                            style={{ left, width, top: 3, bottom: 3 }}
                            className={`absolute rounded-md overflow-hidden border transition-shadow cursor-grab active:cursor-grabbing ${clipBg} ${
                              isSelected
                                ? 'border-[#00E5D4] ring-1 ring-[#00E5D4] z-10'
                                : `${clipBorder} hover:brightness-110`
                            }`}
                          >
                            {/* Visual Thumbnail strip for Video / Overlay */}
                            {(type === 'video' || type === 'overlay') && media?.thumbnailUrl && (
                              <div
                                style={{
                                  backgroundImage: `url(${media.thumbnailUrl})`,
                                  backgroundSize: 'auto 100%',
                                  backgroundRepeat: 'repeat-x',
                                }}
                                className="absolute inset-0 opacity-35 pointer-events-none"
                              />
                            )}

                            {/* Audio Waveform bars */}
                            {type === 'audio' && (
                              <div className="absolute inset-x-1 bottom-1 top-4 flex items-end gap-[2px] opacity-60 pointer-events-none overflow-hidden">
                                {(media?.waveform || Array.from({ length: 32 }, () => 0.45)).map(
                                  (val, i) => (
                                    <div
                                      key={i}
                                      style={{ height: `${Math.max(15, val * 100)}%` }}
                                      className="flex-1 min-w-[2px] bg-emerald-400 rounded-t-[1px]"
                                    />
                                  )
                                )}
                              </div>
                            )}

                            {/* Clip Label */}
                            <div className="relative z-10 px-2 py-0.5 flex items-center justify-between gap-1 pointer-events-none">
                              <span className={`text-[11px] font-medium truncate ${accentText}`}>
                                {clip.name}
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                {clip.behindSubject && (
                                  <span className="text-[9px] font-bold px-1 rounded bg-violet-500/35 text-violet-200">
                                    BG
                                  </span>
                                )}
                                {clip.keyframes && clip.keyframes.length > 0 && (
                                  <span className="text-[9px] font-mono tabular-nums px-1 rounded bg-amber-500/25 text-amber-200">
                                    ◆ {clip.keyframes.length}
                                  </span>
                                )}
                                {clip.speed !== 1 && (
                                  <span className="text-[9px] font-mono tabular-nums px-1 rounded bg-black/45 text-white">
                                    {clip.speed}x
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Keyframe Diamond Markers */}
                            {clip.keyframes && clip.keyframes.length > 0 && (
                              <div className="absolute inset-x-2 bottom-1 h-3 pointer-events-none z-20">
                                {clip.keyframes.map((kf) => {
                                  const frac = Math.max(0, Math.min(1, kf.time / Math.max(0.05, clip.duration)));
                                  const absTime = clip.startTime + kf.time;
                                  const isActiveKf = Math.abs(playheadTime - absTime) <= 0.08 && isSelected;
                                  return (
                                    <button
                                      key={kf.id}
                                      type="button"
                                      onPointerDown={(e) => e.stopPropagation()}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onSelectClip(clip.id);
                                        onSeek(Number(absTime.toFixed(3)));
                                      }}
                                      onDoubleClick={(e) => {
                                        e.stopPropagation();
                                        onUpdateClip(clip.id, {
                                          keyframes: (clip.keyframes || []).filter((item) => item.id !== kf.id),
                                        });
                                      }}
                                      title={`Keyframe @ ${kf.time.toFixed(2)}s (Click to jump, Double-click to remove)`}
                                      style={{ left: `${frac * 100}%` }}
                                      className={`pointer-events-auto absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rotate-45 border transition-transform hover:scale-125 cursor-pointer ${
                                        isActiveKf
                                          ? 'bg-[#00E5D4] border-white shadow-[0_0_6px_#00E5D4]'
                                          : 'bg-amber-400 border-[#121216]'
                                      }`}
                                    />
                                  );
                                })}
                              </div>
                            )}

                            {/* Left & Right Trim Handles */}
                            <div
                              onPointerDown={(e) => handleClipPointerDown(e, clip, 'trimLeft')}
                              title="Drag to trim start"
                              className={`absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize z-20 flex items-center justify-center ${
                                isSelected ? 'bg-[#00E5D4]' : 'bg-white/0 hover:bg-white/30'
                              }`}
                            >
                              {isSelected && <span className="w-0.5 h-3 bg-[#0A1114] rounded-full" />}
                            </div>
                            <div
                              onPointerDown={(e) => handleClipPointerDown(e, clip, 'trimRight')}
                              title="Drag to trim end"
                              className={`absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize z-20 flex items-center justify-center ${
                                isSelected ? 'bg-[#00E5D4]' : 'bg-white/0 hover:bg-white/30'
                              }`}
                            >
                              {isSelected && <span className="w-0.5 h-3 bg-[#0A1114] rounded-full" />}
                            </div>
                          </div>

                          {/* Transition Badge between adjacent Main Video clips */}
                          {isAdjacentToPrev && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenTransitionForClip(clip.id);
                              }}
                              title="Edit Transition"
                              style={{ left: left - 10, top: height / 2 - 10 }}
                              className={`absolute w-5 h-5 rounded-sm rotate-45 z-20 flex items-center justify-center border transition-transform hover:scale-110 cursor-pointer ${
                                clip.transitionIn && clip.transitionIn.type !== 'none'
                                  ? 'bg-[#00E5D4] border-white text-[#0A1114]'
                                  : 'bg-[#25252E] border-[#4A4A58] text-[#B8BCC8] hover:border-[#00E5D4]'
                              }`}
                            >
                              <Sparkles className="w-2.5 h-2.5 -rotate-45" />
                            </button>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Playhead Needle */}
            <div
              style={{ transform: `translateX(${playheadTime * pixelsPerSecond}px)` }}
              className="gpu-layer absolute left-0 top-0 bottom-0 w-px bg-[#00E5D4] z-30 pointer-events-none"
            >
              <div className="w-3 h-3 -ml-[5.5px] bg-[#00E5D4] rotate-45 rounded-[1px] shadow-md" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const Timeline = React.memo(TimelineInner);
