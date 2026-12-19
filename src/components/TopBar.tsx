import React, { useState } from 'react';
import {
  Check,
  Download,
  FilePlus2,
  Film,
  Keyboard,
  Palette,
  Sparkles,
  Zap,
} from 'lucide-react';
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
  fastMode,
  onToggleFastMode,
  aspectRatio,
  fps,
  lastSavedText,
}) => {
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
    <header className="h-11 bg-[#18181C] border-b border-[#2A2A32] px-2.5 sm:px-3 flex items-center justify-between gap-2 sm:gap-4 shrink-0 select-none">
      {/* Left: Brand + Project Title */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="w-7 h-7 rounded-md bg-[#00E5D4] text-[#0B1215] flex items-center justify-center shadow-sm">
            <Film className="w-4 h-4 stroke-[2.4]" />
          </div>
          <span className="font-bold text-xs sm:text-sm tracking-tight text-white whitespace-nowrap">
            Edit AI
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
            className="bg-[#24242B] text-white text-xs font-medium px-2 py-1 rounded border border-[#00E5D4] outline-none w-32 sm:w-48"
          />
        ) : (
          <button
            onClick={() => {
              setDraftName(projectName);
              setEditing(true);
            }}
            title="Click to rename project"
            className="hidden xs:inline-block sm:inline-block text-xs font-medium text-[#E2E4E9] hover:text-white hover:bg-[#24242B] px-2 py-1 rounded transition-colors truncate max-w-[110px] sm:max-w-[200px]"
          >
            {projectName}
          </button>
        )}

        <span className="hidden lg:inline-flex items-center gap-1 text-[11px] text-[#7E8291] whitespace-nowrap">
          <Check className="w-3 h-3 text-[#10B981]" />
          {lastSavedText}
        </span>
      </div>

      {/* Center/Right: Fast Mode + Project Actions + Export */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <button
          onClick={onToggleFastMode}
          title={
            fastMode
              ? 'Fast Mode ON (30fps proxy preview & low-RAM optimization)'
              : 'Fast Mode OFF (Standard preview quality)'
          }
          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
            fastMode
              ? 'bg-amber-400/15 border-amber-400/60 text-amber-300'
              : 'bg-[#22222A] border-[#32323E] text-[#9CA1B0] hover:text-white'
          }`}
        >
          <Zap className={`w-3 h-3 ${fastMode ? 'fill-amber-300 text-amber-300' : ''}`} />
          <span>{fastMode ? 'Fast' : 'HQ'}</span>
        </button>

        <button
          onClick={onNewProject}
          title="Create a blank project"
          className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded text-xs font-medium text-[#B8BCC8] hover:text-white hover:bg-[#26262E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          <span className="hidden md:inline">New</span>
        </button>

        <button
          onClick={onLoadDemo}
          title="Load sample travel montage"
          className="hidden sm:inline-flex items-center gap-1.5 px-2 py-1.5 rounded text-xs font-medium text-[#B8BCC8] hover:text-white hover:bg-[#26262E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#00E5D4]" />
          <span className="hidden md:inline">Demo</span>
        </button>

        <button
          onClick={onOpenThemes}
          title="Customize studio color theme"
          className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded text-xs font-medium text-[#B8BCC8] hover:text-white hover:bg-[#26262E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Palette className="w-3.5 h-3.5 text-[#00E5D4]" />
          <span className="hidden md:inline">Theme</span>
        </button>

        <PWAInstallButton />

        <button
          onClick={onOpenShortcuts}
          title="Keyboard shortcuts (?)"
          className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded text-xs font-medium text-[#9CA1B0] hover:text-white hover:bg-[#26262E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Keyboard className="w-3.5 h-3.5" />
        </button>

        <span className="hidden xl:inline-block text-[11px] font-mono tabular-nums text-[#8F94A3] px-1.5">
          {aspectRatio} · {fastMode ? 30 : fps}fps
        </span>

        <button
          onClick={onOpenExport}
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-md bg-[#00E5D4] hover:bg-[#19F2E2] active:scale-[0.98] text-[#0A1114] text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
        >
          <Download className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>Export</span>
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
            className="w-7 h-7 rounded-full object-cover object-top shrink-0"
          />
          <span className="hidden xl:inline text-xs font-medium text-[#F1F3F5] max-w-[120px] truncate">
            {profile.name}
          </span>
        </button>
      </div>
    </header>
  );
};
