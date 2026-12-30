import React, { useEffect, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronLeft,
  ChevronRight,
  Diamond,
  Eraser,
  FlipHorizontal,
  FlipVertical,
  Layers,
  RotateCcw,
  ScissorsLineDashed,
  Shirt,
  Sliders,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserX,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import {
  ASPECT_RATIOS,
  DEFAULT_ADJUSTMENTS,
  EFFECT_PRESETS,
  FILTER_PRESETS,
  TRANSITION_PRESETS,
} from '../data/presets';
import {
  AnimationType,
  AspectRatio,
  InspectorTab,
  KeyframeEasing,
  MaskShape,
  SpeedCurvePoint,
  SpeedCurvePreset,
  TextAnimationType,
  TimelineClip,
  TransitionType,
  VideoEffectId,
  VoiceEffectId,
} from '../types/editor';
import {
  applyEasing,
  applyTransformPatch,
  evaluateClipKeyframes,
  findKeyframeNearTime,
  getLocalTimeForClip,
  getSpeedCurvePoints,
  resolveSpeedCurvePoints,
  sortKeyframes,
  toggleKeyframeAtTime,
} from '../utils/keyframes';
import { AppLanguage, getTranslations } from '../utils/i18n';
import { useRafThrottledCallback } from '../utils/perf';

interface InspectorPanelProps {
  selectedClip: TimelineClip | null;
  playheadTime: number;
  aspectRatio: AspectRatio;
  fps: 24 | 30 | 60;
  bgColor: string;
  lang: AppLanguage;
  requestedTab?: InspectorTab | null;
  onClearRequestedTab?: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  onQuickJump: (target: 'cutout' | 'chroma' | 'keyframes' | 'mask') => void;
  onUpdateClip: (clipId: string, patch: Partial<TimelineClip>, recordHistory?: boolean) => void;
  onDeleteClip: (clipId: string) => void;
  onSeek: (time: number) => void;
  onChangeAspectRatio: (ar: AspectRatio) => void;
  onChangeFps: (fps: 24 | 30 | 60) => void;
  onChangeBgColor: (color: string) => void;
  onOpenEnhanceStudio: () => void;
  onOpenDressStudio: () => void;
  onOpenMagicBrush: () => void;
  onAddAdjustmentLayer?: () => void;
}

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  keyframeActive?: boolean;
  hasKeyframes?: boolean;
  onToggleKeyframe?: () => void;
  onChange: (val: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  keyframeActive = false,
  hasKeyframes = false,
  onToggleKeyframe,
  onChange,
}) => {
  const [localVal, setLocalVal] = useState(value);
  const draggingRef = React.useRef(false);

  useEffect(() => {
    if (!draggingRef.current) {
      setLocalVal(value);
    }
  }, [value]);

  const { throttled, flush } = useRafThrottledCallback((nextVal: number) => {
    onChange(nextVal);
  });

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-[#9CA1B0] font-medium">{label}</span>
        <div className="flex items-center gap-1.5">
          <span className="font-mono tabular-nums text-[#E2E4E9]">
            {Number.isInteger(step) ? Math.round(localVal) : localVal.toFixed(2)}
            {unit}
          </span>
          {onToggleKeyframe && (
            <button
              type="button"
              onClick={onToggleKeyframe}
              title={keyframeActive ? 'Remove keyframe at playhead' : 'Add keyframe at playhead'}
              className={`p-0.5 rounded transition-colors cursor-pointer ${
                keyframeActive
                  ? 'text-[#00E5D4] bg-[#00E5D4]/15'
                  : hasKeyframes
                    ? 'text-amber-400 hover:bg-[#262630]'
                    : 'text-[#6E7382] hover:text-[#00E5D4] hover:bg-[#262630]'
              }`}
            >
              <Diamond className={`w-3 h-3 ${keyframeActive ? 'fill-[#00E5D4]' : ''}`} />
            </button>
          )}
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={localVal}
        onPointerDown={() => {
          draggingRef.current = true;
        }}
        onPointerUp={() => {
          draggingRef.current = false;
          flush();
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
          flush();
        }}
        onBlur={() => {
          draggingRef.current = false;
          flush();
        }}
        onChange={(e) => {
          const next = parseFloat(e.target.value);
          setLocalVal(next);
          throttled(next);
        }}
        className="w-full studio-slider"
      />
    </div>
  );
};

interface KeyframeControlsProps {
  clip: TimelineClip;
  playheadTime: number;
  onUpdateClip: (clipId: string, patch: Partial<TimelineClip>, recordHistory?: boolean) => void;
  onSeek: (time: number) => void;
}

const EASING_OPTIONS: { id: KeyframeEasing; label: string }[] = [
  { id: 'linear', label: 'Linear' },
  { id: 'easeIn', label: 'Ease In' },
  { id: 'easeOut', label: 'Ease Out' },
  { id: 'easeInOut', label: 'In-Out' },
  { id: 'loop', label: 'Loop' },
];

const EasingCurvePicker: React.FC<{
  value: KeyframeEasing;
  onSelect: (easing: KeyframeEasing) => void;
}> = ({ value, onSelect }) => {
  const buildPath = (easing: KeyframeEasing) => {
    const pts: string[] = [];
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const y = applyEasing(t, easing);
      const px = 3 + t * 24;
      const py = 18 - y * 14;
      pts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
    }
    return pts.join(' ');
  };

  return (
    <div className="grid grid-cols-5 gap-1">
      {EASING_OPTIONS.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSelect(opt.id)}
            className={`py-1.5 px-0.5 rounded border flex flex-col items-center gap-0.5 transition-colors cursor-pointer ${
              active
                ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4]'
                : 'bg-[#16161C] border-[#2C2C38] text-[#9CA1B0] hover:border-[#424252] hover:text-white'
            }`}
          >
            <svg viewBox="0 0 30 22" className="w-7 h-4">
              <path
                d={buildPath(opt.id)}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="text-[9px] font-medium leading-none">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
};

// Logarithmic mapping so 0.1x..10x feels evenly balanced on the curve graph
const SPEED_MIN_LOG = Math.log10(0.1);
const SPEED_MAX_LOG = Math.log10(10);
function speedToNormY(s: number): number {
  const clamped = Math.max(0.1, Math.min(10, s));
  return (Math.log10(clamped) - SPEED_MIN_LOG) / (SPEED_MAX_LOG - SPEED_MIN_LOG);
}
function normYToSpeed(ny: number): number {
  const clamped = Math.max(0, Math.min(1, ny));
  const raw = Math.pow(10, SPEED_MIN_LOG + clamped * (SPEED_MAX_LOG - SPEED_MIN_LOG));
  return Math.max(0.1, Math.min(10, Number(raw.toFixed(2))));
}

const SpeedCurveEditor: React.FC<{
  points: SpeedCurvePoint[];
  onChangePoints: (next: SpeedCurvePoint[]) => void;
}> = ({ points, onChangePoints }) => {
  const svgRef = React.useRef<SVGSVGElement>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const svgW = 236;
  const svgH = 104;
  const padX = 12;
  const padY = 12;

  const toX = (t: number) => padX + t * (svgW - padX * 2);
  const toY = (s: number) => svgH - padY - speedToNormY(s) * (svgH - padY * 2);

  const sortedPts = [...points].sort((a, b) => a.t - b.t);
  const pathD = sortedPts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.t).toFixed(1)} ${toY(p.s).toFixed(1)}`)
    .join(' ');
  const fillD = `${pathD} L ${toX(sortedPts[sortedPts.length - 1]?.t ?? 1).toFixed(1)} ${svgH - padY} L ${toX(sortedPts[0]?.t ?? 0).toFixed(1)} ${svgH - padY} Z`;

  const updatePointFromPointer = (clientX: number, clientY: number, idx: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const xPx = ((clientX - rect.left) / Math.max(1, rect.width)) * svgW;
    const yPx = ((clientY - rect.top) / Math.max(1, rect.height)) * svgH;

    const normY = 1 - (yPx - padY) / (svgH - padY * 2);
    const nextSpeed = normYToSpeed(normY);

    let nextT = sortedPts[idx].t;
    if (idx > 0 && idx < sortedPts.length - 1) {
      const rawT = (xPx - padX) / (svgW - padX * 2);
      const minT = sortedPts[idx - 1].t + 0.06;
      const maxT = sortedPts[idx + 1].t - 0.06;
      nextT = Math.max(minT, Math.min(maxT, Number(rawT.toFixed(3))));
    }

    const next = sortedPts.map((pt, i) => (i === idx ? { t: nextT, s: nextSpeed } : pt));
    onChangePoints(next);
  };

  return (
    <div className="p-2 rounded-lg bg-[#141418] border border-[#2A2A36] space-y-1.5">
      <div className="flex items-center justify-between text-[9px] text-[#858A99] font-mono">
        <span>Drag points · 0.1x – 10x</span>
        {dragIdx !== null && sortedPts[dragIdx] ? (
          <span className="text-[#00E5D4] font-semibold">
            {sortedPts[dragIdx].s.toFixed(2)}x @ {Math.round(sortedPts[dragIdx].t * 100)}%
          </span>
        ) : (
          <span>1.0x center</span>
        )}
      </div>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full h-24 touch-none select-none overflow-visible"
        onPointerMove={(e) => {
          if (dragIdx === null) return;
          updatePointFromPointer(e.clientX, e.clientY, dragIdx);
        }}
        onPointerUp={() => setDragIdx(null)}
        onPointerCancel={() => setDragIdx(null)}
        onPointerLeave={() => setDragIdx(null)}
      >
        {[0.25, 1, 4].map((refSpd) => (
          <g key={refSpd}>
            <line
              x1={padX}
              y1={toY(refSpd)}
              x2={svgW - padX}
              y2={toY(refSpd)}
              stroke={refSpd === 1 ? '#3F4354' : '#252630'}
              strokeDasharray={refSpd === 1 ? '3 3' : '2 4'}
              strokeWidth="1"
            />
            <text
              x={svgW - padX + 2}
              y={toY(refSpd) + 3}
              fill="#6E7382"
              fontSize="7"
              fontFamily="monospace"
            >
              {refSpd}x
            </text>
          </g>
        ))}

        <path d={fillD} fill="rgba(0, 229, 212, 0.10)" />
        <path
          d={pathD}
          fill="none"
          stroke="#00E5D4"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {sortedPts.map((p, idx) => {
          const isDragging = dragIdx === idx;
          return (
            <circle
              key={idx}
              cx={toX(p.t)}
              cy={toY(p.s)}
              r={isDragging ? 6.5 : 5}
              fill={isDragging ? '#00E5D4' : '#FFFFFF'}
              stroke="#00E5D4"
              strokeWidth="2"
              className="cursor-grab active:cursor-grabbing"
              onPointerDown={(e) => {
                e.stopPropagation();
                (e.target as Element).setPointerCapture?.(e.pointerId);
                setDragIdx(idx);
              }}
            />
          );
        })}
      </svg>
    </div>
  );
};

const KeyframeControls: React.FC<KeyframeControlsProps> = ({
  clip,
  playheadTime,
  onUpdateClip,
  onSeek,
}) => {
  const localTime = getLocalTimeForClip(clip, playheadTime);
  const kfs = sortKeyframes(clip.keyframes || []);
  const activeKf = findKeyframeNearTime(clip, localTime);

  const prevKf = [...kfs].reverse().find((kf) => kf.time < localTime - 0.08);
  const nextKf = kfs.find((kf) => kf.time > localTime + 0.08);

  const handleToggle = () => {
    const res = toggleKeyframeAtTime(clip, localTime);
    onUpdateClip(clip.id, { keyframes: res.keyframes });
  };

  return (
    <div className="p-2.5 rounded-lg bg-[#1F1F27] border border-[#2D2D38] space-y-2">
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <Diamond className={`w-3.5 h-3.5 shrink-0 ${activeKf ? 'fill-[#00E5D4] text-[#00E5D4]' : 'text-amber-400'}`} />
          <span className="text-[11px] font-semibold text-white truncate">
            Keyframes ({kfs.length})
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={!prevKf}
            onClick={() => prevKf && onSeek(Number((clip.startTime + prevKf.time).toFixed(3)))}
            title="Previous Keyframe"
            className="p-1 rounded bg-[#282832] text-[#C8CCD6] hover:text-white disabled:opacity-30 cursor-pointer"
          >
            <ChevronLeft className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={handleToggle}
            title={activeKf ? 'Remove keyframe at playhead' : 'Add keyframe at playhead'}
            className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer whitespace-nowrap ${
              activeKf
                ? 'bg-[#00E5D4] text-[#0A1114]'
                : 'bg-[#2A2A35] hover:bg-[#343442] text-[#00E5D4]'
            }`}
          >
            {activeKf ? 'Remove' : '+ Keyframe'}
          </button>
          <button
            type="button"
            disabled={!nextKf}
            onClick={() => nextKf && onSeek(Number((clip.startTime + nextKf.time).toFixed(3)))}
            title="Next Keyframe"
            className="p-1 rounded bg-[#282832] text-[#C8CCD6] hover:text-white disabled:opacity-30 cursor-pointer"
          >
            <ChevronRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {kfs.length > 0 && (
        <div className="pt-1.5 border-t border-[#2A2A35] space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#9CA1B0]">
              {activeKf ? 'Keyframe Easing Curve' : 'Apply Easing to All Keyframes'}
            </span>
          </div>
          <EasingCurvePicker
            value={activeKf?.easing || kfs[kfs.length - 1]?.easing || 'easeInOut'}
            onSelect={(easing) => {
              onUpdateClip(clip.id, {
                keyframes: activeKf
                  ? kfs.map((kf) => (kf.id === activeKf.id ? { ...kf, easing } : kf))
                  : kfs.map((kf) => ({ ...kf, easing })),
              });
            }}
          />
        </div>
      )}

      {kfs.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1 pt-0.5">
          {kfs.map((kf) => {
            const isHere = activeKf?.id === kf.id;
            return (
              <div
                key={kf.id}
                className={`inline-flex items-center gap-1 pl-1.5 pr-1 py-0.5 rounded text-[10px] font-mono tabular-nums border ${
                  isHere
                    ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4]'
                    : 'bg-[#16161C] border-[#2E2E3A] text-[#C8CCD6]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSeek(Number((clip.startTime + kf.time).toFixed(3)))}
                  className="hover:underline cursor-pointer"
                >
                  {kf.time.toFixed(2)}s
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateClip(clip.id, {
                      keyframes: kfs.filter((item) => item.id !== kf.id),
                    })
                  }
                  title="Delete keyframe"
                  className="text-[#7E8291] hover:text-rose-400 cursor-pointer"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => onUpdateClip(clip.id, { keyframes: [] })}
            className="ml-auto text-[10px] text-rose-400 hover:underline cursor-pointer"
          >
            Clear All
          </button>
        </div>
      ) : (
        <p className="text-[10px] text-[#7E8291]">
          Add 2+ keyframes at different times to animate zoom, motion, rotation, or fade.
        </p>
      )}
    </div>
  );
};

const MobileInspectorShell: React.FC<{
  mobileOpen: boolean;
  onCloseMobile?: () => void;
  children: React.ReactNode;
}> = ({ mobileOpen, onCloseMobile, children }) => {
  const startYRef = React.useRef<number | null>(null);
  return (
    <>
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
        />
      )}
      <aside
        className={
          mobileOpen
            ? 'fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-40 h-[46vh] max-h-[420px] w-full flex flex-col bg-[#18181C] border-t border-[#2E2E3A] rounded-t-2xl shadow-2xl gpu-layer mobile-sheet-enter lg:static lg:h-full lg:max-h-none lg:w-[292px] lg:shrink-0 lg:rounded-none lg:border-t-0 lg:border-l lg:shadow-none overflow-hidden'
            : 'hidden lg:flex lg:w-[292px] lg:shrink-0 bg-[#18181C] border-l border-[#2A2A32] flex-col h-full overflow-hidden'
        }
      >
        {mobileOpen && (
          <div
            onPointerDown={(e) => {
              startYRef.current = e.clientY;
            }}
            onPointerMove={(e) => {
              if (startYRef.current !== null && e.clientY - startYRef.current > 40) {
                startYRef.current = null;
                onCloseMobile?.();
              }
            }}
            onPointerUp={() => {
              startYRef.current = null;
            }}
            onPointerCancel={() => {
              startYRef.current = null;
            }}
            className="lg:hidden flex justify-center pt-1.5 pb-0.5 shrink-0 touch-none cursor-grab"
          >
            <span className="w-10 h-1 rounded-full bg-[#3E3E4B]" />
          </div>
        )}
        {children}
      </aside>
    </>
  );
};

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  selectedClip,
  playheadTime,
  aspectRatio,
  fps,
  bgColor,
  lang,
  requestedTab,
  onClearRequestedTab,
  mobileOpen = false,
  onCloseMobile,
  onQuickJump,
  onUpdateClip,
  onDeleteClip,
  onSeek,
  onChangeAspectRatio,
  onChangeFps,
  onChangeBgColor,
  onOpenEnhanceStudio,
  onOpenDressStudio,
  onOpenMagicBrush,
  onAddAdjustmentLayer,
}) => {
  const t = getTranslations(lang);
  const [videoTab, setVideoTab] = useState<InspectorTab>('basic');
  const [speedMode, setSpeedMode] = useState<'normal' | 'curve'>('normal');

  useEffect(() => {
    if (requestedTab) {
      setVideoTab(requestedTab);
      onClearRequestedTab?.();
    }
  }, [requestedTab, onClearRequestedTab]);

  if (!selectedClip) {
    return (
      <aside className="hidden lg:flex lg:w-[292px] lg:shrink-0 bg-[#18181C] border-l border-[#2A2A32] flex-col h-full overflow-hidden">
        <div className="h-10 px-3.5 border-b border-[#26262E] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Sliders className="w-3.5 h-3.5 text-[#00E5D4]" />
            <h2 className="text-xs font-semibold text-white">Canvas & Project</h2>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-5">
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-[#9CA1B0] block">Aspect Ratio (All Sizes)</label>
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(ASPECT_RATIOS) as AspectRatio[]).map((ar) => (
                <button
                  key={ar}
                  onClick={() => onChangeAspectRatio(ar)}
                  className={`py-1.5 px-2 rounded border text-left transition-colors cursor-pointer ${
                    aspectRatio === ar
                      ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4]'
                      : 'bg-[#22222A] border-[#2E2E38] text-[#C8CCD6] hover:border-[#424250]'
                  }`}
                >
                  <div className="text-xs font-semibold leading-tight">{ar}</div>
                  <div className="text-[10px] text-[#858A99] truncate">{ASPECT_RATIOS[ar].tag}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[11px] font-medium text-[#9CA1B0] block">Frame Rate</label>
            <div className="grid grid-cols-3 gap-1.5">
              {([24, 30, 60] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => onChangeFps(f)}
                  className={`py-1.5 rounded border text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                    fps === f
                      ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4]'
                      : 'bg-[#22222A] border-[#2E2E38] text-[#C8CCD6] hover:border-[#424250]'
                  }`}
                >
                  {f} fps
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[11px] font-medium text-[#9CA1B0] block">Canvas Fill Color</label>
            <div className="flex items-center gap-2">
              {['#09090B', '#18181B', '#FFFFFF', '#0F172A', '#1E1B4B'].map((col) => (
                <button
                  key={col}
                  onClick={() => onChangeBgColor(col)}
                  style={{ backgroundColor: col }}
                  className={`w-7 h-7 rounded border cursor-pointer ${
                    bgColor.toLowerCase() === col.toLowerCase()
                      ? 'border-[#00E5D4] ring-2 ring-[#00E5D4]/40'
                      : 'border-[#3B3B48]'
                  }`}
                />
              ))}
              <input
                type="color"
                value={bgColor}
                onChange={(e) => onChangeBgColor(e.target.value)}
                className="w-7 h-7 rounded bg-transparent border border-[#3B3B48] cursor-pointer"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#26262E] space-y-2">
            <label className="text-[11px] font-medium text-[#9CA1B0] block">
              Quick Tool Shortcuts
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => onQuickJump('cutout')}
                className="py-2 px-2.5 rounded-md bg-[#22222A] hover:border-[#00E5D4] border border-[#32323E] text-[11px] font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <ScissorsLineDashed className="w-3.5 h-3.5 text-[#00E5D4]" />
                Cutout
              </button>
              <button
                onClick={() => onQuickJump('chroma')}
                className="py-2 px-2.5 rounded-md bg-[#22222A] hover:border-emerald-400 border border-[#32323E] text-[11px] font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                Chroma Key
              </button>
              <button
                onClick={() => onQuickJump('keyframes')}
                className="py-2 px-2.5 rounded-md bg-[#22222A] hover:border-amber-400 border border-[#32323E] text-[11px] font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <Diamond className="w-3.5 h-3.5 text-amber-400" />
                Keyframes
              </button>
              <button
                onClick={() => onQuickJump('mask')}
                className="py-2 px-2.5 rounded-md bg-[#22222A] hover:border-[#00E5D4] border border-[#32323E] text-[11px] font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-[#00E5D4]" />
                Mask
              </button>
              {onAddAdjustmentLayer && (
                <button
                  onClick={onAddAdjustmentLayer}
                  className="col-span-2 py-2 px-2.5 rounded-md bg-[#2D1B4E]/80 hover:bg-[#3A2264] border border-violet-400/50 text-[11px] font-semibold text-violet-100 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-violet-300" />
                  + Add Adjustment Layer
                </button>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-[#26262E] space-y-2">
            <button
              onClick={onOpenEnhanceStudio}
              className="w-full py-2 rounded-md bg-[#24242E] hover:border-[#00E5D4] border border-[#343442] text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5 text-[#00E5D4]" />
              Open Image/Video Enhancer
            </button>
            <button
              onClick={onOpenDressStudio}
              className="w-full py-2 rounded-md bg-[#24242E] hover:border-[#00E5D4] border border-[#343442] text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
            >
              <Shirt className="w-3.5 h-3.5 text-[#00E5D4]" />
              Open Dress Changer Studio
            </button>
          </div>
        </div>
      </aside>
    );
  }

  // Shared keyframe helpers for selected clip
  const localTime = selectedClip ? getLocalTimeForClip(selectedClip, playheadTime) : 0;
  const evalTf = selectedClip ? evaluateClipKeyframes(selectedClip, localTime) : null;
  const hasKfs = Boolean(selectedClip?.keyframes && selectedClip.keyframes.length > 0);
  const isAtKf = selectedClip ? Boolean(findKeyframeNearTime(selectedClip, localTime)) : false;
  const handleToggleKf = () => {
    if (!selectedClip) return;
    const res = toggleKeyframeAtTime(selectedClip, localTime);
    onUpdateClip(selectedClip.id, { keyframes: res.keyframes });
  };

  // TEXT CLIP INSPECTOR
  if (selectedClip.trackType === 'text' && selectedClip.textData && evalTf) {
    const td = selectedClip.textData;
    const updateText = (patch: Partial<typeof td>) => {
      onUpdateClip(selectedClip.id, {
        name: patch.content ? patch.content.slice(0, 26) : selectedClip.name,
        textData: { ...td, ...patch },
      });
    };

    return (
      <MobileInspectorShell mobileOpen={mobileOpen} onCloseMobile={onCloseMobile}>
        <div className="h-9 lg:h-10 px-3.5 border-b border-[#26262E] flex items-center justify-between shrink-0">
          <h2 className="text-xs font-semibold text-amber-400">Text Inspector</h2>
          <div className="flex items-center gap-1">
            <button
              onClick={() => onDeleteClip(selectedClip.id)}
              title="Delete Text Clip"
              className="p-1 rounded text-[#8F94A3] hover:text-rose-400 hover:bg-[#26262E] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            {onCloseMobile && (
              <button
                onClick={onCloseMobile}
                className="lg:hidden p-1 rounded text-[#8F94A3] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-[#9CA1B0]">Text Content</label>
            <textarea
              rows={3}
              value={td.content}
              onChange={(e) => updateText({ content: e.target.value })}
              className="w-full bg-[#22222A] border border-[#32323E] focus:border-[#00E5D4] rounded-md p-2 text-xs text-white outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] text-[#9CA1B0]">Font</label>
              <select
                value={td.fontFamily}
                onChange={(e) => updateText({ fontFamily: e.target.value })}
                className="w-full bg-[#22222A] border border-[#32323E] rounded px-2 py-1.5 text-xs text-white outline-none"
              >
                <option value="Plus Jakarta Sans">Jakarta Sans</option>
                <option value="Bebas Neue">Bebas Neue</option>
                <option value="Oswald">Oswald</option>
                <option value="Playfair Display">Playfair Serif</option>
                <option value="Pacifico">Pacifico Script</option>
                <option value="JetBrains Mono">JetBrains Mono</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-[#9CA1B0]">Animation</label>
              <select
                value={td.animation}
                onChange={(e) => updateText({ animation: e.target.value as TextAnimationType })}
                className="w-full bg-[#22222A] border border-[#32323E] rounded px-2 py-1.5 text-xs text-white outline-none"
              >
                <option value="none">None</option>
                <option value="fade">Fade In</option>
                <option value="pop">Pop Bounce</option>
                <option value="slideUp">Slide Up</option>
                <option value="typewriter">Typewriter</option>
                <option value="karaoke">Karaoke Caption</option>
              </select>
            </div>
          </div>

          <SliderRow
            label="Font Size"
            value={td.fontSize}
            min={16}
            max={140}
            unit="px"
            onChange={(val) => updateText({ fontSize: val })}
          />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-[#22222A] p-0.5 rounded border border-[#32323E]">
              {(['left', 'center', 'right'] as const).map((al) => (
                <button
                  key={al}
                  onClick={() => updateText({ align: al })}
                  className={`p-1.5 rounded cursor-pointer ${
                    td.align === al ? 'bg-[#00E5D4] text-[#0A1114]' : 'text-[#9CA1B0] hover:text-white'
                  }`}
                >
                  {al === 'left' ? (
                    <AlignLeft className="w-3.5 h-3.5" />
                  ) : al === 'center' ? (
                    <AlignCenter className="w-3.5 h-3.5" />
                  ) : (
                    <AlignRight className="w-3.5 h-3.5" />
                  )}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <label className="text-[11px] text-[#9CA1B0]">Color</label>
              <input
                type="color"
                value={td.color}
                onChange={(e) => updateText({ color: e.target.value })}
                className="w-7 h-7 rounded bg-transparent border border-[#32323E] cursor-pointer"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[#26262E] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[#9CA1B0]">Background Box</span>
              <input
                type="color"
                value={td.bgColor}
                onChange={(e) => updateText({ bgColor: e.target.value })}
                className="w-6 h-6 rounded bg-transparent border border-[#32323E] cursor-pointer"
              />
            </div>
            <SliderRow
              label="Box Opacity"
              value={Math.round(td.bgOpacity * 100)}
              min={0}
              max={100}
              unit="%"
              onChange={(val) => updateText({ bgOpacity: val / 100 })}
            />
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[#9CA1B0]">Outline Stroke</span>
              <input
                type="color"
                value={td.strokeColor}
                onChange={(e) => updateText({ strokeColor: e.target.value })}
                className="w-6 h-6 rounded bg-transparent border border-[#32323E] cursor-pointer"
              />
            </div>
            <SliderRow
              label="Stroke Width"
              value={td.strokeWidth}
              min={0}
              max={10}
              unit="px"
              onChange={(val) => updateText({ strokeWidth: val })}
            />
            <label className="flex items-center justify-between text-[11px] text-[#9CA1B0] cursor-pointer">
              <span>Drop Shadow</span>
              <input
                type="checkbox"
                checked={td.shadow}
                onChange={(e) => updateText({ shadow: e.target.checked })}
                className="accent-[#00E5D4]"
              />
            </label>
            <button
              type="button"
              onClick={() =>
                onUpdateClip(selectedClip.id, { behindSubject: !selectedClip.behindSubject })
              }
              className={`w-full py-2 px-2.5 rounded-md border text-[11px] font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                selectedClip.behindSubject
                  ? 'bg-violet-500/20 border-violet-400 text-violet-200'
                  : 'bg-[#22222A] border-[#32323E] text-[#D6D8DF] hover:border-violet-400/60'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-violet-300" />
                Text Behind Person
              </span>
              <span className="text-[10px] font-mono">
                {selectedClip.behindSubject ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>

          <div className="pt-2 border-t border-[#26262E] space-y-3">
            <KeyframeControls
              clip={selectedClip}
              playheadTime={playheadTime}
              onUpdateClip={onUpdateClip}
              onSeek={onSeek}
            />
            <SliderRow
              label="Scale"
              value={Math.round(evalTf.scale * 100)}
              min={25}
              max={250}
              unit="%"
              hasKeyframes={hasKfs}
              keyframeActive={isAtKf}
              onToggleKeyframe={handleToggleKf}
              onChange={(val) =>
                onUpdateClip(selectedClip.id, applyTransformPatch(selectedClip, playheadTime, { scale: val / 100 }))
              }
            />
            <SliderRow
              label="Position X"
              value={Math.round(evalTf.x * 100)}
              min={-80}
              max={80}
              unit="%"
              hasKeyframes={hasKfs}
              keyframeActive={isAtKf}
              onToggleKeyframe={handleToggleKf}
              onChange={(val) =>
                onUpdateClip(selectedClip.id, applyTransformPatch(selectedClip, playheadTime, { x: val / 100 }))
              }
            />
            <SliderRow
              label="Position Y"
              value={Math.round(evalTf.y * 100)}
              min={-80}
              max={80}
              unit="%"
              hasKeyframes={hasKfs}
              keyframeActive={isAtKf}
              onToggleKeyframe={handleToggleKf}
              onChange={(val) =>
                onUpdateClip(selectedClip.id, applyTransformPatch(selectedClip, playheadTime, { y: val / 100 }))
              }
            />
            <SliderRow
              label="Rotation"
              value={Math.round(evalTf.rotation)}
              min={-180}
              max={180}
              unit="°"
              hasKeyframes={hasKfs}
              keyframeActive={isAtKf}
              onToggleKeyframe={handleToggleKf}
              onChange={(val) =>
                onUpdateClip(selectedClip.id, applyTransformPatch(selectedClip, playheadTime, { rotation: val }))
              }
            />
            <SliderRow
              label="Opacity"
              value={Math.round(evalTf.opacity * 100)}
              min={0}
              max={100}
              unit="%"
              hasKeyframes={hasKfs}
              keyframeActive={isAtKf}
              onToggleKeyframe={handleToggleKf}
              onChange={(val) =>
                onUpdateClip(selectedClip.id, applyTransformPatch(selectedClip, playheadTime, { opacity: val / 100 }))
              }
            />
          </div>
        </div>
      </MobileInspectorShell>
    );
  }

  // STICKER INSPECTOR
  if (selectedClip.trackType === 'sticker' && selectedClip.stickerData && evalTf) {
    const sd = selectedClip.stickerData;
    return (
      <MobileInspectorShell mobileOpen={mobileOpen} onCloseMobile={onCloseMobile}>
        <div className="h-9 lg:h-10 px-3.5 border-b border-[#26262E] flex items-center justify-between shrink-0">
          <h2 className="text-xs font-semibold text-pink-400">Sticker Inspector</h2>
          <div className="flex items-center gap-1">
            <button
              onClick={() => onDeleteClip(selectedClip.id)}
              className="p-1 rounded text-[#8F94A3] hover:text-rose-400 hover:bg-[#26262E] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            {onCloseMobile && (
              <button
                onClick={onCloseMobile}
                className="lg:hidden p-1 rounded text-[#8F94A3] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
          <KeyframeControls
            clip={selectedClip}
            playheadTime={playheadTime}
            onUpdateClip={onUpdateClip}
            onSeek={onSeek}
          />
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[#9CA1B0]">Primary Color</span>
            <input
              type="color"
              value={sd.color}
              onChange={(e) =>
                onUpdateClip(selectedClip.id, {
                  stickerData: { ...sd, color: e.target.value },
                })
              }
              className="w-7 h-7 rounded bg-transparent border border-[#32323E] cursor-pointer"
            />
          </div>

          <SliderRow
            label="Scale"
            value={Math.round(evalTf.scale * 100)}
            min={20}
            max={300}
            unit="%"
            hasKeyframes={hasKfs}
            keyframeActive={isAtKf}
            onToggleKeyframe={handleToggleKf}
            onChange={(val) =>
              onUpdateClip(selectedClip.id, applyTransformPatch(selectedClip, playheadTime, { scale: val / 100 }))
            }
          />
          <SliderRow
            label="Position X"
            value={Math.round(evalTf.x * 100)}
            min={-50}
            max={50}
            unit="%"
            hasKeyframes={hasKfs}
            keyframeActive={isAtKf}
            onToggleKeyframe={handleToggleKf}
            onChange={(val) =>
              onUpdateClip(selectedClip.id, applyTransformPatch(selectedClip, playheadTime, { x: val / 100 }))
            }
          />
          <SliderRow
            label="Position Y"
            value={Math.round(evalTf.y * 100)}
            min={-50}
            max={50}
            unit="%"
            hasKeyframes={hasKfs}
            keyframeActive={isAtKf}
            onToggleKeyframe={handleToggleKf}
            onChange={(val) =>
              onUpdateClip(selectedClip.id, applyTransformPatch(selectedClip, playheadTime, { y: val / 100 }))
            }
          />
          <SliderRow
            label="Rotation"
            value={Math.round(evalTf.rotation)}
            min={-180}
            max={180}
            unit="°"
            hasKeyframes={hasKfs}
            keyframeActive={isAtKf}
            onToggleKeyframe={handleToggleKf}
            onChange={(val) =>
              onUpdateClip(selectedClip.id, applyTransformPatch(selectedClip, playheadTime, { rotation: val }))
            }
          />
          <SliderRow
            label="Opacity"
            value={Math.round(evalTf.opacity * 100)}
            min={0}
            max={100}
            unit="%"
            hasKeyframes={hasKfs}
            keyframeActive={isAtKf}
            onToggleKeyframe={handleToggleKf}
            onChange={(val) =>
              onUpdateClip(selectedClip.id, applyTransformPatch(selectedClip, playheadTime, { opacity: val / 100 }))
            }
          />
        </div>
      </MobileInspectorShell>
    );
  }

  // AUDIO INSPECTOR
  if (selectedClip.trackType === 'audio') {
    return (
      <MobileInspectorShell mobileOpen={mobileOpen} onCloseMobile={onCloseMobile}>
        <div className="h-9 lg:h-10 px-3.5 border-b border-[#26262E] flex items-center justify-between shrink-0">
          <h2 className="text-xs font-semibold text-emerald-400 truncate pr-2">
            Audio · {selectedClip.name}
          </h2>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => onDeleteClip(selectedClip.id)}
              className="p-1 rounded text-[#8F94A3] hover:text-rose-400 hover:bg-[#26262E] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            {onCloseMobile && (
              <button
                onClick={onCloseMobile}
                className="lg:hidden p-1 rounded text-[#8F94A3] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
          <div className="flex items-center justify-between p-2.5 rounded-md bg-[#22222A] border border-[#2F2F39]">
            <span className="text-xs text-[#E2E4E9]">Track Output</span>
            <button
              onClick={() => onUpdateClip(selectedClip.id, { muted: !selectedClip.muted })}
              className={`px-2.5 py-1 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                selectedClip.muted
                  ? 'bg-rose-500/20 text-rose-400'
                  : 'bg-emerald-500/20 text-emerald-400'
              }`}
            >
              {selectedClip.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              {selectedClip.muted ? 'Muted' : 'Active'}
            </button>
          </div>

          <SliderRow
            label="Volume"
            value={Math.round(selectedClip.volume * 100)}
            min={0}
            max={200}
            unit="%"
            onChange={(val) => onUpdateClip(selectedClip.id, { volume: val / 100 })}
          />
          <SliderRow
            label="Fade In"
            value={selectedClip.fadeIn}
            min={0}
            max={3}
            step={0.1}
            unit="s"
            onChange={(val) => onUpdateClip(selectedClip.id, { fadeIn: val })}
          />
          <SliderRow
            label="Fade Out"
            value={selectedClip.fadeOut}
            min={0}
            max={3}
            step={0.1}
            unit="s"
            onChange={(val) => onUpdateClip(selectedClip.id, { fadeOut: val })}
          />
          <SliderRow
            label="Speed"
            value={selectedClip.speed}
            min={0.5}
            max={2.0}
            step={0.1}
            unit="x"
            onChange={(val) => onUpdateClip(selectedClip.id, { speed: val })}
          />

          {/* Voice Effects */}
          <div className="pt-2 border-t border-[#26262E] space-y-2">
            <label className="text-[11px] font-medium text-[#9CA1B0] block">Voice Effects</label>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'none', label: 'Original' },
                  { id: 'deep', label: 'Deep Bass' },
                  { id: 'chipmunk', label: 'Chipmunk' },
                  { id: 'robot', label: 'Robot' },
                  { id: 'echo', label: 'Studio Echo' },
                  { id: 'radio', label: 'Vintage Radio' },
                ] as { id: VoiceEffectId; label: string }[]
              ).map((vf) => (
                <button
                  key={vf.id}
                  onClick={() => onUpdateClip(selectedClip.id, { voiceEffect: vf.id })}
                  className={`py-1.5 px-2 rounded border text-[11px] font-medium cursor-pointer ${
                    (selectedClip.voiceEffect || 'none') === vf.id
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-[#22222A] border-[#2E2E38] text-[#C8CCD6]'
                  }`}
                >
                  {vf.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </MobileInspectorShell>
    );
  }

  // ADJUSTMENT LAYER INSPECTOR
  if (selectedClip.trackType === 'adjustment') {
    const adjLayer = selectedClip.adjustments;
    const updateAdjLayer = (patch: Partial<typeof adjLayer>) => {
      onUpdateClip(selectedClip.id, {
        adjustments: { ...adjLayer, ...patch },
      });
    };
    return (
      <MobileInspectorShell mobileOpen={mobileOpen} onCloseMobile={onCloseMobile}>
        <div className="h-9 lg:h-10 px-3.5 border-b border-[#26262E] flex items-center justify-between shrink-0">
          <h2 className="text-xs font-semibold text-violet-300 inline-flex items-center gap-1.5 truncate pr-2">
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            Adjustment Layer
          </h2>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => onDeleteClip(selectedClip.id)}
              title="Delete Adjustment Layer"
              className="p-1 rounded text-[#8F94A3] hover:text-rose-400 hover:bg-[#26262E] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            {onCloseMobile && (
              <button
                onClick={onCloseMobile}
                className="lg:hidden p-1 rounded text-[#8F94A3] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
          <p className="text-[10px] text-[#9CA1B0]">
            Applies color grading and viral effects across all clips underneath this layer.
          </p>

          <SliderRow
            label="Layer Opacity"
            value={Math.round(selectedClip.opacity * 100)}
            min={0}
            max={100}
            unit="%"
            onChange={(val) => onUpdateClip(selectedClip.id, { opacity: val / 100 })}
          />

          <div className="flex items-center justify-between pt-1 border-t border-[#26262E]">
            <span className="text-[11px] font-semibold text-[#C8CCD6]">Global Color Grading</span>
            <button
              onClick={() =>
                onUpdateClip(selectedClip.id, {
                  filterPreset: 'none',
                  adjustments: { ...DEFAULT_ADJUSTMENTS },
                  effect: 'none',
                })
              }
              className="text-[11px] text-violet-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>

          <SliderRow label="Exposure" value={adjLayer.exposure ?? 0} min={-100} max={100} onChange={(val) => updateAdjLayer({ exposure: val })} />
          <SliderRow label="Brightness" value={adjLayer.brightness} min={-60} max={60} onChange={(val) => updateAdjLayer({ brightness: val })} />
          <SliderRow label="Contrast" value={adjLayer.contrast} min={-60} max={80} onChange={(val) => updateAdjLayer({ contrast: val })} />
          <SliderRow label="Saturation" value={adjLayer.saturation} min={-100} max={100} onChange={(val) => updateAdjLayer({ saturation: val })} />
          <SliderRow label="Shadows" value={adjLayer.shadows} min={-100} max={100} onChange={(val) => updateAdjLayer({ shadows: val })} />
          <SliderRow label="Highlights" value={adjLayer.highlights} min={-100} max={100} onChange={(val) => updateAdjLayer({ highlights: val })} />
          <SliderRow label="Temperature" value={adjLayer.temperature} min={-60} max={60} onChange={(val) => updateAdjLayer({ temperature: val })} />
          <SliderRow label="Sharpen" value={adjLayer.sharpen} min={0} max={100} onChange={(val) => updateAdjLayer({ sharpen: val })} />
          <SliderRow label="Vignette" value={adjLayer.vignette} min={0} max={100} onChange={(val) => updateAdjLayer({ vignette: val })} />

          <div className="pt-2 border-t border-[#26262E] space-y-2">
            <label className="text-[11px] text-[#9CA1B0] block">Global Effect</label>
            <select
              value={selectedClip.effect}
              onChange={(e) =>
                onUpdateClip(selectedClip.id, { effect: e.target.value as VideoEffectId })
              }
              className="w-full bg-[#22222A] border border-[#32323E] rounded px-2.5 py-1.5 text-xs text-white outline-none"
            >
              {EFFECT_PRESETS.map((ef) => (
                <option key={ef.id} value={ef.id}>
                  {ef.name}
                </option>
              ))}
            </select>
            {selectedClip.effect !== 'none' && (
              <SliderRow
                label="Effect Intensity"
                value={selectedClip.effectIntensity ?? 65}
                min={0}
                max={100}
                unit="%"
                onChange={(val) => onUpdateClip(selectedClip.id, { effectIntensity: val })}
              />
            )}
          </div>

          <div className="pt-2 border-t border-[#26262E]">
            <span className="text-[11px] text-[#9CA1B0] block mb-2">Filter Presets</span>
            <div className="grid grid-cols-2 gap-1.5">
              {FILTER_PRESETS.map((fp) => (
                <button
                  key={fp.id}
                  onClick={() =>
                    onUpdateClip(selectedClip.id, {
                      filterPreset: fp.id,
                      adjustments: { ...DEFAULT_ADJUSTMENTS, ...fp.adjustments },
                    })
                  }
                  className={`py-1.5 px-2 rounded border text-[11px] font-medium cursor-pointer ${
                    selectedClip.filterPreset === fp.id
                      ? 'bg-violet-500/20 border-violet-400 text-violet-200'
                      : 'bg-[#22222A] border-[#2E2E38] text-[#C8CCD6]'
                  }`}
                >
                  {fp.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </MobileInspectorShell>
    );
  }

  // VIDEO / OVERLAY INSPECTOR
  const adj = selectedClip.adjustments;
  const updateAdj = (patch: Partial<typeof adj>) => {
    onUpdateClip(selectedClip.id, {
      adjustments: { ...adj, ...patch },
    });
  };
  const chroma = selectedClip.chromaKey || {
    enabled: false,
    color: '#00FF00',
    similarity: 35,
    feather: 15,
  };
  const mask = selectedClip.mask || { shape: 'none', feather: 6, invert: false };

  return (
    <MobileInspectorShell mobileOpen={mobileOpen} onCloseMobile={onCloseMobile}>
      <div className="h-9 lg:h-10 px-3.5 border-b border-[#26262E] flex items-center justify-between shrink-0">
        <h2 className="text-xs font-semibold text-[#00E5D4] truncate pr-2">
          {selectedClip.trackType === 'overlay' ? 'Overlay' : 'Video'} · {selectedClip.name}
        </h2>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => onDeleteClip(selectedClip.id)}
            title="Delete Clip"
            className="p-1 rounded text-[#8F94A3] hover:text-rose-400 hover:bg-[#26262E] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="lg:hidden p-1 rounded text-[#8F94A3] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="grid grid-cols-6 border-b border-[#26262E] bg-[#141418] shrink-0">
        {(['basic', 'mask', 'enhance', 'cutout', 'speed', 'animation'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setVideoTab(tab)}
            className={`py-2 text-[10px] font-medium capitalize border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              videoTab === tab
                ? 'border-[#00E5D4] text-[#00E5D4]'
                : 'border-transparent text-[#8F94A3] hover:text-white'
            }`}
          >
            {t.inspectorTabs[tab] || tab}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {videoTab === 'basic' && evalTf && (
          <>
            <KeyframeControls
              clip={selectedClip}
              playheadTime={playheadTime}
              onUpdateClip={onUpdateClip}
              onSeek={onSeek}
            />

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] font-semibold text-[#C8CCD6]">Transform</span>
              <button
                onClick={() =>
                  onUpdateClip(selectedClip.id, {
                    scale: 1,
                    x: 0,
                    y: 0,
                    rotation: 0,
                    opacity: 1,
                    flipH: false,
                    flipV: false,
                    keyframes: [],
                    mask: { shape: 'none', feather: 6, invert: false },
                  })
                }
                className="text-[11px] text-[#00E5D4] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>

            <SliderRow
              label="Scale"
              value={Math.round(evalTf.scale * 100)}
              min={15}
              max={300}
              unit="%"
              hasKeyframes={hasKfs}
              keyframeActive={isAtKf}
              onToggleKeyframe={handleToggleKf}
              onChange={(val) =>
                onUpdateClip(selectedClip.id, applyTransformPatch(selectedClip, playheadTime, { scale: val / 100 }))
              }
            />
            <SliderRow
              label="Position X"
              value={Math.round(evalTf.x * 100)}
              min={-80}
              max={80}
              unit="%"
              hasKeyframes={hasKfs}
              keyframeActive={isAtKf}
              onToggleKeyframe={handleToggleKf}
              onChange={(val) =>
                onUpdateClip(selectedClip.id, applyTransformPatch(selectedClip, playheadTime, { x: val / 100 }))
              }
            />
            <SliderRow
              label="Position Y"
              value={Math.round(evalTf.y * 100)}
              min={-80}
              max={80}
              unit="%"
              hasKeyframes={hasKfs}
              keyframeActive={isAtKf}
              onToggleKeyframe={handleToggleKf}
              onChange={(val) =>
                onUpdateClip(selectedClip.id, applyTransformPatch(selectedClip, playheadTime, { y: val / 100 }))
              }
            />
            <SliderRow
              label="Rotation"
              value={Math.round(evalTf.rotation)}
              min={-180}
              max={180}
              unit="°"
              hasKeyframes={hasKfs}
              keyframeActive={isAtKf}
              onToggleKeyframe={handleToggleKf}
              onChange={(val) =>
                onUpdateClip(selectedClip.id, applyTransformPatch(selectedClip, playheadTime, { rotation: val }))
              }
            />
            <SliderRow
              label="Opacity"
              value={Math.round(evalTf.opacity * 100)}
              min={0}
              max={100}
              unit="%"
              hasKeyframes={hasKfs}
              keyframeActive={isAtKf}
              onToggleKeyframe={handleToggleKf}
              onChange={(val) =>
                onUpdateClip(selectedClip.id, applyTransformPatch(selectedClip, playheadTime, { opacity: val / 100 }))
              }
            />

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={() => onUpdateClip(selectedClip.id, { flipH: !selectedClip.flipH })}
                className={`py-1.5 rounded border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  selectedClip.flipH
                    ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4]'
                    : 'bg-[#22222A] border-[#32323E] text-[#C8CCD6]'
                }`}
              >
                <FlipHorizontal className="w-3.5 h-3.5" />
                Flip H
              </button>
              <button
                onClick={() => onUpdateClip(selectedClip.id, { flipV: !selectedClip.flipV })}
                className={`py-1.5 rounded border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  selectedClip.flipV
                    ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4]'
                    : 'bg-[#22222A] border-[#32323E] text-[#C8CCD6]'
                }`}
              >
                <FlipVertical className="w-3.5 h-3.5" />
                Flip V
              </button>
            </div>

            {selectedClip.trackType === 'video' && (
              <label className="flex items-center justify-between text-[11px] text-[#B8BCC8] pt-2 border-t border-[#26262E] cursor-pointer">
                <span>Blur Canvas Backdrop</span>
                <input
                  type="checkbox"
                  checked={selectedClip.bgBlurBackdrop ?? true}
                  onChange={(e) =>
                    onUpdateClip(selectedClip.id, { bgBlurBackdrop: e.target.checked })
                  }
                  className="accent-[#00E5D4]"
                />
              </label>
            )}
          </>
        )}

        {videoTab === 'mask' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#C8CCD6]">Mask Shape</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateClip(selectedClip.id, {
                    mask: { shape: 'none', feather: 6, invert: false },
                  })
                }
                className="text-[11px] text-[#00E5D4] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'none', label: 'None' },
                  { id: 'circle', label: 'Circle' },
                  { id: 'rectangle', label: 'Rectangle' },
                  { id: 'filmstrip', label: 'Filmstrip' },
                  { id: 'splitH', label: 'Split H' },
                  { id: 'splitV', label: 'Split V' },
                ] as { id: MaskShape; label: string }[]
              ).map((item) => {
                const isActive = mask.shape === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onUpdateClip(selectedClip.id, {
                        mask: { ...mask, shape: item.id },
                      })
                    }
                    className={`py-2.5 px-1.5 rounded-md border flex flex-col items-center gap-1.5 text-[10px] font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4]'
                        : 'bg-[#22222A] border-[#2E2E38] text-[#C8CCD6] hover:border-[#424250]'
                    }`}
                  >
                    <div className="w-6 h-5 flex items-center justify-center">
                      {item.id === 'none' && (
                        <span className="w-4 h-4 rounded-full border border-dashed border-current opacity-60" />
                      )}
                      {item.id === 'circle' && (
                        <span className="w-4 h-4 rounded-full border-2 border-current" />
                      )}
                      {item.id === 'rectangle' && (
                        <span className="w-5 h-3.5 rounded-[3px] border-2 border-current" />
                      )}
                      {item.id === 'filmstrip' && (
                        <span className="w-5 h-2 rounded-[2px] bg-current/30 border border-current" />
                      )}
                      {item.id === 'splitH' && (
                        <span className="w-5 h-3.5 border-t-2 border-current bg-current/20" />
                      )}
                      {item.id === 'splitV' && (
                        <span className="w-5 h-3.5 border-l-2 border-current bg-current/20" />
                      )}
                    </div>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[#26262E] space-y-3">
              <SliderRow
                label="Feather"
                value={mask.feather}
                min={0}
                max={50}
                unit="px"
                onChange={(val) =>
                  onUpdateClip(selectedClip.id, {
                    mask: { ...mask, feather: val },
                  })
                }
              />

              <label className="flex items-center justify-between p-2.5 rounded-md bg-[#22222A] border border-[#2F2F39] text-xs text-[#E2E4E9] cursor-pointer">
                <span>Invert Mask</span>
                <input
                  type="checkbox"
                  checked={mask.invert}
                  onChange={(e) =>
                    onUpdateClip(selectedClip.id, {
                      mask: { ...mask, invert: e.target.checked },
                    })
                  }
                  className="accent-[#00E5D4] w-4 h-4"
                />
              </label>
            </div>
          </div>
        )}

        {videoTab === 'enhance' && (
          <>
            <button
              onClick={onOpenEnhanceStudio}
              className="w-full py-2 rounded-md bg-[#00E5D4] hover:bg-[#19F2E2] text-[#0A1114] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              Before / After Enhance Studio
            </button>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] font-semibold text-[#C8CCD6]">Color & HD Clarity</span>
              <button
                onClick={() =>
                  onUpdateClip(selectedClip.id, {
                    filterPreset: 'none',
                    adjustments: { ...DEFAULT_ADJUSTMENTS },
                  })
                }
                className="text-[11px] text-[#00E5D4] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>

            <SliderRow
              label="HD Sharpen"
              value={adj.sharpen}
              min={0}
              max={100}
              onChange={(val) => updateAdj({ sharpen: val })}
            />
            <SliderRow
              label="Clarity"
              value={adj.clarity}
              min={0}
              max={100}
              onChange={(val) => updateAdj({ clarity: val })}
            />
            <SliderRow
              label="Skin Smooth"
              value={adj.skinSmooth}
              min={0}
              max={100}
              onChange={(val) => updateAdj({ skinSmooth: val })}
            />
            <SliderRow
              label="Vibrance"
              value={adj.vibrance}
              min={-100}
              max={100}
              onChange={(val) => updateAdj({ vibrance: val })}
            />
            <SliderRow
              label="Highlights"
              value={adj.highlights}
              min={-100}
              max={100}
              onChange={(val) => updateAdj({ highlights: val })}
            />
            <SliderRow
              label="Shadows"
              value={adj.shadows}
              min={-100}
              max={100}
              onChange={(val) => updateAdj({ shadows: val })}
            />
            <SliderRow
              label="Exposure"
              value={adj.exposure ?? 0}
              min={-100}
              max={100}
              onChange={(val) => updateAdj({ exposure: val })}
            />
            <SliderRow
              label="Brightness"
              value={adj.brightness}
              min={-60}
              max={60}
              onChange={(val) => updateAdj({ brightness: val })}
            />
            <SliderRow
              label="Contrast"
              value={adj.contrast}
              min={-60}
              max={80}
              onChange={(val) => updateAdj({ contrast: val })}
            />
            <SliderRow
              label="Saturation"
              value={adj.saturation}
              min={-100}
              max={100}
              onChange={(val) => updateAdj({ saturation: val })}
            />
            <SliderRow
              label="Temperature"
              value={adj.temperature}
              min={-60}
              max={60}
              onChange={(val) => updateAdj({ temperature: val })}
            />
            <SliderRow
              label="Vignette"
              value={adj.vignette}
              min={0}
              max={100}
              onChange={(val) => updateAdj({ vignette: val })}
            />

            <div className="pt-2 border-t border-[#26262E]">
              <span className="text-[11px] text-[#9CA1B0] block mb-2">Filter Presets</span>
              <div className="grid grid-cols-2 gap-1.5">
                {FILTER_PRESETS.map((fp) => (
                  <button
                    key={fp.id}
                    onClick={() =>
                      onUpdateClip(selectedClip.id, {
                        filterPreset: fp.id,
                        adjustments: { ...DEFAULT_ADJUSTMENTS, ...fp.adjustments },
                      })
                    }
                    className={`py-1.5 px-2 rounded border text-[11px] font-medium cursor-pointer ${
                      selectedClip.filterPreset === fp.id
                        ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4]'
                        : 'bg-[#22222A] border-[#2E2E38] text-[#C8CCD6]'
                    }`}
                  >
                    {fp.name}
                  </button>
                ))}
              </div>
            </div>
            {onAddAdjustmentLayer && (
              <button
                type="button"
                onClick={onAddAdjustmentLayer}
                className="w-full py-2 rounded-md bg-[#2D1B4E]/80 hover:bg-[#3A2264] border border-violet-400/50 text-violet-100 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-violet-300" />
                + Add Adjustment Layer
              </button>
            )}
          </>
        )}

        {videoTab === 'cutout' && (() => {
          const bgRem = selectedClip.bgRemover || {
            enabled: false,
            sensitivity: 46,
            feather: 22,
            replaceMode: 'transparent' as const,
            replaceColor: '#09090B',
          };
          const objRem = selectedClip.objectRemover;
          return (
            <div className="space-y-4">
              {/* 1. Auto Background Remover */}
              <div className="p-3 rounded-lg bg-[#22222B] border border-[#2F2F3B] space-y-2.5">
                <label className="flex items-center justify-between text-xs font-semibold text-white cursor-pointer">
                  <span className="inline-flex items-center gap-1.5">
                    <UserX className="w-3.5 h-3.5 text-[#00E5D4]" />
                    Auto Background Remover
                  </span>
                  <input
                    type="checkbox"
                    checked={bgRem.enabled}
                    onChange={(e) =>
                      onUpdateClip(selectedClip.id, {
                        bgRemover: { ...bgRem, enabled: e.target.checked },
                      })
                    }
                    className="accent-[#00E5D4]"
                  />
                </label>

                <div className="grid grid-cols-3 gap-1">
                  {(['transparent', 'color', 'blur'] as const).map((rm) => (
                    <button
                      key={rm}
                      onClick={() =>
                        onUpdateClip(selectedClip.id, {
                          bgRemover: { ...bgRem, enabled: true, replaceMode: rm },
                        })
                      }
                      className={`py-1 rounded border text-[10px] capitalize cursor-pointer ${
                        bgRem.replaceMode === rm && bgRem.enabled
                          ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4] font-semibold'
                          : 'bg-[#1A1A22] border-[#2E2E3A] text-[#C8CCD6]'
                      }`}
                    >
                      {rm === 'transparent' ? 'Cutout' : rm === 'color' ? 'Color BG' : 'Blur BG'}
                    </button>
                  ))}
                </div>

                {bgRem.replaceMode === 'color' && (
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#9CA1B0]">Replacement BG Color</span>
                    <input
                      type="color"
                      value={bgRem.replaceColor}
                      onChange={(e) =>
                        onUpdateClip(selectedClip.id, {
                          bgRemover: { ...bgRem, enabled: true, replaceColor: e.target.value },
                        })
                      }
                      className="w-6 h-6 rounded bg-transparent border border-[#32323E] cursor-pointer"
                    />
                  </div>
                )}

                <SliderRow
                  label="Cut Sensitivity"
                  value={bgRem.sensitivity}
                  min={10}
                  max={100}
                  unit="%"
                  onChange={(val) =>
                    onUpdateClip(selectedClip.id, {
                      bgRemover: { ...bgRem, enabled: true, sensitivity: val },
                    })
                  }
                />

                <SliderRow
                  label="Edge Softness"
                  value={bgRem.feather}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(val) =>
                    onUpdateClip(selectedClip.id, {
                      bgRemover: { ...bgRem, enabled: true, feather: val },
                    })
                  }
                />
              </div>

              {/* 2. Chroma Key / Green Screen */}
              <div className="p-3 rounded-lg bg-[#22222B] border border-[#2F2F3B] space-y-3">
                <label className="flex items-center justify-between text-xs font-semibold text-white cursor-pointer">
                  <span>Chroma Key (Green Screen)</span>
                  <input
                    type="checkbox"
                    checked={chroma.enabled}
                    onChange={(e) =>
                      onUpdateClip(selectedClip.id, {
                        chromaKey: { ...chroma, enabled: e.target.checked },
                      })
                    }
                    className="accent-[#00E5D4]"
                  />
                </label>

                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-[#9CA1B0]">Key Color</span>
                  <div className="flex items-center gap-1.5">
                    {['#00FF00', '#0047FF', '#FFFFFF'].map((c) => (
                      <button
                        key={c}
                        onClick={() =>
                          onUpdateClip(selectedClip.id, {
                            chromaKey: { ...chroma, enabled: true, color: c },
                          })
                        }
                        style={{ backgroundColor: c }}
                        className="w-5 h-5 rounded border border-white/25 cursor-pointer"
                      />
                    ))}
                    <input
                      type="color"
                      value={chroma.color}
                      onChange={(e) =>
                        onUpdateClip(selectedClip.id, {
                          chromaKey: { ...chroma, enabled: true, color: e.target.value },
                        })
                      }
                      className="w-6 h-6 rounded bg-transparent border border-[#32323E] cursor-pointer"
                    />
                  </div>
                </div>

                <SliderRow
                  label="Intensity (Tolerance)"
                  value={chroma.similarity}
                  min={5}
                  max={100}
                  unit="%"
                  onChange={(val) =>
                    onUpdateClip(selectedClip.id, {
                      chromaKey: { ...chroma, enabled: true, similarity: val },
                    })
                  }
                />

                <SliderRow
                  label="Shadow / Edge Feather"
                  value={chroma.feather}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(val) =>
                    onUpdateClip(selectedClip.id, {
                      chromaKey: { ...chroma, enabled: true, feather: val },
                    })
                  }
                />
              </div>

              {/* 3. Magic Brush / Object Remover */}
              <div className="p-3 rounded-lg bg-[#22222B] border border-[#2F2F3B] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                    <Eraser className="w-3.5 h-3.5 text-[#00E5D4]" />
                    Magic Brush / Object Remover
                  </span>
                  {objRem?.enabled && objRem.strokes.length > 0 && (
                    <button
                      onClick={() => onUpdateClip(selectedClip.id, { objectRemover: undefined })}
                      className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-[#9CA1B0]">
                  Paint over watermarks or unwanted objects to erase or smart smooth-fill them.
                </p>
                <button
                  onClick={onOpenMagicBrush}
                  className="w-full py-2 rounded-md bg-[#2A2A37] hover:border-[#00E5D4] border border-[#3A3A4A] text-white text-xs font-bold cursor-pointer"
                >
                  {objRem?.enabled ? 'Edit Magic Brush Strokes' : 'Open Magic Brush Remover'}
                </button>
              </div>

              {/* Dress & Outfit Changer */}
              <div className="p-3 rounded-lg bg-[#22222B] border border-[#2F2F3B] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                    <Shirt className="w-3.5 h-3.5 text-[#00E5D4]" />
                    Dress & Outfit Studio
                  </span>
                  {selectedClip.dressSwap?.enabled && (
                    <button
                      onClick={() => onUpdateClip(selectedClip.id, { dressSwap: undefined })}
                      className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <button
                  onClick={onOpenDressStudio}
                  className="w-full py-2 rounded-md bg-[#00E5D4] hover:bg-[#19F2E2] text-[#0A1114] text-xs font-bold cursor-pointer"
                >
                  Edit Dress / Outfit
                </button>
              </div>
            </div>
          );
        })()}

        {videoTab === 'speed' && (() => {
          const activeCurve = selectedClip.speedCurve || 'linear';
          const curvePts = resolveSpeedCurvePoints(selectedClip);
          const mbEnabled = Boolean(selectedClip.motionBlur);
          const mbAmount = selectedClip.motionBlurAmount ?? 55;
          const slowMoSmooth = Boolean(selectedClip.smoothSlowMo);

          return (
            <>
              {/* Normal vs Curve toggle */}
              <div className="grid grid-cols-2 gap-1 p-0.5 rounded-md bg-[#131317] border border-[#282834]">
                <button
                  type="button"
                  onClick={() => setSpeedMode('normal')}
                  className={`py-1.5 text-[11px] font-semibold rounded cursor-pointer transition-colors ${
                    speedMode === 'normal'
                      ? 'bg-[#00E5D4] text-[#0A1114]'
                      : 'text-[#9CA1B0] hover:text-white'
                  }`}
                >
                  Normal (0.1–10x)
                </button>
                <button
                  type="button"
                  onClick={() => setSpeedMode('curve')}
                  className={`py-1.5 text-[11px] font-semibold rounded cursor-pointer transition-colors ${
                    speedMode === 'curve'
                      ? 'bg-[#00E5D4] text-[#0A1114]'
                      : 'text-[#9CA1B0] hover:text-white'
                  }`}
                >
                  Speed Curve
                </button>
              </div>

              {speedMode === 'normal' ? (
                <>
                  <div className="space-y-2">
                    <label className="text-[11px] font-medium text-[#9CA1B0] block">Playback Speed</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[0.25, 0.5, 1, 2, 5, 10].map((spd) => (
                        <button
                          key={spd}
                          onClick={() =>
                            onUpdateClip(selectedClip.id, { speed: spd, speedCurve: 'linear' })
                          }
                          className={`py-1.5 rounded border text-xs font-mono tabular-nums cursor-pointer ${
                            selectedClip.speed === spd && activeCurve === 'linear'
                              ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4]'
                              : 'bg-[#22222A] border-[#2E2E38] text-[#C8CCD6]'
                          }`}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>
                  </div>

                  <SliderRow
                    label="Speed Multiplier"
                    value={selectedClip.speed}
                    min={0.1}
                    max={10}
                    step={0.1}
                    unit="x"
                    onChange={(val) =>
                      onUpdateClip(selectedClip.id, { speed: val, speedCurve: 'linear' })
                    }
                  />
                </>
              ) : (
                <div className="space-y-2.5">
                  <SpeedCurveEditor
                    points={curvePts}
                    onChangePoints={(nextPts) =>
                      onUpdateClip(selectedClip.id, {
                        speedCurve: 'custom',
                        customSpeedCurve: nextPts,
                      })
                    }
                  />

                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'custom', label: 'Custom', speed: selectedClip.speed || 1 },
                        { id: 'montage', label: 'Montage', speed: 1.25 },
                        { id: 'hero', label: 'Hero', speed: 1 },
                        { id: 'bullet', label: 'Bullet', speed: 0.9 },
                        { id: 'jumpCut', label: 'Jump Cut', speed: 1.4 },
                        { id: 'linear', label: 'Reset', speed: 1 },
                      ] as { id: SpeedCurvePreset; label: string; speed: number }[]
                    ).map((sc) => (
                      <button
                        key={sc.id}
                        onClick={() => {
                          if (sc.id === 'custom') {
                            onUpdateClip(selectedClip.id, {
                              speedCurve: 'custom',
                              customSpeedCurve:
                                selectedClip.customSpeedCurve || getSpeedCurvePoints('custom'),
                            });
                          } else {
                            onUpdateClip(selectedClip.id, {
                              speedCurve: sc.id,
                              speed: sc.speed,
                              customSpeedCurve:
                                sc.id === 'linear' ? undefined : getSpeedCurvePoints(sc.id),
                            });
                          }
                        }}
                        className={`py-1.5 px-1.5 rounded border text-[10px] font-medium cursor-pointer ${
                          activeCurve === sc.id
                            ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4]'
                            : 'bg-[#22222A] border-[#2E2E38] text-[#C8CCD6]'
                        }`}
                      >
                        {sc.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Smooth Slow-Mo (Optical Flow) */}
              <div className="p-2.5 rounded-lg bg-[#202028] border border-[#2D2D38]">
                <label className="flex items-center justify-between cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-white">Smooth Slow-Mo</div>
                    <div className="text-[10px] text-[#858A99]">Optical Flow frame blending</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={slowMoSmooth}
                    onChange={(e) =>
                      onUpdateClip(selectedClip.id, { smoothSlowMo: e.target.checked })
                    }
                    className="accent-[#00E5D4] w-4 h-4"
                  />
                </label>
              </div>

              {/* Optical Motion Blur */}
              <div className="p-2.5 rounded-lg bg-[#202028] border border-[#2D2D38] space-y-2.5">
                <label className="flex items-center justify-between cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-white">Motion Blur</div>
                    <div className="text-[10px] text-[#858A99]">Smooth optical shutter drag</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={mbEnabled}
                    onChange={(e) =>
                      onUpdateClip(selectedClip.id, {
                        motionBlur: e.target.checked,
                        motionBlurAmount: selectedClip.motionBlurAmount ?? 55,
                      })
                    }
                    className="accent-[#00E5D4] w-4 h-4"
                  />
                </label>

                {mbEnabled && (
                  <SliderRow
                    label="Blur Strength"
                    value={mbAmount}
                    min={10}
                    max={100}
                    unit="%"
                    onChange={(val) => onUpdateClip(selectedClip.id, { motionBlurAmount: val })}
                  />
                )}
              </div>

              <SliderRow
                label="Clip Volume"
                value={Math.round(selectedClip.volume * 100)}
                min={0}
                max={200}
                unit="%"
                onChange={(val) => onUpdateClip(selectedClip.id, { volume: val / 100 })}
              />

              <SliderRow
                label="Fade In"
                value={selectedClip.fadeIn}
                min={0}
                max={2.5}
                step={0.1}
                unit="s"
                onChange={(val) => onUpdateClip(selectedClip.id, { fadeIn: val })}
              />

              <SliderRow
                label="Fade Out"
                value={selectedClip.fadeOut}
                min={0}
                max={2.5}
                step={0.1}
                unit="s"
                onChange={(val) => onUpdateClip(selectedClip.id, { fadeOut: val })}
              />
            </>
          );
        })()}

        {videoTab === 'animation' && (
          <>
            <div className="space-y-2">
              <label className="text-[11px] font-medium text-[#9CA1B0] block">Motion Animation</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'none', label: 'None' },
                    { id: 'fadeIn', label: 'Fade In' },
                    { id: 'zoomIn', label: 'Zoom In' },
                    { id: 'zoomOut', label: 'Zoom Out' },
                    { id: 'slideUp', label: 'Slide Up' },
                    { id: 'slideLeft', label: 'Slide Left' },
                    { id: 'kenBurns', label: 'Ken Burns' },
                    { id: 'spinIn', label: 'Spin In' },
                    { id: 'shakeIn', label: 'Shake In' },
                  ] as { id: AnimationType; label: string }[]
                ).map((an) => (
                  <button
                    key={an.id}
                    onClick={() => onUpdateClip(selectedClip.id, { animation: an.id })}
                    className={`py-2 px-2 rounded border text-xs font-medium cursor-pointer ${
                      selectedClip.animation === an.id
                        ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4]'
                        : 'bg-[#22222A] border-[#2E2E38] text-[#C8CCD6]'
                    }`}
                  >
                    {an.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[#26262E] space-y-2">
              <label className="text-[11px] font-medium text-[#9CA1B0] block">
                Keyframe Easing Curve
              </label>
              <EasingCurvePicker
                value={
                  findKeyframeNearTime(selectedClip, localTime)?.easing ||
                  selectedClip.keyframes?.[selectedClip.keyframes.length - 1]?.easing ||
                  'easeInOut'
                }
                onSelect={(easing) => {
                  const kfs = selectedClip.keyframes || [];
                  if (kfs.length === 0) {
                    const res = toggleKeyframeAtTime(selectedClip, localTime);
                    onUpdateClip(selectedClip.id, {
                      keyframes: res.keyframes.map((kf) => ({ ...kf, easing })),
                    });
                    return;
                  }
                  const near = findKeyframeNearTime(selectedClip, localTime);
                  onUpdateClip(selectedClip.id, {
                    keyframes: near
                      ? kfs.map((kf) => (kf.id === near.id ? { ...kf, easing } : kf))
                      : kfs.map((kf) => ({ ...kf, easing })),
                  });
                }}
              />
            </div>

            {selectedClip.effect !== 'none' && (
              <div className="pt-3 border-t border-[#26262E] space-y-2">
                <SliderRow
                  label={`Effect Intensity (${selectedClip.effect})`}
                  value={selectedClip.effectIntensity ?? 65}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(val) => onUpdateClip(selectedClip.id, { effectIntensity: val })}
                />
              </div>
            )}

            {selectedClip.trackType === 'video' && (
              <div className="pt-3 border-t border-[#26262E] space-y-2">
                <label className="text-[11px] font-medium text-[#9CA1B0] block">
                  Incoming Transition
                </label>
                <select
                  value={selectedClip.transitionIn?.type || 'none'}
                  onChange={(e) => {
                    const type = e.target.value as TransitionType;
                    const preset = TRANSITION_PRESETS.find((p) => p.id === type);
                    onUpdateClip(selectedClip.id, {
                      transitionIn: {
                        type,
                        duration: preset?.defaultDuration || 0.6,
                      },
                    });
                  }}
                  className="w-full bg-[#22222A] border border-[#32323E] rounded px-2.5 py-1.5 text-xs text-white outline-none"
                >
                  {TRANSITION_PRESETS.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.name}
                    </option>
                  ))}
                </select>
                {selectedClip.transitionIn && selectedClip.transitionIn.type !== 'none' && (
                  <SliderRow
                    label="Transition Duration"
                    value={selectedClip.transitionIn.duration}
                    min={0.2}
                    max={2.0}
                    step={0.1}
                    unit="s"
                    onChange={(val) =>
                      onUpdateClip(selectedClip.id, {
                        transitionIn: { ...selectedClip.transitionIn!, duration: val },
                      })
                    }
                  />
                )}
              </div>
            )}
          </>
        )}
      </div>
    </MobileInspectorShell>
  );
};
