import { OutfitOverlayTemplate } from '../data/presets';

const outfitUrlCache = new Map<string, string>();

function drawShoe(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  flip: boolean,
  id: string,
  p: string,
  a: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip ? -scale : scale, scale);

  if (id === 'shoes-formal-oxford' || id === 'shoes-brown-boot') {
    const bootHeight = id === 'shoes-brown-boot' ? -72 : -22;
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.moveTo(-78, 30);
    ctx.lineTo(-76, bootHeight);
    ctx.quadraticCurveTo(-55, bootHeight - 16, -24, bootHeight);
    ctx.lineTo(-10, -4);
    ctx.quadraticCurveTo(45, 2, 86, 18);
    ctx.quadraticCurveTo(96, 32, 74, 38);
    ctx.lineTo(-78, 38);
    ctx.closePath();
    ctx.fill();

    // Sole
    ctx.fillStyle = '#09090B';
    ctx.fillRect(-78, 34, 160, 10);
    // Heel
    ctx.fillRect(-78, 38, 42, 14);
    // Gloss shine
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(20, 8);
    ctx.quadraticCurveTo(56, 14, 72, 24);
    ctx.stroke();
    // Side elastic / stitch
    ctx.strokeStyle = a;
    ctx.lineWidth = 2.5;
    if (id === 'shoes-brown-boot') {
      ctx.fillStyle = '#1C1917';
      ctx.fillRect(-62, bootHeight + 10, 26, 40);
    } else {
      ctx.beginPath();
      ctx.moveTo(-18, -6);
      ctx.lineTo(14, 4);
      ctx.stroke();
    }
  } else if (id === 'shoes-gold-khussa') {
    // Traditional embroidered khussa / loafer
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.moveTo(-78, 28);
    ctx.lineTo(-68, -14);
    ctx.quadraticCurveTo(-20, 6, 30, 8);
    ctx.quadraticCurveTo(86, 6, 98, -18);
    ctx.quadraticCurveTo(100, 18, 76, 34);
    ctx.lineTo(-76, 34);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = a;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-58, 18);
    ctx.quadraticCurveTo(10, 26, 82, 4);
    ctx.stroke();
    for (let dx = -42; dx <= 52; dx += 22) {
      ctx.fillStyle = a;
      ctx.beginPath();
      ctx.arc(dx, 18, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#451A03';
    ctx.fillRect(-76, 32, 152, 8);
  } else {
    // Sneaker / High-Top / Runner
    const topY = id === 'shoes-red-hightop' ? -66 : -30;
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.moveTo(-78, 28);
    ctx.lineTo(-74, topY);
    ctx.lineTo(-22, topY + 6);
    ctx.lineTo(-2, -2);
    ctx.quadraticCurveTo(46, -2, 86, 16);
    ctx.lineTo(88, 30);
    ctx.closePath();
    ctx.fill();

    // Accent stripe
    ctx.fillStyle = a;
    ctx.beginPath();
    ctx.moveTo(-54, 16);
    ctx.lineTo(28, -4);
    ctx.lineTo(42, 4);
    ctx.lineTo(-42, 24);
    ctx.closePath();
    ctx.fill();

    // Laces
    ctx.strokeStyle = id === 'shoes-white-sneaker' ? '#334155' : '#F8FAFC';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const ly = topY + 18 + i * 10;
      if (ly > 8) break;
      ctx.beginPath();
      ctx.moveTo(-26 + i * 8, ly);
      ctx.lineTo(-8 + i * 8, ly + 4);
      ctx.stroke();
    }

    // Thick sporty sole
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.roundRect(-80, 26, 172, 16, 7);
    ctx.fill();
    ctx.fillStyle = a;
    ctx.fillRect(-76, 35, 164, 5);
  }

  ctx.restore();
}

function drawCap(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  id: string,
  p: string,
  a: string
) {
  const cx = w / 2;
  const cy = h / 2 + 20;

  if (id === 'cap-fedora') {
    // Wide brim
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 40, 215, 38, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crown
    ctx.beginPath();
    ctx.moveTo(cx - 122, cy + 36);
    ctx.quadraticCurveTo(cx - 115, cy - 120, cx - 25, cy - 105);
    ctx.quadraticCurveTo(cx, cy - 88, cx + 25, cy - 105);
    ctx.quadraticCurveTo(cx + 115, cy - 120, cx + 122, cy + 36);
    ctx.closePath();
    ctx.fill();

    // Ribbon band
    ctx.shadowBlur = 0;
    ctx.fillStyle = a;
    ctx.fillRect(cx - 119, cy + 4, 238, 22);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(cx - 119, cy + 4, 238, 6);
  } else if (id === 'cap-beanie') {
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.moveTo(cx - 155, cy + 45);
    ctx.quadraticCurveTo(cx - 165, cy - 140, cx, cy - 150);
    ctx.quadraticCurveTo(cx + 165, cy - 140, cx + 155, cy + 45);
    ctx.closePath();
    ctx.fill();

    // Knit rib lines
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 3;
    for (let x = -125; x <= 125; x += 25) {
      ctx.beginPath();
      ctx.moveTo(cx + x, cy - 2);
      ctx.lineTo(cx + x, cy + 68);
      ctx.stroke();
    }
    // Folded cuff
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.roundRect(cx - 162, cy - 8, 324, 76, 18);
    ctx.fill();
    ctx.strokeStyle = a;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(cx - 162, cy - 8, 324, 76, 18);
    ctx.stroke();
  } else if (id === 'cap-bucket') {
    // Crown
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.moveTo(cx - 135, cy + 4);
    ctx.lineTo(cx - 110, cy - 110);
    ctx.quadraticCurveTo(cx, cy - 128, cx + 110, cy - 110);
    ctx.lineTo(cx + 135, cy + 4);
    ctx.closePath();
    ctx.fill();
    // Sloping brim
    ctx.beginPath();
    ctx.moveTo(cx - 135, cy);
    ctx.lineTo(cx - 210, cy + 68);
    ctx.quadraticCurveTo(cx, cy + 108, cx + 210, cy + 68);
    ctx.lineTo(cx + 135, cy);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = a;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 135, cy);
    ctx.quadraticCurveTo(cx, cy + 28, cx + 135, cy);
    ctx.stroke();
  } else {
    // Baseball / Snapback / Dad Cap
    ctx.fillStyle = p;
    // Dome
    ctx.beginPath();
    ctx.moveTo(cx - 148, cy + 32);
    ctx.quadraticCurveTo(cx - 148, cy - 128, cx, cy - 134);
    ctx.quadraticCurveTo(cx + 148, cy - 128, cx + 148, cy + 32);
    ctx.closePath();
    ctx.fill();

    // Panel seam lines
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 134);
    ctx.quadraticCurveTo(cx - 70, cy - 55, cx - 80, cy + 24);
    ctx.moveTo(cx, cy - 134);
    ctx.quadraticCurveTo(cx + 70, cy - 55, cx + 80, cy + 24);
    ctx.stroke();

    // Top button
    ctx.fillStyle = a;
    ctx.beginPath();
    ctx.arc(cx, cy - 134, 9, 0, Math.PI * 2);
    ctx.fill();

    // Curved front visor / brim
    ctx.fillStyle = id === 'cap-red-snapback' ? '#18181B' : p;
    ctx.beginPath();
    ctx.moveTo(cx - 148, cy + 26);
    ctx.quadraticCurveTo(cx, cy - 14, cx + 148, cy + 26);
    ctx.quadraticCurveTo(cx + 185, cy + 66, cx + 100, cy + 82);
    ctx.quadraticCurveTo(cx, cy + 96, cx - 100, cy + 82);
    ctx.quadraticCurveTo(cx - 185, cy + 66, cx - 148, cy + 26);
    ctx.closePath();
    ctx.fill();

    // Visor trim
    ctx.strokeStyle = a;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 148, cy + 26);
    ctx.quadraticCurveTo(cx, cy - 10, cx + 148, cy + 26);
    ctx.stroke();

    // Front emblem ring
    ctx.fillStyle = a;
    ctx.beginPath();
    ctx.arc(cx, cy - 42, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.arc(cx, cy - 42, 8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGlasses(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  id: string,
  p: string,
  a: string
) {
  const cx = w / 2;
  const cy = h / 2;

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (id === 'glasses-neon') {
    // Futuristic Cyber Neon Visor
    const grad = ctx.createLinearGradient(cx - 210, cy - 40, cx + 210, cy + 60);
    grad.addColorStop(0, p);
    grad.addColorStop(0.5, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, a);

    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.moveTo(cx - 215, cy - 46);
    ctx.lineTo(cx + 215, cy - 46);
    ctx.lineTo(cx + 195, cy + 44);
    ctx.lineTo(cx + 28, cy + 52);
    ctx.lineTo(cx, cy + 12);
    ctx.lineTo(cx - 28, cy + 52);
    ctx.lineTo(cx - 195, cy + 44);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.strokeStyle = p;
    ctx.lineWidth = 8;
    ctx.stroke();

    // Shine streak
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.moveTo(cx - 160, cy - 36);
    ctx.lineTo(cx - 95, cy - 36);
    ctx.lineTo(cx - 125, cy + 36);
    ctx.lineTo(cx - 180, cy + 36);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'glasses-aviator') {
    // Classic Aviator teardrop lenses + thin metallic bridge
    ctx.strokeStyle = p;
    ctx.lineWidth = 8;
    // Double nose bridge
    ctx.beginPath();
    ctx.moveTo(cx - 34, cy - 44);
    ctx.lineTo(cx + 34, cy - 44);
    ctx.moveTo(cx - 24, cy - 12);
    ctx.quadraticCurveTo(cx, cy - 28, cx + 24, cy - 12);
    ctx.stroke();

    for (const dir of [-1, 1]) {
      const lx = cx + dir * 108;
      ctx.fillStyle = a;
      ctx.globalAlpha = 0.86;
      ctx.beginPath();
      ctx.moveTo(lx - dir * 74, cy - 38);
      ctx.quadraticCurveTo(lx + dir * 72, cy - 48, lx + dir * 84, cy - 4);
      ctx.quadraticCurveTo(lx + dir * 82, cy + 68, lx + dir * 8, cy + 72);
      ctx.quadraticCurveTo(lx - dir * 68, cy + 68, lx - dir * 78, cy - 2);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();

      // Glare
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.32)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(lx - 34, cy - 24);
      ctx.lineTo(lx - 6, cy + 34);
      ctx.stroke();
      ctx.strokeStyle = p;
      ctx.lineWidth = 8;
    }
  } else if (id === 'glasses-round') {
    ctx.strokeStyle = p;
    ctx.lineWidth = 11;
    // Bridge
    ctx.beginPath();
    ctx.moveTo(cx - 28, cy - 6);
    ctx.quadraticCurveTo(cx, cy - 22, cx + 28, cy - 6);
    ctx.stroke();

    for (const dir of [-1, 1]) {
      const lx = cx + dir * 104;
      ctx.fillStyle = a;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(lx, cy, 74, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(lx, cy, 52, Math.PI * 1.15, Math.PI * 1.48);
      ctx.stroke();
      ctx.strokeStyle = p;
      ctx.lineWidth = 11;
    }
  } else {
    // Wayfarer / Clear / Rose frames
    const isClear = id === 'glasses-clear';
    ctx.fillStyle = isClear ? 'rgba(255,255,255,0.18)' : a;
    ctx.strokeStyle = p;
    ctx.lineWidth = isClear ? 14 : 16;

    // Top bar / bridge
    ctx.beginPath();
    ctx.moveTo(cx - 32, cy - 24);
    ctx.lineTo(cx + 32, cy - 24);
    ctx.stroke();

    for (const dir of [-1, 1]) {
      const x = dir === -1 ? cx - 200 : cx + 24;
      ctx.globalAlpha = isClear ? 0.55 : id === 'glasses-rose' ? 0.72 : 0.92;
      ctx.beginPath();
      ctx.roundRect(x, cy - 48, 176, 108, [18, 18, 42, 42]);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();

      // Glint
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.38)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x + 28, cy - 30);
      ctx.lineTo(x + 62, cy + 36);
      ctx.stroke();
      ctx.strokeStyle = p;
      ctx.lineWidth = isClear ? 14 : 16;
    }
  }
}

export function getOutfitOverlayDataUrl(
  template: OutfitOverlayTemplate,
  overridePrimaryColor?: string
): string {
  const p = overridePrimaryColor || template.primaryColor;
  const a = template.accentColor;
  const cacheKey = `${template.id}:${p}`;
  const existing = outfitUrlCache.get(cacheKey);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  if (template.kind === 'glasses') {
    canvas.width = 560;
    canvas.height = 240;
  } else if (template.kind === 'cap') {
    canvas.width = 520;
    canvas.height = 380;
  } else if (template.kind === 'shoes') {
    canvas.width = 540;
    canvas.height = 260;
  } else {
    canvas.width = 520;
    canvas.height = 640;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.42)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 8;

  if (template.kind === 'shoes') {
    // Draw a matched pair of shoes
    drawShoe(ctx, w * 0.28, h * 0.56, 1.05, true, template.id, p, a);
    drawShoe(ctx, w * 0.72, h * 0.56, 1.05, false, template.id, p, a);
  } else if (template.kind === 'cap') {
    drawCap(ctx, w, h, template.id, p, a);
  } else if (template.kind === 'glasses') {
    drawGlasses(ctx, w, h, template.id, p, a);
  } else if (template.id === 'outfit-tuxedo' || template.id === 'outfit-denim') {
    // Jacket shoulders & torso
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.moveTo(190, 48);
    ctx.lineTo(95, 92);
    ctx.lineTo(35, 360);
    ctx.lineTo(108, 378);
    ctx.lineTo(132, 200);
    ctx.lineTo(126, 540);
    ctx.lineTo(394, 540);
    ctx.lineTo(388, 200);
    ctx.lineTo(412, 378);
    ctx.lineTo(485, 360);
    ctx.lineTo(425, 92);
    ctx.lineTo(330, 48);
    ctx.quadraticCurveTo(260, 88, 190, 48);
    ctx.closePath();
    ctx.fill();

    // Inner shirt V
    ctx.shadowBlur = 0;
    ctx.fillStyle = a;
    ctx.beginPath();
    ctx.moveTo(205, 54);
    ctx.lineTo(315, 54);
    ctx.lineTo(260, 260);
    ctx.closePath();
    ctx.fill();

    // Lapels
    ctx.fillStyle = template.id === 'outfit-tuxedo' ? '#09090B' : '#1E40AF';
    ctx.beginPath();
    ctx.moveTo(200, 52);
    ctx.lineTo(260, 260);
    ctx.lineTo(165, 165);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(320, 52);
    ctx.lineTo(260, 260);
    ctx.lineTo(355, 165);
    ctx.closePath();
    ctx.fill();

    if (template.id === 'outfit-tuxedo') {
      // Bowtie
      ctx.fillStyle = '#09090B';
      ctx.beginPath();
      ctx.moveTo(230, 74);
      ctx.lineTo(260, 86);
      ctx.lineTo(230, 98);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(290, 74);
      ctx.lineTo(260, 86);
      ctx.lineTo(290, 98);
      ctx.closePath();
      ctx.fill();
    } else {
      // Denim seams & pockets
      ctx.strokeStyle = a;
      ctx.lineWidth = 3;
      ctx.strokeRect(160, 230, 62, 68);
      ctx.strokeRect(298, 230, 62, 68);
    }
  } else if (template.id === 'outfit-sherwani' || template.id === 'outfit-kurta') {
    // Mandarin collar long coat / kurta
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.moveTo(198, 44);
    ctx.lineTo(100, 90);
    ctx.lineTo(42, 370);
    ctx.lineTo(112, 386);
    ctx.lineTo(136, 200);
    ctx.lineTo(122, 600);
    ctx.lineTo(398, 600);
    ctx.lineTo(384, 200);
    ctx.lineTo(408, 386);
    ctx.lineTo(478, 370);
    ctx.lineTo(420, 90);
    ctx.lineTo(322, 44);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = a;
    ctx.lineWidth = 5;
    ctx.strokeRect(204, 34, 112, 26);

    ctx.fillStyle = a;
    ctx.fillRect(256, 60, 8, 250);
    for (let y = 90; y <= 290; y += 36) {
      ctx.beginPath();
      ctx.arc(260, y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillRect(156, 170, 48, 12);
  } else if (template.id === 'outfit-gown') {
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.moveTo(195, 70);
    ctx.quadraticCurveTo(260, 125, 325, 70);
    ctx.lineTo(345, 220);
    ctx.quadraticCurveTo(445, 420, 465, 610);
    ctx.lineTo(55, 610);
    ctx.quadraticCurveTo(75, 420, 175, 220);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = a;
    ctx.fillRect(172, 224, 176, 14);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(220, 250);
    ctx.lineTo(175, 595);
    ctx.moveTo(260, 250);
    ctx.lineTo(260, 595);
    ctx.moveTo(300, 250);
    ctx.lineTo(345, 595);
    ctx.stroke();
  } else {
    // Streetwear Hoodie
    ctx.fillStyle = p;
    ctx.beginPath();
    ctx.moveTo(180, 46);
    ctx.quadraticCurveTo(260, 10, 340, 46);
    ctx.lineTo(435, 102);
    ctx.lineTo(485, 370);
    ctx.lineTo(410, 388);
    ctx.lineTo(385, 210);
    ctx.lineTo(385, 520);
    ctx.lineTo(135, 520);
    ctx.lineTo(135, 210);
    ctx.lineTo(110, 388);
    ctx.lineTo(35, 370);
    ctx.lineTo(85, 102);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = a;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(238, 76);
    ctx.lineTo(234, 178);
    ctx.moveTo(282, 76);
    ctx.lineTo(286, 178);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(175, 355);
    ctx.lineTo(345, 355);
    ctx.lineTo(370, 470);
    ctx.lineTo(150, 470);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
  const dataUrl = canvas.toDataURL('image/png');
  // Limit cache size so RAM stays tiny on mobile
  if (outfitUrlCache.size > 48) {
    const firstKey = outfitUrlCache.keys().next().value;
    if (firstKey) outfitUrlCache.delete(firstKey);
  }
  outfitUrlCache.set(cacheKey, dataUrl);
  return dataUrl;
}
