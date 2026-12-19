export type AppLanguage = 'en' | 'ur' | 'roman';

const LANG_STORAGE_KEY = 'editai_lang_v1';

export const LANGUAGE_OPTIONS: { id: AppLanguage; label: string; shortLabel: string; dir: 'ltr' | 'rtl' }[] = [
  { id: 'en', label: 'English', shortLabel: 'EN', dir: 'ltr' },
  { id: 'ur', label: 'اردو', shortLabel: 'اردو', dir: 'rtl' },
  { id: 'roman', label: 'Roman Eng', shortLabel: 'Roman', dir: 'ltr' },
];

export function loadSavedLanguage(): AppLanguage {
  try {
    const raw = localStorage.getItem(LANG_STORAGE_KEY);
    if (raw === 'en' || raw === 'ur' || raw === 'roman') {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

export function saveLanguage(lang: AppLanguage): void {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors
  }
}

export interface TranslationDict {
  brand: string;
  fast: string;
  hq: string;
  newBtn: string;
  demoBtn: string;
  themeBtn: string;
  exportBtn: string;
  savedLocally: string;
  profileTitle: string;
  displayName: string;
  tagline: string;
  saveProfile: string;
  close: string;
  reset: string;
  saved: string;
  player: string;
  guides: string;
  split: string;
  duplicate: string;
  freeze: string;
  keyframe: string;
  editClip: string;
  deleteBtn: string;
  snap: string;
  tabs: Record<string, string>;
  inspectorTabs: Record<string, string>;
  dressTitle: string;
  recolorMode: string;
  virtualMode: string;
  uploadPhotoVideo: string;
  all: string;
  dress: string;
  shoes: string;
  cap: string;
  glasses: string;
  itemColor: string;
  addToOverlay: string;
  exportTitle: string;
  videoTab: string;
  imageTab: string;
  fileName: string;
  resolution: string;
  frameRate: string;
  imageFormat: string;
  outputSize: string;
  cancel: string;
  startVideoExport: string;
  downloadImage: string;
  exportComplete: string;
  downloadAgain: string;
  done: string;
}

const DICTS: Record<AppLanguage, TranslationDict> = {
  en: {
    brand: 'Clip Cut Edit AI',
    fast: 'Fast',
    hq: 'HQ',
    newBtn: 'New',
    demoBtn: 'Demo',
    themeBtn: 'Theme',
    exportBtn: 'Export',
    savedLocally: 'Saved locally',
    profileTitle: 'Profile',
    displayName: 'Display Name',
    tagline: 'Tagline',
    saveProfile: 'Save Profile',
    close: 'Close',
    reset: 'Reset',
    saved: 'Saved',
    player: 'Player',
    guides: 'Guides',
    split: 'Split',
    duplicate: 'Duplicate',
    freeze: 'Freeze',
    keyframe: 'Keyframe',
    editClip: 'Edit Clip',
    deleteBtn: 'Delete',
    snap: 'Snap',
    tabs: {
      media: 'Media',
      templates: 'Templates',
      aitools: 'AI Tools',
      audio: 'Audio',
      text: 'Text',
      stickers: 'Stickers',
      cutout: 'Cutout',
      filters: 'Filters',
      enhance: 'Enhance',
      effects: 'Effects',
      transitions: 'Trans.',
      dress: 'Style',
    },
    inspectorTabs: {
      basic: 'Basic',
      mask: 'Mask',
      enhance: 'Enhance',
      cutout: 'Cutout',
      speed: 'Speed',
      animation: 'Anim',
    },
    dressTitle: 'Dress, Shoes, Cap & Glasses Studio',
    recolorMode: 'Paint & Recolor',
    virtualMode: 'Dress, Shoes, Cap & Glasses',
    uploadPhotoVideo: 'Upload Photo / Video',
    all: 'All',
    dress: 'Dress',
    shoes: 'Shoes',
    cap: 'Cap / Hat',
    glasses: 'Glasses',
    itemColor: 'Color',
    addToOverlay: 'Add to Video / Photo',
    exportTitle: 'Export 4K / Full HD',
    videoTab: 'Video',
    imageTab: 'Image (Photo)',
    fileName: 'File Name',
    resolution: 'Resolution',
    frameRate: 'Frame Rate',
    imageFormat: 'Format',
    outputSize: 'Output Dimensions',
    cancel: 'Cancel',
    startVideoExport: 'Export Video',
    downloadImage: 'Download Image',
    exportComplete: 'Export Complete',
    downloadAgain: 'Download Again',
    done: 'Done',
  },
  ur: {
    brand: 'Clip Cut Edit AI',
    fast: 'تیز',
    hq: 'ایچ ڈی',
    newBtn: 'نیا',
    demoBtn: 'ڈیمو',
    themeBtn: 'تھیم',
    exportBtn: 'ایکسپورٹ',
    savedLocally: 'محفوظ شدہ',
    profileTitle: 'پروفائل',
    displayName: 'نام',
    tagline: 'تعارف',
    saveProfile: 'محفوظ کریں',
    close: 'بند کریں',
    reset: 'ری سیٹ',
    saved: 'محفوظ ہو گیا',
    player: 'پلیئر',
    guides: 'گائیڈز',
    split: 'کاٹیں',
    duplicate: 'کاپی',
    freeze: 'فریز',
    keyframe: 'کی فریم',
    editClip: 'کلپ ایڈٹ',
    deleteBtn: 'حذف',
    snap: 'اسنیپ',
    tabs: {
      media: 'میڈیا',
      templates: 'ٹیمپلیٹ',
      aitools: 'اے آئی',
      audio: 'آڈیو',
      text: 'ٹیکسٹ',
      stickers: 'اسٹیکرز',
      cutout: 'کٹ آؤٹ',
      filters: 'فلٹرز',
      enhance: 'بہتر',
      effects: 'ایفیکٹس',
      transitions: 'ٹرانز',
      dress: 'ڈریس',
    },
    inspectorTabs: {
      basic: 'بنیادی',
      mask: 'ماسک',
      enhance: 'بہتر',
      cutout: 'کٹ آؤٹ',
      speed: 'رفتار',
      animation: 'انیمیشن',
    },
    dressTitle: 'ڈریس، جوتے، کیپ اور چشمہ اسٹوڈیو',
    recolorMode: 'رنگ بدلیں',
    virtualMode: 'ڈریس، جوتے، کیپ، چشمہ',
    uploadPhotoVideo: 'تصویر / ویڈیو ڈالیں',
    all: 'سب',
    dress: 'ڈریس',
    shoes: 'جوتے',
    cap: 'کیپ / ٹوپی',
    glasses: 'چشمہ',
    itemColor: 'رنگ',
    addToOverlay: 'تصویر / ویڈیو پر لگائیں',
    exportTitle: '4K اور Full HD ایکسپورٹ',
    videoTab: 'ویڈیو',
    imageTab: 'تصویر (فوٹو)',
    fileName: 'فائل کا نام',
    resolution: 'کوالٹی',
    frameRate: 'فریم ریٹ',
    imageFormat: 'فارمیٹ',
    outputSize: 'سائز',
    cancel: 'کینسل',
    startVideoExport: 'ویڈیو ایکسپورٹ کریں',
    downloadImage: 'تصویر ڈاؤنلوڈ کریں',
    exportComplete: 'ایکسپورٹ مکمل ہو گیا',
    downloadAgain: 'دوبارہ ڈاؤنلوڈ',
    done: 'مکمل',
  },
  roman: {
    brand: 'Clip Cut Edit AI',
    fast: 'Fast',
    hq: 'HQ',
    newBtn: 'Naya',
    demoBtn: 'Demo',
    themeBtn: 'Theme',
    exportBtn: 'Export',
    savedLocally: 'Save ho gaya',
    profileTitle: 'Profile',
    displayName: 'Aap ka Naam',
    tagline: 'Tagline',
    saveProfile: 'Profile Save',
    close: 'Band Karein',
    reset: 'Reset',
    saved: 'Save ho gaya',
    player: 'Player',
    guides: 'Guides',
    split: 'Kaatein',
    duplicate: 'Copy',
    freeze: 'Freeze',
    keyframe: 'Keyframe',
    editClip: 'Clip Edit',
    deleteBtn: 'Delete',
    snap: 'Snap',
    tabs: {
      media: 'Media',
      templates: 'Templates',
      aitools: 'AI Tools',
      audio: 'Audio',
      text: 'Text',
      stickers: 'Stickers',
      cutout: 'Cutout',
      filters: 'Filters',
      enhance: 'Enhance',
      effects: 'Effects',
      transitions: 'Trans.',
      dress: 'Dress',
    },
    inspectorTabs: {
      basic: 'Basic',
      mask: 'Mask',
      enhance: 'Enhance',
      cutout: 'Cutout',
      speed: 'Speed',
      animation: 'Anim',
    },
    dressTitle: 'Dress, Shoes, Cap & Glasses Studio',
    recolorMode: 'Paint & Color Badlein',
    virtualMode: 'Dress, Shoes, Cap & Glasses',
    uploadPhotoVideo: 'Photo / Video Dalein',
    all: 'Sab',
    dress: 'Dress',
    shoes: 'Shoes',
    cap: 'Cap / Hat',
    glasses: 'Glasses',
    itemColor: 'Color',
    addToOverlay: 'Video / Photo pe Lagayein',
    exportTitle: '4K / Full HD Export',
    videoTab: 'Video',
    imageTab: 'Image (Photo)',
    fileName: 'File ka Naam',
    resolution: 'Quality (Resolution)',
    frameRate: 'Frame Rate',
    imageFormat: 'Format',
    outputSize: 'Output Size',
    cancel: 'Cancel',
    startVideoExport: 'Video Export Karein',
    downloadImage: 'Image Download Karein',
    exportComplete: 'Export Complete ho gaya!',
    downloadAgain: 'Dobara Download',
    done: 'Done',
  },
};

export function getTranslations(lang: AppLanguage): TranslationDict {
  return DICTS[lang] || DICTS.en;
}
