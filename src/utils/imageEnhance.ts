import {
  BgRemoverSettings,
  ChromaKeySettings,
  ColorAdjustments,
  DressSwapConfig,
  ObjectRemoverSettings,
} from '../types/editor';

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  if (Number.isNaN(num)) return { r: 0, g: 255, b: 0 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h, s, l];
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

export function needsPixelPipeline(
  adj: ColorAdjustments,
  chroma?: ChromaKeySettings,
  dress?: DressSwapConfig,
  bgRemover?: BgRemoverSettings,
  objectRemover?: ObjectRemoverSettings
): boolean {
  if (chroma?.enabled) return true;
  if (bgRemover?.enabled) return true;
  if (objectRemover?.enabled && objectRemover.strokes.length > 0) return true;
  if (dress?.enabled && (dress.strokes.length > 0 || dress.colorSampleSeeds.length > 0)) return true;
  return (
    adj.sharpen > 0 ||
    adj.clarity > 0 ||
    adj.highlights !== 0 ||
    adj.shadows !== 0 ||
    adj.skinSmooth > 0 ||
    adj.vibrance !== 0
  );
}

function applyAutoBackgroundRemoval(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  bgRemover: BgRemoverSettings
) {
  // Sample perimeter border pixels into representative background color clusters
  const clusters: { r: number; g: number; b: number; count: number }[] = [];
  const stepX = Math.max(2, Math.floor(w / 48));
  const stepY = Math.max(2, Math.floor(h / 48));

  const addSample = (x: number, y: number) => {
    const idx = (y * w + x) * 4;
    if (data[idx + 3] < 40) return;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    for (const c of clusters) {
      const dist = Math.hypot(r - c.r, g - c.g, b - c.b);
      if (dist < 42) {
        const n = c.count + 1;
        c.r = (c.r * c.count + r) / n;
        c.g = (c.g * c.count + g) / n;
        c.b = (c.b * c.count + b) / n;
        c.count = n;
        return;
      }
    }
    if (clusters.length < 10) {
      clusters.push({ r, g, b, count: 1 });
    }
  };

  for (let x = 0; x < w; x += stepX) {
    addSample(x, 1);
    addSample(x, Math.min(h - 2, 4));
    addSample(x, h - 2);
  }
  for (let y = 0; y < h; y += stepY) {
    addSample(1, y);
    addSample(Math.min(w - 2, 4), y);
    addSample(w - 2, y);
  }

  if (clusters.length === 0) return;

  const threshold = 24 + (bgRemover.sensitivity / 100) * 118;
  const featherRange = 8 + (bgRemover.feather / 100) * 52;
  const repRgb = hexToRgb(bgRemover.replaceColor || '#09090B');

  // If blur replace mode is selected, build a soft blurred copy of the backdrop
  let blurredBg: Uint8ClampedArray | null = null;
  if (bgRemover.replaceMode === 'blur') {
    blurredBg = new Uint8ClampedArray(data.length);
    const rad = 6;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sr = 0;
        let sg = 0;
        let sb = 0;
        let cnt = 0;
        for (let dy = -rad; dy <= rad; dy += 3) {
          const yy = Math.max(0, Math.min(h - 1, y + dy));
          for (let dx = -rad; dx <= rad; dx += 3) {
            const xx = Math.max(0, Math.min(w - 1, x + dx));
            const si = (yy * w + xx) * 4;
            sr += data[si];
            sg += data[si + 1];
            sb += data[si + 2];
            cnt++;
          }
        }
        const oi = (y * w + x) * 4;
        blurredBg[oi] = Math.round((sr / cnt) * 0.85);
        blurredBg[oi + 1] = Math.round((sg / cnt) * 0.85);
        blurredBg[oi + 2] = Math.round((sb / cnt) * 0.85);
      }
    }
  }

  const fgMask = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    const ny = (y / h - 0.5) * 2;
    for (let x = 0; x < w; x++) {
      const nx = (x / w - 0.5) * 2;
      const idx = (y * w + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      let minDist = 999;
      for (const c of clusters) {
        const d = Math.hypot(r - c.r, g - c.g, b - c.b);
        if (d < minDist) minDist = d;
      }

      // Subject center bias protects central foreground details
      const radial = Math.hypot(nx * 0.9, ny * 0.85);
      const effectiveDist = minDist + (radial < 0.68 ? (0.68 - radial) * 28 : 0);

      let fgWeight = 1;
      if (effectiveDist < threshold) {
        fgWeight = 0;
      } else if (effectiveDist < threshold + featherRange) {
        fgWeight = (effectiveDist - threshold) / featherRange;
      }
      fgMask[y * w + x] = fgWeight;
    }
  }

  // Smooth mask slightly (3x3 box pass) to eliminate jagged isolated pixel noise
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const avg =
        (fgMask[p] * 2 +
          fgMask[p - 1] +
          fgMask[p + 1] +
          fgMask[p - w] +
          fgMask[p + w]) /
        6;
      const idx = p * 4;

      if (bgRemover.replaceMode === 'transparent') {
        data[idx + 3] = Math.round(data[idx + 3] * avg);
      } else if (bgRemover.replaceMode === 'color') {
        data[idx] = Math.round(repRgb.r * (1 - avg) + data[idx] * avg);
        data[idx + 1] = Math.round(repRgb.g * (1 - avg) + data[idx + 1] * avg);
        data[idx + 2] = Math.round(repRgb.b * (1 - avg) + data[idx + 2] * avg);
      } else if (bgRemover.replaceMode === 'blur' && blurredBg) {
        data[idx] = Math.round(blurredBg[idx] * (1 - avg) + data[idx] * avg);
        data[idx + 1] = Math.round(blurredBg[idx + 1] * (1 - avg) + data[idx + 1] * avg);
        data[idx + 2] = Math.round(blurredBg[idx + 2] * (1 - avg) + data[idx + 2] * avg);
      }
    }
  }
}

function applyObjectRemover(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  objectRemover: ObjectRemoverSettings
) {
  if (!objectRemover.enabled || objectRemover.strokes.length === 0) return;

  const mask = new Float32Array(w * h);
  for (const st of objectRemover.strokes) {
    const cx = st.x * w;
    const cy = st.y * h;
    const rad = Math.max(3, st.radius * Math.min(w, h));
    const rSq = rad * rad;
    const x0 = Math.max(0, Math.floor(cx - rad));
    const x1 = Math.min(w - 1, Math.ceil(cx + rad));
    const y0 = Math.max(0, Math.floor(cy - rad));
    const y1 = Math.min(h - 1, Math.ceil(cy + rad));

    for (let y = y0; y <= y1; y++) {
      const dy = y - cy;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        const dSq = dx * dx + dy * dy;
        if (dSq <= rSq) {
          const falloff = 1 - Math.sqrt(dSq) / rad;
          const soft = Math.min(1, falloff * 2.4);
          const mIdx = y * w + x;
          if (soft > mask[mIdx]) mask[mIdx] = soft;
        }
      }
    }
  }

  if (objectRemover.mode === 'erase') {
    for (let p = 0; p < w * h; p++) {
      const m = mask[p];
      if (m > 0.02) {
        data[p * 4 + 3] = Math.round(data[p * 4 + 3] * (1 - m));
      }
    }
    return;
  }

  // Smart Smooth-Fill / Inpaint ('heal') via iterative inward boundary diffusion
  const known = new Uint8Array(w * h);
  const bufR = new Float32Array(w * h);
  const bufG = new Float32Array(w * h);
  const bufB = new Float32Array(w * h);

  let holeCount = 0;
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    bufR[p] = data[i];
    bufG[p] = data[i + 1];
    bufB[p] = data[i + 2];
    if (mask[p] >= 0.3) {
      known[p] = 0;
      holeCount++;
    } else {
      known[p] = 1;
    }
  }

  if (holeCount === 0) return;

  const neighbors = [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1];
  const neighborWeights = [0.7, 1, 0.7, 1, 1, 0.7, 1, 0.7];
  const maxPasses = Math.min(64, Math.max(16, Math.round(Math.min(w, h) * 0.16)));

  for (let pass = 0; pass < maxPasses; pass++) {
    const toMark: number[] = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (known[p] === 1) continue;

        let sr = 0;
        let sg = 0;
        let sb = 0;
        let sw = 0;
        for (let k = 0; k < 8; k++) {
          const np = p + neighbors[k];
          if (known[np] === 1) {
            const wt = neighborWeights[k];
            sr += bufR[np] * wt;
            sg += bufG[np] * wt;
            sb += bufB[np] * wt;
            sw += wt;
          }
        }
        if (sw > 0) {
          bufR[p] = sr / sw;
          bufG[p] = sg / sw;
          bufB[p] = sb / sw;
          toMark.push(p);
        }
      }
    }
    if (toMark.length === 0) break;
    for (let idx = 0; idx < toMark.length; idx++) {
      known[toMark[idx]] = 1;
    }
  }

  // Smooth the healed region twice for seamless gradient blending
  for (let sPass = 0; sPass < 2; sPass++) {
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (mask[p] < 0.15) continue;
        bufR[p] = (bufR[p] * 2 + bufR[p - 1] + bufR[p + 1] + bufR[p - w] + bufR[p + w]) / 6;
        bufG[p] = (bufG[p] * 2 + bufG[p - 1] + bufG[p + 1] + bufG[p - w] + bufG[p + w]) / 6;
        bufB[p] = (bufB[p] * 2 + bufB[p - 1] + bufB[p + 1] + bufB[p - w] + bufB[p + w]) / 6;
      }
    }
  }

  for (let p = 0; p < w * h; p++) {
    const m = mask[p];
    if (m <= 0.02) continue;
    const i = p * 4;
    const blend = Math.min(1, m * 1.15);
    // Subtle deterministic micro-texture so healed skin/sky doesn't look flat
    const grain = (((Math.sin(p * 12.9898) * 43758.5453) % 1 + 1) % 1 - 0.5) * 4;
    data[i] = Math.max(0, Math.min(255, Math.round(data[i] * (1 - blend) + (bufR[p] + grain) * blend)));
    data[i + 1] = Math.max(0, Math.min(255, Math.round(data[i + 1] * (1 - blend) + (bufG[p] + grain) * blend)));
    data[i + 2] = Math.max(0, Math.min(255, Math.round(data[i + 2] * (1 - blend) + (bufB[p] + grain) * blend)));
  }
}

export function processPixelPipeline(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  adj: ColorAdjustments,
  chroma?: ChromaKeySettings,
  dress?: DressSwapConfig,
  bgRemover?: BgRemoverSettings,
  objectRemover?: ObjectRemoverSettings
) {
  if (w < 4 || h < 4) return;
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  // 0. Magic Brush / Object Remover (runs first so remaining layers match healed content)
  if (objectRemover?.enabled && objectRemover.strokes.length > 0) {
    applyObjectRemover(data, w, h, objectRemover);
  }

  // 0.5. Auto Background Remover (Edge-cluster & foreground isolation)
  if (bgRemover?.enabled) {
    applyAutoBackgroundRemoval(data, w, h, bgRemover);
  }

  // 1. Chroma Key (Green / Blue Screen Removal)
  if (chroma?.enabled) {
    const keyRgb = hexToRgb(chroma.color);
    const maxDist = 25 + (chroma.similarity / 100) * 165;
    const featherRange = 10 + (chroma.feather / 100) * 70;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const dist = Math.sqrt(
        (r - keyRgb.r) * (r - keyRgb.r) +
          (g - keyRgb.g) * (g - keyRgb.g) +
          (b - keyRgb.b) * (b - keyRgb.b)
      );
      if (dist < maxDist) {
        data[i + 3] = 0;
      } else if (dist < maxDist + featherRange) {
        const alphaScale = (dist - maxDist) / featherRange;
        data[i + 3] = Math.round(data[i + 3] * alphaScale);
        // Subtle green spill suppression if keying greenish colors
        if (keyRgb.g > keyRgb.r && keyRgb.g > keyRgb.b) {
          data[i + 1] = Math.min(data[i + 1], Math.max(r, b) + 12);
        }
      }
    }
  }

  // 2. Dress / Garment Color & Fabric Swap (Preserving real fabric folds & shading)
  if (dress?.enabled && (dress.strokes.length > 0 || dress.colorSampleSeeds.length > 0)) {
    const targetRgb = hexToRgb(dress.targetHex);
    const [targetH, targetS, targetL] = rgbToHsl(targetRgb.r, targetRgb.g, targetRgb.b);
    const strength = Math.max(0, Math.min(1, dress.blendStrength));

    const mask = new Float32Array(w * h);

    if (dress.colorSampleSeeds.length > 0) {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx4 = (y * w + x) * 4;
          const pr = data[idx4];
          const pg = data[idx4 + 1];
          const pb = data[idx4 + 2];
          let maxW = 0;
          for (const seed of dress.colorSampleSeeds) {
            const d = Math.sqrt(
              (pr - seed.r) * (pr - seed.r) +
                (pg - seed.g) * (pg - seed.g) +
                (pb - seed.b) * (pb - seed.b)
            );
            const tol = seed.tolerance || 55;
            if (d < tol) {
              const weight = 1 - Math.pow(d / tol, 1.8);
              if (weight > maxW) maxW = weight;
            }
          }
          if (maxW > 0) mask[y * w + x] = maxW;
        }
      }
    }

    for (const st of dress.strokes) {
      const cx = st.x * w;
      const cy = st.y * h;
      const rad = Math.max(4, st.radius * Math.min(w, h));
      const rSq = rad * rad;
      const x0 = Math.max(0, Math.floor(cx - rad));
      const x1 = Math.min(w - 1, Math.ceil(cx + rad));
      const y0 = Math.max(0, Math.floor(cy - rad));
      const y1 = Math.min(h - 1, Math.ceil(cy + rad));

      for (let y = y0; y <= y1; y++) {
        const dy = y - cy;
        for (let x = x0; x <= x1; x++) {
          const dx = x - cx;
          const dSq = dx * dx + dy * dy;
          if (dSq <= rSq) {
            const falloff = 1 - Math.sqrt(dSq) / rad;
            const soft = Math.min(1, falloff * 2.2);
            const mIdx = y * w + x;
            if (st.erase) {
              mask[mIdx] = Math.max(0, mask[mIdx] - soft);
            } else {
              mask[mIdx] = Math.max(mask[mIdx], soft);
            }
          }
        }
      }
    }

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const m = mask[y * w + x] * strength;
        if (m <= 0.01) continue;

        const i = (y * w + x) * 4;
        const origR = data[i];
        const origG = data[i + 1];
        const origB = data[i + 2];

        const [, , origL] = rgbToHsl(origR, origG, origB);
        let newL = origL * (0.62 + 0.68 * targetL);
        let newS = targetS;

        if (dress.fabricPattern === 'silk') {
          const sheen = Math.sin((x + y) * 0.08) * 0.06;
          newL = Math.max(0.05, Math.min(0.95, newL + sheen));
          newS = Math.min(1, newS * 1.1);
        } else if (dress.fabricPattern === 'velvet') {
          newL = Math.max(0.03, newL * 0.84);
          newS = Math.min(1, newS * 1.15);
        } else if (dress.fabricPattern === 'denim') {
          const weave = (x + y) % 4 === 0 ? 0.04 : -0.02;
          newL = Math.max(0.04, Math.min(0.9, newL + weave));
          newS = newS * 0.78;
        } else if (dress.fabricPattern === 'zari') {
          const motif = Math.sin(x * 0.25) * Math.cos(y * 0.25);
          if (motif > 0.62) {
            const [gr, gg, gb] = [235, 185, 72];
            data[i] = Math.round(origR * (1 - m) + gr * m);
            data[i + 1] = Math.round(origG * (1 - m) + gg * m);
            data[i + 2] = Math.round(origB * (1 - m) + gb * m);
            continue;
          }
        }

        const [tr, tg, tb] = hslToRgb(targetH, newS, Math.max(0.02, Math.min(0.98, newL)));
        data[i] = Math.round(origR * (1 - m) + tr * m);
        data[i + 1] = Math.round(origG * (1 - m) + tg * m);
        data[i + 2] = Math.round(origB * (1 - m) + tb * m);
      }
    }
  }

  // 3. Tone Recovery (Highlights, Shadows) & Vibrance
  const hasToneOrVib = adj.highlights !== 0 || adj.shadows !== 0 || adj.vibrance !== 0;
  if (hasToneOrVib) {
    const hiShift = (adj.highlights / 100) * 48;
    const shShift = (adj.shadows / 100) * 58;
    const vib = adj.vibrance / 100;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      if (adj.shadows !== 0) {
        const shWeight = Math.pow(1 - lum, 2.2);
        r += shShift * shWeight;
        g += shShift * shWeight;
        b += shShift * shWeight;
      }
      if (adj.highlights !== 0) {
        const hiWeight = Math.pow(lum, 2.2);
        r += hiShift * hiWeight;
        g += hiShift * hiWeight;
        b += hiShift * hiWeight;
      }

      if (adj.vibrance !== 0) {
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const sat = (maxC - minC) / 255;
        const avg = (r + g + b) / 3;
        const amt = vib * (1 - sat) * 0.9;
        r += (r - avg) * amt;
        g += (g - avg) * amt;
        b += (b - avg) * amt;
      }

      data[i] = Math.max(0, Math.min(255, Math.round(r)));
      data[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
      data[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
    }
  }

  // 4. Sharpen / Clarity / Skin Smooth (3x3 spatial convolution)
  const sharpAmt = adj.sharpen / 100;
  const clarityAmt = adj.clarity / 100;
  const smoothAmt = adj.skinSmooth / 100;

  if (sharpAmt > 0.01 || clarityAmt > 0.01 || smoothAmt > 0.01) {
    const src = new Uint8ClampedArray(data);
    const totalSharp = sharpAmt * 1.15 + clarityAmt * 0.65;

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = (y * w + x) * 4;
        if (src[idx + 3] === 0) continue;

        const top = ((y - 1) * w + x) * 4;
        const bot = ((y + 1) * w + x) * 4;
        const lft = (y * w + (x - 1)) * 4;
        const rgt = (y * w + (x + 1)) * 4;

        for (let c = 0; c < 3; c++) {
          const center = src[idx + c];
          const avgNeighbors =
            (src[top + c] + src[bot + c] + src[lft + c] + src[rgt + c]) * 0.25;

          let val = center;
          if (smoothAmt > 0.01 && Math.abs(center - avgNeighbors) < 26) {
            val = val * (1 - smoothAmt * 0.55) + avgNeighbors * (smoothAmt * 0.55);
          }

          if (totalSharp > 0.01) {
            const detail = center - avgNeighbors;
            val += detail * totalSharp;
          }

          data[idx + c] = Math.max(0, Math.min(255, Math.round(val)));
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

/**
 * Offline Smart Color Match & Auto-Enhance analyzer.
 * Samples luminance histogram, shadow/highlight clipping, and R/B color balance
 * to compute natural HDR grading + portrait skin polish.
 */
export function computeSmartAutoEnhance(
  source?: HTMLImageElement | HTMLVideoElement | null
): ColorAdjustments {
  const base: ColorAdjustments = {
    brightness: 6,
    contrast: 16,
    saturation: 12,
    exposure: 0,
    temperature: 4,
    blur: 0,
    vignette: 14,
    sharpen: 32,
    clarity: 28,
    highlights: -18,
    shadows: 24,
    skinSmooth: 22,
    vibrance: 24,
  };

  if (!source) return base;
  const sw = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const sh = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
  if (!sw || !sh) return base;

  try {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return base;
    ctx.drawImage(source, 0, 0, 96, 96);
    const { data } = ctx.getImageData(0, 0, 96, 96);

    let lumSum = 0;
    let rSum = 0;
    let bSum = 0;
    let darkCount = 0;
    let brightCount = 0;
    const total = 96 * 96;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      lumSum += lum;
      rSum += r;
      bSum += b;
      if (lum < 55) darkCount++;
      if (lum > 215) brightCount++;
    }

    const avgLum = lumSum / total;
    const avgR = rSum / total;
    const avgB = bSum / total;
    const darkRatio = darkCount / total;
    const brightRatio = brightCount / total;

    const brightness = Math.max(-18, Math.min(24, Math.round((128 - avgLum) * 0.22)));
    const shadows = Math.max(0, Math.min(48, Math.round(14 + darkRatio * 80)));
    const highlights = Math.max(-45, Math.min(10, Math.round(-10 - brightRatio * 90)));
    const temperature = Math.max(-22, Math.min(22, Math.round((avgB - avgR) * 0.18)));

    return {
      brightness,
      contrast: 16,
      saturation: 10,
      exposure: 4,
      temperature,
      blur: 0,
      vignette: 14,
      sharpen: 34,
      clarity: 28,
      highlights,
      shadows,
      skinSmooth: 22,
      vibrance: 26,
    };
  } catch {
    return base;
  }
}
