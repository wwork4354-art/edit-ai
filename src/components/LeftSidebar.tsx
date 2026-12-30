import React, { useRef, useState } from 'react';
import {
  Activity,
  AudioLines,
  Blend,
  Captions,
  Check,
  Clapperboard,
  Eraser,
  Film,
  FolderPlus,
  Globe,
  Image as ImageIcon,
  Layers,
  Loader2,
  Mic2,
  Music,
  Palette,
  Play,
  Plus,
  RotateCcw,
  ScissorsLineDashed,
  Search,
  Shirt,
  Sparkles,
  Square,
  Sticker,
  Trash2,
  Type,
  Upload,
  UserX,
  Wand2,
  X,
} from 'lucide-react';
import {
  EFFECT_PRESETS,
  ENHANCE_PRESETS,
  FILTER_PRESETS,
  STICKER_CATALOG,
  TEXT_TEMPLATES,
  TRANSITION_PRESETS,
} from '../data/presets';
import {
  CAPTION_SCRIPT_PRESETS,
  CAPTION_STYLE_PRESETS,
  VIDEO_TEMPLATES,
  VideoTemplate,
} from '../data/templates';
import {
  BgRemoverSettings,
  ChromaKeySettings,
  ColorAdjustments,
  FilterPresetId,
  MediaItem,
  SidebarTab,
  StickerData,
  TextData,
  TimelineClip,
  TransitionType,
  VideoEffectId,
  VoiceEffectId,
} from '../types/editor';
import { audioEngine } from '../utils/audioSynth';
import { AppLanguage, getTranslations } from '../utils/i18n';
import { useRafThrottledCallback } from '../utils/perf';

interface LeftSidebarProps {
  activeTab: SidebarTab;
  onSelectTab: (tab: SidebarTab) => void;
  lang: AppLanguage;
  mobileDrawerOpen?: boolean;
  onToggleMobileDrawer?: (open: boolean) => void;
  mediaItems: MediaItem[];
  activeVisualClip: TimelineClip | null;
  activeAudioClip: TimelineClip | null;
  onImportFiles: (files: FileList) => void;
  onAddMediaClip: (
    media: MediaItem,
    track: 'video' | 'overlay' | 'audio',
    options?: { closeDrawerAndJump?: boolean }
  ) => void;
  onAddExternalAudioClip: (media: MediaItem) => void;
  onAddTextClip: (templateName: string, data: TextData) => void;
  onAddStickerClip: (name: string, data: StickerData) => void;
  onApplyFilter: (presetId: FilterPresetId) => void;
  onApplyEffect: (effectId: VideoEffectId) => void;
  onApplyTransition: (type: TransitionType, duration: number) => void;
  onApplyEnhancePreset: (adj: Partial<ColorAdjustments>) => void;
  onOpenEnhanceStudio: () => void;
  onOpenDressStudio: () => void;
  onOpenMagicBrush: () => void;
  onUpdateBgRemover: (patch: Partial<BgRemoverSettings>) => void;
  onUpdateChromaKey: (patch: Partial<ChromaKeySettings>) => void;
  onEnableChromaKey: (color: string) => void;
  onUseTemplate: (tpl: VideoTemplate) => void;
  onAutoBeatSync: () => { cutsCount: number; songName: string } | null;
  onGenerateCaptions: (
    lang: 'english' | 'roman-urdu',
    styleId: string,
    customLines?: string[]
  ) => number;
  onSmartColorMatch: (applyAll: boolean) => number;
  onApplyVoiceEffect: (effect: VoiceEffectId) => void;
  activeFilterId?: FilterPresetId;
  activeEffectId?: VideoEffectId;
  activeEffectIntensity?: number;
  activeTransitionId?: TransitionType;
  onAddAdjustmentLayer?: () => void;
  onAddTextBehindPerson?: () => void;
  onUpdateEffectIntensity?: (val: number) => void;
  onQuickPlayAndAddSfx?: (mediaId: string) => void;
  onDeleteMedia?: (mediaId: string) => void;
  onRestoreDefaultSamples?: () => void;
  deletedSamplesCount?: number;
}

const RAIL_TABS: { id: SidebarTab; label: string; Icon: React.FC<{ className?: string }> }[] = [
  { id: 'media', label: 'Media', Icon: Film },
  { id: 'templates', label: 'Templates', Icon: Clapperboard },
  { id: 'aitools', label: 'AI Tools', Icon: Sparkles },
  { id: 'audio', label: 'Audio', Icon: AudioLines },
  { id: 'text', label: 'Text', Icon: Type },
  { id: 'stickers', label: 'Stickers', Icon: Sticker },
  { id: 'cutout', label: 'Cutout', Icon: ScissorsLineDashed },
  { id: 'filters', label: 'Filters', Icon: Palette },
  { id: 'enhance', label: 'Enhance', Icon: Activity },
  { id: 'effects', label: 'Effects', Icon: Wand2 },
  { id: 'transitions', label: 'Trans.', Icon: Blend },
  { id: 'dress', label: 'Dress', Icon: Shirt },
];

const QUICK_SONG_MOODS = ['Hindi', 'Phonk', 'Lo-Fi', 'Punjabi', 'Sad', 'Party', 'Aesthetic'];

const SidebarSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  suffix?: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, suffix = '%', onChange }) => {
  const [localVal, setLocalVal] = useState(value);
  const draggingRef = useRef(false);
  const { throttled, flush } = useRafThrottledCallback(onChange);

  React.useEffect(() => {
    if (!draggingRef.current) {
      setLocalVal(value);
    }
  }, [value]);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[10px] text-[#9CA1B0]">
        <span>{label}</span>
        <span className="font-mono text-white">
          {localVal}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={localVal}
        onPointerDown={() => {
          draggingRef.current = true;
        }}
        onPointerUp={() => {
          draggingRef.current = false;
          flush();
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
          flush();
        }}
        onBlur={() => {
          draggingRef.current = false;
          flush();
        }}
        onChange={(e) => {
          const v = parseInt(e.target.value, 10);
          setLocalVal(v);
          throttled(v);
        }}
        className="w-full studio-slider"
      />
    </div>
  );
};

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  activeTab,
  onSelectTab,
  lang,
  mobileDrawerOpen = false,
  onToggleMobileDrawer,
  mediaItems,
  activeVisualClip,
  activeAudioClip,
  onImportFiles,
  onAddMediaClip,
  onAddExternalAudioClip,
  onAddTextClip,
  onAddStickerClip,
  onApplyFilter,
  onApplyEffect,
  onApplyTransition,
  onApplyEnhancePreset,
  onOpenEnhanceStudio,
  onOpenDressStudio,
  onOpenMagicBrush,
  onUpdateBgRemover,
  onUpdateChromaKey,
  onEnableChromaKey,
  onUseTemplate,
  onAutoBeatSync,
  onGenerateCaptions,
  onSmartColorMatch,
  onApplyVoiceEffect,
  activeFilterId = 'none',
  activeEffectId = 'none',
  activeEffectIntensity = 65,
  activeTransitionId = 'none',
  onAddAdjustmentLayer,
  onAddTextBehindPerson,
  onUpdateEffectIntensity,
  onQuickPlayAndAddSfx,
  onDeleteMedia,
  onRestoreDefaultSamples,
  deletedSamplesCount = 0,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mediaFilter, setMediaFilter] = useState<'all' | 'stock' | 'local'>('all');
  const [audioFilter, setAudioFilter] = useState<'all' | 'Songs' | 'Sound FX'>('all');
  const [audioQuery, setAudioQuery] = useState<string>('');
  const [previewingAudioId, setPreviewingAudioId] = useState<string | null>(null);
  const [onlineResults, setOnlineResults] = useState<MediaItem[]>([]);
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [onlineError, setOnlineError] = useState('');
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  // Templates tab local state
  const [templateQuery, setTemplateQuery] = useState('');
  const [previewTemplateId, setPreviewTemplateId] = useState<string | null>(null);

  // AI Tools tab local state
  const [captionLang, setCaptionLang] = useState<'english' | 'roman-urdu'>('english');
  const [captionStyleId, setCaptionStyleId] = useState<string>('karaoke-cyan');
  const [customCaptionInput, setCustomCaptionInput] = useState<string>('');
  const [aiStatusMsg, setAiStatusMsg] = useState<string | null>(null);
  const t = getTranslations(lang);
  const swipeStartYRef = useRef<number | null>(null);

  const flashStatus = (msg: string) => {
    setAiStatusMsg(msg);
    setTimeout(() => {
      setAiStatusMsg((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const visualMedia = mediaItems.filter((m) => m.type === 'video' || m.type === 'image');
  const filteredVisual = visualMedia.filter((m) => {
    if (mediaFilter === 'stock') return m.isBuiltIn;
    if (mediaFilter === 'local') return !m.isBuiltIn;
    return true;
  });

  const audioMedia = mediaItems.filter((m) => m.type === 'audio');
  const q = audioQuery.trim().toLowerCase();
  const filteredAudio = audioMedia.filter((m) => {
    const catMatch =
      audioFilter === 'all' ||
      m.category === audioFilter ||
      (!m.isBuiltIn && audioFilter === 'Songs');
    if (!catMatch) return false;
    if (!q) return true;
    const hay = [m.name, m.artist || '', m.category || '', ...(m.tags || [])]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });

  const filteredTemplates = VIDEO_TEMPLATES.filter((t) => {
    const tq = templateQuery.trim().toLowerCase();
    if (!tq) return true;
    return (
      t.name.toLowerCase().includes(tq) ||
      t.category.toLowerCase().includes(tq) ||
      t.description.toLowerCase().includes(tq)
    );
  });

  const handleSearchOnlineSongs = async (overrideTerm?: string) => {
    const term = (overrideTerm ?? audioQuery).trim();
    if (!term) return;
    setOnlineLoading(true);
    setOnlineError('');
    try {
      const res = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&limit=10`
      );
      if (!res.ok) throw new Error('Search unavailable');
      const data = (await res.json()) as {
        results?: Array<{
          trackId: number;
          trackName: string;
          artistName: string;
          previewUrl?: string;
          artworkUrl100?: string;
        }>;
      };
      const items: MediaItem[] = (data.results || [])
        .filter((r) => r.previewUrl)
        .map((r) => ({
          id: `itunes-${r.trackId}`,
          name: r.trackName,
          artist: r.artistName,
          thumbnailUrl: r.artworkUrl100,
          type: 'audio',
          url: r.previewUrl!,
          duration: 29,
          category: 'Songs',
          isBuiltIn: false,
          waveform: Array.from({ length: 32 }, (_, idx) =>
            Number((0.25 + 0.6 * Math.abs(Math.sin(idx * 0.7 + r.trackId))).toFixed(2))
          ),
        }));
      setOnlineResults(items);
      if (items.length === 0) {
        setOnlineError('No song previews matched that search.');
      }
    } catch {
      setOnlineError('Online song catalog unreachable right now. Use built-in songs or import MP3.');
    } finally {
      setOnlineLoading(false);
    }
  };

  const togglePreviewAudio = (audio: MediaItem) => {
    if (previewingAudioId === audio.id) {
      audioEngine.stopAll();
      setPreviewingAudioId(null);
    } else {
      audioEngine.previewSoundOnce(audio);
      setPreviewingAudioId(audio.id);
    }
  };

  const togglePreviewTemplate = (tpl: VideoTemplate) => {
    if (previewTemplateId === tpl.id) {
      audioEngine.stopAll();
      setPreviewTemplateId(null);
    } else {
      setPreviewTemplateId(tpl.id);
      const song = audioMedia.find((a) => a.id === tpl.audioId);
      if (song) {
        audioEngine.previewSoundOnce(song);
        setPreviewingAudioId(song.id);
      }
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onImportFiles(e.dataTransfer.files);
    }
  };

  const chroma = activeVisualClip?.chromaKey || {
    enabled: false,
    color: '#00FF00',
    similarity: 35,
    feather: 15,
  };

  const bgRem = activeVisualClip?.bgRemover || {
    enabled: false,
    sensitivity: 46,
    feather: 22,
    replaceMode: 'transparent' as const,
    replaceColor: '#09090B',
  };

  return (
    <aside className="lg:order-1 flex lg:flex-row lg:h-full shrink-0 lg:border-r lg:border-[#2A2A32] bg-[#18181C]">
      {/* Backdrop when mobile sheet is open */}
      {mobileDrawerOpen && (
        <div
          onClick={() => onToggleMobileDrawer?.(false)}
          className="fixed inset-0 z-30 bg-black/45 lg:hidden"
        />
      )}

      {/* Sleek scrollable bottom toolbar on mobile (<lg), vertical icon rail on desktop (>=lg) */}
      <nav className="fixed bottom-0 inset-x-0 z-30 h-[calc(3.5rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] lg:pb-0 bg-[#141418] border-t border-[#262630] flex flex-row items-center px-2 gap-1 overflow-x-auto touch-scroll-x no-scrollbar lg:static lg:w-16 lg:h-full lg:border-t-0 lg:border-r lg:border-[#25252D] lg:flex-col lg:px-0 lg:py-2 lg:gap-0.5 lg:overflow-y-auto shrink-0">
        {RAIL_TABS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => {
                if (active && mobileDrawerOpen) {
                  onToggleMobileDrawer?.(false);
                } else {
                  onSelectTab(id);
                  onToggleMobileDrawer?.(true);
                }
              }}
              className={`min-w-[54px] lg:w-13 h-10 lg:h-auto lg:py-2 px-1.5 lg:px-0 rounded-lg flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer shrink-0 ${
                active && mobileDrawerOpen
                  ? 'bg-[#00E5D4]/15 text-[#00E5D4]'
                  : active
                    ? 'lg:bg-[#00E5D4]/12 lg:text-[#00E5D4] text-[#C8CCD6] hover:text-white hover:bg-[#222229]'
                    : 'text-[#8F94A3] hover:text-white hover:bg-[#222229]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-medium leading-none whitespace-nowrap">
                {t.tabs[id] || label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Resource Browser Drawer: swipe-down bottom sheet on mobile, docked drawer on desktop */}
      <div
        className={
          mobileDrawerOpen
            ? 'fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-40 h-[46vh] max-h-[420px] w-full flex flex-col bg-[#1A1A1F] border-t border-[#2F2F3C] rounded-t-2xl shadow-2xl gpu-layer mobile-sheet-enter lg:static lg:h-full lg:max-h-none lg:w-[288px] lg:rounded-none lg:shadow-none lg:border-t-0 overflow-hidden'
            : 'hidden lg:flex lg:w-[288px] lg:flex-col lg:h-full lg:bg-[#1A1A1F] overflow-hidden'
        }
      >
        {/* Mobile Swipe-Down Handle + Header */}
        <div
          onPointerDown={(e) => {
            swipeStartYRef.current = e.clientY;
          }}
          onPointerMove={(e) => {
            if (swipeStartYRef.current !== null && e.clientY - swipeStartYRef.current > 42) {
              swipeStartYRef.current = null;
              onToggleMobileDrawer?.(false);
            }
          }}
          onPointerUp={() => {
            swipeStartYRef.current = null;
          }}
          onPointerCancel={() => {
            swipeStartYRef.current = null;
          }}
          className="border-b border-[#26262E] shrink-0 touch-none lg:touch-auto"
        >
          <div className="lg:hidden flex justify-center pt-1.5 pb-0.5 cursor-grab">
            <span className="w-10 h-1 rounded-full bg-[#3E3E4B]" />
          </div>
          <div className="h-9 lg:h-10 px-3.5 flex items-center justify-between">
            <h2 className="text-xs font-semibold text-white tracking-wide">
              {activeTab === 'audio'
                ? 'Music & Songs'
                : activeTab === 'aitools'
                  ? 'AI Magic Studio (Offline)'
                  : activeTab === 'templates'
                    ? 'Viral Templates'
                    : activeTab === 'dress'
                      ? t.dressTitle
                      : t.tabs[activeTab] || RAIL_TABS.find((tab) => tab.id === activeTab)?.label}
            </h2>
            <div className="flex items-center gap-1.5">
              {(activeTab === 'media' || activeTab === 'audio') && (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#00E5D4]/15 hover:bg-[#00E5D4]/25 text-[#00E5D4] text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  <Upload className="w-3 h-3" />
                  Import
                </button>
              )}
              <button
                onClick={() => onToggleMobileDrawer?.(false)}
                className="lg:hidden p-1.5 rounded-md hover:bg-[#2A2A34] text-[#9CA1B0] hover:text-white cursor-pointer"
                title="Close drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="video/*,image/*,audio/*"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onImportFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />

        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {/* MEDIA TAB */}
          {activeTab === 'media' && (
            <>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingOver(true);
                }}
                onDragLeave={() => setIsDraggingOver(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border border-dashed rounded-lg p-3 text-center cursor-pointer transition-colors ${
                  isDraggingOver
                    ? 'border-[#00E5D4] bg-[#00E5D4]/10'
                    : 'border-[#32323D] bg-[#202027] hover:border-[#00E5D4]/60'
                }`}
              >
                <FolderPlus className="w-5 h-5 mx-auto mb-1 text-[#00E5D4]" />
                <p className="text-xs font-medium text-[#E2E4E9]">
                  Drop videos, photos or audio
                </p>
                <p className="text-[11px] text-[#858A99] mt-0.5">
                  MP4, WebM, MOV, JPG, PNG, MP3
                </p>
              </div>

              <div className="flex items-center gap-1 p-0.5 bg-[#131317] rounded-md">
                {(['all', 'stock', 'local'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setMediaFilter(f)}
                    className={`flex-1 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer capitalize ${
                      mediaFilter === f
                        ? 'bg-[#282832] text-white'
                        : 'text-[#858A99] hover:text-white'
                    }`}
                  >
                    {f === 'local' ? 'Imported' : f}
                  </button>
                ))}
              </div>

              {onRestoreDefaultSamples && (
                <button
                  type="button"
                  onClick={onRestoreDefaultSamples}
                  disabled={deletedSamplesCount === 0}
                  className={`w-full py-1.5 px-2.5 rounded-md border text-[11px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                    deletedSamplesCount > 0
                      ? 'bg-[#20242E] hover:bg-[#2A303E] border-[#00E5D4]/45 text-[#00E5D4] cursor-pointer'
                      : 'bg-[#17171D] border-[#262630] text-[#5F6473] cursor-default opacity-70'
                  }`}
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>
                    {deletedSamplesCount > 0
                      ? `Restore Default Samples (${deletedSamplesCount})`
                      : 'Default Samples Active'}
                  </span>
                </button>
              )}

              {filteredVisual.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <ImageIcon className="w-7 h-7 mx-auto text-[#474754]" />
                  <p className="text-xs text-[#858A99]">
                    No videos or photos in this view.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {filteredVisual.map((item) => (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/clipcut-media', item.id);
                      }}
                      className="group relative rounded-md overflow-hidden bg-[#24242C] border border-[#2F2F39] hover:border-[#00E5D4]/70 transition-colors"
                    >
                      <div className="aspect-video bg-[#111115] relative overflow-hidden">
                        {item.thumbnailUrl ? (
                          <img
                            src={item.thumbnailUrl}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : item.type === 'video' ? (
                          <video
                            src={item.url}
                            muted
                            preload="metadata"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <img
                            src={item.url}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        )}

                        <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/75 text-[10px] font-mono tabular-nums text-white z-10">
                          {item.duration.toFixed(1)}s
                        </span>

                        {onDeleteMedia && (
                          <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteMedia(item.id);
                            }}
                            title="Delete permanently"
                            aria-label={`Delete ${item.name}`}
                            className="absolute top-1 right-1 z-20 p-1 rounded bg-black/75 hover:bg-rose-600 text-rose-300 hover:text-white transition-colors opacity-90 lg:opacity-0 lg:group-hover:opacity-100 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}

                        <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 z-10">
                          <button
                            onClick={() =>
                              onAddMediaClip(item, 'video', { closeDrawerAndJump: true })
                            }
                            title="Add to Main Track"
                            className="p-1.5 rounded-md bg-[#00E5D4] text-[#0A1114] hover:bg-[#19F2E2] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                          </button>
                          <button
                            onClick={() => onAddMediaClip(item, 'overlay')}
                            title="Add as PIP Overlay"
                            className="p-1.5 rounded-md bg-[#2A2A35] text-white hover:bg-[#3A3A48] cursor-pointer"
                          >
                            <Layers className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="px-2 py-1.5 flex items-center justify-between gap-1">
                        <p className="text-[11px] font-medium text-[#D6D8DF] truncate">
                          {item.name}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* TEMPLATES TAB */}
          {activeTab === 'templates' && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#7E8291] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={templateQuery}
                  onChange={(e) => setTemplateQuery(e.target.value)}
                  placeholder="Search reels, wedding, gaming..."
                  className="w-full bg-[#131317] border border-[#2F2F3A] focus:border-[#00E5D4] rounded-md pl-8 pr-7 py-1.5 text-xs text-white placeholder:text-[#6E7382] outline-none"
                />
                {templateQuery && (
                  <button
                    onClick={() => setTemplateQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7E8291] hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <p className="text-[11px] text-[#858A99]">
                10 one-click templates with beat-synced transitions, filters, and animated titles. Works 100% offline.
              </p>

              <div className="space-y-2.5">
                {filteredTemplates.map((tpl) => {
                  const isPrev = previewTemplateId === tpl.id;
                  const fpCss = FILTER_PRESETS.find((f) => f.id === tpl.filter)?.cssPreview || 'none';
                  return (
                    <div
                      key={tpl.id}
                      className={`rounded-lg overflow-hidden border transition-colors ${
                        isPrev
                          ? 'bg-[#222632] border-[#00E5D4]'
                          : 'bg-[#212129] border-[#2F2F3A] hover:border-[#00E5D4]/60'
                      }`}
                    >
                      <div className="relative aspect-video bg-[#111116] overflow-hidden">
                        <img
                          src={tpl.previewImageUrl}
                          alt={tpl.name}
                          style={{
                            filter: fpCss,
                            transform: isPrev ? 'scale(1.08)' : 'scale(1)',
                            transition: 'transform 2.4s ease-out',
                          }}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent flex flex-col justify-between p-2.5">
                          <div className="flex items-center justify-between gap-1">
                            <span className="px-1.5 py-0.5 rounded bg-black/70 text-[10px] font-semibold text-[#00E5D4]">
                              {tpl.category}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-black/70 text-[10px] font-mono text-white">
                              {tpl.aspectRatio} · {tpl.duration}s
                            </span>
                          </div>
                          <div>
                            <div className="text-[11px] font-extrabold tracking-wide text-white drop-shadow">
                              {tpl.headline}
                            </div>
                            <div className="text-[9px] text-[#E2E4E9]/85">
                              {tpl.clipCount} clips · {tpl.bpm} BPM
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="p-2.5 space-y-2">
                        <div>
                          <div className="text-xs font-semibold text-white">{tpl.name}</div>
                          <p className="text-[10px] text-[#8F94A3] leading-snug mt-0.5">
                            {tpl.description}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => togglePreviewTemplate(tpl)}
                            className={`px-2.5 py-1.5 rounded text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                              isPrev
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                : 'bg-[#2B2B36] hover:bg-[#353543] text-[#E2E4E9]'
                            }`}
                          >
                            {isPrev ? (
                              <>
                                <Square className="w-3 h-3 fill-current" />
                                Stop
                              </>
                            ) : (
                              <>
                                <Play className="w-3 h-3" />
                                Preview
                              </>
                            )}
                          </button>
                          <button
                            onClick={() => {
                              audioEngine.stopAll();
                              setPreviewTemplateId(null);
                              onUseTemplate(tpl);
                            }}
                            className="flex-1 py-1.5 px-2.5 rounded bg-[#00E5D4] hover:bg-[#19F2E2] text-[#0A1114] text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                            Use Template
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* AI TOOLS TAB (100% OFFLINE) */}
          {activeTab === 'aitools' && (
            <div className="space-y-3">
              {aiStatusMsg && (
                <div className="p-2.5 rounded-lg bg-[#00E5D4]/15 border border-[#00E5D4]/50 text-[#00E5D4] text-[11px] font-semibold">
                  {aiStatusMsg}
                </div>
              )}

              {/* 1. AI Auto-Beat Sync */}
              <div className="p-3 rounded-lg bg-[#22222B] border border-[#2F2F3B] space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Activity className="w-4 h-4 text-[#00E5D4]" />
                  AI Auto-Beat Sync
                </div>
                <p className="text-[11px] text-[#9CA1B0] leading-snug">
                  Analyzes waveform beat peaks of your audio track and cuts/syncs Main Track clips directly on rhythm.
                </p>
                <button
                  onClick={() => {
                    const res = onAutoBeatSync();
                    if (res) {
                      flashStatus(`Synced ${res.cutsCount} cuts to "${res.songName}" beats!`);
                    } else {
                      flashStatus('Add at least 1 photo/video clip first.');
                    }
                  }}
                  className="w-full py-2 rounded-md bg-[#00E5D4] hover:bg-[#19F2E2] text-[#0A1114] text-xs font-bold cursor-pointer"
                >
                  Auto-Sync Clips to Music Beats
                </button>
              </div>

              {/* 2. AI Auto-Captions / Subtitles */}
              <div className="p-3 rounded-lg bg-[#22222B] border border-[#2F2F3B] space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Captions className="w-4 h-4 text-amber-400" />
                  AI Auto-Captions / Subtitles
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => setCaptionLang('english')}
                    className={`py-1.5 rounded border text-[11px] font-medium cursor-pointer ${
                      captionLang === 'english'
                        ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4]'
                        : 'bg-[#1A1A22] border-[#2E2E3A] text-[#C8CCD6]'
                    }`}
                  >
                    English Preset
                  </button>
                  <button
                    onClick={() => setCaptionLang('roman-urdu')}
                    className={`py-1.5 rounded border text-[11px] font-medium cursor-pointer ${
                      captionLang === 'roman-urdu'
                        ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4]'
                        : 'bg-[#1A1A22] border-[#2E2E3A] text-[#C8CCD6]'
                    }`}
                  >
                    Roman Urdu
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1">
                  {CAPTION_STYLE_PRESETS.map((st) => (
                    <button
                      key={st.id}
                      onClick={() => setCaptionStyleId(st.id)}
                      className={`py-1 px-1.5 rounded border text-[10px] font-medium cursor-pointer truncate ${
                        captionStyleId === st.id
                          ? 'bg-amber-400/15 border-amber-400 text-amber-300'
                          : 'bg-[#1A1A22] border-[#2E2E3A] text-[#B8BCC8]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={2}
                  value={customCaptionInput}
                  onChange={(e) => setCustomCaptionInput(e.target.value)}
                  placeholder={`Optional custom lines (one per subtitle)...\n${CAPTION_SCRIPT_PRESETS[captionLang][0]}`}
                  className="w-full bg-[#15151B] border border-[#2F2F3B] focus:border-[#00E5D4] rounded p-2 text-[11px] text-white placeholder:text-[#666B7A] outline-none resize-none"
                />

                <button
                  onClick={() => {
                    const parsed = customCaptionInput
                      .split('\n')
                      .map((l) => l.trim())
                      .filter(Boolean);
                    const count = onGenerateCaptions(
                      captionLang,
                      captionStyleId,
                      parsed.length > 0 ? parsed : undefined
                    );
                    flashStatus(`Added ${count} animated captions to Text track!`);
                  }}
                  className="w-full py-2 rounded-md bg-amber-400 hover:bg-amber-300 text-[#0A1114] text-xs font-bold cursor-pointer"
                >
                  Generate Animated Subtitles
                </button>
              </div>

              {/* 3. AI Smart Color Match & Auto-Enhance */}
              <div className="p-3 rounded-lg bg-[#22222B] border border-[#2F2F3B] space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Wand2 className="w-4 h-4 text-[#00E5D4]" />
                  Smart Color Match & Auto-Enhance
                </div>
                <p className="text-[11px] text-[#9CA1B0] leading-snug">
                  Analyzes exposure & white balance in-browser to balance HDR contrast, skin glow, and crispness.
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => {
                      const n = onSmartColorMatch(false);
                      flashStatus(n > 0 ? 'Smart enhanced active clip!' : 'No visual clip selected.');
                    }}
                    className="py-1.5 px-2 rounded bg-[#2B2B37] hover:bg-[#353545] border border-[#3A3A48] text-[11px] font-semibold text-white cursor-pointer"
                  >
                    Enhance Clip
                  </button>
                  <button
                    onClick={() => {
                      const n = onSmartColorMatch(true);
                      flashStatus(`Color matched & enhanced ${n} clips!`);
                    }}
                    className="py-1.5 px-2 rounded bg-[#00E5D4]/15 hover:bg-[#00E5D4]/25 border border-[#00E5D4] text-[11px] font-semibold text-[#00E5D4] cursor-pointer"
                  >
                    Match All Clips
                  </button>
                </div>
              </div>

              {/* 4. AI Voice Changer Effects */}
              <div className="p-3 rounded-lg bg-[#22222B] border border-[#2F2F3B] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-xs font-semibold text-white">
                    <Mic2 className="w-4 h-4 text-emerald-400" />
                    AI Voice Changer Effects
                  </span>
                  {activeAudioClip?.voiceEffect && activeAudioClip.voiceEffect !== 'none' && (
                    <span className="text-[10px] font-semibold text-emerald-400 uppercase">
                      {activeAudioClip.voiceEffect}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'none', label: 'Original' },
                      { id: 'deep', label: 'Deep Bass' },
                      { id: 'chipmunk', label: 'Chipmunk' },
                      { id: 'robot', label: 'Robot' },
                      { id: 'echo', label: 'Studio Echo' },
                      { id: 'radio', label: 'Vintage Radio' },
                    ] as { id: VoiceEffectId; label: string }[]
                  ).map((vf) => {
                    const active = (activeAudioClip?.voiceEffect || 'none') === vf.id;
                    return (
                      <button
                        key={vf.id}
                        onClick={() => {
                          onApplyVoiceEffect(vf.id);
                          flashStatus(`Voice preset "${vf.label}" applied to Audio track.`);
                        }}
                        className={`py-1.5 px-2 rounded border text-[11px] font-medium cursor-pointer ${
                          active
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                            : 'bg-[#1A1A22] border-[#2E2E3A] text-[#C8CCD6] hover:border-emerald-400/50'
                        }`}
                      >
                        {vf.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* AUDIO / MUSIC & SONGS TAB WITH SEARCH */}
          {activeTab === 'audio' && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSearchOnlineSongs();
                }}
                className="relative flex items-center gap-1.5"
              >
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[#7E8291] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    value={audioQuery}
                    onChange={(e) => setAudioQuery(e.target.value)}
                    placeholder="Search songs, Hindi, Phonk..."
                    className="w-full bg-[#131317] border border-[#2F2F3A] focus:border-[#00E5D4] rounded-md pl-8 pr-7 py-1.5 text-xs text-white placeholder:text-[#6E7382] outline-none"
                  />
                  {audioQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setAudioQuery('');
                        setOnlineResults([]);
                        setOnlineError('');
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7E8291] hover:text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  title="Search online songs"
                  className="px-2.5 py-1.5 rounded-md bg-[#262632] hover:bg-[#323242] border border-[#343444] text-[11px] font-medium text-[#00E5D4] shrink-0 inline-flex items-center gap-1 cursor-pointer"
                >
                  {onlineLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Globe className="w-3.5 h-3.5" />
                  )}
                  <span>Find</span>
                </button>
              </form>

              <div className="flex flex-wrap gap-1">
                {QUICK_SONG_MOODS.map((mood) => {
                  const active = audioQuery.toLowerCase() === mood.toLowerCase();
                  return (
                    <button
                      key={mood}
                      onClick={() => setAudioQuery(active ? '' : mood)}
                      className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#00E5D4] text-[#0A1114] font-semibold'
                          : 'bg-[#23232B] text-[#9CA1B0] hover:text-white'
                      }`}
                    >
                      {mood}
                    </button>
                  );
                })}
              </div>

              {onQuickPlayAndAddSfx && (
                <div className="space-y-1.5 p-2 rounded-lg bg-[#141418] border border-[#282834]">
                  <span className="text-[10px] font-semibold text-[#9CA1B0] block">
                    Instant Action SFX (Preview & Add)
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'audio-whoosh', label: 'Whoosh' },
                      { id: 'audio-bass', label: 'Boom / Hit' },
                      { id: 'audio-riser', label: 'Riser' },
                    ].map((sfx) => (
                      <button
                        key={sfx.id}
                        type="button"
                        onClick={() => onQuickPlayAndAddSfx(sfx.id)}
                        className="py-1.5 px-1.5 rounded bg-[#22222C] hover:bg-[#00E5D4] border border-[#323242] hover:border-[#00E5D4] text-[10px] font-semibold text-white hover:text-[#0A1114] transition-colors cursor-pointer"
                      >
                        {sfx.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-1 p-0.5 bg-[#131317] rounded-md">
                {(['all', 'Songs', 'Sound FX'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setAudioFilter(f)}
                    className={`flex-1 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                      audioFilter === f
                        ? 'bg-[#282832] text-white'
                        : 'text-[#858A99] hover:text-white'
                    }`}
                  >
                    {f === 'all' ? 'All' : f}
                  </button>
                ))}
              </div>

              {onlineError && (
                <p className="text-[11px] text-amber-400/90 bg-amber-500/10 border border-amber-500/20 rounded px-2.5 py-1.5">
                  {onlineError}
                </p>
              )}

              {onlineResults.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] text-[#00E5D4] font-semibold">
                    <span>Online Song Results</span>
                    <button
                      onClick={() => setOnlineResults([])}
                      className="text-[#8F94A3] hover:text-white cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                  {onlineResults.map((song) => {
                    const isPrev = previewingAudioId === song.id;
                    return (
                      <div
                        key={song.id}
                        className="p-2 rounded-md bg-[#20242E] border border-[#2F3545] hover:border-[#00E5D4]/60 flex items-center gap-2"
                      >
                        <button
                          onClick={() => togglePreviewAudio(song)}
                          title={isPrev ? 'Stop preview' : 'Play preview'}
                          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                            isPrev
                              ? 'bg-[#00E5D4] text-[#0A1114]'
                              : 'bg-[#00E5D4]/15 text-[#00E5D4] hover:bg-[#00E5D4] hover:text-[#0A1114]'
                          }`}
                        >
                          {isPrev ? (
                            <Square className="w-3 h-3 fill-current" />
                          ) : (
                            <Play className="w-3.5 h-3.5 ml-0.5" />
                          )}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-white truncate">{song.name}</p>
                          <p className="text-[10px] text-[#8F94A3] truncate">
                            {song.artist} · {song.duration}s
                          </p>
                        </div>
                        <button
                          onClick={() => onAddExternalAudioClip(song)}
                          title="Add song to Audio Track"
                          className="p-1.5 rounded bg-[#00E5D4] text-[#0A1114] hover:bg-[#19F2E2] shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="space-y-1.5">
                {filteredAudio.length === 0 ? (
                  <div className="py-6 text-center space-y-2">
                    <Music className="w-6 h-6 mx-auto text-[#4D505E]" />
                    <p className="text-xs text-[#858A99]">
                      No local songs matched "{audioQuery}".
                    </p>
                    {audioQuery.trim() && (
                      <button
                        onClick={() => void handleSearchOnlineSongs()}
                        className="px-3 py-1.5 rounded bg-[#00E5D4]/15 text-[#00E5D4] text-[11px] font-semibold hover:bg-[#00E5D4]/25 cursor-pointer"
                      >
                        Search Online for "{audioQuery}"
                      </button>
                    )}
                  </div>
                ) : (
                  filteredAudio.map((audio) => {
                    const isPrev = previewingAudioId === audio.id;
                    return (
                      <div
                        key={audio.id}
                        className="p-2.5 rounded-md bg-[#222229] border border-[#2D2D36] hover:border-[#10B981]/60 transition-colors flex items-center justify-between gap-2"
                      >
                        <button
                          onClick={() => togglePreviewAudio(audio)}
                          title={isPrev ? 'Stop preview' : 'Preview audio'}
                          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                            isPrev
                              ? 'bg-[#10B981] text-[#0A1114]'
                              : 'bg-[#10B981]/15 text-[#10B981] hover:bg-[#10B981] hover:text-[#0A1114]'
                          }`}
                        >
                          {isPrev ? (
                            <Square className="w-3 h-3 fill-current" />
                          ) : (
                            <Play className="w-3.5 h-3.5 ml-0.5" />
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-white truncate">{audio.name}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[10px] text-[#7E8291] truncate">
                              {audio.artist || audio.category || 'Audio'}
                            </span>
                            <span className="text-[10px] font-mono tabular-nums text-[#858A99] ml-auto shrink-0">
                              {audio.duration.toFixed(1)}s
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {onDeleteMedia && (
                            <button
                              type="button"
                              onClick={() => {
                                if (previewingAudioId === audio.id) {
                                  audioEngine.stopAll();
                                  setPreviewingAudioId(null);
                                }
                                onDeleteMedia(audio.id);
                              }}
                              title="Delete permanently"
                              aria-label={`Delete ${audio.name}`}
                              className="p-1.5 rounded bg-[#2A2429] hover:bg-rose-600 text-rose-300 hover:text-white transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            onClick={() => onAddMediaClip(audio, 'audio')}
                            title="Add to Audio Track"
                            className="p-1.5 rounded bg-[#2B2B35] hover:bg-[#10B981] text-[#D6D8DF] hover:text-[#0A1114] transition-colors shrink-0 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}

          {/* TEXT TAB */}
          {activeTab === 'text' && (
            <div className="space-y-2">
              <p className="text-[11px] text-[#858A99]">
                Click any style to add an editable text or karaoke caption at the playhead.
              </p>
              {onAddTextBehindPerson && (
                <button
                  type="button"
                  onClick={onAddTextBehindPerson}
                  className="w-full p-2.5 rounded-lg bg-[#2D1B4E]/90 hover:bg-[#3A2264] border border-violet-400/60 text-left transition-colors cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-violet-100 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-violet-300" />
                      Text Behind Person
                    </div>
                    <p className="text-[10px] text-violet-200/75 mt-0.5">
                      1-click depth sandwich (BG + Text + Subject)
                    </p>
                  </div>
                  <Plus className="w-4 h-4 text-violet-200 shrink-0" />
                </button>
              )}
              <div className="grid grid-cols-1 gap-2">
                {TEXT_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    onClick={() => onAddTextClip(tpl.name, { ...tpl.data })}
                    className="group p-3 rounded-md bg-[#22222A] border border-[#2F2F39] hover:border-[#00E5D4] text-left transition-colors cursor-pointer flex items-center justify-between"
                  >
                    <div className="min-w-0 pr-2">
                      <div
                        style={{
                          fontFamily: tpl.data.fontFamily,
                          color: tpl.data.bgOpacity > 0.5 ? tpl.data.bgColor : tpl.data.color,
                        }}
                        className="text-base font-bold truncate"
                      >
                        {tpl.previewLabel}
                      </div>
                      <p className="text-[11px] text-[#858A99] mt-0.5">{tpl.name}</p>
                    </div>
                    <span className="p-1.5 rounded bg-[#2D2D37] group-hover:bg-[#00E5D4] text-[#B8BCC8] group-hover:text-[#0A1114] transition-colors">
                      <Plus className="w-3.5 h-3.5" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STICKERS TAB */}
          {activeTab === 'stickers' && (
            <div className="space-y-2">
              <p className="text-[11px] text-[#858A99]">
                Click to drop crisp vector graphics onto your video.
              </p>
              <div className="grid grid-cols-2 gap-2">
                {STICKER_CATALOG.map((st) => (
                  <button
                    key={st.id}
                    onClick={() =>
                      onAddStickerClip(st.name, {
                        stickerId: st.id,
                        label: st.label,
                        color: st.color,
                        accentColor: st.accentColor,
                      })
                    }
                    className="p-3 rounded-md bg-[#22222A] border border-[#2F2F39] hover:border-[#EC4899] flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span
                      style={{ backgroundColor: `${st.color}22`, color: st.color, borderColor: `${st.color}55` }}
                      className="px-2.5 py-1 rounded text-xs font-bold border tracking-wider"
                    >
                      {st.label}
                    </span>
                    <span className="text-[11px] text-[#9CA1B0]">{st.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* EFFECTS TAB */}
          {activeTab === 'effects' && (
            <div className="space-y-2">
              <p className="text-[11px] text-[#858A99]">
                Applies to the selected clip or current video clip under playhead.
              </p>
              {onUpdateEffectIntensity && activeEffectId !== 'none' && (
                <div className="p-2.5 rounded-lg bg-[#141418] border border-[#282834]">
                  <SidebarSlider
                    label="Effect Intensity"
                    value={activeEffectIntensity}
                    min={0}
                    max={100}
                    onChange={onUpdateEffectIntensity}
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                {EFFECT_PRESETS.map((ef) => {
                  const active = activeEffectId === ef.id;
                  return (
                    <button
                      key={ef.id}
                      onClick={() => onApplyEffect(ef.id)}
                      className={`p-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-white'
                          : 'bg-[#22222A] border-[#2F2F39] text-[#D6D8DF] hover:border-[#00E5D4]/60'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-1">
                        <Wand2 className={`w-3.5 h-3.5 ${active ? 'text-[#00E5D4]' : 'text-[#8F94A3]'}`} />
                        <span className="text-xs font-semibold">{ef.name}</span>
                      </div>
                      <p className="text-[10px] text-[#858A99] leading-snug">{ef.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TRANSITIONS TAB */}
          {activeTab === 'transitions' && (
            <div className="space-y-2">
              <p className="text-[11px] text-[#858A99]">
                Select a clip on the Main Track to apply an incoming transition.
              </p>
              <div className="space-y-1.5">
                {TRANSITION_PRESETS.map((tr) => {
                  const active = activeTransitionId === tr.id;
                  return (
                    <button
                      key={tr.id}
                      onClick={() => onApplyTransition(tr.id, tr.defaultDuration)}
                      className={`w-full px-3 py-2.5 rounded-md border flex items-center justify-between transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-white'
                          : 'bg-[#22222A] border-[#2F2F39] text-[#D6D8DF] hover:border-[#00E5D4]/60'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Blend className={`w-3.5 h-3.5 ${active ? 'text-[#00E5D4]' : 'text-[#8F94A3]'}`} />
                        <span className="text-xs font-medium">{tr.name}</span>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-[#858A99]">
                        {tr.defaultDuration > 0 ? `${tr.defaultDuration}s` : '0s'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* FILTERS TAB */}
          {activeTab === 'filters' && (
            <div className="space-y-2">
              <p className="text-[11px] text-[#858A99]">
                Instant color grading presets for the active video or overlay clip.
              </p>
              {onAddAdjustmentLayer && (
                <button
                  type="button"
                  onClick={onAddAdjustmentLayer}
                  className="w-full py-2 rounded-md bg-[#2D1B4E]/90 hover:bg-[#3A2264] border border-violet-400/60 text-violet-100 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-violet-300" />
                  Add Adjustment Layer
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                {FILTER_PRESETS.map((fp) => {
                  const active = activeFilterId === fp.id;
                  return (
                    <button
                      key={fp.id}
                      onClick={() => onApplyFilter(fp.id)}
                      className={`rounded-md overflow-hidden border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#00E5D4] bg-[#00E5D4]/10'
                          : 'border-[#2F2F39] bg-[#22222A] hover:border-[#00E5D4]/60'
                      }`}
                    >
                      <div className="aspect-video overflow-hidden bg-[#121215]">
                        <img
                          src="/src/assets/images/sample_tokyo_street_1797574798004.jpg"
                          alt={fp.name}
                          referrerPolicy="no-referrer"
                          style={{ filter: fp.cssPreview }}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="px-2 py-1.5 flex items-center justify-between">
                        <span className="text-[11px] font-medium text-[#E2E4E9]">{fp.name}</span>
                        {active && <span className="w-1.5 h-1.5 rounded-full bg-[#00E5D4]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ENHANCE TAB */}
          {activeTab === 'enhance' && (
            <div className="space-y-3">
              <button
                onClick={onOpenEnhanceStudio}
                className="w-full p-3 rounded-lg bg-[#00E5D4] hover:bg-[#19F2E2] text-[#0A1114] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                <Wand2 className="w-4 h-4" />
                Open Pro Enhance Studio
              </button>
              {onAddAdjustmentLayer && (
                <button
                  type="button"
                  onClick={onAddAdjustmentLayer}
                  className="w-full py-2 rounded-md bg-[#2D1B4E]/90 hover:bg-[#3A2264] border border-violet-400/60 text-violet-100 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-violet-300" />
                  Add Adjustment Layer
                </button>
              )}

              <p className="text-[11px] text-[#858A99]">
                1-Click HD Sharpen, Clarity, Low-Light Boost & Skin Retouch presets for your active clip:
              </p>

              <div className="space-y-2">
                {ENHANCE_PRESETS.map((ep) => (
                  <button
                    key={ep.id}
                    onClick={() => onApplyEnhancePreset(ep.adjustments)}
                    className="w-full p-3 rounded-md bg-[#22222A] border border-[#2F2F39] hover:border-[#00E5D4] text-left transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-white">{ep.name}</div>
                    <div className="text-[11px] text-[#858A99] mt-0.5">{ep.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* DRESS STUDIO TAB */}
          {activeTab === 'dress' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-lg bg-[#22222A] border border-[#2F2F39] space-y-2.5">
                <div className="flex items-center gap-2 text-white font-semibold text-xs">
                  <Shirt className="w-4 h-4 text-[#00E5D4]" />
                  Dress & Outfit Changer
                </div>
                <p className="text-[11px] text-[#9CA1B0] leading-relaxed">
                  Upload any photo or video to change dress color, apply silk/zari/denim/velvet textures, or fit tailored virtual outfit cutouts.
                </p>
                <button
                  onClick={onOpenDressStudio}
                  className="w-full py-2 rounded-md bg-[#00E5D4] hover:bg-[#19F2E2] text-[#0A1114] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Shirt className="w-3.5 h-3.5" />
                  Open Dress Studio
                </button>
              </div>
            </div>
          )}

          {/* CUTOUT & REMOVER TOOLS TAB (100% OFFLINE) */}
          {activeTab === 'cutout' && (
            <div className="space-y-3">
              {/* Section 1: Auto Background Remover */}
              <div className="p-3 rounded-lg bg-[#22222B] border border-[#2F2F3B] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                    <UserX className="w-4 h-4 text-[#00E5D4]" />
                    Auto Background Remover
                  </span>
                  <input
                    type="checkbox"
                    checked={bgRem.enabled}
                    onChange={(e) => onUpdateBgRemover({ enabled: e.target.checked })}
                    className="accent-[#00E5D4] w-4 h-4 cursor-pointer"
                  />
                </div>
                <p className="text-[10px] text-[#9CA1B0]">
                  1-click smart background cutout for photos & videos (transparent or custom fill).
                </p>
                <button
                  onClick={() => onUpdateBgRemover({ enabled: !bgRem.enabled })}
                  className={`w-full py-1.5 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                    bgRem.enabled
                      ? 'bg-[#00E5D4] text-[#0A1114]'
                      : 'bg-[#2B2B37] hover:bg-[#353545] text-white border border-[#3B3B4A]'
                  }`}
                >
                  {bgRem.enabled ? 'Auto Cutout Active (Click to Off)' : '1-Click Remove Background'}
                </button>

                <div className="grid grid-cols-3 gap-1">
                  {(['transparent', 'color', 'blur'] as const).map((rm) => (
                    <button
                      key={rm}
                      onClick={() => onUpdateBgRemover({ enabled: true, replaceMode: rm })}
                      className={`py-1 rounded border text-[10px] capitalize cursor-pointer ${
                        bgRem.replaceMode === rm && bgRem.enabled
                          ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4] font-semibold'
                          : 'bg-[#191920] border-[#2E2E3A] text-[#C8CCD6]'
                      }`}
                    >
                      {rm === 'transparent' ? 'Cutout' : rm === 'color' ? 'Color BG' : 'Blur BG'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Section 2: Chroma Key (Green Screen) */}
              <div className="p-3 rounded-lg bg-[#22222B] border border-[#2F2F3B] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">Chroma Key (Green Screen)</span>
                  <input
                    type="checkbox"
                    checked={chroma.enabled}
                    onChange={(e) => onUpdateChromaKey({ enabled: e.target.checked })}
                    className="accent-[#00E5D4] w-4 h-4 cursor-pointer"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => onEnableChromaKey('#00FF00')}
                    className="py-1.5 px-2 rounded bg-[#191920] border border-[#2E2E3A] hover:border-emerald-400 flex items-center gap-1.5 text-[11px] text-white cursor-pointer"
                  >
                    <span className="w-3.5 h-3.5 rounded bg-[#00FF00] border border-white/25 shrink-0" />
                    Green Screen
                  </button>
                  <button
                    onClick={() => onEnableChromaKey('#0047FF')}
                    className="py-1.5 px-2 rounded bg-[#191920] border border-[#2E2E3A] hover:border-blue-400 flex items-center gap-1.5 text-[11px] text-white cursor-pointer"
                  >
                    <span className="w-3.5 h-3.5 rounded bg-[#0047FF] border border-white/25 shrink-0" />
                    Blue Screen
                  </button>
                </div>

                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#9CA1B0]">Custom Key Color</span>
                  <input
                    type="color"
                    value={chroma.color}
                    onChange={(e) => onUpdateChromaKey({ enabled: true, color: e.target.value })}
                    className="w-6 h-6 rounded bg-transparent border border-[#32323E] cursor-pointer"
                  />
                </div>

                <SidebarSlider
                  label="Intensity (Tolerance)"
                  min={5}
                  max={100}
                  value={chroma.similarity}
                  onChange={(v) => onUpdateChromaKey({ enabled: true, similarity: v })}
                />

                <SidebarSlider
                  label="Shadow / Edge Feather"
                  min={0}
                  max={100}
                  value={chroma.feather}
                  onChange={(v) => onUpdateChromaKey({ enabled: true, feather: v })}
                />
              </div>

              {/* Section 3: Magic Brush / Object Remover */}
              <div className="p-3 rounded-lg bg-[#22222B] border border-[#2F2F3B] space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Eraser className="w-4 h-4 text-[#00E5D4]" />
                  Magic Brush / Object Remover
                </div>
                <p className="text-[10px] text-[#9CA1B0]">
                  Paint over watermarks, objects, or people in a photo/frame to erase or smooth-fill them.
                </p>
                <button
                  onClick={onOpenMagicBrush}
                  className="w-full py-2 rounded-md bg-[#00E5D4] hover:bg-[#19F2E2] text-[#0A1114] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  Open Magic Brush Tool
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
