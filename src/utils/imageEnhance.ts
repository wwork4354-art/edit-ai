import { ChromaKeySettings, ColorAdjustments, DressSwapConfig } from '../types/editor';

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
  dress?: DressSwapConfig
): boolean {
  if (chroma?.enabled) return true;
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

export function processPixelPipeline(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  adj: ColorAdjustments,
  chroma?: ChromaKeySettings,
  dress?: DressSwapConfig
) {
  if (w < 4 || h < 4) return;
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  // 1. Chroma Key (Green / Blue Screen Removal)
  if (chroma?.enabled) {
    const keyRgb = hexToRgb(chroma.color);
    const maxDist = 25 + (chroma.similarity / 100) * 165;
    const featherRange = 10 + (chroma.feather / 100) * 70;

    for (let i = 0; i < data.length; i += 4) {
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

    // Precompute brush mask buffer (lightweight float mask)
    const mask = new Float32Array(w * h);

    // Apply color-seed region matching if seeds exist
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

    // Apply brush strokes (paint or erase)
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

    // Apply luminance-preserving outfit color + fabric pattern transfer
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const m = mask[y * w + x] * strength;
        if (m <= 0.01) continue;

        const i = (y * w + x) * 4;
        const origR = data[i];
        const origG = data[i + 1];
        const origB = data[i + 2];

        const [, , origL] = rgbToHsl(origR, origG, origB);
        // Blend lightness gracefully toward target lightness while keeping fold contrast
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
          const weave = ((x + y) % 4 === 0 ? 0.04 : -0.02);
          newL = Math.max(0.04, Math.min(0.9, newL + weave));
          newS = newS * 0.78;
        } else if (dress.fabricPattern === 'zari') {
          const motif = Math.sin(x * 0.25) * Math.cos(y * 0.25);
          if (motif > 0.62) {
            // Subtle gold embroidery highlight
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
          // Skin tone smooth (edge-preserving gentle bilateral feel)
          if (smoothAmt > 0.01 && Math.abs(center - avgNeighbors) < 26) {
            val = val * (1 - smoothAmt * 0.55) + avgNeighbors * (smoothAmt * 0.55);
          }

          // Unsharp mask sharpening & clarity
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
