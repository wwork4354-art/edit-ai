export interface StudioTheme {
  presetId: string;
  accent: string;
  bg: string;
  panel: string;
  text: string;
}

export interface ThemePreset extends StudioTheme {
  name: string;
}

export const DEFAULT_THEME: StudioTheme = {
  presetId: 'dark-studio',
  accent: '#00E5D4',
  bg: '#121215',
  panel: '#18181C',
  text: '#F1F3F5',
};

export const THEME_PRESETS: ThemePreset[] = [
  {
    presetId: 'dark-studio',
    name: 'Dark Studio',
    accent: '#00E5D4',
    bg: '#121215',
    panel: '#18181C',
    text: '#F1F3F5',
  },
  {
    presetId: 'pure-light',
    name: 'Pure Light',
    accent: '#0284C7',
    bg: '#EEF1F6',
    panel: '#FFFFFF',
    text: '#111827',
  },
  {
    presetId: 'cyberpunk-neon',
    name: 'Cyberpunk Neon',
    accent: '#FF2A85',
    bg: '#090714',
    panel: '#130E24',
    text: '#F8F7FF',
  },
  {
    presetId: 'ocean-blue',
    name: 'Ocean Blue',
    accent: '#38BDF8',
    bg: '#081221',
    panel: '#0F1D32',
    text: '#E0F2FE',
  },
  {
    presetId: 'emerald-green',
    name: 'Emerald Green',
    accent: '#10B981',
    bg: '#071410',
    panel: '#0D211B',
    text: '#ECFDF5',
  },
  {
    presetId: 'royal-gold',
    name: 'Royal Gold',
    accent: '#F59E0B',
    bg: '#14110B',
    panel: '#1E1910',
    text: '#FEFCE8',
  },
  {
    presetId: 'sunset-red',
    name: 'Sunset Red',
    accent: '#F43F5E',
    bg: '#170B0E',
    panel: '#231116',
    text: '#FFF1F2',
  },
];

const THEME_STORAGE_KEY = 'editai_theme_v1';

function normalizeHex(hex: string, fallback: string): string {
  const clean = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean;
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    const r = clean[1];
    const g = clean[2];
    const b = clean[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = normalizeHex(hex, '#000000').slice(1);
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return rgbToHex(
    r1 + (r2 - r1) * weightB,
    g1 + (g2 - g1) * weightB,
    b1 + (b2 - b1) * weightB
  );
}

function getLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function loadSavedTheme(): StudioTheme {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StudioTheme>;
      if (parsed && parsed.accent && parsed.bg && parsed.panel && parsed.text) {
        return {
          presetId: parsed.presetId || 'custom',
          accent: normalizeHex(parsed.accent, DEFAULT_THEME.accent),
          bg: normalizeHex(parsed.bg, DEFAULT_THEME.bg),
          panel: normalizeHex(parsed.panel, DEFAULT_THEME.panel),
          text: normalizeHex(parsed.text, DEFAULT_THEME.text),
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return { ...DEFAULT_THEME };
}

export function saveTheme(theme: StudioTheme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(theme));
  } catch {
    // Ignore storage write errors
  }
}

export function applyThemeToDocument(rawTheme: StudioTheme): void {
  const accent = normalizeHex(rawTheme.accent, DEFAULT_THEME.accent);
  const bg = normalizeHex(rawTheme.bg, DEFAULT_THEME.bg);
  const panel = normalizeHex(rawTheme.panel, DEFAULT_THEME.panel);
  const text = normalizeHex(rawTheme.text, DEFAULT_THEME.text);

  const isLight = getLuminance(bg) > 0.42;
  const isLightAccent = getLuminance(accent) > 0.36;

  const bgDeep = isLight ? mixHex(bg, '#000000', 0.06) : mixHex(bg, '#000000', 0.28);
  const panelAlt = isLight ? mixHex(panel, '#000000', 0.03) : mixHex(panel, '#000000', 0.14);
  const surface = isLight ? mixHex(panel, '#000000', 0.06) : mixHex(panel, '#FFFFFF', 0.06);
  const surfaceHover = isLight ? mixHex(panel, '#000000', 0.11) : mixHex(panel, '#FFFFFF', 0.11);
  const border = isLight ? mixHex(panel, '#000000', 0.14) : mixHex(panel, '#FFFFFF', 0.12);
  const borderStrong = isLight ? mixHex(panel, '#000000', 0.22) : mixHex(panel, '#FFFFFF', 0.20);
  const textSub = mixHex(text, panel, 0.22);
  const textMuted = mixHex(text, panel, 0.46);
  const accentHover = isLightAccent ? mixHex(accent, '#FFFFFF', 0.16) : mixHex(accent, '#FFFFFF', 0.14);
  const accentFg = isLightAccent ? '#0A1114' : '#FFFFFF';
  const [ar, ag, ab] = hexToRgb(accent);

  const root = document.documentElement;
  root.dataset.themeMode = isLight ? 'light' : 'dark';
  root.classList.toggle('dark', !isLight);

  root.style.setProperty('--theme-bg', bg);
  root.style.setProperty('--theme-bg-deep', bgDeep);
  root.style.setProperty('--theme-panel', panel);
  root.style.setProperty('--theme-panel-alt', panelAlt);
  root.style.setProperty('--theme-surface', surface);
  root.style.setProperty('--theme-surface-hover', surfaceHover);
  root.style.setProperty('--theme-border', border);
  root.style.setProperty('--theme-border-strong', borderStrong);
  root.style.setProperty('--theme-text', text);
  root.style.setProperty('--theme-text-sub', textSub);
  root.style.setProperty('--theme-text-muted', textMuted);
  root.style.setProperty('--theme-accent', accent);
  root.style.setProperty('--theme-accent-hover', accentHover);
  root.style.setProperty('--theme-accent-fg', accentFg);
  root.style.setProperty('--theme-accent-soft', `rgba(${ar}, ${ag}, ${ab}, 0.16)`);
  root.style.setProperty('--theme-accent-ring', `rgba(${ar}, ${ag}, ${ab}, 0.42)`);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', panel);
  }
}
