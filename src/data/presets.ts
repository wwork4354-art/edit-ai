import {
  AspectRatio,
  ColorAdjustments,
  FilterPresetId,
  MediaItem,
  ProjectState,
  TextData,
  TimelineClip,
  TransitionType,
  VideoEffectId,
} from '../types/editor';

export const DEFAULT_ADJUSTMENTS: ColorAdjustments = {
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
};

export const ASPECT_RATIOS: Record<
  AspectRatio,
  { label: string; width: number; height: number; tag: string }
> = {
  '16:9': { label: '16:9', width: 1280, height: 720, tag: 'YouTube / Wide' },
  '9:16': { label: '9:16', width: 720, height: 1280, tag: 'TikTok / Reels' },
  '1:1': { label: '1:1', width: 1080, height: 1080, tag: 'Instagram Square' },
  '4:3': { label: '4:3', width: 1024, height: 768, tag: 'Classic Frame' },
  '3:4': { label: '3:4', width: 810, height: 1080, tag: 'Portrait Card' },
  '4:5': { label: '4:5', width: 864, height: 1080, tag: 'IG Feed Portrait' },
  '2:3': { label: '2:3', width: 720, height: 1080, tag: 'Poster / Pin' },
  '21:9': { label: '21:9', width: 1470, height: 630, tag: 'Ultra-Wide' },
  '2.35:1': { label: '2.35:1', width: 1410, height: 600, tag: 'CinemaScope' },
  '5.8"': { label: '5.8"', width: 640, height: 1386, tag: 'Full Phone Screen' },
};

export interface FilterPreset {
  id: FilterPresetId;
  name: string;
  cssPreview: string;
  adjustments: Partial<ColorAdjustments>;
}

export const FILTER_PRESETS: FilterPreset[] = [
  {
    id: 'none',
    name: 'Original',
    cssPreview: 'none',
    adjustments: { ...DEFAULT_ADJUSTMENTS },
  },
  {
    id: 'cinematic',
    name: 'Cinematic',
    cssPreview: 'contrast(1.16) saturate(0.92) sepia(0.12)',
    adjustments: { brightness: -4, contrast: 18, saturation: -10, temperature: 8, vignette: 28, clarity: 18 },
  },
  {
    id: 'vivid',
    name: 'Vivid Pop',
    cssPreview: 'contrast(1.12) saturate(1.38) brightness(1.04)',
    adjustments: { brightness: 5, contrast: 14, saturation: 36, vibrance: 24, clarity: 15 },
  },
  {
    id: 'warm',
    name: 'Golden Hour',
    cssPreview: 'sepia(0.26) saturate(1.22) brightness(1.05)',
    adjustments: { brightness: 6, contrast: 6, saturation: 18, temperature: 32, vignette: 14 },
  },
  {
    id: 'cool',
    name: 'Cool Nordic',
    cssPreview: 'hue-rotate(12deg) saturate(0.9) contrast(1.08)',
    adjustments: { brightness: 0, contrast: 10, saturation: -12, temperature: -28, vignette: 10 },
  },
  {
    id: 'noir',
    name: 'Noir B&W',
    cssPreview: 'grayscale(1) contrast(1.28) brightness(0.96)',
    adjustments: { brightness: -4, contrast: 28, saturation: -100, vignette: 35, clarity: 25 },
  },
  {
    id: 'vintage',
    name: 'Retro Film',
    cssPreview: 'sepia(0.38) contrast(0.94) brightness(1.04)',
    adjustments: { brightness: 4, contrast: -8, saturation: -18, temperature: 22, vignette: 40 },
  },
  {
    id: 'cyber',
    name: 'Teal & Amber',
    cssPreview: 'contrast(1.22) saturate(1.28) hue-rotate(-8deg)',
    adjustments: { brightness: -2, contrast: 22, saturation: 26, temperature: -16, vignette: 24 },
  },
  {
    id: 'moody',
    name: 'Moody Dark',
    cssPreview: 'brightness(0.88) contrast(1.24) saturate(0.75)',
    adjustments: { brightness: -14, contrast: 24, saturation: -24, shadows: -20, vignette: 42 },
  },
  {
    id: 'pastel',
    name: 'Soft Pastel',
    cssPreview: 'brightness(1.1) contrast(0.9) saturate(1.08)',
    adjustments: { brightness: 12, contrast: -10, saturation: 10, shadows: 18, skinSmooth: 22 },
  },
];

export const ENHANCE_PRESETS: {
  id: string;
  name: string;
  desc: string;
  adjustments: Partial<ColorAdjustments>;
}[] = [
  {
    id: 'hd-auto',
    name: '4K HD Clarity',
    desc: 'Crisp sharpness, balanced contrast & punchy color',
    adjustments: { sharpen: 45, clarity: 36, contrast: 14, vibrance: 22, shadows: 12, brightness: 4 },
  },
  {
    id: 'portrait-glow',
    name: 'Portrait Beauty',
    desc: 'Soft skin smoothing, bright eyes & warm skin tone',
    adjustments: { skinSmooth: 48, brightness: 8, shadows: 18, warmth: 10, temperature: 10, sharpen: 18, vibrance: 14 } as Partial<ColorAdjustments>,
  },
  {
    id: 'night-boost',
    name: 'Low-Light Fix',
    desc: 'Lifts dark shadows & recovers night details',
    adjustments: { brightness: 16, shadows: 42, contrast: 10, clarity: 20, sharpen: 22 },
  },
  {
    id: 'hdr-pro',
    name: 'HDR Tone Pop',
    desc: 'Deep dynamic range for landscapes & travel shots',
    adjustments: { highlights: -28, shadows: 34, clarity: 46, vibrance: 32, sharpen: 38, contrast: 12 },
  },
];

export const EFFECT_PRESETS: { id: VideoEffectId; name: string; desc: string }[] = [
  { id: 'none', name: 'None', desc: 'Clean original signal' },
  { id: 'motionBlur', name: 'Motion Blur', desc: 'Viral optical shutter drag blur' },
  { id: 'actionShake', name: 'Action Shake / Pump', desc: 'Beat-synced zoom pump & shake' },
  { id: 'neonGlow', name: 'Neon Glow', desc: 'Electric cyan-purple edge bloom' },
  { id: 'cinemaBars', name: 'Cinema Bars', desc: 'Filmstrip letterbox widescreen bars' },
  { id: 'vignette', name: 'Dark Vignette', desc: 'Soft cinema corner falloff' },
  { id: 'grain', name: '35mm Grain', desc: 'Analog film grain texture' },
  { id: 'glitch', name: 'Digital Glitch', desc: 'RGB horizontal scan shift' },
  { id: 'chromatic', name: 'Chromatic Split', desc: 'Lens aberration edge shift' },
  { id: 'vhs', name: 'VHS Tape', desc: 'Retro scanlines & tracking' },
  { id: 'pixelate', name: 'Mosaic Pixel', desc: '8-bit mosaic censor block' },
  { id: 'blur', name: 'Dream Soft', desc: 'Diffused optical softness' },
  { id: 'shake', name: 'Camera Shake', desc: 'Handheld action motion' },
  { id: 'mirror', name: 'Mirror Split', desc: 'Symmetric reflection frame' },
  { id: 'flash', name: 'Strobe Flash', desc: 'Rhythmic beat light flash' },
];

export const TRANSITION_PRESETS: { id: TransitionType; name: string; defaultDuration: number }[] = [
  { id: 'none', name: 'Cut (None)', defaultDuration: 0 },
  { id: 'dissolve', name: 'Cross Dissolve', defaultDuration: 0.7 },
  { id: 'fadeBlack', name: 'Fade to Black', defaultDuration: 0.8 },
  { id: 'fadeWhite', name: 'Flash White', defaultDuration: 0.5 },
  { id: 'slideLeft', name: 'Slide Left', defaultDuration: 0.55 },
  { id: 'slideRight', name: 'Slide Right', defaultDuration: 0.55 },
  { id: 'slideUp', name: 'Slide Up', defaultDuration: 0.55 },
  { id: 'zoomIn', name: 'Zoom Push', defaultDuration: 0.6 },
  { id: 'wipeRight', name: 'Linear Wipe', defaultDuration: 0.6 },
];

export const DRESS_COLOR_PALETTE: { name: string; hex: string; fabric: 'silk' | 'zari' | 'denim' | 'velvet' | 'none' }[] = [
  { name: 'Royal Maroon', hex: '#7F1D1D', fabric: 'silk' },
  { name: 'Emerald Velvet', hex: '#065F46', fabric: 'velvet' },
  { name: 'Midnight Navy', hex: '#1E3A8A', fabric: 'none' },
  { name: 'Jet Charcoal', hex: '#18181B', fabric: 'none' },
  { name: 'Bridal Crimson', hex: '#DC2626', fabric: 'zari' },
  { name: 'Ivory Champagne', hex: '#E7D8C9', fabric: 'silk' },
  { name: 'Rose Blush', hex: '#DB2777', fabric: 'silk' },
  { name: 'Saffron Gold', hex: '#D97706', fabric: 'zari' },
  { name: 'Classic Denim', hex: '#2563EB', fabric: 'denim' },
  { name: 'Mint Pastel', hex: '#10B981', fabric: 'silk' },
  { name: 'Plum Aubergine', hex: '#581C87', fabric: 'velvet' },
  { name: 'Cyan Neon', hex: '#00C4CC', fabric: 'none' },
];

export interface OutfitOverlayTemplate {
  id: string;
  name: string;
  category: string;
  kind: 'dress' | 'shoes' | 'cap' | 'glasses';
  primaryColor: string;
  accentColor: string;
}

export const OUTFIT_TEMPLATES: OutfitOverlayTemplate[] = [
  // DRESS / OUTFITS
  { id: 'outfit-tuxedo', name: 'Classic Black Tuxedo', category: 'Formal', kind: 'dress', primaryColor: '#16161B', accentColor: '#F8FAFC' },
  { id: 'outfit-sherwani', name: 'Royal Gold Sherwani', category: 'Ethnic', kind: 'dress', primaryColor: '#1F1B18', accentColor: '#EAB308' },
  { id: 'outfit-gown', name: 'Crimson Evening Dress', category: 'Party', kind: 'dress', primaryColor: '#B91C1C', accentColor: '#FCA5A5' },
  { id: 'outfit-denim', name: 'Street Denim Jacket', category: 'Casual', kind: 'dress', primaryColor: '#1D4ED8', accentColor: '#93C5FD' },
  { id: 'outfit-hoodie', name: 'Minimalist Hoodie', category: 'Street', kind: 'dress', primaryColor: '#27272A', accentColor: '#00E5D4' },
  { id: 'outfit-kurta', name: 'Emerald Festive Kurta', category: 'Ethnic', kind: 'dress', primaryColor: '#047857', accentColor: '#FDE68A' },

  // SHOES
  { id: 'shoes-white-sneaker', name: 'White Street Sneakers', category: 'Casual', kind: 'shoes', primaryColor: '#F8FAFC', accentColor: '#00E5D4' },
  { id: 'shoes-red-hightop', name: 'Crimson High-Tops', category: 'Street', kind: 'shoes', primaryColor: '#DC2626', accentColor: '#FFFFFF' },
  { id: 'shoes-formal-oxford', name: 'Black Formal Oxfords', category: 'Formal', kind: 'shoes', primaryColor: '#18181B', accentColor: '#52525B' },
  { id: 'shoes-gold-khussa', name: 'Royal Gold Khussa', category: 'Ethnic', kind: 'shoes', primaryColor: '#92400E', accentColor: '#FACC15' },
  { id: 'shoes-blue-runner', name: 'Navy Pro Runners', category: 'Sport', kind: 'shoes', primaryColor: '#1D4ED8', accentColor: '#38BDF8' },
  { id: 'shoes-brown-boot', name: 'Leather Chelsea Boots', category: 'Winter', kind: 'shoes', primaryColor: '#78350F', accentColor: '#D97706' },

  // CAPS / HATS
  { id: 'cap-black-baseball', name: 'Black Classic Cap', category: 'Street', kind: 'cap', primaryColor: '#18181B', accentColor: '#00E5D4' },
  { id: 'cap-red-snapback', name: 'Red Urban Snapback', category: 'Hip-Hop', kind: 'cap', primaryColor: '#DC2626', accentColor: '#F8FAFC' },
  { id: 'cap-navy-dad', name: 'Navy Casual Cap', category: 'Casual', kind: 'cap', primaryColor: '#1E3A8A', accentColor: '#FDE047' },
  { id: 'cap-fedora', name: 'Vintage Fedora Hat', category: 'Classic', kind: 'cap', primaryColor: '#3F3F46', accentColor: '#D97706' },
  { id: 'cap-beanie', name: 'Charcoal Knit Beanie', category: 'Winter', kind: 'cap', primaryColor: '#27272A', accentColor: '#A1A1AA' },
  { id: 'cap-bucket', name: 'Emerald Bucket Hat', category: 'Summer', kind: 'cap', primaryColor: '#065F46', accentColor: '#6EE7B7' },

  // GLASSES / SUNGLASSES
  { id: 'glasses-aviator', name: 'Gold Aviator Shades', category: 'Classic', kind: 'glasses', primaryColor: '#EAB308', accentColor: '#0F172A' },
  { id: 'glasses-wayfarer', name: 'Black Wayfarer Shades', category: 'Street', kind: 'glasses', primaryColor: '#111827', accentColor: '#1E293B' },
  { id: 'glasses-round', name: 'Round Retro Frames', category: 'Vintage', kind: 'glasses', primaryColor: '#B45309', accentColor: '#1F2937' },
  { id: 'glasses-clear', name: 'Transparent Clear Frame', category: 'Modern', kind: 'glasses', primaryColor: '#E2E8F0', accentColor: '#94A3B8' },
  { id: 'glasses-neon', name: 'Cyber Neon Visor', category: 'Futuristic', kind: 'glasses', primaryColor: '#00E5D4', accentColor: '#06B6D4' },
  { id: 'glasses-rose', name: 'Rose Tint Shades', category: 'Party', kind: 'glasses', primaryColor: '#F43F5E', accentColor: '#FB7185' },
];

export const TEXT_TEMPLATES: {
  id: string;
  name: string;
  previewLabel: string;
  data: TextData;
}[] = [
  {
    id: 'default-title',
    name: 'Clean Bold Title',
    previewLabel: 'ADD TITLE',
    data: {
      content: 'ADD YOUR TITLE',
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 58,
      fontWeight: 700,
      color: '#FFFFFF',
      bgColor: '#000000',
      bgOpacity: 0,
      strokeColor: '#000000',
      strokeWidth: 0,
      align: 'center',
      shadow: true,
      animation: 'fade',
      letterSpacing: 2,
    },
  },
  {
    id: 'cinema-display',
    name: 'Cinema Display',
    previewLabel: 'CINEMA',
    data: {
      content: 'MIDNIGHT IN TOKYO',
      fontFamily: 'Bebas Neue',
      fontSize: 78,
      fontWeight: 400,
      color: '#FFFFFF',
      bgColor: '#000000',
      bgOpacity: 0,
      strokeColor: '#000000',
      strokeWidth: 2,
      align: 'center',
      shadow: true,
      animation: 'pop',
      letterSpacing: 6,
    },
  },
  {
    id: 'viral-caption',
    name: 'Reels / TikTok Caption',
    previewLabel: 'Viral Caption',
    data: {
      content: 'WAIT FOR THE TRANSFORMATION',
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 40,
      fontWeight: 700,
      color: '#111114',
      bgColor: '#00E5D4',
      bgOpacity: 1,
      strokeColor: '#000000',
      strokeWidth: 0,
      align: 'center',
      shadow: false,
      animation: 'karaoke',
      letterSpacing: 0,
    },
  },
  {
    id: 'editorial-serif',
    name: 'Editorial Serif',
    previewLabel: 'Editorial',
    data: {
      content: 'Golden Horizon',
      fontFamily: 'Playfair Display',
      fontSize: 64,
      fontWeight: 700,
      color: '#F8F4EC',
      bgColor: '#000000',
      bgOpacity: 0,
      strokeColor: '#000000',
      strokeWidth: 0,
      align: 'center',
      shadow: true,
      animation: 'fade',
      letterSpacing: 1,
    },
  },
  {
    id: 'lower-third',
    name: 'Lower Third Bar',
    previewLabel: 'Speaker',
    data: {
      content: 'CHAPTER 01 · COASTAL DRIVE',
      fontFamily: 'Oswald',
      fontSize: 34,
      fontWeight: 700,
      color: '#FFFFFF',
      bgColor: '#121215',
      bgOpacity: 0.85,
      strokeColor: '#00E5D4',
      strokeWidth: 0,
      align: 'left',
      shadow: false,
      animation: 'slideUp',
      letterSpacing: 3,
    },
  },
  {
    id: 'typewriter-mono',
    name: 'Typewriter Code',
    previewLabel: 'Typewriter',
    data: {
      content: 'Shot on 35mm Film · 24fps',
      fontFamily: 'JetBrains Mono',
      fontSize: 30,
      fontWeight: 500,
      color: '#00E5D4',
      bgColor: '#0A0B0E',
      bgOpacity: 0.72,
      strokeColor: '#000000',
      strokeWidth: 0,
      align: 'center',
      shadow: false,
      animation: 'typewriter',
      letterSpacing: 1,
    },
  },
];

export interface StickerCatalogItem {
  id: string;
  name: string;
  label: string;
  color: string;
  accentColor: string;
}

export const STICKER_CATALOG: StickerCatalogItem[] = [
  { id: 'rec-badge', name: 'REC Dot', label: 'REC', color: '#EF4444', accentColor: '#FFFFFF' },
  { id: 'live-badge', name: 'LIVE Tag', label: 'LIVE', color: '#00E5D4', accentColor: '#0B1215' },
  { id: '4k-badge', name: '4K UHD', label: '4K UHD', color: '#F59E0B', accentColor: '#111114' },
  { id: 'subscribe', name: 'Subscribe', label: 'SUBSCRIBE', color: '#EF4444', accentColor: '#FFFFFF' },
  { id: 'arrow-right', name: 'Arrow Right', label: 'ARROW', color: '#00E5D4', accentColor: '#FFFFFF' },
  { id: 'star-burst', name: 'Star Spark', label: 'STAR', color: '#FBBF24', accentColor: '#FFFBEB' },
  { id: 'heart-like', name: 'Like Heart', label: 'LIKE', color: '#F43F5E', accentColor: '#FFFFFF' },
  { id: 'cinema-frame', name: 'Viewfinder', label: 'FRAME', color: '#FFFFFF', accentColor: '#00E5D4' },
  { id: 'music-note', name: 'Audio Beat', label: 'BEAT', color: '#10B981', accentColor: '#FFFFFF' },
  { id: 'flash-bolt', name: 'Energy Bolt', label: 'FLASH', color: '#F59E0B', accentColor: '#FEF3C7' },
];

function makeWaveform(seed: number, length = 48, isSfx = false): number[] {
  const arr: number[] = [];
  for (let i = 0; i < length; i++) {
    if (isSfx) {
      const env = Math.exp(-i / (length * 0.32));
      const val = 0.15 + env * (0.5 + 0.35 * Math.abs(Math.sin(i * 1.9 + seed)));
      arr.push(Math.min(1, Number(val.toFixed(2))));
    } else {
      const beat = i % 4 === 0 ? 0.3 : 0;
      const val = 0.25 + beat + 0.4 * Math.abs(Math.sin(i * 0.55 + seed) * Math.cos(i * 0.23 + seed));
      arr.push(Math.min(1, Number(val.toFixed(2))));
    }
  }
  return arr;
}

export const BUILTIN_MEDIA: MediaItem[] = [
  {
    id: 'media-tokyo',
    name: 'Tokyo Rainy Alley.jpg',
    type: 'image',
    url: '/src/assets/images/sample_tokyo_street_1797574798004.jpg',
    thumbnailUrl: '/src/assets/images/sample_tokyo_street_1797574798004.jpg',
    duration: 4.5,
    width: 1280,
    height: 720,
    isBuiltIn: true,
    category: 'Stock Scenes',
  },
  {
    id: 'media-mountain',
    name: 'Alpine Sunrise.jpg',
    type: 'image',
    url: '/src/assets/images/sample_mountain_sunrise_1797574798666.jpg',
    thumbnailUrl: '/src/assets/images/sample_mountain_sunrise_1797574798666.jpg',
    duration: 4.5,
    width: 1280,
    height: 720,
    isBuiltIn: true,
    category: 'Stock Scenes',
  },
  {
    id: 'media-coffee',
    name: 'Artisan Espresso.jpg',
    type: 'image',
    url: '/src/assets/images/sample_coffee_pour_1797574798361.jpg',
    thumbnailUrl: '/src/assets/images/sample_coffee_pour_1797574798361.jpg',
    duration: 4.0,
    width: 1280,
    height: 720,
    isBuiltIn: true,
    category: 'Stock Scenes',
  },
  {
    id: 'media-coastal',
    name: 'Coastal Sunset Drive.jpg',
    type: 'image',
    url: '/src/assets/images/sample_coastal_road_1797574800057.jpg',
    thumbnailUrl: '/src/assets/images/sample_coastal_road_1797574800057.jpg',
    duration: 4.5,
    width: 1280,
    height: 720,
    isBuiltIn: true,
    category: 'Stock Scenes',
  },
];

export const BUILTIN_AUDIO: MediaItem[] = [
  {
    id: 'audio-lofi',
    name: 'Lo-Fi Sunset Groove',
    artist: 'Chill Studio',
    type: 'audio',
    url: 'synth://lofi-sunset',
    duration: 16,
    isBuiltIn: true,
    synthPreset: 'lofi-sunset',
    category: 'Songs',
    tags: ['lofi', 'chill', 'vlog', 'study', 'relax', 'sunset', 'beat'],
    waveform: makeWaveform(1.2, 64),
  },
  {
    id: 'audio-bollywood',
    name: 'Ishq Romantic Strings',
    artist: 'Desi Acoustic',
    type: 'audio',
    url: 'synth://bollywood-strings',
    duration: 16,
    isBuiltIn: true,
    synthPreset: 'bollywood-strings',
    category: 'Songs',
    tags: ['hindi', 'bollywood', 'romantic', 'love', 'wedding', 'song', 'slow', 'indian'],
    waveform: makeWaveform(2.1, 64),
  },
  {
    id: 'audio-phonk',
    name: 'Drift Phonk Overdrive',
    artist: 'BassLab',
    type: 'audio',
    url: 'synth://desi-phonk',
    duration: 16,
    isBuiltIn: true,
    synthPreset: 'desi-phonk',
    category: 'Songs',
    tags: ['phonk', 'sigma', 'car', 'gym', 'edit', 'hard', 'bass', 'reels'],
    waveform: makeWaveform(8.4, 64),
  },
  {
    id: 'audio-bhangra',
    name: 'Punjabi Dhol Party',
    artist: 'Desi Groove',
    type: 'audio',
    url: 'synth://punjabi-bhangra',
    duration: 16,
    isBuiltIn: true,
    synthPreset: 'punjabi-bhangra',
    category: 'Songs',
    tags: ['punjabi', 'bhangra', 'dance', 'party', 'wedding', 'desi', 'dhol', 'song'],
    waveform: makeWaveform(4.3, 64),
  },
  {
    id: 'audio-upbeat',
    name: 'Upbeat Travel Vlog',
    artist: 'Neon Waves',
    type: 'audio',
    url: 'synth://upbeat-vlog',
    duration: 16,
    isBuiltIn: true,
    synthPreset: 'upbeat-vlog',
    category: 'Songs',
    tags: ['upbeat', 'travel', 'vlog', 'pop', 'happy', 'youtube', 'energetic'],
    waveform: makeWaveform(3.7, 64),
  },
  {
    id: 'audio-sadpiano',
    name: 'Midnight Sad Piano',
    artist: 'Aarav Keys',
    type: 'audio',
    url: 'synth://sad-piano',
    duration: 16,
    isBuiltIn: true,
    synthPreset: 'sad-piano',
    category: 'Songs',
    tags: ['sad', 'emotional', 'piano', 'broken', 'story', 'poetry', 'shayari'],
    waveform: makeWaveform(7.1, 64),
  },
  {
    id: 'audio-trap808',
    name: 'Street Trap 808',
    artist: '808 Cartel',
    type: 'audio',
    url: 'synth://trap-808',
    duration: 16,
    isBuiltIn: true,
    synthPreset: 'trap-808',
    category: 'Songs',
    tags: ['rap', 'hiphop', 'trap', '808', 'street', 'fashion', 'urban'],
    waveform: makeWaveform(9.2, 64),
  },
  {
    id: 'audio-cinematic',
    name: 'Cinematic Horizon Pad',
    artist: 'Hans Studio',
    type: 'audio',
    url: 'synth://cinematic-pad',
    duration: 16,
    isBuiltIn: true,
    synthPreset: 'cinematic-pad',
    category: 'Songs',
    tags: ['cinematic', 'epic', 'trailer', 'documentary', 'ambient', 'dramatic'],
    waveform: makeWaveform(5.1, 64),
  },
  {
    id: 'audio-dreampop',
    name: 'Aesthetic Dream Pop',
    artist: 'Velvet Sky',
    type: 'audio',
    url: 'synth://dream-pop',
    duration: 16,
    isBuiltIn: true,
    synthPreset: 'dream-pop',
    category: 'Songs',
    tags: ['aesthetic', 'reels', 'fashion', 'outfit', 'dress', 'trending', 'pop'],
    waveform: makeWaveform(6.6, 64),
  },
  {
    id: 'audio-synthwave',
    name: 'Retro Synthwave Night',
    artist: 'Cyber 84',
    type: 'audio',
    url: 'synth://retro-synthwave',
    duration: 16,
    isBuiltIn: true,
    synthPreset: 'retro-synthwave',
    category: 'Songs',
    tags: ['synthwave', 'retro', '80s', 'night', 'neon', 'tokyo', 'drive'],
    waveform: makeWaveform(3.1, 64),
  },
  {
    id: 'audio-acoustic',
    name: 'Morning Coffee Acoustic',
    artist: 'Indie Folk',
    type: 'audio',
    url: 'synth://acoustic-coffee',
    duration: 16,
    isBuiltIn: true,
    synthPreset: 'acoustic-coffee',
    category: 'Songs',
    tags: ['acoustic', 'guitar', 'morning', 'coffee', 'soft', 'lifestyle'],
    waveform: makeWaveform(1.9, 64),
  },
  {
    id: 'audio-motivational',
    name: 'Motivational Rise',
    artist: 'Peak Audio',
    type: 'audio',
    url: 'synth://motivational-rise',
    duration: 16,
    isBuiltIn: true,
    synthPreset: 'motivational-rise',
    category: 'Songs',
    tags: ['motivation', 'workout', 'gym', 'success', 'inspiring', 'corporate'],
    waveform: makeWaveform(5.8, 64),
  },
  {
    id: 'audio-whoosh',
    name: 'Cinematic Whoosh',
    artist: 'SFX Pack',
    type: 'audio',
    url: 'synth://sfx-whoosh',
    duration: 1.2,
    isBuiltIn: true,
    synthPreset: 'sfx-whoosh',
    category: 'Sound FX',
    tags: ['whoosh', 'transition', 'swoosh', 'wind', 'sfx'],
    waveform: makeWaveform(2.4, 24, true),
  },
  {
    id: 'audio-pop',
    name: 'Crisp UI Pop',
    artist: 'SFX Pack',
    type: 'audio',
    url: 'synth://sfx-pop',
    duration: 0.6,
    isBuiltIn: true,
    synthPreset: 'sfx-pop',
    category: 'Sound FX',
    tags: ['pop', 'click', 'bubble', 'text', 'notification', 'sfx'],
    waveform: makeWaveform(4.9, 16, true),
  },
  {
    id: 'audio-bass',
    name: 'Sub Bass Impact',
    artist: 'SFX Pack',
    type: 'audio',
    url: 'synth://sfx-bass',
    duration: 1.8,
    isBuiltIn: true,
    synthPreset: 'sfx-bass',
    category: 'Sound FX',
    tags: ['bass', 'drop', 'boom', 'impact', 'hit', 'sfx'],
    waveform: makeWaveform(6.3, 28, true),
  },
  {
    id: 'audio-shutter',
    name: 'Camera Shutter Snap',
    artist: 'SFX Pack',
    type: 'audio',
    url: 'synth://sfx-shutter',
    duration: 0.5,
    isBuiltIn: true,
    synthPreset: 'sfx-shutter',
    category: 'Sound FX',
    tags: ['camera', 'shutter', 'photo', 'freeze', 'snap', 'sfx'],
    waveform: makeWaveform(7.7, 16, true),
  },
  {
    id: 'audio-vinyl',
    name: 'Vinyl Crackle Loop',
    artist: 'SFX Pack',
    type: 'audio',
    url: 'synth://sfx-vinyl',
    duration: 4.0,
    isBuiltIn: true,
    synthPreset: 'sfx-vinyl',
    category: 'Sound FX',
    tags: ['vinyl', 'retro', 'record', 'lofi', 'crackle', 'sfx'],
    waveform: makeWaveform(8.8, 32, false),
  },
  {
    id: 'audio-chime',
    name: 'Magic Sparkle Chime',
    artist: 'SFX Pack',
    type: 'audio',
    url: 'synth://sfx-chime',
    duration: 1.5,
    isBuiltIn: true,
    synthPreset: 'sfx-chime',
    category: 'Sound FX',
    tags: ['magic', 'sparkle', 'chime', 'shine', 'dress', 'reveal', 'sfx'],
    waveform: makeWaveform(4.1, 24, true),
  },
  {
    id: 'audio-riser',
    name: 'Cinematic Riser',
    artist: 'SFX Pack',
    type: 'audio',
    url: 'synth://sfx-riser',
    duration: 2.6,
    isBuiltIn: true,
    synthPreset: 'sfx-riser',
    category: 'Sound FX',
    tags: ['riser', 'build', 'tension', 'cinematic', 'sfx'],
    waveform: makeWaveform(3.4, 30, true),
  },
];

export function createBaseClip(
  partial: Partial<TimelineClip> & {
    id: string;
    trackType: TimelineClip['trackType'];
    name: string;
  }
): TimelineClip {
  return {
    startTime: 0,
    duration: 4,
    trimStart: 0,
    sourceDuration: 60,
    volume: 1,
    muted: false,
    speed: 1,
    speedCurve: 'linear',
    smoothSlowMo: false,
    reversed: false,
    voiceEffect: 'none',
    fadeIn: 0,
    fadeOut: 0,
    opacity: 1,
    scale: 1,
    x: 0,
    y: 0,
    rotation: 0,
    flipH: false,
    flipV: false,
    bgBlurBackdrop: true,
    filterPreset: 'none',
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    chromaKey: { enabled: false, color: '#00FF00', similarity: 35, feather: 15 },
    mask: { shape: 'none', feather: 6, invert: false },
    effect: 'none',
    effectIntensity: 65,
    animation: 'none',
    ...partial,
  };
}

export function createStarterProject(): ProjectState {
  const clips: TimelineClip[] = [
    createBaseClip({
      id: 'clip-1',
      trackType: 'video',
      mediaId: 'media-tokyo',
      name: 'Tokyo Rainy Alley.jpg',
      startTime: 0,
      duration: 4.5,
      sourceDuration: 30,
      animation: 'kenBurns',
      filterPreset: 'cyber',
      adjustments: { ...DEFAULT_ADJUSTMENTS, contrast: 14, saturation: 18, vignette: 20, sharpen: 20, clarity: 15 },
    }),
    createBaseClip({
      id: 'clip-2',
      trackType: 'video',
      mediaId: 'media-mountain',
      name: 'Alpine Sunrise.jpg',
      startTime: 4.5,
      duration: 4.5,
      sourceDuration: 30,
      animation: 'kenBurns',
      filterPreset: 'warm',
      adjustments: { ...DEFAULT_ADJUSTMENTS, brightness: 4, saturation: 16, temperature: 22, clarity: 20 },
      transitionIn: { type: 'dissolve', duration: 0.7 },
    }),
    createBaseClip({
      id: 'clip-3',
      trackType: 'video',
      mediaId: 'media-coastal',
      name: 'Coastal Sunset Drive.jpg',
      startTime: 9.0,
      duration: 4.5,
      sourceDuration: 30,
      animation: 'zoomOut',
      filterPreset: 'cinematic',
      adjustments: { ...DEFAULT_ADJUSTMENTS, contrast: 16, vignette: 24, sharpen: 18 },
      transitionIn: { type: 'slideLeft', duration: 0.6 },
    }),
    createBaseClip({
      id: 'clip-text-1',
      trackType: 'text',
      name: 'TOKYO TO THE COAST',
      startTime: 0.4,
      duration: 3.6,
      sourceDuration: 30,
      y: 0,
      textData: {
        content: 'TOKYO TO THE COAST',
        fontFamily: 'Bebas Neue',
        fontSize: 76,
        fontWeight: 400,
        color: '#FFFFFF',
        bgColor: '#000000',
        bgOpacity: 0,
        strokeColor: '#000000',
        strokeWidth: 2,
        align: 'center',
        shadow: true,
        animation: 'pop',
        letterSpacing: 6,
      },
    }),
    createBaseClip({
      id: 'clip-text-2',
      trackType: 'text',
      name: 'CHAPTER 02 · ALPINE DAWN',
      startTime: 4.9,
      duration: 3.5,
      sourceDuration: 30,
      x: -0.25,
      y: 0.34,
      textData: {
        content: 'CHAPTER 02 · ALPINE DAWN',
        fontFamily: 'Oswald',
        fontSize: 32,
        fontWeight: 700,
        color: '#FFFFFF',
        bgColor: '#121215',
        bgOpacity: 0.85,
        strokeColor: '#00E5D4',
        strokeWidth: 0,
        align: 'left',
        shadow: false,
        animation: 'slideUp',
        letterSpacing: 3,
      },
    }),
    createBaseClip({
      id: 'clip-sticker-1',
      trackType: 'sticker',
      name: 'REC Badge',
      startTime: 0,
      duration: 13.5,
      sourceDuration: 30,
      x: -0.4,
      y: -0.38,
      scale: 0.75,
      stickerData: {
        stickerId: 'rec-badge',
        label: 'REC',
        color: '#EF4444',
        accentColor: '#FFFFFF',
      },
    }),
    createBaseClip({
      id: 'clip-audio-1',
      trackType: 'audio',
      mediaId: 'audio-lofi',
      name: 'Lo-Fi Sunset Groove',
      startTime: 0,
      duration: 13.5,
      sourceDuration: 16,
      volume: 0.75,
      fadeIn: 0.8,
      fadeOut: 1.5,
    }),
  ];

  return {
    id: 'starter-project',
    name: 'Tokyo to the Coast',
    aspectRatio: '16:9',
    fps: 30,
    bgColor: '#09090B',
    clips,
    media: [...BUILTIN_MEDIA, ...BUILTIN_AUDIO],
  };
}
