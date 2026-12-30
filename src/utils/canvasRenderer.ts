import {
  ColorAdjustments,
  MediaItem,
  StickerData,
  TextData,
  TimelineClip,
  TrackType,
} from '../types/editor';
import { needsPixelPipeline, processPixelPipeline } from './imageEnhance';
import { evaluateClipKeyframes, getInstantSpeedAtTime } from './keyframes';

export interface MediaCacheEntry {
  type: 'image' | 'video';
  element: HTMLImageElement | HTMLVideoElement;
  loaded: boolean;
}

// Reusable offscreen buffer for pixel-level Enhance / Chroma Key / Dress Swap
let offscreenCanvas: HTMLCanvasElement | null = null;
function getOffscreen(w: number, h: number): HTMLCanvasElement {
  if (!offscreenCanvas) {
    offscreenCanvas = document.createElement('canvas');
  }
  if (offscreenCanvas.width !== w || offscreenCanvas.height !== h) {
    offscreenCanvas.width = w;
    offscreenCanvas.height = h;
  }
  return offscreenCanvas;
}

let maskCanvas: HTMLCanvasElement | null = null;
let maskShapeCanvas: HTMLCanvasElement | null = null;
function getMaskCanvases(w: number, h: number): { comp: HTMLCanvasElement; shape: HTMLCanvasElement } {
  if (!maskCanvas) maskCanvas = document.createElement('canvas');
  if (!maskShapeCanvas) maskShapeCanvas = document.createElement('canvas');
  if (maskCanvas.width !== w || maskCanvas.height !== h) {
    maskCanvas.width = w;
    maskCanvas.height = h;
  }
  if (maskShapeCanvas.width !== w || maskShapeCanvas.height !== h) {
    maskShapeCanvas.width = w;
    maskShapeCanvas.height = h;
  }
  return { comp: maskCanvas, shape: maskShapeCanvas };
}

let adjCanvas: HTMLCanvasElement | null = null;
function getAdjCanvas(w: number, h: number): HTMLCanvasElement {
  if (!adjCanvas) {
    adjCanvas = document.createElement('canvas');
  }
  if (adjCanvas.width !== w || adjCanvas.height !== h) {
    adjCanvas.width = w;
    adjCanvas.height = h;
  }
  return adjCanvas;
}

export function releaseRendererBuffers() {
  if (offscreenCanvas) {
    offscreenCanvas.width = 0;
    offscreenCanvas.height = 0;
    offscreenCanvas = null;
  }
  if (maskCanvas) {
    maskCanvas.width = 0;
    maskCanvas.height = 0;
    maskCanvas = null;
  }
  if (maskShapeCanvas) {
    maskShapeCanvas.width = 0;
    maskShapeCanvas.height = 0;
    maskShapeCanvas = null;
  }
  if (adjCanvas) {
    adjCanvas.width = 0;
    adjCanvas.height = 0;
    adjCanvas = null;
  }
}

function buildCssFilter(adj: ColorAdjustments, extraBlur = 0): string {
  const expMul = Math.pow(2, (adj.exposure || 0) / 85);
  const b = Math.max(0.05, (1 + adj.brightness / 100) * expMul);
  const c = 1 + adj.contrast / 100;
  const s = Math.max(0, 1 + adj.saturation / 100);
  const sepia = adj.temperature > 0 ? (adj.temperature / 100) * 0.45 : 0;
  const hue = adj.temperature < 0 ? (adj.temperature / 100) * 28 : 0;
  const blur = Math.max(0, adj.blur + extraBlur);

  const parts = [
    `brightness(${b.toFixed(2)})`,
    `contrast(${c.toFixed(2)})`,
    `saturate(${s.toFixed(2)})`,
  ];
  if (sepia > 0.01) parts.push(`sepia(${sepia.toFixed(2)})`);
  if (Math.abs(hue) > 0.5) parts.push(`hue-rotate(${hue.toFixed(1)}deg)`);
  if (blur > 0.1) parts.push(`blur(${blur.toFixed(1)}px)`);
  return parts.join(' ');
}

function computeClipAnimationTransform(
  clip: TimelineClip,
  localTime: number
): { scaleMul: number; offsetX: number; offsetY: number; alphaMul: number; rotOffset: number } {
  let scaleMul = 1;
  let offsetX = 0;
  let offsetY = 0;
  let alphaMul = 1;
  let rotOffset = 0;

  if (clip.fadeIn > 0 && localTime < clip.fadeIn) {
    alphaMul *= Math.max(0, localTime / clip.fadeIn);
  }
  const rem = clip.duration - localTime;
  if (clip.fadeOut > 0 && rem < clip.fadeOut) {
    alphaMul *= Math.max(0, rem / clip.fadeOut);
  }

  const prog = Math.min(1, Math.max(0, localTime / Math.min(0.65, clip.duration * 0.5)));
  const easeOut = 1 - Math.pow(1 - prog, 3);

  switch (clip.animation) {
    case 'fadeIn':
      alphaMul *= easeOut;
      break;
    case 'zoomIn':
      scaleMul *= 0.82 + 0.18 * easeOut;
      alphaMul *= easeOut;
      break;
    case 'zoomOut':
      scaleMul *= 1.18 - 0.18 * (localTime / Math.max(0.1, clip.duration));
      break;
    case 'slideUp':
      offsetY += (1 - easeOut) * 0.18;
      alphaMul *= easeOut;
      break;
    case 'slideLeft':
      offsetX += (1 - easeOut) * 0.22;
      alphaMul *= easeOut;
      break;
    case 'kenBurns': {
      const fullProg = Math.min(1, localTime / Math.max(0.1, clip.duration));
      scaleMul *= 1.0 + 0.12 * fullProg;
      offsetX += -0.02 * fullProg;
      break;
    }
    case 'spinIn':
      rotOffset = (1 - easeOut) * -180;
      scaleMul *= 0.5 + 0.5 * easeOut;
      alphaMul *= easeOut;
      break;
    case 'shakeIn':
      if (localTime < 0.5) {
        offsetX += Math.sin(localTime * 48) * 0.02 * (1 - localTime * 2);
        offsetY += Math.cos(localTime * 36) * 0.015 * (1 - localTime * 2);
      }
      break;
    default:
      break;
  }

  const fxAmt = Math.max(0, Math.min(1, (clip.effectIntensity ?? 65) / 100));
  if (clip.effect === 'shake') {
    offsetX += Math.sin(localTime * 22) * 0.018 * fxAmt;
    offsetY += Math.cos(localTime * 19) * 0.015 * fxAmt;
  } else if (clip.effect === 'actionShake') {
    const beat = Math.pow(Math.abs(Math.sin(localTime * 6.5)), 4);
    scaleMul *= 1 + beat * 0.14 * fxAmt;
    offsetX += Math.sin(localTime * 32) * 0.024 * fxAmt * (0.3 + beat);
    offsetY += Math.cos(localTime * 27) * 0.018 * fxAmt * (0.3 + beat);
  }

  return { scaleMul, offsetX, offsetY, alphaMul, rotOffset };
}

function traceMaskShape(
  ctx: CanvasRenderingContext2D,
  drawW: number,
  drawH: number,
  shape: string
) {
  ctx.beginPath();
  if (shape === 'circle') {
    const r = Math.min(drawW, drawH) * 0.42;
    ctx.arc(0, 0, r, 0, Math.PI * 2);
  } else if (shape === 'rectangle') {
    const rw = drawW * 0.78;
    const rh = drawH * 0.78;
    ctx.roundRect(-rw / 2, -rh / 2, rw, rh, 24);
  } else if (shape === 'filmstrip') {
    const fw = drawW * 0.96;
    const fh = drawH * 0.42;
    ctx.roundRect(-fw / 2, -fh / 2, fw, fh, 10);
  } else if (shape === 'splitH') {
    ctx.rect(-drawW / 2, -drawH / 2, drawW, drawH / 2);
  } else if (shape === 'splitV') {
    ctx.rect(-drawW / 2, -drawH / 2, drawW / 2, drawH);
  }
}

function applyClipMask(
  ctx: CanvasRenderingContext2D,
  drawW: number,
  drawH: number,
  clip: TimelineClip
) {
  const m = clip.mask;
  if (!m || m.shape === 'none') return;

  traceMaskShape(ctx, drawW, drawH, m.shape);
  if (m.invert) {
    ctx.rect(drawW / 2, -drawH / 2, -drawW, drawH);
  }
  ctx.clip('evenodd');
}

function buildFeatheredMaskedSource(
  drawable: CanvasImageSource,
  drawW: number,
  drawH: number,
  clip: TimelineClip,
  fastMode = false
): CanvasImageSource {
  const m = clip.mask;
  if (!m || m.shape === 'none' || m.feather <= 1) return drawable;

  const maxDim = fastMode ? 320 : 620;
  const s = Math.min(1, maxDim / Math.max(drawW, drawH));
  const w = Math.max(24, Math.round(drawW * s));
  const h = Math.max(24, Math.round(drawH * s));
  const { comp, shape } = getMaskCanvases(w, h);
  const sctx = shape.getContext('2d');
  const cctx = comp.getContext('2d');
  if (!sctx || !cctx) return drawable;

  // 1. Render blurred alpha mask shape
  sctx.clearRect(0, 0, w, h);
  sctx.save();
  const featherPx = Math.max(1, m.feather * s * 1.15);
  sctx.filter = `blur(${featherPx.toFixed(1)}px)`;
  sctx.fillStyle = '#FFFFFF';
  sctx.translate(w / 2, h / 2);
  traceMaskShape(sctx, w, h, m.shape);
  sctx.fill();
  sctx.restore();

  // 2. Composite drawable inside (or outside if inverted) blurred mask
  cctx.clearRect(0, 0, w, h);
  cctx.save();
  cctx.drawImage(drawable, 0, 0, w, h);
  cctx.globalCompositeOperation = m.invert ? 'destination-out' : 'destination-in';
  cctx.drawImage(shape, 0, 0, w, h);
  cctx.restore();

  return comp;
}

function drawMediaFit(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLVideoElement,
  canvasW: number,
  canvasH: number,
  clip: TimelineClip,
  localTime: number,
  isOverlay = false,
  extraOffsetX = 0,
  extraOffsetY = 0,
  extraScale = 1,
  extraAlpha = 1,
  fastMode = false
) {
  const srcW = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const srcH = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
  if (!srcW || !srcH) return;

  const anim = computeClipAnimationTransform(clip, localTime);
  const kf = evaluateClipKeyframes(clip, localTime);
  const alpha = Math.max(0, Math.min(1, kf.opacity * anim.alphaMul * extraAlpha));
  if (alpha <= 0.005) return;

  const scaleFactor = isOverlay
    ? Math.min(canvasW / srcW, canvasH / srcH)
    : Math.max(canvasW / srcW, canvasH / srcH);
  const drawW = srcW * scaleFactor;
  const drawH = srcH * scaleFactor;

  // Optional CapCut blurred background fill when clip is scaled down or moved on main track
  if (!isOverlay && clip.bgBlurBackdrop && (kf.scale < 0.98 || Math.abs(kf.x) > 0.02 || Math.abs(kf.y) > 0.02)) {
    ctx.save();
    ctx.globalAlpha = alpha * (fastMode ? 0.35 : 0.65);
    if (!fastMode) {
      ctx.filter = 'blur(24px) brightness(0.65)';
    }
    ctx.drawImage(source, 0, 0, canvasW, canvasH);
    ctx.filter = 'none';
    ctx.restore();
  }

  // Decide source bitmap: either raw source or processed offscreen buffer (Enhance/Cutout/Brush/Dress)
  let finalDrawable: CanvasImageSource = source;
  const usePixelPipe = needsPixelPipeline(
    clip.adjustments,
    clip.chromaKey,
    clip.dressSwap,
    clip.bgRemover,
    clip.objectRemover
  );
  if (usePixelPipe) {
    // Work at capped proxy resolution in preview / Fast Mode for ultra-smooth playback
    const maxProc = fastMode ? 300 : 560;
    const procScale = Math.min(1, maxProc / Math.max(srcW, srcH));
    const pw = Math.max(16, Math.round(srcW * procScale));
    const ph = Math.max(16, Math.round(srcH * procScale));
    const off = getOffscreen(pw, ph);
    const octx = off.getContext('2d', { willReadFrequently: true });
    if (octx) {
      octx.clearRect(0, 0, pw, ph);
      octx.drawImage(source, 0, 0, pw, ph);
      processPixelPipeline(
        octx,
        pw,
        ph,
        clip.adjustments,
        clip.chromaKey,
        clip.dressSwap,
        clip.bgRemover,
        clip.objectRemover
      );
      finalDrawable = off;
    }
  }

  const hasFeatheredMask = Boolean(clip.mask && clip.mask.shape !== 'none' && clip.mask.feather > 1);
  const maskedDrawable = hasFeatheredMask
    ? buildFeatheredMaskedSource(finalDrawable, drawW, drawH, clip, fastMode)
    : finalDrawable;

  const fxAmt = Math.max(0, Math.min(1, (clip.effectIntensity ?? 65) / 100));
  const extraBlur = clip.effect === 'blur' ? 1.5 + 7 * fxAmt : 0;
  const cssFilterStr = buildCssFilter(clip.adjustments, extraBlur);

  const drawSinglePass = (
    passOffsetX: number,
    passOffsetY: number,
    passScaleMul: number,
    passRotOffset: number,
    passAlpha: number
  ) => {
    ctx.save();
    ctx.globalAlpha = passAlpha;
    ctx.filter = cssFilterStr;

    const cx = canvasW / 2 + (kf.x + anim.offsetX + extraOffsetX + passOffsetX) * canvasW;
    const cy = canvasH / 2 + (kf.y + anim.offsetY + extraOffsetY + passOffsetY) * canvasH;

    ctx.translate(cx, cy);
    ctx.rotate(((kf.rotation + anim.rotOffset + passRotOffset) * Math.PI) / 180);

    const totalScale = kf.scale * anim.scaleMul * passScaleMul * extraScale * (isOverlay ? 0.45 : 1);
    ctx.scale(
      (clip.flipH ? -1 : 1) * totalScale,
      (clip.flipV ? -1 : 1) * totalScale
    );

    if (!hasFeatheredMask) {
      applyClipMask(ctx, drawW, drawH, clip);
    }

    if (clip.effect === 'pixelate') {
      const temp = document.createElement('canvas');
      const pixelFactor = 0.06;
      temp.width = Math.max(16, Math.floor(drawW * pixelFactor));
      temp.height = Math.max(16, Math.floor(drawH * pixelFactor));
      const tctx = temp.getContext('2d');
      if (tctx) {
        tctx.drawImage(maskedDrawable, 0, 0, temp.width, temp.height);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(temp, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.imageSmoothingEnabled = true;
      }
    } else if (clip.effect === 'mirror') {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-drawW / 2, -drawH / 2, drawW / 2, drawH);
      ctx.clip();
      ctx.drawImage(maskedDrawable, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, -drawH / 2, drawW / 2, drawH);
      ctx.clip();
      ctx.scale(-1, 1);
      ctx.drawImage(maskedDrawable, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    } else {
      ctx.drawImage(maskedDrawable, -drawW / 2, -drawH / 2, drawW, drawH);
    }

    ctx.filter = 'none';
    ctx.restore();
  };

  // Optional Optical Motion Blur shutter-drag passes (via toggle or viral effect)
  if (clip.motionBlur || clip.effect === 'motionBlur') {
    const dt = 0.045;
    const prevT = Math.max(0, localTime - dt);
    const prevKf = evaluateClipKeyframes(clip, prevT);
    const prevAnim = computeClipAnimationTransform(clip, prevT);

    const strengthRaw =
      clip.effect === 'motionBlur' && !clip.motionBlur
        ? clip.effectIntensity ?? 65
        : clip.motionBlurAmount ?? clip.effectIntensity ?? 55;
    const strength = Math.max(0.15, Math.min(1, strengthRaw / 100));
    const speedEnergy = Math.max(0, getInstantSpeedAtTime(clip, localTime) - 0.9);
    let vx = (kf.x + anim.offsetX) - (prevKf.x + prevAnim.offsetX);
    let vy = (kf.y + anim.offsetY) - (prevKf.y + prevAnim.offsetY);
    const vs = (kf.scale * anim.scaleMul) / Math.max(0.1, prevKf.scale * prevAnim.scaleMul) - 1;
    const vr = (kf.rotation + anim.rotOffset) - (prevKf.rotation + prevAnim.rotOffset);

    // If speed ramp or motion blur is enabled without big transform deltas, inject subtle shutter sweep
    const mag = Math.hypot(vx, vy) + Math.abs(vs) + Math.abs(vr) * 0.01;
    if (mag < 0.004) {
      vx = 0.014 * (0.45 + speedEnergy * 0.5) * strength;
      vy = 0.003 * strength;
    }

    const steps = fastMode ? 2 : 4;
    for (let i = steps; i >= 1; i--) {
      const f = (i / steps) * (1.2 + strength * 1.4);
      drawSinglePass(
        -vx * f,
        -vy * f,
        1 - vs * f * 0.85,
        -vr * f * 0.85,
        alpha * (0.24 / steps) * (1 + strength)
      );
    }
  }

  // Smooth Slow-Mo (Optical Flow simulation via subtle frame-blend ghost when < 0.9x speed)
  if (clip.smoothSlowMo && getInstantSpeedAtTime(clip, localTime) < 0.9) {
    drawSinglePass(0.004, 0, 1.006, 0, alpha * 0.16);
    drawSinglePass(-0.004, 0, 1.003, 0, alpha * 0.12);
  }

  // Primary sharp frame pass
  drawSinglePass(0, 0, 1, 0, alpha);

  applyPostEffect(ctx, canvasW, canvasH, clip, localTime, fastMode);
}

function applyPostEffect(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  clip: TimelineClip,
  localTime: number,
  fastMode = false
) {
  const fxAmt = Math.max(0, Math.min(1, (clip.effectIntensity ?? 65) / 100));
  const vig = Math.max(clip.adjustments.vignette, clip.effect === 'vignette' ? Math.round(35 + 65 * fxAmt) : 0);
  if (vig > 0) {
    ctx.save();
    const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.22, w / 2, h / 2, w * 0.72);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.92, (vig / 100) * 0.88)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  if (clip.effect === 'grain') {
    ctx.save();
    ctx.fillStyle = `rgba(255,255,255,${(0.03 + 0.08 * fxAmt).toFixed(3)})`;
    const seed = Math.floor(localTime * 24);
    const grainCount = Math.round((fastMode ? 60 : 160) * (0.5 + 0.8 * fxAmt));
    for (let i = 0; i < grainCount; i++) {
      const rx = ((Math.sin(i * 12.9898 + seed) * 43758.5453) % 1 + 1) % 1;
      const ry = ((Math.sin(i * 78.233 + seed) * 19341.231) % 1 + 1) % 1;
      ctx.fillRect(rx * w, ry * h, 2.2, 2.2);
    }
    ctx.restore();
  }

  if (clip.effect === 'vhs') {
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${(0.08 + 0.16 * fxAmt).toFixed(3)})`;
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 2);
    }
    const barY = ((localTime * 140) % (h + 80)) - 40;
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.05 + 0.09 * fxAmt).toFixed(3)})`;
    ctx.fillRect(0, barY, w, 18);
    ctx.restore();
  }

  if (clip.effect === 'glitch') {
    ctx.save();
    const tick = Math.floor(localTime * 15);
    const sliceY = ((Math.sin(tick * 9.1) + 1) * 0.5) * h * 0.8;
    const sliceH = (10 + (tick % 4) * 8) * (0.6 + 0.7 * fxAmt);
    ctx.fillStyle = `rgba(0, 229, 212, ${(0.12 + 0.24 * fxAmt).toFixed(3)})`;
    ctx.fillRect(0, sliceY, w, sliceH);
    ctx.fillStyle = `rgba(244, 63, 94, ${(0.12 + 0.24 * fxAmt).toFixed(3)})`;
    ctx.fillRect(14 * fxAmt, sliceY + 4, w - 28 * fxAmt, sliceH * 0.6);
    ctx.restore();
  }

  if (clip.effect === 'chromatic') {
    ctx.save();
    ctx.strokeStyle = `rgba(0, 229, 212, ${(0.18 + 0.32 * fxAmt).toFixed(3)})`;
    ctx.lineWidth = Math.max(2, 9 * fxAmt);
    ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.strokeStyle = `rgba(255, 45, 85, ${(0.15 + 0.28 * fxAmt).toFixed(3)})`;
    ctx.lineWidth = Math.max(2, 6 * fxAmt);
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.restore();
  }

  if (clip.effect === 'flash') {
    const cycle = (localTime * 2.2) % 1;
    if (cycle < 0.16) {
      ctx.save();
      ctx.fillStyle = `rgba(255,255,255,${(1 - cycle / 0.16) * (0.2 + 0.55 * fxAmt)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  if (clip.effect === 'neonGlow') {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const leftGrad = ctx.createRadialGradient(w * 0.08, h * 0.5, 0, w * 0.08, h * 0.5, w * 0.68);
    leftGrad.addColorStop(0, `rgba(0, 229, 212, ${(0.42 * fxAmt).toFixed(3)})`);
    leftGrad.addColorStop(1, 'rgba(0, 229, 212, 0)');
    ctx.fillStyle = leftGrad;
    ctx.fillRect(0, 0, w, h);

    const rightGrad = ctx.createRadialGradient(w * 0.92, h * 0.45, 0, w * 0.92, h * 0.45, w * 0.68);
    rightGrad.addColorStop(0, `rgba(168, 85, 247, ${(0.46 * fxAmt).toFixed(3)})`);
    rightGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = rightGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = `rgba(0, 229, 212, ${(0.45 * fxAmt).toFixed(3)})`;
    ctx.lineWidth = Math.max(2, 6 * fxAmt);
    ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.restore();
  }

  if (clip.effect === 'cinemaBars') {
    ctx.save();
    const barH = Math.round(h * (0.06 + 0.1 * fxAmt));
    ctx.fillStyle = '#050507';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);

    // Subtle filmstrip sprocket ticks
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    const holeW = Math.max(8, Math.round(w * 0.016));
    const holeH = Math.max(4, Math.round(barH * 0.24));
    const step = holeW * 2.2;
    const offset = ((localTime * 30) % step);
    for (let x = -step + offset; x < w + step; x += step) {
      ctx.beginPath();
      ctx.roundRect(x, Math.round((barH - holeH) / 2), holeW, holeH, 2);
      ctx.roundRect(x, Math.round(h - barH + (barH - holeH) / 2), holeW, holeH, 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawTextClip(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  clip: TimelineClip,
  localTime: number,
  scaleRatio: number
): { bx: number; by: number; bw: number; bh: number } | null {
  const td: TextData | undefined = clip.textData;
  if (!td) return null;

  let text = td.content;
  let animScale = 1;
  let animOffsetY = 0;
  let animAlpha = 1;

  const tProg = Math.min(1, localTime / 0.45);
  const ease = 1 - Math.pow(1 - tProg, 3);

  if (td.animation === 'fade') {
    animAlpha = ease;
  } else if (td.animation === 'pop') {
    animScale = 0.6 + 0.4 * (1 - Math.pow(1 - tProg, 4));
    animAlpha = Math.min(1, tProg * 2);
  } else if (td.animation === 'slideUp') {
    animOffsetY = (1 - ease) * 45 * scaleRatio;
    animAlpha = ease;
  } else if (td.animation === 'typewriter') {
    const chars = Math.max(
      1,
      Math.floor((localTime / Math.min(clip.duration * 0.75, 2.2)) * text.length)
    );
    text = text.slice(0, chars);
  }

  const fadeOutRem = clip.duration - localTime;
  if (clip.fadeOut > 0 && fadeOutRem < clip.fadeOut) {
    animAlpha *= Math.max(0, fadeOutRem / clip.fadeOut);
  }

  const kf = evaluateClipKeyframes(clip, localTime);
  const fontSize = Math.max(12, td.fontSize * scaleRatio);
  const lines = text.split('\n');
  const lineHeight = fontSize * 1.24;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, kf.opacity * animAlpha));
  ctx.font = `${td.fontWeight} ${fontSize}px "${td.fontFamily}", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = td.align;

  let maxLineWidth = 0;
  for (const line of lines) {
    const m = ctx.measureText(line);
    const extraSpacing = Math.max(0, line.length - 1) * td.letterSpacing * scaleRatio;
    maxLineWidth = Math.max(maxLineWidth, m.width + extraSpacing);
  }

  const padX = td.bgOpacity > 0 ? fontSize * 0.55 : 16 * scaleRatio;
  const padY = td.bgOpacity > 0 ? fontSize * 0.32 : 10 * scaleRatio;
  const blockW = Math.max(60 * scaleRatio, maxLineWidth + padX * 2);
  const blockH = lines.length * lineHeight + padY * 2;

  const cx = canvasW / 2 + kf.x * canvasW;
  const cy = canvasH / 2 + kf.y * canvasH + animOffsetY;

  ctx.translate(cx, cy);
  ctx.rotate((kf.rotation * Math.PI) / 180);
  ctx.scale(kf.scale * animScale, kf.scale * animScale);

  if (td.bgOpacity > 0) {
    ctx.save();
    ctx.globalAlpha *= td.bgOpacity;
    ctx.fillStyle = td.bgColor;
    const r = Math.min(14 * scaleRatio, blockH * 0.25);
    ctx.beginPath();
    ctx.roundRect(-blockW / 2, -blockH / 2, blockW, blockH, r);
    ctx.fill();
    ctx.restore();
  }

  if (td.shadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 14 * scaleRatio;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 4 * scaleRatio;
  }

  const startY = -((lines.length - 1) * lineHeight) / 2;
  const anchorX =
    td.align === 'left'
      ? -blockW / 2 + padX
      : td.align === 'right'
        ? blockW / 2 - padX
        : 0;

  // Karaoke word-highlight pulse
  const allWords = text.trim().split(/\s+/);
  const activeWordIdx =
    td.animation === 'karaoke' && allWords.length > 0
      ? Math.min(allWords.length - 1, Math.floor((localTime / Math.max(0.2, clip.duration)) * allWords.length))
      : -1;

  lines.forEach((line, idx) => {
    const ly = startY + idx * lineHeight;
    if (td.strokeWidth > 0) {
      ctx.lineWidth = td.strokeWidth * 2 * scaleRatio;
      ctx.strokeStyle = td.strokeColor;
      ctx.lineJoin = 'round';
      ctx.strokeText(line, anchorX, ly);
    }
    if (activeWordIdx >= 0 && idx === 0 && td.align === 'center') {
      ctx.fillStyle = td.color;
      ctx.fillText(line, anchorX, ly);
      // Subtle highlight underline bar moving with karaoke word index
      const barW = blockW * 0.22;
      const frac = allWords.length > 1 ? activeWordIdx / (allWords.length - 1) : 0.5;
      const bx = -blockW / 2 + padX + frac * Math.max(0, blockW - padX * 2 - barW);
      ctx.fillStyle = '#00E5D4';
      ctx.fillRect(bx, ly + fontSize * 0.58, barW, Math.max(3, 4 * scaleRatio));
    } else {
      ctx.fillStyle = td.color;
      ctx.fillText(line, anchorX, ly);
    }
  });

  ctx.restore();

  return {
    bx: cx - (blockW * kf.scale) / 2,
    by: cy - (blockH * kf.scale) / 2,
    bw: blockW * kf.scale,
    bh: blockH * kf.scale,
  };
}

function drawStickerClip(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  clip: TimelineClip,
  localTime: number,
  scaleRatio: number
): { bx: number; by: number; bw: number; bh: number } | null {
  const sd: StickerData | undefined = clip.stickerData;
  if (!sd) return null;

  const anim = computeClipAnimationTransform(clip, localTime);
  const kf = evaluateClipKeyframes(clip, localTime);
  const pulse = 1 + 0.03 * Math.sin(localTime * 5);

  const cx = canvasW / 2 + kf.x * canvasW;
  const cy = canvasH / 2 + kf.y * canvasH;
  const baseSize = 110 * scaleRatio;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, kf.opacity * anim.alphaMul));
  ctx.translate(cx, cy);
  ctx.rotate((kf.rotation * Math.PI) / 180);
  ctx.scale(kf.scale * anim.scaleMul * pulse, kf.scale * anim.scaleMul * pulse);

  const id = sd.stickerId;
  if (id === 'rec-badge' || id === 'live-badge' || id === '4k-badge' || id === 'subscribe') {
    const bw = id === 'subscribe' ? baseSize * 1.85 : baseSize * 1.25;
    const bh = baseSize * 0.5;
    ctx.fillStyle = sd.color;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, bh * 0.28);
    ctx.fill();

    if (id === 'rec-badge') {
      const blink = Math.sin(localTime * 6) > -0.2 ? 1 : 0.25;
      ctx.save();
      ctx.globalAlpha *= blink;
      ctx.fillStyle = sd.accentColor || '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-bw * 0.27, 0, bh * 0.19, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = sd.accentColor || '#FFFFFF';
    ctx.font = `700 ${bh * 0.48}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sd.label, id === 'rec-badge' ? bw * 0.12 : 0, 1);
  } else if (id === 'star-burst') {
    ctx.fillStyle = sd.color;
    ctx.beginPath();
    const spikes = 5;
    const outerR = baseSize * 0.52;
    const innerR = baseSize * 0.24;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (i * Math.PI) / spikes - Math.PI / 2;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (id === 'heart-like') {
    ctx.fillStyle = sd.color;
    const s = baseSize * 0.48;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.72);
    ctx.bezierCurveTo(-s * 1.1, s * 0.05, -s * 0.9, -s * 0.95, 0, -s * 0.3);
    ctx.bezierCurveTo(s * 0.9, -s * 0.95, s * 1.1, s * 0.05, 0, s * 0.72);
    ctx.fill();
  } else if (id === 'arrow-right') {
    ctx.fillStyle = sd.color;
    const s = baseSize * 0.46;
    ctx.beginPath();
    ctx.moveTo(-s, -s * 0.28);
    ctx.lineTo(s * 0.15, -s * 0.28);
    ctx.lineTo(s * 0.15, -s * 0.65);
    ctx.lineTo(s, 0);
    ctx.lineTo(s * 0.15, s * 0.65);
    ctx.lineTo(s * 0.15, s * 0.28);
    ctx.lineTo(-s, s * 0.28);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'cinema-frame') {
    const s = baseSize * 0.7;
    const arm = s * 0.34;
    ctx.strokeStyle = sd.color;
    ctx.lineWidth = Math.max(3, 5 * scaleRatio);
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (const [sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(sx * s, sy * (s - arm));
      ctx.lineTo(sx * s, sy * s);
      ctx.lineTo(sx * (s - arm), sy * s);
      ctx.stroke();
    }
  } else if (id === 'flash-bolt') {
    ctx.fillStyle = sd.color;
    const s = baseSize * 0.52;
    ctx.beginPath();
    ctx.moveTo(s * 0.15, -s);
    ctx.lineTo(-s * 0.55, s * 0.08);
    ctx.lineTo(0, s * 0.08);
    ctx.lineTo(-s * 0.2, s);
    ctx.lineTo(s * 0.58, -s * 0.12);
    ctx.lineTo(s * 0.02, -s * 0.12);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = sd.color;
    ctx.beginPath();
    ctx.arc(0, 0, baseSize * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = sd.accentColor || '#FFFFFF';
    ctx.font = `700 ${baseSize * 0.42}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('♪', 0, 2);
  }

  ctx.restore();

  const bw = baseSize * 1.3 * kf.scale;
  const bh = baseSize * 0.9 * kf.scale;
  return { bx: cx - bw / 2, by: cy - bh / 2, bw, bh };
}

export interface RenderedBox {
  clipId: string;
  bx: number;
  by: number;
  bw: number;
  bh: number;
}

export function renderFrameToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  playheadTime: number,
  clips: TimelineClip[],
  mediaItems: MediaItem[],
  mediaCache: Map<string, MediaCacheEntry>,
  bgColor: string,
  options: {
    selectedClipId?: string | null;
    showGuides?: boolean;
    isExporting?: boolean;
    fastMode?: boolean;
    hiddenTracks?: Record<string, boolean>;
    trackOrder?: TrackType[];
  } = {}
): RenderedBox[] {
  const boxes: RenderedBox[] = [];
  const scaleRatio = Math.min(width, height) / 720;
  const hidden = options.hiddenTracks || {};
  const fastMode = Boolean(options.fastMode && !options.isExporting);

  // 1. Background
  ctx.save();
  ctx.fillStyle = bgColor || '#09090B';
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  const defaultOrder: TrackType[] = ['text', 'sticker', 'adjustment', 'overlay', 'video', 'audio'];
  const effectiveTopToBottom =
    options.trackOrder && options.trackOrder.length > 0 ? options.trackOrder : defaultOrder;
  const visualBottomToTop = [...effectiveTopToBottom]
    .filter((t): t is Exclude<TrackType, 'audio'> => t !== 'audio')
    .reverse();

  // Pre-collect Text Behind Person clips (drawn sandwiched inside Main Video track)
  const activeBehindTextClips = !hidden.text
    ? clips.filter(
        (c) =>
          c.trackType === 'text' &&
          c.behindSubject &&
          playheadTime >= c.startTime &&
          playheadTime < c.startTime + c.duration
      )
    : [];
  let behindTextDrawn = false;

  const drawVideoTrackLayer = () => {
    if (hidden.video) return;
    const videoClips = clips
      .filter((c) => c.trackType === 'video')
      .sort((a, b) => a.startTime - b.startTime);

    const activeIdx = videoClips.findIndex(
      (c) => playheadTime >= c.startTime && playheadTime < c.startTime + c.duration
    );

    if (activeIdx !== -1) {
      const activeClip = videoClips[activeIdx];
      const prevClip = activeIdx > 0 ? videoClips[activeIdx - 1] : null;
      const localTime = playheadTime - activeClip.startTime;
      const activeEntry = activeClip.mediaId ? mediaCache.get(activeClip.mediaId) : undefined;

      const trans = activeClip.transitionIn;
      const inTransition =
        trans &&
        trans.type !== 'none' &&
        trans.duration > 0 &&
        localTime < trans.duration &&
        prevClip !== null;

      if (inTransition && trans && prevClip) {
        const t = Math.min(1, Math.max(0, localTime / trans.duration));
        const ease = t * t * (3 - 2 * t);
        const prevEntry = prevClip.mediaId ? mediaCache.get(prevClip.mediaId) : undefined;
        const prevLocalTime = prevClip.duration;

        if (trans.type === 'dissolve') {
          if (prevEntry?.loaded) {
            drawMediaFit(ctx, prevEntry.element, width, height, prevClip, prevLocalTime, false, 0, 0, 1, 1 - ease, fastMode);
          }
          if (activeEntry?.loaded) {
            drawMediaFit(ctx, activeEntry.element, width, height, activeClip, localTime, false, 0, 0, 1, ease, fastMode);
          }
        } else if (trans.type === 'fadeBlack' || trans.type === 'fadeWhite') {
          if (trans.type === 'fadeWhite') {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, width, height);
          }
          if (t < 0.5) {
            if (prevEntry?.loaded) {
              drawMediaFit(ctx, prevEntry.element, width, height, prevClip, prevLocalTime, false, 0, 0, 1, 1 - t * 2, fastMode);
            }
          } else {
            if (activeEntry?.loaded) {
              drawMediaFit(ctx, activeEntry.element, width, height, activeClip, localTime, false, 0, 0, 1, (t - 0.5) * 2, fastMode);
            }
          }
        } else if (trans.type === 'slideLeft') {
          if (prevEntry?.loaded) {
            drawMediaFit(ctx, prevEntry.element, width, height, prevClip, prevLocalTime, false, -ease, 0, 1, 1, fastMode);
          }
          if (activeEntry?.loaded) {
            drawMediaFit(ctx, activeEntry.element, width, height, activeClip, localTime, false, 1 - ease, 0, 1, 1, fastMode);
          }
        } else if (trans.type === 'slideRight') {
          if (prevEntry?.loaded) {
            drawMediaFit(ctx, prevEntry.element, width, height, prevClip, prevLocalTime, false, ease, 0, 1, 1, fastMode);
          }
          if (activeEntry?.loaded) {
            drawMediaFit(ctx, activeEntry.element, width, height, activeClip, localTime, false, ease - 1, 0, 1, 1, fastMode);
          }
        } else if (trans.type === 'slideUp') {
          if (prevEntry?.loaded) {
            drawMediaFit(ctx, prevEntry.element, width, height, prevClip, prevLocalTime, false, 0, -ease, 1, 1, fastMode);
          }
          if (activeEntry?.loaded) {
            drawMediaFit(ctx, activeEntry.element, width, height, activeClip, localTime, false, 0, 1 - ease, 1, 1, fastMode);
          }
        } else if (trans.type === 'zoomIn') {
          if (prevEntry?.loaded) {
            drawMediaFit(ctx, prevEntry.element, width, height, prevClip, prevLocalTime, false, 0, 0, 1 + ease * 0.4, 1 - ease, fastMode);
          }
          if (activeEntry?.loaded) {
            drawMediaFit(ctx, activeEntry.element, width, height, activeClip, localTime, false, 0, 0, 0.75 + ease * 0.25, ease, fastMode);
          }
        } else if (trans.type === 'wipeRight') {
          if (prevEntry?.loaded) {
            drawMediaFit(ctx, prevEntry.element, width, height, prevClip, prevLocalTime, false, 0, 0, 1, 1, fastMode);
          }
          if (activeEntry?.loaded) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, width * ease, height);
            ctx.clip();
            drawMediaFit(ctx, activeEntry.element, width, height, activeClip, localTime, false, 0, 0, 1, 1, fastMode);
            ctx.restore();
          }
        }
      } else if (activeEntry?.loaded) {
        drawMediaFit(ctx, activeEntry.element, width, height, activeClip, localTime, false, 0, 0, 1, 1, fastMode);

        // If any active text clip is set to "Text Behind Person", draw text over background and re-composite cutout subject on top
        if (activeBehindTextClips.length > 0 && !behindTextDrawn) {
          behindTextDrawn = true;
          for (const btc of activeBehindTextClips) {
            const box = drawTextClip(ctx, width, height, btc, playheadTime - btc.startTime, scaleRatio);
            if (box) boxes.push({ clipId: btc.id, ...box });
          }

          const cutoutForegroundClip: TimelineClip = activeClip.chromaKey?.enabled
            ? { ...activeClip, bgBlurBackdrop: false }
            : {
                ...activeClip,
                bgBlurBackdrop: false,
                bgRemover: {
                  enabled: true,
                  sensitivity: activeClip.bgRemover?.sensitivity ?? 48,
                  feather: activeClip.bgRemover?.feather ?? 20,
                  replaceMode: 'transparent',
                  replaceColor: '#000000',
                },
              };
          drawMediaFit(ctx, activeEntry.element, width, height, cutoutForegroundClip, localTime, false, 0, 0, 1, 1, fastMode);
        }
      }
    }
  };

  const drawOverlayTrackLayer = () => {
    if (hidden.overlay) return;
    const overlayClips = clips
      .filter(
        (c) =>
          c.trackType === 'overlay' &&
          playheadTime >= c.startTime &&
          playheadTime < c.startTime + c.duration
      )
      .sort((a, b) => a.startTime - b.startTime);

    for (const ov of overlayClips) {
      const entry = ov.mediaId ? mediaCache.get(ov.mediaId) : undefined;
      if (entry?.loaded) {
        const localTime = playheadTime - ov.startTime;
        drawMediaFit(ctx, entry.element, width, height, ov, localTime, true, 0, 0, 1, 1, fastMode);
        const kf = evaluateClipKeyframes(ov, localTime);
        const ow = width * 0.45 * kf.scale;
        const oh = height * 0.45 * kf.scale;
        const cx = width / 2 + kf.x * width;
        const cy = height / 2 + kf.y * height;
        boxes.push({ clipId: ov.id, bx: cx - ow / 2, by: cy - oh / 2, bw: ow, bh: oh });
      }
    }
  };

  const drawStickerTrackLayer = () => {
    if (hidden.sticker) return;
    const stickerClips = clips.filter(
      (c) =>
        c.trackType === 'sticker' &&
        playheadTime >= c.startTime &&
        playheadTime < c.startTime + c.duration
    );
    for (const sc of stickerClips) {
      const box = drawStickerClip(ctx, width, height, sc, playheadTime - sc.startTime, scaleRatio);
      if (box) boxes.push({ clipId: sc.id, ...box });
    }
  };

  const drawTextTrackLayer = () => {
    if (hidden.text) return;
    if (activeBehindTextClips.length > 0 && !behindTextDrawn) {
      behindTextDrawn = true;
      for (const btc of activeBehindTextClips) {
        const box = drawTextClip(ctx, width, height, btc, playheadTime - btc.startTime, scaleRatio);
        if (box) boxes.push({ clipId: btc.id, ...box });
      }
    }
    const textClips = clips.filter(
      (c) =>
        c.trackType === 'text' &&
        !c.behindSubject &&
        playheadTime >= c.startTime &&
        playheadTime < c.startTime + c.duration
    );
    for (const tc of textClips) {
      const box = drawTextClip(ctx, width, height, tc, playheadTime - tc.startTime, scaleRatio);
      if (box) boxes.push({ clipId: tc.id, ...box });
    }
  };

  const drawAdjustmentTrackLayer = () => {
    if (hidden.adjustment) return;
    const adjClips = clips
      .filter(
        (c) =>
          c.trackType === 'adjustment' &&
          playheadTime >= c.startTime &&
          playheadTime < c.startTime + c.duration
      )
      .sort((a, b) => a.startTime - b.startTime);

    for (const adjClip of adjClips) {
      const localTime = playheadTime - adjClip.startTime;
      const snap = getAdjCanvas(width, height);
      const sctx = snap.getContext('2d');
      if (sctx) {
        sctx.clearRect(0, 0, width, height);
        sctx.drawImage(ctx.canvas, 0, 0, width, height);

        let gradeSource: CanvasImageSource = snap;
        const needsPipe = needsPixelPipeline(adjClip.adjustments);
        if (needsPipe) {
          const maxProc = fastMode ? 300 : 560;
          const procScale = Math.min(1, maxProc / Math.max(width, height));
          const pw = Math.max(16, Math.round(width * procScale));
          const ph = Math.max(16, Math.round(height * procScale));
          const off = getOffscreen(pw, ph);
          const octx = off.getContext('2d', { willReadFrequently: true });
          if (octx) {
            octx.clearRect(0, 0, pw, ph);
            octx.drawImage(snap, 0, 0, pw, ph);
            processPixelPipeline(octx, pw, ph, adjClip.adjustments);
            gradeSource = off;
          }
        }

        const fxAmt = Math.max(0, Math.min(1, (adjClip.effectIntensity ?? 65) / 100));
        const extraBlur = adjClip.effect === 'blur' ? 1.5 + 7 * fxAmt : 0;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, adjClip.opacity));
        ctx.filter = buildCssFilter(adjClip.adjustments, extraBlur);
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(gradeSource, 0, 0, width, height);
        ctx.filter = 'none';
        ctx.restore();
      }
      applyPostEffect(ctx, width, height, adjClip, localTime, fastMode);
    }
  };

  for (const trackType of visualBottomToTop) {
    if (trackType === 'video') drawVideoTrackLayer();
    else if (trackType === 'overlay') drawOverlayTrackLayer();
    else if (trackType === 'sticker') drawStickerTrackLayer();
    else if (trackType === 'text') drawTextTrackLayer();
    else if (trackType === 'adjustment') drawAdjustmentTrackLayer();
  }

  // Fallback if behind-subject text was active while video track was hidden or absent
  if (activeBehindTextClips.length > 0 && !behindTextDrawn) {
    for (const btc of activeBehindTextClips) {
      const box = drawTextClip(ctx, width, height, btc, playheadTime - btc.startTime, scaleRatio);
      if (box) boxes.push({ clipId: btc.id, ...box });
    }
  }

  // 6. Editor-only Safe Grid & Selection Box
  if (!options.isExporting) {
    if (options.showGuides) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(width / 3, 0);
      ctx.lineTo(width / 3, height);
      ctx.moveTo((width * 2) / 3, 0);
      ctx.lineTo((width * 2) / 3, height);
      ctx.moveTo(0, height / 3);
      ctx.lineTo(width, height / 3);
      ctx.moveTo(0, (height * 2) / 3);
      ctx.lineTo(width, (height * 2) / 3);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(0, 229, 212, 0.25)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(width / 2, 0);
      ctx.lineTo(width / 2, height);
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();
      ctx.restore();
    }

    if (options.selectedClipId) {
      const selBox = boxes.find((b) => b.clipId === options.selectedClipId);
      if (selBox) {
        ctx.save();
        ctx.strokeStyle = '#00E5D4';
        ctx.lineWidth = Math.max(2, 2.5 * scaleRatio);
        ctx.strokeRect(selBox.bx, selBox.by, selBox.bw, selBox.bh);

        const hs = Math.max(8, 10 * scaleRatio);
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#00E5D4';
        const corners = [
          [selBox.bx, selBox.by],
          [selBox.bx + selBox.bw, selBox.by],
          [selBox.bx, selBox.by + selBox.bh],
          [selBox.bx + selBox.bw, selBox.by + selBox.bh],
        ];
        for (const [hx, hy] of corners) {
          ctx.fillRect(hx - hs / 2, hy - hs / 2, hs, hs);
          ctx.strokeRect(hx - hs / 2, hy - hs / 2, hs, hs);
        }
        ctx.restore();
      }
    }
  }

  void mediaItems;
  return boxes;
}

export function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00.00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const cs = Math.floor((seconds % 1) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}
