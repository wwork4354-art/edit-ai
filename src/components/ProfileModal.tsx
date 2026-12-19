import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, RotateCcw, User, X } from 'lucide-react';
import { formatTimecode } from '../utils/canvasRenderer';
import { AppLanguage, getTranslations } from '../utils/i18n';

export interface UserProfile {
  name: string;
  bio: string;
  avatarUrl: string;
}

export const DEFAULT_PROFILE_AVATAR = '/assets/aistudio/Gemini_Generated_Image__1__48bb9ac5.jpeg';

export const DEFAULT_PROFILE: UserProfile = {
  name: 'Salman Jatt',
  bio: 'Video Creator · Clip Cut Edit AI',
  avatarUrl: DEFAULT_PROFILE_AVATAR,
};

const PROFILE_STORAGE_KEY = 'editai_profile_v1';

export function loadSavedProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      return {
        name: parsed.name?.trim() || DEFAULT_PROFILE.name,
        bio: parsed.bio?.trim() || DEFAULT_PROFILE.bio,
        avatarUrl: parsed.avatarUrl?.trim() || DEFAULT_PROFILE.avatarUrl,
      };
    }
  } catch {
    // Fallback to default profile
  }
  return { ...DEFAULT_PROFILE };
}

export function saveProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: AppLanguage;
  profile: UserProfile;
  onSaveProfile: (next: UserProfile) => void;
  clipsCount: number;
  mediaCount: number;
  totalDuration: number;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  lang,
  profile,
  onSaveProfile,
  clipsCount,
  mediaCount,
  totalDuration,
}) => {
  const t = getTranslations(lang);
  const [name, setName] = useState(profile.name);
  const [bio, setBio] = useState(profile.bio);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [savedNotice, setSavedNotice] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setName(profile.name);
      setBio(profile.bio);
      setAvatarUrl(profile.avatarUrl);
      setSavedNotice(false);
    }
  }, [isOpen, profile]);

  if (!isOpen) return null;

  const handleAvatarFile = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = name.trim() || DEFAULT_PROFILE.name;
    const cleanedBio = bio.trim() || DEFAULT_PROFILE.bio;
    onSaveProfile({
      name: cleanedName,
      bio: cleanedBio,
      avatarUrl: avatarUrl || DEFAULT_PROFILE.avatarUrl,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleReset = () => {
    setName(DEFAULT_PROFILE.name);
    setBio(DEFAULT_PROFILE.bio);
    setAvatarUrl(DEFAULT_PROFILE.avatarUrl);
    onSaveProfile({ ...DEFAULT_PROFILE });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#1A1A20] border border-[#2F2F3A] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#282832] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-[#00E5D4]" />
            <h3 className="text-sm font-semibold text-white">{t.profileTitle}</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="px-2.5 py-1 rounded text-[11px] font-medium text-[#00E5D4] hover:bg-[#262630] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              {t.reset}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile"
              className="p-1 rounded text-[#8F94A3] hover:text-white hover:bg-[#282832] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Profile Hero Card */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-5">
          <div className="flex flex-col items-center text-center">
            <div className="relative group">
              <div className="w-28 h-28 rounded-full overflow-hidden ring-2 ring-[#00E5D4] bg-[#121215] shadow-lg">
                <img
                  src={avatarUrl}
                  alt={name || DEFAULT_PROFILE.name}
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Change profile photo"
                className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-[#00E5D4] hover:bg-[#19F2E2] text-[#0A1114] border-2 border-[#1A1A20] flex items-center justify-center shadow-md cursor-pointer transition-transform active:scale-95"
              >
                <Camera className="w-4 h-4" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleAvatarFile(file);
                  e.target.value = '';
                }}
              />
            </div>

            <h2 className="mt-3.5 text-xl font-bold text-white tracking-tight">
              {name.trim() || DEFAULT_PROFILE.name}
            </h2>
            <p className="mt-0.5 text-xs text-[#8F94A3]">
              {bio.trim() || DEFAULT_PROFILE.bio}
            </p>
            <div className="mt-2.5 flex items-center gap-2 text-[11px] font-mono tabular-nums text-[#9CA1B0]">
              <span>{clipsCount} clips</span>
              <span aria-hidden="true">·</span>
              <span>{mediaCount} media</span>
              <span aria-hidden="true">·</span>
              <span>{formatTimecode(totalDuration).slice(0, 5)}</span>
            </div>
          </div>

          <div className="border-t border-[#282832] pt-4 space-y-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="profile-name-input"
                className="text-xs font-medium text-[#C8CCD6] block"
              >
                {t.displayName}
              </label>
              <input
                id="profile-name-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Salman Jatt"
                className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-[#2F2F3A] focus:border-[#00E5D4] text-sm text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-bio-input"
                className="text-xs font-medium text-[#C8CCD6] block"
              >
                {t.tagline}
              </label>
              <input
                id="profile-bio-input"
                type="text"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Video Creator · Clip Cut Edit AI"
                className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-[#2F2F3A] focus:border-[#00E5D4] text-sm text-white outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            {savedNotice && (
              <span className="mr-auto inline-flex items-center gap-1 text-xs font-medium text-[#10B981]">
                <Check className="w-3.5 h-3.5" />
                {t.saved}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-[#C8CCD6] hover:text-white hover:bg-[#262630] cursor-pointer"
            >
              {t.close}
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#00E5D4] hover:bg-[#19F2E2] active:scale-[0.98] text-[#0A1114] text-xs font-bold cursor-pointer transition-all"
            >
              {t.saveProfile}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
