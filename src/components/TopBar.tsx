import React, { useState } from 'react';
import {
  Check,
  Download,
  FilePlus2,
  Globe,
  Keyboard,
  Palette,
  Sparkles,
  Zap,
} from 'lucide-react';
import { AppLanguage, getTranslations, LANGUAGE_OPTIONS } from '../utils/i18n';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { UserProfile } from './ProfileModal';

interface TopBarProps {
  projectName: string;
  onRenameProject: (name: string) => void;
  onNewProject: () => void;
  onLoadDemo: () => void;
  onOpenExport: () => void;
  onOpenShortcuts: () => void;
  onOpenThemes: () => void;
  onOpenProfile: () => void;
  profile: UserProfile;
  lang: AppLanguage;
  onChangeLang: (lang: AppLanguage) => void;
  fastMode: boolean;
  onToggleFastMode: () => void;
  aspectRatio: string;
  fps: number;
  lastSavedText: string;
}

export const TopBar: React.FC<TopBarProps> = ({
  projectName,
  onRenameProject,
  onNewProject,
  onLoadDemo,
  onOpenExport,
  onOpenShortcuts,
  onOpenThemes,
  onOpenProfile,
  profile,
  lang,
  onChangeLang,
  fastMode,
  onToggleFastMode,
  aspectRatio,
  fps,
  lastSavedText,
}) => {
  const t = getTranslations(lang);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(projectName);

  const commitRename = () => {
    const trimmed = draftName.trim();
    if (trimmed) {
      onRenameProject(trimmed);
    } else {
      setDraftName(projectName);
    }
    setEditing(false);
  };

  return (
    <header className="h-11 bg-[#18181C] border-b border-[#2A2A32] px-1.5 sm:px-3 flex items-center justify-between gap-1 sm:gap-3 shrink-0 select-none overflow-hidden">
      {/* Left: Brand + Project Title + Language Switcher (English / اردو / Roman English) */}
      <div className="flex items-center gap-1 sm:gap-2.5 min-w-0 shrink-0">
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <BrandLogo className="w-6 h-6 sm:w-7 sm:h-7 shrink-0 drop-shadow-sm" title="ClipCut" />
          <span className="font-bold text-[11px] sm:text-sm tracking-tight text-white whitespace-nowrap">
            {t.brand}
          </span>
        </div>

        <span className="hidden sm:inline text-[#3E3E4A] text-sm" aria-hidden="true">/</span>

        {editing ? (
          <input
            autoFocus
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename();
              if (e.key === 'Escape') {
                setDraftName(projectName);
                setEditing(false);
              }
            }}
            className="bg-[#24242B] text-white text-xs font-medium px-2 py-1 rounded border border-[#00E5D4] outline-none w-32 sm:w-44"
          />
        ) : (
          <button
            onClick={() => {
              setDraftName(projectName);
              setEditing(true);
            }}
            title="Click to rename project"
            className="hidden md:inline-block text-xs font-medium text-[#E2E4E9] hover:text-white hover:bg-[#24242B] px-2 py-1 rounded transition-colors truncate max-w-[140px] lg:max-w-[180px] cursor-pointer"
          >
            {projectName}
          </button>
        )}

        {/* Language Switcher right next to Project Title ("Tokyo to the Coast") */}
        <div
          className="inline-flex items-center gap-0.5 p-0.5 rounded-md bg-[#121216] border border-[#2C2C38] shrink-0"
          role="group"
          aria-label="Language switcher"
        >
          <Globe className="w-3 h-3 text-[#00E5D4] ml-1 mr-0.5 hidden sm:inline shrink-0" />
          {LANGUAGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeLang(opt.id)}
              title={`Switch language to ${opt.label}`}
              className={`px-1 sm:px-2 py-0.5 rounded text-[9.5px] sm:text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                lang === opt.id
                  ? 'bg-[#00E5D4] text-[#0A1114]'
                  : 'text-[#9CA1B0] hover:text-white'
              }`}
            >
              {opt.shortLabel}
            </button>
          ))}
        </div>

        <span className="hidden 2xl:inline-flex items-center gap-1 text-[11px] text-[#7E8291] whitespace-nowrap">
          <Check className="w-3 h-3 text-[#10B981]" />
          {lastSavedText || t.savedLocally}
        </span>
      </div>

      {/* Right: Fast Mode + Project Actions + Export + Profile */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <button
          onClick={onToggleFastMode}
          title={
            fastMode
              ? 'Fast Mode ON (30fps proxy preview & low-RAM optimization)'
              : 'Fast Mode OFF (Standard preview quality)'
          }
          className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
            fastMode
              ? 'bg-amber-400/15 border-amber-400/60 text-amber-300'
              : 'bg-[#22222A] border-[#32323E] text-[#9CA1B0] hover:text-white'
          }`}
        >
          <Zap className={`w-3 h-3 ${fastMode ? 'fill-amber-300 text-amber-300' : ''}`} />
          <span className="hidden sm:inline">{fastMode ? t.fast : t.hq}</span>
        </button>

        <button
          onClick={onNewProject}
          title="Create a blank project"
          className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded text-xs font-medium text-[#B8BCC8] hover:text-white hover:bg-[#26262E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">{t.newBtn}</span>
        </button>

        <button
          onClick={onLoadDemo}
          title="Load sample travel montage"
          className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded text-xs font-medium text-[#B8BCC8] hover:text-white hover:bg-[#26262E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#00E5D4]" />
          <span className="hidden xl:inline">{t.demoBtn}</span>
        </button>

        <button
          onClick={onOpenThemes}
          title="Customize studio color theme"
          className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-1.5 rounded text-xs font-medium text-[#B8BCC8] hover:text-white hover:bg-[#26262E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Palette className="w-3.5 h-3.5 text-[#00E5D4]" />
          <span className="hidden xl:inline">{t.themeBtn}</span>
        </button>

        <PWAInstallButton />

        <button
          onClick={onOpenShortcuts}
          title="Keyboard shortcuts (?)"
          className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded text-xs font-medium text-[#9CA1B0] hover:text-white hover:bg-[#26262E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Keyboard className="w-3.5 h-3.5" />
        </button>

        <span className="hidden 2xl:inline-block text-[11px] font-mono tabular-nums text-[#8F94A3] px-1">
          {aspectRatio} · {fastMode ? 30 : fps}fps
        </span>

        <button
          onClick={onOpenExport}
          className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-md bg-[#00E5D4] hover:bg-[#19F2E2] active:scale-[0.98] text-[#0A1114] text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
        >
          <Download className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>{t.exportBtn}</span>
        </button>

        <button
          onClick={onOpenProfile}
          title={`${profile.name} — Open Profile`}
          aria-label={`Open profile for ${profile.name}`}
          className="inline-flex items-center gap-1.5 pl-0.5 pr-0.5 xl:pr-2.5 py-0.5 rounded-full bg-[#22222A] hover:bg-[#2C2C36] border border-[#32323E] hover:border-[#00E5D4] transition-colors shrink-0 cursor-pointer"
        >
          <img
            src={profile.avatarUrl}
            alt={profile.name}
            className="w-6 h-6 sm:w-7 sm:h-7 rounded-full object-cover object-top shrink-0"
          />
          <span className="hidden xl:inline text-xs font-medium text-[#F1F3F5] max-w-[110px] truncate">
            {profile.name}
          </span>
        </button>
      </div>
    </header>
  );
};
