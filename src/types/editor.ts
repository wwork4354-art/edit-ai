export type MediaType = 'video' | 'image' | 'audio';

export type TrackType = 'text' | 'sticker' | 'overlay' | 'adjustment' | 'video' | 'audio';

export type AspectRatio =
  | '16:9'
  | '9:16'
  | '1:1'
  | '4:3'
  | '3:4'
  | '4:5'
  | '2:3'
  | '21:9'
  | '2.35:1'
  | '5.8"';

export type FilterPresetId =
  | 'none'
  | 'cinematic'
  | 'vivid'
  | 'warm'
  | 'cool'
  | 'noir'
  | 'vintage'
  | 'cyber'
  | 'moody'
  | 'pastel';

export type VideoEffectId =
  | 'none'
  | 'motionBlur'
  | 'actionShake'
  | 'neonGlow'
  | 'cinemaBars'
  | 'vignette'
  | 'grain'
  | 'glitch'
  | 'chromatic'
  | 'pixelate'
  | 'vhs'
  | 'blur'
  | 'shake'
  | 'mirror'
  | 'flash';

export type TransitionType =
  | 'none'
  | 'dissolve'
  | 'fadeBlack'
  | 'fadeWhite'
  | 'slideLeft'
  | 'slideRight'
  | 'slideUp'
  | 'zoomIn'
  | 'wipeRight';

export type AnimationType =
  | 'none'
  | 'fadeIn'
  | 'zoomIn'
  | 'zoomOut'
  | 'slideUp'
  | 'slideLeft'
  | 'kenBurns'
  | 'spinIn'
  | 'shakeIn';

export type TextAnimationType = 'none' | 'fade' | 'pop' | 'slideUp' | 'typewriter' | 'karaoke';

export type MaskShape = 'none' | 'circle' | 'rectangle' | 'filmstrip' | 'splitH' | 'splitV';

export type SpeedCurvePreset = 'linear' | 'custom' | 'montage' | 'hero' | 'bullet' | 'jumpCut';

export interface SpeedCurvePoint {
  t: number; // 0..1 normalized timeline time
  s: number; // speed multiplier 0.1..10
}

export type VoiceEffectId = 'none' | 'deep' | 'chipmunk' | 'robot' | 'echo' | 'radio';

export type SidebarTab =
  | 'media'
  | 'templates'
  | 'aitools'
  | 'audio'
  | 'text'
  | 'stickers'
  | 'effects'
  | 'transitions'
  | 'filters'
  | 'enhance'
  | 'dress'
  | 'cutout';

export type InspectorTab = 'basic' | 'mask' | 'enhance' | 'cutout' | 'speed' | 'animation';

export type SynthPresetId =
  | 'lofi-sunset'
  | 'upbeat-vlog'
  | 'cinematic-pad'
  | 'bollywood-strings'
  | 'desi-phonk'
  | 'punjabi-bhangra'
  | 'sad-piano'
  | 'trap-808'
  | 'dream-pop'
  | 'retro-synthwave'
  | 'acoustic-coffee'
  | 'motivational-rise'
  | 'sfx-whoosh'
  | 'sfx-pop'
  | 'sfx-bass'
  | 'sfx-riser'
  | 'sfx-shutter'
  | 'sfx-vinyl'
  | 'sfx-chime';

export interface MediaItem {
  id: string;
  name: string;
  type: MediaType;
  url: string;
  thumbnailUrl?: string;
  duration: number;
  width?: number;
  height?: number;
  waveform?: number[];
  isBuiltIn?: boolean;
  synthPreset?: SynthPresetId;
  category?: string;
  artist?: string;
  tags?: string[];
}

export interface ColorAdjustments {
  brightness: number; // -100 to 100
  contrast: number; // -100 to 100
  saturation: number; // -100 to 100
  exposure: number; // -100 to 100
  temperature: number; // -100 to 100
  blur: number; // 0 to 20
  vignette: number; // 0 to 100
  // Pro Image & Video Enhance parameters
  sharpen: number; // 0 to 100
  clarity: number; // 0 to 100
  highlights: number; // -100 to 100
  shadows: number; // -100 to 100
  skinSmooth: number; // 0 to 100
  vibrance: number; // -100 to 100
}

export interface ChromaKeySettings {
  enabled: boolean;
  color: string; // hex color e.g. '#00FF00'
  similarity: number; // 0 to 100
  feather: number; // 0 to 100
}

export interface BgRemoverSettings {
  enabled: boolean;
  sensitivity: number; // 10 to 100
  feather: number; // 0 to 100
  replaceMode: 'transparent' | 'color' | 'blur';
  replaceColor: string;
}

export interface ObjectEraserStroke {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  radius: number; // normalized 0.01..0.18
}

export interface ObjectRemoverSettings {
  enabled: boolean;
  mode: 'heal' | 'erase';
  strokes: ObjectEraserStroke[];
}

export interface MaskSettings {
  shape: MaskShape;
  feather: number; // 0 to 50
  invert: boolean;
}

export interface DressMaskStroke {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  radius: number; // normalized 0..0.2
  erase?: boolean;
}

export interface DressSwapConfig {
  enabled: boolean;
  targetHex: string;
  blendStrength: number; // 0 to 1
  fabricPattern: 'none' | 'silk' | 'zari' | 'denim' | 'velvet';
  strokes: DressMaskStroke[];
  colorSampleSeeds: { r: number; g: number; b: number; tolerance: number }[];
}

export interface TextData {
  content: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  color: string;
  bgColor: string;
  bgOpacity: number;
  strokeColor: string;
  strokeWidth: number;
  align: 'left' | 'center' | 'right';
  shadow: boolean;
  animation: TextAnimationType;
  letterSpacing: number;
}

export interface StickerData {
  stickerId: string;
  label: string;
  color: string;
  accentColor?: string;
}

export type KeyframeEasing = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'loop';

export interface ClipKeyframe {
  id: string;
  time: number; // local time in seconds relative to clip start (0..duration)
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  easing?: KeyframeEasing;
}

export interface TimelineClip {
  id: string;
  trackType: TrackType;
  mediaId?: string;
  name: string;
  startTime: number;
  duration: number;
  trimStart: number;
  sourceDuration: number;
  volume: number;
  muted: boolean;
  speed: number;
  speedCurve?: SpeedCurvePreset;
  customSpeedCurve?: SpeedCurvePoint[];
  smoothSlowMo?: boolean;
  motionBlur?: boolean;
  motionBlurAmount?: number; // 10 to 100
  reversed?: boolean;
  voiceEffect?: VoiceEffectId;
  fadeIn: number;
  fadeOut: number;
  opacity: number;
  scale: number;
  x: number; // normalized -1 to 1 (0 = center)
  y: number; // normalized -1 to 1 (0 = center)
  rotation: number; // degrees
  flipH: boolean;
  flipV: boolean;
  bgBlurBackdrop?: boolean;
  filterPreset: FilterPresetId;
  adjustments: ColorAdjustments;
  chromaKey?: ChromaKeySettings;
  bgRemover?: BgRemoverSettings;
  objectRemover?: ObjectRemoverSettings;
  mask?: MaskSettings;
  dressSwap?: DressSwapConfig;
  effect: VideoEffectId;
  effectIntensity?: number; // 0 to 100
  animation: AnimationType;
  transitionIn?: {
    type: TransitionType;
    duration: number;
  };
  keyframes?: ClipKeyframe[];
  textData?: TextData;
  stickerData?: StickerData;
  behindSubject?: boolean; // for Text Behind Person layer mode
}

export interface ProjectState {
  id: string;
  name: string;
  aspectRatio: AspectRatio;
  fps: 24 | 30 | 60;
  bgColor: string;
  clips: TimelineClip[];
  media: MediaItem[];
  trackOrder?: TrackType[];
  deletedBuiltInIds?: string[];
}
