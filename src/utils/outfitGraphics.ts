import { OutfitOverlayTemplate } from '../data/presets';

const outfitUrlCache = new Map<string, string>();

export function getOutfitOverlayDataUrl(template: OutfitOverlayTemplate): string {
  const existing = outfitUrlCache.get(template.id);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 520;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const p = template.primaryColor;
  const a = template.accentColor;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;

  if (template.id === 'outfit-tuxedo' || template.id === 'outfit-denim') {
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
    // Mandarin Collar & Placket embroidery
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
    // Pocket square / cuff trim
    ctx.fillRect(156, 170, 48, 12);
  } else if (template.id === 'outfit-gown') {
    // Flowing Evening Gown / Party Dress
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
    // Waist belt & shimmer folds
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
    // Drawstrings & kangaroo pocket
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
  outfitUrlCache.set(template.id, dataUrl);
  return dataUrl;
}
