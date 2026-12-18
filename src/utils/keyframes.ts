import { ClipKeyframe, KeyframeEasing, SpeedCurvePreset, TimelineClip } from '../types/editor';

export interface EvaluatedTransform {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
}

export const KEYFRAME_SNAP_THRESHOLD = 0.08;

function applyEasing(t: number, easing: KeyframeEasing = 'easeInOut'): number {
  const clamped = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'easeIn':
      return clamped * clamped;
    case 'easeOut':
      return 1 - (1 - clamped) * (1 - clamped);
    case 'easeInOut':
      return clamped < 0.5
        ? 2 * clamped * clamped
        : 1 - Math.pow(-2 * clamped + 2, 2) / 2;
    case 'linear':
    default:
      return clamped;
  }
}

export function sortKeyframes(keyframes: ClipKeyframe[]): ClipKeyframe[] {
  return [...keyframes].sort((a, b) => a.time - b.time);
}

export function evaluateClipKeyframes(
  clip: TimelineClip,
  localTime: number
): EvaluatedTransform {
  const kfs = clip.keyframes;
  if (!kfs || kfs.length === 0) {
    return {
      x: clip.x,
      y: clip.y,
      scale: clip.scale,
      rotation: clip.rotation,
      opacity: clip.opacity,
    };
  }

  const sorted = sortKeyframes(kfs);
  const t = Math.max(0, Math.min(clip.duration, localTime));

  if (sorted.length === 1 || t <= sorted[0].time) {
    const first = sorted[0];
    return {
      x: first.x,
      y: first.y,
      scale: first.scale,
      rotation: first.rotation,
      opacity: first.opacity,
    };
  }

  const last = sorted[sorted.length - 1];
  if (t >= last.time) {
    return {
      x: last.x,
      y: last.y,
      scale: last.scale,
      rotation: last.rotation,
      opacity: last.opacity,
    };
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (t >= a.time && t <= b.time) {
      const span = Math.max(0.0001, b.time - a.time);
      const rawProgress = (t - a.time) / span;
      const p = applyEasing(rawProgress, b.easing || a.easing || 'easeInOut');
      return {
        x: a.x + (b.x - a.x) * p,
        y: a.y + (b.y - a.y) * p,
        scale: a.scale + (b.scale - a.scale) * p,
        rotation: a.rotation + (b.rotation - a.rotation) * p,
        opacity: a.opacity + (b.opacity - a.opacity) * p,
      };
    }
  }

  return {
    x: clip.x,
    y: clip.y,
    scale: clip.scale,
    rotation: clip.rotation,
    opacity: clip.opacity,
  };
}

export function getLocalTimeForClip(clip: TimelineClip, playheadTime: number): number {
  return Math.max(0, Math.min(clip.duration, Number((playheadTime - clip.startTime).toFixed(3))));
}

export function findKeyframeNearTime(
  clip: TimelineClip,
  localTime: number,
  threshold = KEYFRAME_SNAP_THRESHOLD
): ClipKeyframe | undefined {
  if (!clip.keyframes || clip.keyframes.length === 0) return undefined;
  return clip.keyframes.find((kf) => Math.abs(kf.time - localTime) <= threshold);
}

export function upsertKeyframeAtTime(
  clip: TimelineClip,
  localTime: number,
  patch: Partial<Pick<ClipKeyframe, 'x' | 'y' | 'scale' | 'rotation' | 'opacity' | 'easing'>> = {}
): ClipKeyframe[] {
  const clampedTime = Math.max(0, Math.min(clip.duration, Number(localTime.toFixed(3))));
  const existing = clip.keyframes || [];
  const near = existing.find((kf) => Math.abs(kf.time - clampedTime) <= KEYFRAME_SNAP_THRESHOLD);

  if (near) {
    return sortKeyframes(
      existing.map((kf) => (kf.id === near.id ? { ...kf, ...patch } : kf))
    );
  }

  const base = evaluateClipKeyframes(clip, clampedTime);
  const newKf: ClipKeyframe = {
    id: `kf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    time: clampedTime,
    x: patch.x ?? base.x,
    y: patch.y ?? base.y,
    scale: patch.scale ?? base.scale,
    rotation: patch.rotation ?? base.rotation,
    opacity: patch.opacity ?? base.opacity,
    easing: patch.easing ?? 'easeInOut',
  };
  return sortKeyframes([...existing, newKf]);
}

export function toggleKeyframeAtTime(
  clip: TimelineClip,
  localTime: number
): { keyframes: ClipKeyframe[]; added: boolean } {
  const clampedTime = Math.max(0, Math.min(clip.duration, Number(localTime.toFixed(3))));
  const existing = clip.keyframes || [];
  const near = existing.find((kf) => Math.abs(kf.time - clampedTime) <= KEYFRAME_SNAP_THRESHOLD);

  if (near) {
    return {
      keyframes: existing.filter((kf) => kf.id !== near.id),
      added: false,
    };
  }

  return {
    keyframes: upsertKeyframeAtTime(clip, clampedTime),
    added: true,
  };
}

export function applyTransformPatch(
  clip: TimelineClip,
  playheadTime: number,
  patch: Partial<EvaluatedTransform>
): Partial<TimelineClip> {
  const hasKeyframes = Boolean(clip.keyframes && clip.keyframes.length > 0);
  if (!hasKeyframes) {
    return patch;
  }
  const localTime = getLocalTimeForClip(clip, playheadTime);
  const nextKfs = upsertKeyframeAtTime(clip, localTime, patch);
  return {
    keyframes: nextKfs,
  };
}

export interface SpeedCurveControlPoint {
  t: number; // 0..1 normalized timeline time
  s: number; // speed multiplier (0.25..3.0)
}

export function getSpeedCurvePoints(preset: SpeedCurvePreset = 'linear'): SpeedCurveControlPoint[] {
  switch (preset) {
    case 'hero':
      return [
        { t: 0, s: 1.8 },
        { t: 0.25, s: 0.45 },
        { t: 0.7, s: 0.45 },
        { t: 1, s: 1.8 },
      ];
    case 'montage':
      return [
        { t: 0, s: 0.65 },
        { t: 0.3, s: 2.2 },
        { t: 0.7, s: 2.0 },
        { t: 1, s: 0.75 },
      ];
    case 'bullet':
      return [
        { t: 0, s: 2.4 },
        { t: 0.22, s: 0.35 },
        { t: 0.78, s: 0.35 },
        { t: 1, s: 2.3 },
      ];
    case 'jumpCut':
      return [
        { t: 0, s: 2.4 },
        { t: 0.35, s: 0.6 },
        { t: 0.65, s: 2.4 },
        { t: 1, s: 0.8 },
      ];
    case 'linear':
    default:
      return [
        { t: 0, s: 1 },
        { t: 1, s: 1 },
      ];
  }
}

export function getInstantSpeedAtTime(clip: TimelineClip, localTime: number): number {
  const preset = clip.speedCurve || 'linear';
  if (preset === 'linear') return clip.speed;
  const pts = getSpeedCurvePoints(preset);
  const tNorm = Math.max(0, Math.min(1, localTime / Math.max(0.05, clip.duration)));
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (tNorm >= a.t && tNorm <= b.t) {
      const f = (tNorm - a.t) / Math.max(0.0001, b.t - a.t);
      const curveVal = a.s + (b.s - a.s) * f;
      return Math.max(0.25, Math.min(4, curveVal * (clip.speed / Math.max(0.25, avgCurveSpeed(pts)))));
    }
  }
  return clip.speed;
}

function avgCurveSpeed(pts: SpeedCurveControlPoint[]): number {
  let area = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    area += ((pts[i].s + pts[i + 1].s) * 0.5) * (pts[i + 1].t - pts[i].t);
  }
  return area || 1;
}

export function evaluateSpeedCurveMediaTime(clip: TimelineClip, localTime: number): number {
  const preset = clip.speedCurve || 'linear';
  if (preset === 'linear') {
    return clip.trimStart + localTime * clip.speed;
  }
  const pts = getSpeedCurvePoints(preset);
  const dur = Math.max(0.05, clip.duration);
  const tTarget = Math.max(0, Math.min(1, localTime / dur));
  const avg = avgCurveSpeed(pts);
  let integral = 0;

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (tTarget <= a.t) break;
    const segEnd = Math.min(tTarget, b.t);
    const dt = segEnd - a.t;
    const frac = dt / Math.max(0.0001, b.t - a.t);
    const sEnd = a.s + (b.s - a.s) * frac;
    integral += ((a.s + sEnd) * 0.5) * dt;
  }

  return clip.trimStart + (integral / avg) * dur * clip.speed;
}

