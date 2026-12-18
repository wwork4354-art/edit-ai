import React, { useRef, useState } from 'react';
import {
  AudioLines,
  Blend,
  Film,
  FolderPlus,
  Globe,
  Image as ImageIcon,
  Layers,
  Loader2,
  Music,
  Palette,
  Play,
  Plus,
  ScissorsLineDashed,
  Search,
  Shirt,
  Sparkles,
  Square,
  Sticker,
  Type,
  Upload,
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
  ColorAdjustments,
  FilterPresetId,
  MediaItem,
  SidebarTab,
  StickerData,
  TextData,
  TransitionType,
  VideoEffectId,
} from '../types/editor';
import { audioEngine } from '../utils/audioSynth';

interface LeftSidebarProps {
  activeTab: SidebarTab;
  onSelectTab: (tab: SidebarTab) => void;
  mediaItems: MediaItem[];
  onImportFiles: (files: FileList) => void;
  onAddMediaClip: (media: MediaItem, track: 'video' | 'overlay' | 'audio') => void;
  onAddExternalAudioClip: (media: MediaItem) => void;
  onAddTextClip: (templateName: string, data: TextData) => void;
  onAddStickerClip: (name: string, data: StickerData) => void;
  onApplyFilter: (presetId: FilterPresetId) => void;
  onApplyEffect: (effectId: VideoEffectId) => void;
  onApplyTransition: (type: TransitionType, duration: number) => void;
  onApplyEnhancePreset: (adj: Partial<ColorAdjustments>) => void;
  onOpenEnhanceStudio: () => void;
  onOpenDressStudio: () => void;
  onEnableChromaKey: (color: string) => void;
  activeFilterId?: FilterPresetId;
  activeEffectId?: VideoEffectId;
  activeTransitionId?: TransitionType;
}

const RAIL_TABS: { id: SidebarTab; label: string; Icon: React.FC<{ className?: string }> }[] = [
  { id: 'media', label: 'Media', Icon: Film },
  { id: 'audio', label: 'Audio', Icon: AudioLines },
  { id: 'text', label: 'Text', Icon: Type },
  { id: 'stickers', label: 'Stickers', Icon: Sticker },
  { id: 'effects', label: 'Effects', Icon: Sparkles },
  { id: 'transitions', label: 'Trans.', Icon: Blend },
  { id: 'filters', label: 'Filters', Icon: Palette },
  { id: 'enhance', label: 'Enhance', Icon: Wand2 },
  { id: 'dress', label: 'Dress', Icon: Shirt },
  { id: 'cutout', label: 'Cutout', Icon: ScissorsLineDashed },
];

const QUICK_SONG_MOODS = ['Hindi', 'Phonk', 'Lo-Fi', 'Punjabi', 'Sad', 'Party', 'Aesthetic'];

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  activeTab,
  onSelectTab,
  mediaItems,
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
  onEnableChromaKey,
  activeFilterId = 'none',
  activeEffectId = 'none',
  activeTransitionId = 'none',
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

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onImportFiles(e.dataTransfer.files);
    }
  };

  return (
    <aside className="flex h-full shrink-0 border-r border-[#2A2A32] bg-[#18181C]">
      {/* Vertical Icon Rail */}
      <nav className="w-16 bg-[#141418] border-r border-[#25252D] flex flex-col items-center py-2 gap-0.5 overflow-y-auto shrink-0">
        {RAIL_TABS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => onSelectTab(id)}
              className={`w-13 py-2 rounded-lg flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer shrink-0 ${
                active
                  ? 'bg-[#00E5D4]/12 text-[#00E5D4]'
                  : 'text-[#8F94A3] hover:text-white hover:bg-[#222229]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-medium leading-none">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Resource Browser Drawer */}
      <div className="w-[280px] flex flex-col h-full bg-[#1A1A1F] overflow-hidden">
        <div className="h-10 px-3.5 border-b border-[#26262E] flex items-center justify-between shrink-0">
          <h2 className="text-xs font-semibold text-white tracking-wide">
            {activeTab === 'audio' ? 'Music & Songs' : RAIL_TABS.find((t) => t.id === activeTab)?.label}
          </h2>
          {(activeTab === 'media' || activeTab === 'audio') && (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#00E5D4]/15 hover:bg-[#00E5D4]/25 text-[#00E5D4] text-[11px] font-semibold transition-colors cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              Import
            </button>
          )}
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

              {filteredVisual.length === 0 ? (
                <div className="py-8 text-center">
                  <ImageIcon className="w-7 h-7 mx-auto text-[#474754] mb-2" />
                  <p className="text-xs text-[#858A99]">
                    No imported videos or photos yet.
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

                        <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/75 text-[10px] font-mono tabular-nums text-white">
                          {item.duration.toFixed(1)}s
                        </span>

                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => onAddMediaClip(item, 'video')}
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

                      <div className="px-2 py-1.5">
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

          {/* AUDIO / MUSIC & SONGS TAB WITH SEARCH */}
          {activeTab === 'audio' && (
            <>
              {/* Song Search Bar */}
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

              {/* Quick Mood Filter Buttons */}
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

              {/* Category Tabs */}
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

              {/* Online Song Results (if searched) */}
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

              {/* Built-in & Imported Songs / SFX */}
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

                        <button
                          onClick={() => onAddMediaClip(audio, 'audio')}
                          title="Add to Audio Track"
                          className="p-1.5 rounded bg-[#2B2B35] hover:bg-[#10B981] text-[#D6D8DF] hover:text-[#0A1114] transition-colors shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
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

          {/* CUTOUT / CHROMA KEY TAB */}
          {activeTab === 'cutout' && (
            <div className="space-y-3">
              <p className="text-[11px] text-[#858A99]">
                Remove Green Screen or Blue Screen backgrounds from the selected video or overlay clip.
              </p>
              <div className="space-y-2">
                <button
                  onClick={() => onEnableChromaKey('#00FF00')}
                  className="w-full p-2.5 rounded-md bg-[#22222A] border border-[#2F2F39] hover:border-emerald-400 flex items-center gap-2.5 cursor-pointer"
                >
                  <span className="w-5 h-5 rounded bg-[#00FF00] border border-white/20 shrink-0" />
                  <div className="text-left">
                    <div className="text-xs font-semibold text-white">Green Screen Key</div>
                    <div className="text-[10px] text-[#858A99]">Chroma key #00FF00</div>
                  </div>
                </button>

                <button
                  onClick={() => onEnableChromaKey('#0047FF')}
                  className="w-full p-2.5 rounded-md bg-[#22222A] border border-[#2F2F39] hover:border-blue-400 flex items-center gap-2.5 cursor-pointer"
                >
                  <span className="w-5 h-5 rounded bg-[#0047FF] border border-white/20 shrink-0" />
                  <div className="text-left">
                    <div className="text-xs font-semibold text-white">Blue Screen Key</div>
                    <div className="text-[10px] text-[#858A99]">Chroma key #0047FF</div>
                  </div>
                </button>
              </div>
              <p className="text-[11px] text-[#858A99]">
                Fine-tune Similarity & Edge Feather in the right-hand Inspector under Cutout.
              </p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
