import React from 'react';
import { Check, Palette, RotateCcw, X } from 'lucide-react';
import {
  DEFAULT_THEME,
  StudioTheme,
  THEME_PRESETS,
  ThemePreset,
} from '../utils/themeEngine';

interface ThemeModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: StudioTheme;
  onChangeTheme: (next: StudioTheme) => void;
}

const COLOR_FIELDS: {
  key: 'accent' | 'bg' | 'panel' | 'text';
  label: string;
  desc: string;
}[] = [
  { key: 'accent', label: 'Primary Accent', desc: 'Buttons, playhead, active highlights' },
  { key: 'bg', label: 'Background Color', desc: 'Main canvas backdrop & timeline lane' },
  { key: 'panel', label: 'Panel Color', desc: 'Header, sidebars, inspector & modals' },
  { key: 'text', label: 'Text Color', desc: 'Headings, labels & icons' },
];

export const ThemeModal: React.FC<ThemeModalProps> = ({
  isOpen,
  onClose,
  theme,
  onChangeTheme,
}) => {
  if (!isOpen) return null;

  const handleSelectPreset = (preset: ThemePreset) => {
    onChangeTheme({
      presetId: preset.presetId,
      accent: preset.accent,
      bg: preset.bg,
      panel: preset.panel,
      text: preset.text,
    });
  };

  const handleColorChange = (key: 'accent' | 'bg' | 'panel' | 'text', value: string) => {
    onChangeTheme({
      ...theme,
      presetId: 'custom',
      [key]: value,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#1A1A20] border border-[#2F2F3A] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#282832] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#00E5D4]" />
            <h3 className="text-sm font-semibold text-white">Studio Color Themes</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChangeTheme({ ...DEFAULT_THEME })}
              className="px-2.5 py-1 rounded text-[11px] font-medium text-[#00E5D4] hover:bg-[#262630] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Default
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded text-[#8F94A3] hover:text-white hover:bg-[#282832] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Popular Presets */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#E2E4E9]">Popular Presets</label>
              <span className="text-[10px] text-[#8F94A3]">Instant studio themes</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {THEME_PRESETS.map((preset) => {
                const isSelected = theme.presetId === preset.presetId;
                return (
                  <button
                    key={preset.presetId}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#00E5D4] bg-[#00E5D4]/15'
                        : 'border-[#2E2E38] bg-[#22222A] hover:border-[#363644]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1">
                        <span
                          style={{ backgroundColor: preset.bg }}
                          className="w-3.5 h-3.5 rounded-full border border-white/20"
                        />
                        <span
                          style={{ backgroundColor: preset.panel }}
                          className="w-3.5 h-3.5 rounded-full border border-white/20"
                        />
                        <span
                          style={{ backgroundColor: preset.accent }}
                          className="w-3.5 h-3.5 rounded-full border border-white/20"
                        />
                      </div>
                      {isSelected && <Check className="w-3.5 h-3.5 text-[#00E5D4]" />}
                    </div>
                    <div className="text-[11px] font-semibold text-[#E2E4E9] truncate">
                      {preset.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unlimited Custom Spectrum Picker */}
          <div className="pt-3 border-t border-[#26262E] space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#E2E4E9]">
                Unlimited Custom Spectrum
              </label>
              <span className="text-[10px] text-[#8F94A3]">Millions of colors · Auto-saved</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {COLOR_FIELDS.map((field) => {
                const currentVal = theme[field.key];
                return (
                  <div
                    key={field.key}
                    className="p-2.5 rounded-lg bg-[#22222A] border border-[#2E2E38] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#E2E4E9] truncate">
                        {field.label}
                      </div>
                      <div className="text-[10px] text-[#8F94A3] truncate">{field.desc}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="color"
                        value={currentVal}
                        onChange={(e) => handleColorChange(field.key, e.target.value)}
                        aria-label={`Pick ${field.label}`}
                        className="w-8 h-8 rounded-md bg-transparent border border-[#363644] cursor-pointer"
                      />
                      <HexTextInput
                        value={currentVal}
                        onCommit={(hex) => handleColorChange(field.key, hex)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Preview Swatch */}
          <div className="pt-2 flex items-center justify-between gap-3">
            <span className="text-[11px] text-[#8F94A3]">
              Changes apply instantly and save automatically.
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md bg-[#00E5D4] hover:bg-[#19F2E2] text-[#0A1114] text-xs font-bold cursor-pointer shrink-0"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const HexTextInput: React.FC<{ value: string; onCommit: (hex: string) => void }> = ({
  value,
  onCommit,
}) => {
  const [draft, setDraft] = React.useState(value.toUpperCase());

  React.useEffect(() => {
    setDraft(value.toUpperCase());
  }, [value]);

  return (
    <input
      type="text"
      value={draft}
      maxLength={7}
      onChange={(e) => {
        const v = e.target.value.toUpperCase();
        setDraft(v);
        if (/^#[0-9A-F]{6}$/.test(v)) {
          onCommit(v);
        }
      }}
      onBlur={() => {
        if (!/^#[0-9A-F]{6}$/.test(draft)) {
          setDraft(value.toUpperCase());
        }
      }}
      className="w-16 bg-[#141418] border border-[#343442] rounded px-1.5 py-1 text-[10px] font-mono text-[#E2E4E9] outline-none"
    />
  );
};
