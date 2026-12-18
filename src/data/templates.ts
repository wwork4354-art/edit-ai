import {
  AspectRatio,
  FilterPresetId,
  MediaItem,
  SpeedCurvePreset,
  TextAnimationType,
  TextData,
  TimelineClip,
  TransitionType,
  VideoEffectId,
} from '../types/editor';
import { createBaseClip, DEFAULT_ADJUSTMENTS, FILTER_PRESETS } from './presets';

export interface VideoTemplate {
  id: string;
  name: string;
  category: string;
  aspectRatio: AspectRatio;
  duration: number;
  bpm: number;
  clipCount: number;
  audioId: string;
  filter: FilterPresetId;
  effect: VideoEffectId;
  transition: TransitionType;
  speedCurve: SpeedCurvePreset;
  previewImageUrl: string;
  headline: string;
  subline: string;
  badgeLabel: string;
  description: string;
}

export const VIDEO_TEMPLATES: VideoTemplate[] = [
  {
    id: 'tpl-tiktok-beatsync',
    name: 'Trending TikTok Beat Sync',
    category: 'TikTok / Reels',
    aspectRatio: '9:16',
    duration: 10.5,
    bpm: 128,
    clipCount: 5,
    audioId: 'audio-phonk',
    filter: 'cyber',
    effect: 'flash',
    transition: 'zoomIn',
    speedCurve: 'hero',
    previewImageUrl: '/src/assets/images/sample_tokyo_street_1797574798004.jpg',
    headline: 'WAIT FOR THE BEAT DROP',
    subline: 'REPLACE CLIPS TO SYNC',
    badgeLabel: 'BEAT SYNC',
    description: 'High-energy beat cuts with flash strobes, zoom pushes, and viral caption placeholders.',
  },
  {
    id: 'tpl-travel-vlog',
    name: 'Cinematic Travel Vlog',
    category: 'Travel',
    aspectRatio: '16:9',
    duration: 13.5,
    bpm: 96,
    clipCount: 4,
    audioId: 'audio-upbeat',
    filter: 'cinematic',
    effect: 'vignette',
    transition: 'dissolve',
    speedCurve: 'linear',
    previewImageUrl: '/src/assets/images/sample_mountain_sunrise_1797574798666.jpg',
    headline: 'CHOOSE YOUR HORIZON',
    subline: 'CHAPTER 01 · GOLDEN DAWN',
    badgeLabel: '4K VLOG',
    description: 'Widescreen travel film grade with smooth dissolves, Ken Burns motion, and chapter titles.',
  },
  {
    id: 'tpl-bridal-slowmo',
    name: 'Wedding / Bridal Slow-Mo',
    category: 'Wedding',
    aspectRatio: '9:16',
    duration: 12.0,
    bpm: 78,
    clipCount: 4,
    audioId: 'audio-bollywood',
    filter: 'warm',
    effect: 'blur',
    transition: 'fadeWhite',
    speedCurve: 'bullet',
    previewImageUrl: '/src/assets/images/sample_coastal_road_1797574800057.jpg',
    headline: 'Forever Begins Today',
    subline: 'A ROYAL CELEBRATION',
    badgeLabel: 'SLOW-MO',
    description: 'Romantic golden warmth, dreamy flash-white transitions, and velvet bullet slow-motion.',
  },
  {
    id: 'tpl-gaming-montage',
    name: 'Gaming Montage',
    category: 'Gaming',
    aspectRatio: '16:9',
    duration: 9.6,
    bpm: 140,
    clipCount: 6,
    audioId: 'audio-trap808',
    filter: 'vivid',
    effect: 'chromatic',
    transition: 'slideLeft',
    speedCurve: 'montage',
    previewImageUrl: '/src/assets/images/sample_tokyo_street_1797574798004.jpg',
    headline: 'CLUTCH HIGHLIGHT',
    subline: 'HEADSHOT STREAK · 60FPS',
    badgeLabel: 'GG',
    description: 'Fast montage speed ramps, RGB chromatic edge punch, and sharp trap beat transitions.',
  },
  {
    id: 'tpl-birthday-wishes',
    name: 'Birthday Wishes',
    category: 'Celebration',
    aspectRatio: '9:16',
    duration: 11.0,
    bpm: 112,
    clipCount: 4,
    audioId: 'audio-dreampop',
    filter: 'pastel',
    effect: 'none',
    transition: 'wipeRight',
    speedCurve: 'linear',
    previewImageUrl: '/src/assets/images/sample_coffee_pour_1797574798361.jpg',
    headline: 'HAPPY BIRTHDAY!',
    subline: 'WISHING YOU ENDLESS JOY',
    badgeLabel: 'PARTY',
    description: 'Soft pastel glow, cheerful dream-pop beat, and celebratory star & heart stickers.',
  },
  {
    id: 'tpl-motivational-quote',
    name: 'Motivational Quote',
    category: 'Mindset',
    aspectRatio: '9:16',
    duration: 10.0,
    bpm: 92,
    clipCount: 3,
    audioId: 'audio-motivational',
    filter: 'moody',
    effect: 'vignette',
    transition: 'fadeBlack',
    speedCurve: 'hero',
    previewImageUrl: '/src/assets/images/sample_mountain_sunrise_1797574798666.jpg',
    headline: 'NEVER GIVE UP',
    subline: 'DISCIPLINE BEATS EVERYTHING',
    badgeLabel: 'DAILY GRIND',
    description: 'Moody dark contrast, uplifting rise score, and bold karaoke typography.',
  },
  {
    id: 'tpl-neon-glitch',
    name: 'Neon Glitch Reel',
    category: 'Cyber',
    aspectRatio: '9:16',
    duration: 9.0,
    bpm: 132,
    clipCount: 5,
    audioId: 'audio-synthwave',
    filter: 'cyber',
    effect: 'glitch',
    transition: 'zoomIn',
    speedCurve: 'jumpCut',
    previewImageUrl: '/src/assets/images/sample_tokyo_street_1797574798004.jpg',
    headline: 'CYBER NIGHT 2084',
    subline: 'NEON PULSE EDITION',
    badgeLabel: 'LIVE',
    description: 'Cyberpunk teal & magenta glitch slices synced to retro synthwave basslines.',
  },
  {
    id: 'tpl-photo-slideshow',
    name: 'Photo Slideshow',
    category: 'Memories',
    aspectRatio: '4:5',
    duration: 12.0,
    bpm: 88,
    clipCount: 4,
    audioId: 'audio-acoustic',
    filter: 'vintage',
    effect: 'grain',
    transition: 'dissolve',
    speedCurve: 'linear',
    previewImageUrl: '/src/assets/images/sample_coffee_pour_1797574798361.jpg',
    headline: 'Golden Memories',
    subline: '2026 PHOTO ALBUM',
    badgeLabel: '35MM',
    description: '35mm analog grain, smooth portrait dissolves, and warm acoustic guitar backing.',
  },
  {
    id: 'tpl-punjabi-bhangra',
    name: 'Punjabi Bhangra Edit',
    category: 'Desi / Dance',
    aspectRatio: '9:16',
    duration: 10.0,
    bpm: 136,
    clipCount: 5,
    audioId: 'audio-bhangra',
    filter: 'vivid',
    effect: 'shake',
    transition: 'slideUp',
    speedCurve: 'hero',
    previewImageUrl: '/src/assets/images/sample_coastal_road_1797574800057.jpg',
    headline: 'FULL BANGER VIBES',
    subline: 'DHOL BEAT SYNC · DESI EDITION',
    badgeLabel: 'ENERGY',
    description: 'Punchy camera shake on dhol drops, vivid colors, and energetic slide-up cuts.',
  },
  {
    id: 'tpl-outfit-showcase',
    name: 'Aesthetic Outfit Showcase',
    category: 'Fashion',
    aspectRatio: '9:16',
    duration: 11.2,
    bpm: 105,
    clipCount: 4,
    audioId: 'audio-lofi',
    filter: 'pastel',
    effect: 'none',
    transition: 'slideRight',
    speedCurve: 'hero',
    previewImageUrl: '/src/assets/images/sample_coffee_pour_1797574798361.jpg',
    headline: 'OUTFIT CHECK',
    subline: 'SWIPE FOR STYLE TRANSITION',
    badgeLabel: 'LOOKBOOK',
    description: 'Tailored for Dress Studio reveals with Lo-Fi groove and sleek editorial captions.',
  },
];

export function buildTemplateClips(
  tpl: VideoTemplate,
  mediaItems: MediaItem[]
): { clips: TimelineClip[]; aspectRatio: AspectRatio } {
  const userVisuals = mediaItems.filter(
    (m) => (m.type === 'video' || m.type === 'image') && !m.isBuiltIn
  );
  const stockVisuals = mediaItems.filter(
    (m) => (m.type === 'video' || m.type === 'image') && m.isBuiltIn
  );
  const pool = userVisuals.length > 0 ? [...userVisuals, ...stockVisuals] : stockVisuals;
  const safePool = pool.length > 0 ? pool : mediaItems.filter((m) => m.type !== 'audio');

  const filterDef = FILTER_PRESETS.find((f) => f.id === tpl.filter);
  const baseAdj = { ...DEFAULT_ADJUSTMENTS, ...(filterDef?.adjustments || {}) };

  const segDur = Number((tpl.duration / tpl.clipCount).toFixed(2));
  const clips: TimelineClip[] = [];

  for (let i = 0; i < tpl.clipCount; i++) {
    const media = safePool[i % safePool.length];
    const startTime = Number((i * segDur).toFixed(2));
    clips.push(
      createBaseClip({
        id: `tpl-${tpl.id}-v-${i}-${Date.now()}`,
        trackType: 'video',
        mediaId: media?.id,
        name: media ? `${media.name}` : `Slot ${i + 1}`,
        startTime,
        duration: segDur,
        sourceDuration: media?.type === 'image' ? 60 : media?.duration || 10,
        filterPreset: tpl.filter,
        adjustments: { ...baseAdj },
        effect: i % 2 === 1 ? tpl.effect : 'none',
        animation: i % 2 === 0 ? 'kenBurns' : 'zoomIn',
        speedCurve: tpl.speedCurve,
        motionBlur: tpl.speedCurve !== 'linear',
        motionBlurAmount: 55,
        transitionIn: i > 0 ? { type: tpl.transition, duration: 0.45 } : undefined,
      })
    );
  }

  // Headline text placeholder
  clips.push(
    createBaseClip({
      id: `tpl-${tpl.id}-t1-${Date.now()}`,
      trackType: 'text',
      name: tpl.headline,
      startTime: 0.25,
      duration: Math.min(4.0, tpl.duration * 0.45),
      y: -0.05,
      textData: {
        content: tpl.headline,
        fontFamily: 'Bebas Neue',
        fontSize: 70,
        fontWeight: 700,
        color: '#FFFFFF',
        bgColor: '#000000',
        bgOpacity: 0,
        strokeColor: '#000000',
        strokeWidth: 3,
        align: 'center',
        shadow: true,
        animation: 'pop',
        letterSpacing: 4,
      },
    })
  );

  // Subline caption placeholder
  clips.push(
    createBaseClip({
      id: `tpl-${tpl.id}-t2-${Date.now()}`,
      trackType: 'text',
      name: tpl.subline,
      startTime: Math.max(2.2, tpl.duration * 0.42),
      duration: Math.max(2.8, tpl.duration * 0.48),
      y: 0.34,
      textData: {
        content: tpl.subline,
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 34,
        fontWeight: 700,
        color: '#0A1114',
        bgColor: '#00E5D4',
        bgOpacity: 1,
        strokeColor: '#000000',
        strokeWidth: 0,
        align: 'center',
        shadow: false,
        animation: 'karaoke',
        letterSpacing: 1,
      },
    })
  );

  // Stylish corner badge sticker
  clips.push(
    createBaseClip({
      id: `tpl-${tpl.id}-st-${Date.now()}`,
      trackType: 'sticker',
      name: tpl.badgeLabel,
      startTime: 0,
      duration: tpl.duration,
      x: -0.36,
      y: -0.38,
      scale: 0.72,
      stickerData: {
        stickerId: 'live-badge',
        label: tpl.badgeLabel,
        color: '#00E5D4',
        accentColor: '#0B1215',
      },
    })
  );

  // Template Music Track
  const audioMedia = mediaItems.find((m) => m.id === tpl.audioId) || mediaItems.find((m) => m.type === 'audio');
  if (audioMedia) {
    clips.push(
      createBaseClip({
        id: `tpl-${tpl.id}-aud-${Date.now()}`,
        trackType: 'audio',
        mediaId: audioMedia.id,
        name: audioMedia.name,
        startTime: 0,
        duration: tpl.duration,
        sourceDuration: audioMedia.duration,
        volume: 0.85,
        fadeIn: 0.3,
        fadeOut: 0.9,
      })
    );
  }

  return { clips, aspectRatio: tpl.aspectRatio };
}

export interface CaptionStylePreset {
  id: string;
  label: string;
  style: Partial<TextData>;
  animation: TextAnimationType;
}

export const CAPTION_STYLE_PRESETS: CaptionStylePreset[] = [
  {
    id: 'karaoke-cyan',
    label: 'Karaoke Cyan',
    animation: 'karaoke',
    style: {
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 38,
      fontWeight: 700,
      color: '#0A1114',
      bgColor: '#00E5D4',
      bgOpacity: 1,
      strokeColor: '#000000',
      strokeWidth: 0,
      shadow: false,
    },
  },
  {
    id: 'neon-glow',
    label: 'Neon Glow',
    animation: 'pop',
    style: {
      fontFamily: 'Bebas Neue',
      fontSize: 52,
      fontWeight: 700,
      color: '#FF2D95',
      bgColor: '#09090B',
      bgOpacity: 0.72,
      strokeColor: '#00E5D4',
      strokeWidth: 2,
      shadow: true,
    },
  },
  {
    id: 'viral-yellow',
    label: 'Bold Yellow',
    animation: 'karaoke',
    style: {
      fontFamily: 'Oswald',
      fontSize: 44,
      fontWeight: 700,
      color: '#FACC15',
      bgColor: '#000000',
      bgOpacity: 0,
      strokeColor: '#000000',
      strokeWidth: 4,
      shadow: true,
    },
  },
];

export const CAPTION_SCRIPT_PRESETS: Record<'english' | 'roman-urdu', string[]> = {
  english: [
    'WAIT FOR THE MAGIC TRANSFORMATION',
    'WATCH UNTIL THE VERY END',
    'EVERY DETAIL LOOKS SO CRISP',
    'SAVE THIS EDIT FOR LATER!',
  ],
  'roman-urdu': [
    'YEH TRANSFORMATION DEKHO YAAR',
    'END TAK ZAROOR DEKHNA!',
    'BILKUL NEXT LEVEL EDIT HAI',
    'LIKE AUR SHARE KRNA MAT BHOOLNA',
  ],
};
