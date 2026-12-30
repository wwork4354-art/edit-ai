import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DressStudioModal } from './components/DressStudioModal';
import { EnhanceStudioModal } from './components/EnhanceStudioModal';
import { ExportModal } from './components/ExportModal';
import { InspectorPanel } from './components/InspectorPanel';
import { LeftSidebar } from './components/LeftSidebar';
import { MagicBrushModal } from './components/MagicBrushModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import {
  loadSavedProfile,
  ProfileModal,
  saveProfile,
  UserProfile,
} from './components/ProfileModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { SplashScreen } from './components/SplashScreen';
import { ThemeModal } from './components/ThemeModal';
import { Timeline } from './components/Timeline';
import { TopBar } from './components/TopBar';
import { VideoPreview } from './components/VideoPreview';
import {
  BUILTIN_AUDIO,
  BUILTIN_MEDIA,
  createBaseClip,
  createStarterProject,
  DEFAULT_ADJUSTMENTS,
  FILTER_PRESETS,
} from './data/presets';
import {
  buildTemplateClips,
  CAPTION_SCRIPT_PRESETS,
  CAPTION_STYLE_PRESETS,
  VideoTemplate,
} from './data/templates';
import {
  AspectRatio,
  BgRemoverSettings,
  ChromaKeySettings,
  ColorAdjustments,
  DressSwapConfig,
  FilterPresetId,
  InspectorTab,
  MediaItem,
  ObjectRemoverSettings,
  ProjectState,
  SidebarTab,
  StickerData,
  TextData,
  TimelineClip,
  TrackType,
  TransitionType,
  VideoEffectId,
  VoiceEffectId,
} from './types/editor';
import { audioEngine, extractAudioWaveform } from './utils/audioSynth';
import { MediaCacheEntry, releaseRendererBuffers } from './utils/canvasRenderer';
import { computeSmartAutoEnhance } from './utils/imageEnhance';
import { AppLanguage, loadSavedLanguage, saveLanguage } from './utils/i18n';
import {
  evaluateSpeedCurveMediaTime,
  getInstantSpeedAtTime,
  getLocalTimeForClip,
  toggleKeyframeAtTime,
} from './utils/keyframes';
import { detectDefaultFastMode, saveFastModePreference } from './utils/perf';
import {
  applyThemeToDocument,
  loadSavedTheme,
  saveTheme,
  StudioTheme,
} from './utils/themeEngine';

const STORAGE_KEY = 'clipcut_project_v1';
const DELETED_MEDIA_STORAGE_KEY = 'clipcut_deleted_media_v1';
const DEFAULT_TRACK_ORDER: TrackType[] = ['text', 'sticker', 'adjustment', 'overlay', 'video', 'audio'];

function loadDeletedMediaIds(): string[] {
  try {
    const raw = localStorage.getItem(DELETED_MEDIA_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function saveDeletedMediaIds(ids: string[]): void {
  try {
    localStorage.setItem(DELETED_MEDIA_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore quota errors
  }
}

function persistProjectNow(proj: ProjectState): void {
  try {
    const serializable: ProjectState = {
      ...proj,
      media: proj.media.filter((m) => !m.url.startsWith('blob:') && !m.url.startsWith('data:')),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
  } catch {
    // Ignore quota errors
  }
}

function loadInitialProject(): ProjectState {
  const storedDeletedIds = loadDeletedMediaIds();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ProjectState;
      if (parsed && Array.isArray(parsed.clips)) {
        const deletedSet = new Set<string>([
          ...storedDeletedIds,
          ...(Array.isArray(parsed.deletedBuiltInIds) ? parsed.deletedBuiltInIds : []),
        ]);
        const nonBlobMedia = (parsed.media || []).filter(
          (m) => !m.url.startsWith('blob:') && !deletedSet.has(m.id)
        );
        const mergedMediaMap = new Map<string, MediaItem>();
        [...BUILTIN_MEDIA, ...BUILTIN_AUDIO]
          .filter((m) => !deletedSet.has(m.id))
          .forEach((m) => mergedMediaMap.set(m.id, m));
        nonBlobMedia.forEach((m) => mergedMediaMap.set(m.id, m));
        return {
          ...parsed,
          media: Array.from(mergedMediaMap.values()),
          trackOrder:
            Array.isArray(parsed.trackOrder) && parsed.trackOrder.length > 0
              ? parsed.trackOrder
              : DEFAULT_TRACK_ORDER,
          deletedBuiltInIds: Array.from(deletedSet),
        };
      }
    }
  } catch {
    // Fallback to starter project
  }
  const starter = createStarterProject();
  if (storedDeletedIds.length > 0) {
    const deletedSet = new Set(storedDeletedIds);
    return {
      ...starter,
      media: starter.media.filter((m) => !deletedSet.has(m.id)),
      clips: starter.clips.filter((c) => !c.mediaId || !deletedSet.has(c.mediaId)),
      trackOrder: DEFAULT_TRACK_ORDER,
      deletedBuiltInIds: storedDeletedIds,
    };
  }
  return {
    ...starter,
    trackOrder: DEFAULT_TRACK_ORDER,
    deletedBuiltInIds: [],
  };
}

export default function App() {
  const [project, setProject] = useState<ProjectState>(() => loadInitialProject());
  const [historyPast, setHistoryPast] = useState<TimelineClip[][]>([]);
  const [historyFuture, setHistoryFuture] = useState<TimelineClip[][]>([]);

  const [activeTab, setActiveTab] = useState<SidebarTab>('media');
  const [selectedClipId, setSelectedClipId] = useState<string | null>('clip-1');
  const [playheadTime, setPlayheadTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [masterMuted, setMasterMuted] = useState<boolean>(false);
  const [snapEnabled, setSnapEnabled] = useState<boolean>(true);
  const [pixelsPerSecond, setPixelsPerSecond] = useState<number>(52);
  const [showExport, setShowExport] = useState<boolean>(false);
  const [showShortcuts, setShowShortcuts] = useState<boolean>(false);
  const [showEnhanceStudio, setShowEnhanceStudio] = useState<boolean>(false);
  const [showDressStudio, setShowDressStudio] = useState<boolean>(false);
  const [showMagicBrush, setShowMagicBrush] = useState<boolean>(false);
  const [requestedInspectorTab, setRequestedInspectorTab] = useState<InspectorTab | null>(null);
  const [showThemes, setShowThemes] = useState<boolean>(false);
  const [showProfile, setShowProfile] = useState<boolean>(false);
  const [profile, setProfile] = useState<UserProfile>(() => loadSavedProfile());
  const [theme, setTheme] = useState<StudioTheme>(() => loadSavedTheme());
  const [lang, setLang] = useState<AppLanguage>(() => loadSavedLanguage());
  const [fastMode, setFastMode] = useState<boolean>(() => detectDefaultFastMode());
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState<boolean>(false);
  const [timelineScrollTarget, setTimelineScrollTarget] = useState<{
    time: number;
    token: number;
  } | null>(null);
  const [lastSavedText, setLastSavedText] = useState<string>('Saved locally');
  const [mediaVersion, setMediaVersion] = useState<number>(0);

  useEffect(() => {
    applyThemeToDocument(theme);
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveLanguage(lang);
  }, [lang]);

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  const fastModeRef = useRef<boolean>(fastMode);
  useEffect(() => {
    fastModeRef.current = fastMode;
  }, [fastMode]);

  const mediaCacheRef = useRef<Map<string, MediaCacheEntry>>(new Map());
  const blobUrlsRef = useRef<Set<string>>(new Set());
  const rafRef = useRef<number | null>(null);
  const playStartPerfRef = useRef<number>(0);
  const playStartTimelineRef = useRef<number>(0);
  const lastUiFramePerfRef = useRef<number>(0);

  const totalDuration = useMemo(() => {
    if (project.clips.length === 0) return 0;
    return Math.max(...project.clips.map((c) => c.startTime + c.duration));
  }, [project.clips]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      persistProjectNow(project);
      setLastSavedText('Saved locally');
    }, 300);
    return () => window.clearTimeout(timer);
  }, [project]);

  useEffect(() => {
    const cache = mediaCacheRef.current;
    for (const item of project.media) {
      if (item.type === 'audio') continue;
      if (cache.has(item.id)) continue;

      if (item.type === 'image') {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        const entry: MediaCacheEntry = { type: 'image', element: img, loaded: false };
        cache.set(item.id, entry);
        img.onload = () => {
          entry.loaded = true;
          setMediaVersion((v) => v + 1);
        };
        img.src = item.url;
      } else if (item.type === 'video') {
        const vid = document.createElement('video');
        vid.crossOrigin = 'anonymous';
        vid.preload = 'auto';
        vid.playsInline = true;
        vid.muted = true;
        const entry: MediaCacheEntry = { type: 'video', element: vid, loaded: false };
        cache.set(item.id, entry);
        vid.onloadeddata = () => {
          entry.loaded = true;
          setMediaVersion((v) => v + 1);
        };
        vid.src = item.url;
      }
    }

    void audioEngine.preloadMediaAudio(project.media);
  }, [project.media]);

  // Memory & Cache Cleanup: release unused blob URLs, offscreen buffers, and decoded audio
  useEffect(() => {
    const activeMediaIds = new Set(project.media.map((m) => m.id));
    const activeUrls = new Set(project.media.map((m) => m.url));
    const activeClipMediaIds = new Set(
      project.clips.map((c) => c.mediaId).filter((id): id is string => Boolean(id))
    );

    for (const url of Array.from(blobUrlsRef.current)) {
      if (!activeUrls.has(url)) {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // Ignore invalid blob URLs
        }
        blobUrlsRef.current.delete(url);
      }
    }

    const cache = mediaCacheRef.current;
    for (const [id, entry] of Array.from(cache.entries())) {
      if (!activeMediaIds.has(id)) {
        if (entry.type === 'video') {
          const vid = entry.element as HTMLVideoElement;
          vid.pause();
          vid.removeAttribute('src');
          vid.load();
        }
        cache.delete(id);
      }
    }

    audioEngine.cleanupUnusedBuffers(activeMediaIds, activeClipMediaIds);
  }, [project.media, project.clips]);

  // Full resource teardown on unmount
  useEffect(() => {
    const cache = mediaCacheRef.current;
    const blobs = blobUrlsRef.current;
    return () => {
      for (const url of blobs) {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // Ignore
        }
      }
      blobs.clear();
      for (const [, entry] of cache) {
        if (entry.type === 'video') {
          const vid = entry.element as HTMLVideoElement;
          vid.pause();
          vid.removeAttribute('src');
          vid.load();
        }
      }
      cache.clear();
      audioEngine.clearAllBuffers();
      releaseRendererBuffers();
    };
  }, []);

  useEffect(() => {
    if (isPlaying) return;
    const cache = mediaCacheRef.current;
    for (const clip of project.clips) {
      if (
        (clip.trackType === 'video' || clip.trackType === 'overlay') &&
        clip.mediaId &&
        playheadTime >= clip.startTime &&
        playheadTime < clip.startTime + clip.duration
      ) {
        const entry = cache.get(clip.mediaId);
        if (entry && entry.type === 'video' && entry.loaded) {
          const vid = entry.element as HTMLVideoElement;
          const localTime = Math.max(0, playheadTime - clip.startTime);
          const target = evaluateSpeedCurveMediaTime(clip, localTime);
          if (Math.abs(vid.currentTime - target) > 0.04) {
            vid.currentTime = Math.min(vid.duration || target, target);
          }
        }
      }
    }
  }, [playheadTime, isPlaying, project.clips]);

  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      audioEngine.stopAll();
      for (const [, entry] of mediaCacheRef.current) {
        if (entry.type === 'video') {
          (entry.element as HTMLVideoElement).pause();
        }
      }
      return;
    }

    const startAt = playheadTime >= totalDuration ? 0 : playheadTime;
    playStartTimelineRef.current = startAt;
    playStartPerfRef.current = performance.now();
    lastUiFramePerfRef.current = 0;

    audioEngine.setMasterMuted(masterMuted);
    audioEngine.startPlayback(project.clips, project.media, startAt, false);

    const step = () => {
      const now = performance.now();
      const elapsed = (now - playStartPerfRef.current) / 1000;
      const nextTime = playStartTimelineRef.current + elapsed;

      if (nextTime >= totalDuration && totalDuration > 0) {
        setPlayheadTime(totalDuration);
        setIsPlaying(false);
        return;
      }

      for (const clip of project.clips) {
        if ((clip.trackType === 'video' || clip.trackType === 'overlay') && clip.mediaId) {
          const entry = mediaCacheRef.current.get(clip.mediaId);
          if (entry && entry.type === 'video' && entry.loaded) {
            const vid = entry.element as HTMLVideoElement;
            const isActive = nextTime >= clip.startTime && nextTime < clip.startTime + clip.duration;
            if (isActive) {
              const localTime = Math.max(0, nextTime - clip.startTime);
              const instSpeed = getInstantSpeedAtTime(clip, localTime);
              vid.playbackRate = Math.max(0.25, Math.min(4, instSpeed));
              vid.muted = masterMuted || clip.muted || clip.volume === 0;
              vid.volume = Math.min(1, clip.volume);
              const desired = evaluateSpeedCurveMediaTime(clip, localTime);
              if (vid.paused) {
                vid.currentTime = desired;
                void vid.play().catch(() => {});
              } else if (Math.abs(vid.currentTime - desired) > 0.25) {
                vid.currentTime = desired;
              }
            } else if (!vid.paused) {
              vid.pause();
            }
          }
        }
      }

      // Fast Mode caps live UI/canvas playback updates to ~30fps for zero lag on mobile
      const minFrameMs = fastModeRef.current ? 32 : 0;
      if (now - lastUiFramePerfRef.current >= minFrameMs) {
        lastUiFramePerfRef.current = now;
        setPlayheadTime(nextTime);
      }
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      audioEngine.stopAll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying]);

  const commitClipsChange = useCallback((updater: (prev: TimelineClip[]) => TimelineClip[]) => {
    setProject((prev) => {
      setHistoryPast((h) => [...h.slice(-39), prev.clips]);
      setHistoryFuture([]);
      return { ...prev, clips: updater(prev.clips) };
    });
  }, []);

  const handleUpdateClip = useCallback(
    (clipId: string, patch: Partial<TimelineClip>, recordHistory = true) => {
      setProject((prev) => {
        if (recordHistory) {
          setHistoryPast((h) => [...h.slice(-39), prev.clips]);
          setHistoryFuture([]);
        }
        return {
          ...prev,
          clips: prev.clips.map((c) => (c.id === clipId ? { ...c, ...patch } : c)),
        };
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setProject((curr) => {
        setHistoryFuture((f) => [curr.clips, ...f]);
        return { ...curr, clips: previous };
      });
      return past.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setProject((curr) => {
        setHistoryPast((p) => [...p, curr.clips]);
        return { ...curr, clips: next };
      });
      return future.slice(1);
    });
  }, []);

  const importSingleFile = async (file: File): Promise<MediaItem | null> => {
    const url = URL.createObjectURL(file);
    blobUrlsRef.current.add(url);
    const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    if (file.type.startsWith('image/')) {
      return {
        id,
        name: file.name,
        type: 'image',
        url,
        thumbnailUrl: url,
        duration: 4.5,
        isBuiltIn: false,
      };
    } else if (file.type.startsWith('video/')) {
      const meta = await new Promise<{ duration: number; thumb?: string; w: number; h: number }>((resolve) => {
        const v = document.createElement('video');
        const cleanup = () => {
          v.onloadeddata = null;
          v.onseeked = null;
          v.onerror = null;
          v.pause();
          v.removeAttribute('src');
          v.load();
        };
        v.preload = 'metadata';
        v.muted = true;
        v.onloadeddata = () => {
          v.currentTime = Math.min(0.5, v.duration * 0.25);
        };
        v.onseeked = () => {
          try {
            const c = document.createElement('canvas');
            c.width = 320;
            c.height = 180;
            const cx = c.getContext('2d');
            cx?.drawImage(v, 0, 0, 320, 180);
            const thumb = c.toDataURL('image/jpeg', 0.7);
            const res = {
              duration: v.duration || 6,
              thumb,
              w: v.videoWidth || 1280,
              h: v.videoHeight || 720,
            };
            c.width = 0;
            c.height = 0;
            cleanup();
            resolve(res);
          } catch {
            const res = { duration: v.duration || 6, w: 1280, h: 720 };
            cleanup();
            resolve(res);
          }
        };
        v.onerror = () => {
          cleanup();
          resolve({ duration: 6, w: 1280, h: 720 });
        };
        v.src = url;
      });

      return {
        id,
        name: file.name,
        type: 'video',
        url,
        thumbnailUrl: meta.thumb,
        duration: Number(meta.duration.toFixed(2)),
        width: meta.w,
        height: meta.h,
        isBuiltIn: false,
      };
    } else if (file.type.startsWith('audio/')) {
      const info = await extractAudioWaveform(url);
      return {
        id,
        name: file.name,
        type: 'audio',
        url,
        duration: Number(info.duration.toFixed(2)),
        waveform: info.waveform,
        isBuiltIn: false,
        category: 'Music',
      };
    }
    blobUrlsRef.current.delete(url);
    URL.revokeObjectURL(url);
    return null;
  };

  const handleImportFiles = async (files: FileList) => {
    const newItems: MediaItem[] = [];
    for (const file of Array.from(files)) {
      const item = await importSingleFile(file);
      if (item) newItems.push(item);
    }
    if (newItems.length > 0) {
      setProject((prev) => ({
        ...prev,
        media: [...newItems, ...prev.media],
      }));
    }
  };

  const handleDeleteMedia = useCallback((mediaId: string) => {
    const existing = project.media.find((m) => m.id === mediaId);
    if (existing?.url.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(existing.url);
      } catch {
        // Ignore
      }
      blobUrlsRef.current.delete(existing.url);
    }
    const cacheEntry = mediaCacheRef.current.get(mediaId);
    if (cacheEntry) {
      if (cacheEntry.type === 'video') {
        const vid = cacheEntry.element as HTMLVideoElement;
        vid.pause();
        vid.removeAttribute('src');
        vid.load();
      }
      mediaCacheRef.current.delete(mediaId);
    }

    setProject((prev) => {
      const deletedSet = new Set<string>([
        ...loadDeletedMediaIds(),
        ...(prev.deletedBuiltInIds || []),
        mediaId,
      ]);
      const nextDeleted = Array.from(deletedSet);
      saveDeletedMediaIds(nextDeleted);
      const nextProject: ProjectState = {
        ...prev,
        media: prev.media.filter((m) => m.id !== mediaId),
        clips: prev.clips.filter((c) => c.mediaId !== mediaId),
        deletedBuiltInIds: nextDeleted,
      };
      persistProjectNow(nextProject);
      return nextProject;
    });

    setHistoryPast((past) => past.map((snap) => snap.filter((c) => c.mediaId !== mediaId)));
    setHistoryFuture((future) => future.map((snap) => snap.filter((c) => c.mediaId !== mediaId)));

    setSelectedClipId((curr) => {
      if (!curr) return null;
      const clip = project.clips.find((c) => c.id === curr);
      return clip && clip.mediaId === mediaId ? null : curr;
    });
    setLastSavedText('Saved locally');
  }, [project.media, project.clips]);

  const handleRestoreDefaultSamples = useCallback(() => {
    saveDeletedMediaIds([]);
    setProject((prev) => {
      const map = new Map<string, MediaItem>();
      [...BUILTIN_MEDIA, ...BUILTIN_AUDIO].forEach((m) => map.set(m.id, m));
      prev.media.forEach((m) => map.set(m.id, m));
      const nextProject: ProjectState = {
        ...prev,
        media: Array.from(map.values()),
        deletedBuiltInIds: [],
      };
      persistProjectNow(nextProject);
      return nextProject;
    });
    setLastSavedText('Saved locally');
  }, []);

  const handleMoveTrack = useCallback((trackType: TrackType, direction: 'up' | 'down') => {
    if (trackType === 'audio') return;
    setProject((prev) => {
      const baseOrder =
        prev.trackOrder && prev.trackOrder.length > 0 ? [...prev.trackOrder] : [...DEFAULT_TRACK_ORDER];
      const visualOrder = baseOrder.filter((t) => t !== 'audio');
      const idx = visualOrder.indexOf(trackType);
      if (idx === -1) return prev;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= visualOrder.length) return prev;
      const temp = visualOrder[idx];
      visualOrder[idx] = visualOrder[swapIdx];
      visualOrder[swapIdx] = temp;
      return {
        ...prev,
        trackOrder: [...visualOrder, 'audio'],
      };
    });
  }, []);

  const getTrackEndTime = (trackType: TrackType, clips: TimelineClip[]): number => {
    const same = clips.filter((c) => c.trackType === trackType);
    if (same.length === 0) return 0;
    return Math.max(...same.map((c) => c.startTime + c.duration));
  };

  const handleAddMediaClip = (
    media: MediaItem,
    track: 'video' | 'overlay' | 'audio',
    options?: { closeDrawerAndJump?: boolean }
  ) => {
    const clipId = `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const targetStartTime =
      track === 'video' ? getTrackEndTime('video', project.clips) : Number(playheadTime.toFixed(2));
    commitClipsChange((prev) => {
      const startTime =
        track === 'video' ? getTrackEndTime('video', prev) : Number(playheadTime.toFixed(2));
      const newClip = createBaseClip({
        id: clipId,
        trackType: track,
        mediaId: media.id,
        name: media.name,
        startTime,
        duration: media.duration,
        sourceDuration: media.type === 'image' ? 60 : media.duration,
      });
      return [...prev, newClip];
    });
    setSelectedClipId(clipId);
    if (options?.closeDrawerAndJump && (media.type === 'video' || media.type === 'image')) {
      setIsPlaying(false);
      setPlayheadTime(targetStartTime);
      setMobileDrawerOpen(false);
      setTimelineScrollTarget({ time: targetStartTime, token: Date.now() });
    }
  };

  const handleAddExternalAudioClip = (song: MediaItem) => {
    setProject((prev) => {
      const exists = prev.media.some((m) => m.id === song.id);
      return exists ? prev : { ...prev, media: [song, ...prev.media] };
    });
    handleAddMediaClip(song, 'audio');
  };

  const handleImportAndAddToMain = async (file: File) => {
    const item = await importSingleFile(file);
    if (!item) return;
    setProject((prev) => ({ ...prev, media: [item, ...prev.media] }));
    if (item.type !== 'audio') {
      handleAddMediaClip(item, 'video');
    }
  };

  const handleAddOutfitOverlay = (name: string, dataUrl: string) => {
    if (dataUrl.startsWith('blob:')) {
      blobUrlsRef.current.add(dataUrl);
    }
    const mediaId = `outfit-${Date.now()}`;
    const mediaItem: MediaItem = {
      id: mediaId,
      name,
      type: 'image',
      url: dataUrl,
      thumbnailUrl: dataUrl,
      duration: 4.5,
      isBuiltIn: false,
    };
    setProject((prev) => ({ ...prev, media: [mediaItem, ...prev.media] }));
    const clipId = `overlay-${Date.now()}`;
    commitClipsChange((prev) => [
      ...prev,
      createBaseClip({
        id: clipId,
        trackType: 'overlay',
        mediaId,
        name,
        startTime: Number(playheadTime.toFixed(2)),
        duration: 4.5,
        sourceDuration: 60,
        scale: 1.0,
      }),
    ]);
    setSelectedClipId(clipId);
  };

  const handleDropMediaToTrack = (mediaId: string, trackType: TrackType, startTime: number) => {
    const media = project.media.find((m) => m.id === mediaId);
    if (!media) return;
    if (media.type === 'audio' && trackType !== 'audio') return;
    if (media.type !== 'audio' && trackType !== 'video' && trackType !== 'overlay') return;

    const clipId = `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    commitClipsChange((prev) => [
      ...prev,
      createBaseClip({
        id: clipId,
        trackType,
        mediaId: media.id,
        name: media.name,
        startTime,
        duration: media.duration,
        sourceDuration: media.type === 'image' ? 60 : media.duration,
      }),
    ]);
    setSelectedClipId(clipId);
  };

  const handleAddTextClip = (templateName: string, data: TextData) => {
    const clipId = `text-${Date.now()}`;
    commitClipsChange((prev) => [
      ...prev,
      createBaseClip({
        id: clipId,
        trackType: 'text',
        name: data.content.slice(0, 24) || templateName,
        startTime: Number(playheadTime.toFixed(2)),
        duration: 3.5,
        sourceDuration: 60,
        textData: data,
      }),
    ]);
    setSelectedClipId(clipId);
  };

  const handleAddTextBehindPerson = () => {
    const clipId = `text-bg-${Date.now()}`;
    commitClipsChange((prev) => [
      ...prev,
      createBaseClip({
        id: clipId,
        trackType: 'text',
        name: 'CLIP CUT',
        startTime: Number(playheadTime.toFixed(2)),
        duration: 4.0,
        sourceDuration: 60,
        y: -0.06,
        behindSubject: true,
        textData: {
          content: 'CLIP CUT',
          fontFamily: 'Bebas Neue',
          fontSize: 104,
          fontWeight: 400,
          color: '#FFFFFF',
          bgColor: '#000000',
          bgOpacity: 0,
          strokeColor: '#00E5D4',
          strokeWidth: 0,
          align: 'center',
          shadow: true,
          animation: 'pop',
          letterSpacing: 8,
        },
      }),
    ]);
    setSelectedClipId(clipId);
    setMobileDrawerOpen(false);
    setMobileInspectorOpen(true);
  };

  const handleAddAdjustmentLayer = () => {
    const clipId = `adj-${Date.now()}`;
    commitClipsChange((prev) => [
      ...prev,
      createBaseClip({
        id: clipId,
        trackType: 'adjustment',
        name: 'Color Grade',
        startTime: Number(playheadTime.toFixed(2)),
        duration: 4.5,
        sourceDuration: 60,
        opacity: 1,
        adjustments: {
          ...DEFAULT_ADJUSTMENTS,
          exposure: 4,
          contrast: 12,
          saturation: 10,
          vignette: 18,
        },
        effect: 'none',
        effectIntensity: 65,
      }),
    ]);
    setSelectedClipId(clipId);
    setMobileDrawerOpen(false);
    setMobileInspectorOpen(true);
  };

  const handleQuickPlayAndAddSfx = (mediaId: string) => {
    const item =
      project.media.find((m) => m.id === mediaId) ||
      BUILTIN_AUDIO.find((m) => m.id === mediaId);
    if (!item) return;
    audioEngine.previewSoundOnce(item);
    handleAddMediaClip(item, 'audio');
  };

  const handleUpdateEffectIntensity = (val: number) => {
    const sel = project.clips.find((c) => c.id === selectedClipId);
    const target =
      sel && (sel.trackType === 'video' || sel.trackType === 'overlay' || sel.trackType === 'adjustment')
        ? sel
        : findTargetVisualClip();
    if (!target) return;
    handleUpdateClip(target.id, { effectIntensity: val });
  };

  const handleAddStickerClip = (name: string, data: StickerData) => {
    const clipId = `sticker-${Date.now()}`;
    commitClipsChange((prev) => [
      ...prev,
      createBaseClip({
        id: clipId,
        trackType: 'sticker',
        name,
        startTime: Number(playheadTime.toFixed(2)),
        duration: 3.5,
        sourceDuration: 60,
        stickerData: data,
      }),
    ]);
    setSelectedClipId(clipId);
  };

  const findTargetVisualClip = (): TimelineClip | undefined => {
    const sel = project.clips.find((c) => c.id === selectedClipId);
    if (sel && (sel.trackType === 'video' || sel.trackType === 'overlay')) return sel;
    return project.clips.find(
      (c) =>
        c.trackType === 'video' &&
        playheadTime >= c.startTime &&
        playheadTime < c.startTime + c.duration
    );
  };

  const handleApplyFilter = (presetId: FilterPresetId) => {
    const target = findTargetVisualClip();
    if (!target) return;
    const preset = FILTER_PRESETS.find((f) => f.id === presetId);
    if (!preset) return;
    handleUpdateClip(target.id, {
      filterPreset: presetId,
      adjustments: { ...DEFAULT_ADJUSTMENTS, ...preset.adjustments },
    });
    setSelectedClipId(target.id);
  };

  const handleApplyEnhancePreset = (adj: Partial<ColorAdjustments>) => {
    const target = findTargetVisualClip();
    if (!target) return;
    handleUpdateClip(target.id, {
      adjustments: { ...DEFAULT_ADJUSTMENTS, ...adj },
    });
    setSelectedClipId(target.id);
  };

  const handleEnableChromaKey = (color: string) => {
    const target = findTargetVisualClip();
    if (!target) return;
    handleUpdateClip(target.id, {
      chromaKey: {
        enabled: true,
        color,
        similarity: 38,
        feather: 16,
      },
    });
    setSelectedClipId(target.id);
    setRequestedInspectorTab('cutout');
  };

  const handleUpdateChromaKey = (patch: Partial<ChromaKeySettings>) => {
    const target = findTargetVisualClip() || project.clips.find((c) => c.trackType === 'video' || c.trackType === 'overlay');
    if (!target) return;
    const prev = target.chromaKey || { enabled: false, color: '#00FF00', similarity: 35, feather: 15 };
    handleUpdateClip(target.id, { chromaKey: { ...prev, ...patch } });
    setSelectedClipId(target.id);
  };

  const handleUpdateBgRemover = (patch: Partial<BgRemoverSettings>) => {
    const target = findTargetVisualClip() || project.clips.find((c) => c.trackType === 'video' || c.trackType === 'overlay');
    if (!target) return;
    const prev = target.bgRemover || {
      enabled: false,
      sensitivity: 46,
      feather: 22,
      replaceMode: 'transparent' as const,
      replaceColor: '#09090B',
    };
    handleUpdateClip(target.id, { bgRemover: { ...prev, ...patch } });
    setSelectedClipId(target.id);
    setRequestedInspectorTab('cutout');
  };

  const handleApplyObjectRemover = (clipId: string, config: ObjectRemoverSettings) => {
    handleUpdateClip(clipId, { objectRemover: config });
    setSelectedClipId(clipId);
    setRequestedInspectorTab('cutout');
  };

  const handleQuickJump = (target: 'cutout' | 'chroma' | 'keyframes' | 'mask') => {
    const visual =
      findTargetVisualClip() ||
      project.clips.find((c) => c.trackType === 'video' || c.trackType === 'overlay');
    if (!visual) {
      setActiveTab(target === 'cutout' || target === 'chroma' ? 'cutout' : 'media');
      setMobileInspectorOpen(false);
      setMobileDrawerOpen(true);
      return;
    }
    setSelectedClipId(visual.id);
    setMobileDrawerOpen(false);
    setMobileInspectorOpen(true);
    if (target === 'chroma') {
      const prev = visual.chromaKey || { enabled: false, color: '#00FF00', similarity: 38, feather: 16 };
      if (!prev.enabled) {
        handleUpdateClip(visual.id, { chromaKey: { ...prev, enabled: true } });
      }
      setRequestedInspectorTab('cutout');
    } else if (target === 'cutout') {
      setRequestedInspectorTab('cutout');
    } else if (target === 'mask') {
      setRequestedInspectorTab('mask');
    } else if (target === 'keyframes') {
      setRequestedInspectorTab('basic');
    }
  };

  const handleUseTemplate = (tpl: VideoTemplate) => {
    setIsPlaying(false);
    setPlayheadTime(0);
    const built = buildTemplateClips(tpl, project.media);
    commitClipsChange(() => built.clips);
    setProject((prev) => ({
      ...prev,
      name: tpl.name,
      aspectRatio: built.aspectRatio,
    }));
    if (built.clips[0]) setSelectedClipId(built.clips[0].id);
  };

  const handleAutoBeatSync = (): { cutsCount: number; songName: string } | null => {
    const videoClips = project.clips
      .filter((c) => c.trackType === 'video')
      .sort((a, b) => a.startTime - b.startTime);
    if (videoClips.length === 0) return null;

    let audioClip = project.clips.find((c) => c.trackType === 'audio');
    const fallbackSong = project.media.find((m) => m.id === 'audio-phonk') || project.media.find((m) => m.type === 'audio');
    const audioMedia =
      (audioClip?.mediaId && project.media.find((m) => m.id === audioClip!.mediaId)) || fallbackSong;
    if (!audioMedia) return null;

    const totalLen = Math.max(8, Math.min(16, totalDuration || 10));
    const rawBeats = audioEngine.detectBeatTimes(audioMedia, totalLen);
    const beats = rawBeats.length >= 2 ? rawBeats : [0, 1.5, 3, 4.5, 6, 7.5, 9];
    const boundaries = beats[0] > 0.2 ? [0, ...beats] : [...beats];
    if (boundaries[boundaries.length - 1] < totalLen - 0.5) {
      boundaries.push(Number(totalLen.toFixed(2)));
    }

    const syncedVideo: TimelineClip[] = [];
    for (let i = 0; i < boundaries.length - 1; i++) {
      const start = boundaries[i];
      const dur = Number((boundaries[i + 1] - start).toFixed(2));
      if (dur < 0.35) continue;
      const srcClip = videoClips[i % videoClips.length];
      syncedVideo.push({
        ...srcClip,
        id: `beatsync-${i}-${Date.now()}`,
        startTime: start,
        duration: dur,
        speedCurve: i % 2 === 0 ? 'hero' : 'montage',
        motionBlur: true,
        motionBlurAmount: 55,
        animation: i % 2 === 0 ? 'zoomIn' : 'shakeIn',
        transitionIn: i > 0 ? { type: i % 2 === 0 ? 'zoomIn' : 'fadeWhite', duration: 0.28 } : undefined,
      });
    }

    const nonVideo = project.clips.filter((c) => c.trackType !== 'video');
    if (!audioClip) {
      audioClip = createBaseClip({
        id: `beatsync-audio-${Date.now()}`,
        trackType: 'audio',
        mediaId: audioMedia.id,
        name: audioMedia.name,
        startTime: 0,
        duration: totalLen,
        sourceDuration: audioMedia.duration,
        volume: 0.85,
      });
      nonVideo.push(audioClip);
    }

    commitClipsChange(() => [...syncedVideo, ...nonVideo]);
    if (syncedVideo[0]) setSelectedClipId(syncedVideo[0].id);
    setPlayheadTime(0);
    return { cutsCount: syncedVideo.length, songName: audioMedia.name };
  };

  const handleGenerateCaptions = (
    lang: 'english' | 'roman-urdu',
    styleId: string,
    customLines?: string[]
  ): number => {
    const lines = customLines && customLines.length > 0 ? customLines : CAPTION_SCRIPT_PRESETS[lang];
    const preset = CAPTION_STYLE_PRESETS.find((s) => s.id === styleId) || CAPTION_STYLE_PRESETS[0];
    const span = Math.max(8, totalDuration || 10);
    const eachDur = Number(Math.max(1.8, Math.min(3.4, span / lines.length)).toFixed(2));

    const newCaptions: TimelineClip[] = lines.map((line, idx) =>
      createBaseClip({
        id: `aicap-${Date.now()}-${idx}`,
        trackType: 'text',
        name: line.slice(0, 26),
        startTime: Number((idx * eachDur).toFixed(2)),
        duration: Number((eachDur - 0.1).toFixed(2)),
        y: 0.34,
        textData: {
          content: line,
          fontFamily: preset.style.fontFamily || 'Plus Jakarta Sans',
          fontSize: preset.style.fontSize || 38,
          fontWeight: preset.style.fontWeight || 700,
          color: preset.style.color || '#FFFFFF',
          bgColor: preset.style.bgColor || '#00E5D4',
          bgOpacity: preset.style.bgOpacity ?? 1,
          strokeColor: preset.style.strokeColor || '#000000',
          strokeWidth: preset.style.strokeWidth ?? 0,
          align: 'center',
          shadow: Boolean(preset.style.shadow),
          animation: preset.animation,
          letterSpacing: 1,
        },
      })
    );

    commitClipsChange((prev) => [...prev, ...newCaptions]);
    if (newCaptions[0]) setSelectedClipId(newCaptions[0].id);
    return newCaptions.length;
  };

  const handleSmartColorMatch = (applyAll: boolean): number => {
    const cache = mediaCacheRef.current;
    if (applyAll) {
      const targets = project.clips.filter((c) => c.trackType === 'video' || c.trackType === 'overlay');
      if (targets.length === 0) return 0;
      commitClipsChange((prev) =>
        prev.map((c) => {
          if (c.trackType !== 'video' && c.trackType !== 'overlay') return c;
          const entry = c.mediaId ? cache.get(c.mediaId) : undefined;
          const adj = computeSmartAutoEnhance(entry?.loaded ? entry.element : null);
          return { ...c, adjustments: adj };
        })
      );
      return targets.length;
    }

    const target = findTargetVisualClip();
    if (!target) return 0;
    const entry = target.mediaId ? cache.get(target.mediaId) : undefined;
    const adj = computeSmartAutoEnhance(entry?.loaded ? entry.element : null);
    handleUpdateClip(target.id, { adjustments: adj });
    setSelectedClipId(target.id);
    return 1;
  };

  const handleApplyVoiceEffect = (effect: VoiceEffectId) => {
    const selAudio = project.clips.find((c) => c.id === selectedClipId && c.trackType === 'audio');
    const firstAudio = selAudio || project.clips.find((c) => c.trackType === 'audio');
    if (firstAudio) {
      handleUpdateClip(firstAudio.id, { voiceEffect: effect });
      setSelectedClipId(firstAudio.id);
      return;
    }
    const fallbackSong = project.media.find((m) => m.type === 'audio');
    if (!fallbackSong) return;
    const clipId = `audio-voice-${Date.now()}`;
    const newClip = createBaseClip({
      id: clipId,
      trackType: 'audio',
      mediaId: fallbackSong.id,
      name: fallbackSong.name,
      startTime: 0,
      duration: Math.min(fallbackSong.duration, Math.max(8, totalDuration || 12)),
      sourceDuration: fallbackSong.duration,
      voiceEffect: effect,
    });
    commitClipsChange((prev) => [...prev, newClip]);
    setSelectedClipId(clipId);
  };

  const handleApplyEffect = (effectId: VideoEffectId) => {
    const target = findTargetVisualClip();
    if (!target) return;
    handleUpdateClip(target.id, { effect: effectId });
    setSelectedClipId(target.id);
  };

  const handleApplyTransition = (type: TransitionType, duration: number) => {
    const sel = project.clips.find((c) => c.id === selectedClipId && c.trackType === 'video');
    const fallback = project.clips
      .filter((c) => c.trackType === 'video')
      .sort((a, b) => a.startTime - b.startTime)[1];
    const target = sel || fallback;
    if (!target) return;
    handleUpdateClip(target.id, { transitionIn: { type, duration } });
    setSelectedClipId(target.id);
  };

  const handleSplitAtPlayhead = useCallback(() => {
    const t = playheadTime;
    const candidate =
      project.clips.find(
        (c) =>
          c.id === selectedClipId &&
          t > c.startTime + 0.15 &&
          t < c.startTime + c.duration - 0.15
      ) ||
      project.clips.find(
        (c) =>
          c.trackType === 'video' &&
          t > c.startTime + 0.15 &&
          t < c.startTime + c.duration - 0.15
      );

    if (!candidate) return;

    const firstDur = Number((t - candidate.startTime).toFixed(3));
    const secondDur = Number((candidate.duration - firstDur).toFixed(3));
    const existingKfs = candidate.keyframes || [];
    const leftKfs = existingKfs.filter((kf) => kf.time < firstDur);
    const rightKfs = existingKfs
      .filter((kf) => kf.time >= firstDur)
      .map((kf) => ({ ...kf, time: Number((kf.time - firstDur).toFixed(3)) }));

    const rightClip: TimelineClip = {
      ...candidate,
      id: `${candidate.id}-part-${Date.now().toString().slice(-4)}`,
      startTime: Number(t.toFixed(3)),
      duration: secondDur,
      trimStart: Number((candidate.trimStart + firstDur * candidate.speed).toFixed(3)),
      keyframes: rightKfs,
      transitionIn: undefined,
    };

    commitClipsChange((prev) =>
      prev.flatMap((c) =>
        c.id === candidate.id ? [{ ...c, duration: firstDur, keyframes: leftKfs }, rightClip] : [c]
      )
    );
    setSelectedClipId(rightClip.id);
  }, [playheadTime, project.clips, selectedClipId, commitClipsChange]);

  const handleToggleKeyframeAtPlayhead = useCallback(() => {
    const sel =
      project.clips.find((c) => c.id === selectedClipId && c.trackType !== 'audio') ||
      project.clips.find(
        (c) =>
          c.trackType === 'video' &&
          playheadTime >= c.startTime &&
          playheadTime < c.startTime + c.duration
      );
    if (!sel || sel.trackType === 'audio') return;
    const localTime = getLocalTimeForClip(sel, playheadTime);
    const res = toggleKeyframeAtTime(sel, localTime);
    handleUpdateClip(sel.id, { keyframes: res.keyframes });
    setSelectedClipId(sel.id);
  }, [project.clips, selectedClipId, playheadTime, handleUpdateClip]);

  const handleDeleteClip = useCallback(
    (clipId: string) => {
      commitClipsChange((prev) => prev.filter((c) => c.id !== clipId));
      if (selectedClipId === clipId) setSelectedClipId(null);
      releaseRendererBuffers();
    },
    [commitClipsChange, selectedClipId]
  );

  const handleDuplicateSelected = useCallback(() => {
    const sel = project.clips.find((c) => c.id === selectedClipId);
    if (!sel) return;
    const clone: TimelineClip = {
      ...sel,
      id: `dup-${Date.now()}`,
      startTime: Number((sel.startTime + sel.duration).toFixed(3)),
      transitionIn: undefined,
    };
    commitClipsChange((prev) => [...prev, clone]);
    setSelectedClipId(clone.id);
  }, [project.clips, selectedClipId, commitClipsChange]);

  const handleFreezeFrame = useCallback(() => {
    const sel = project.clips.find(
      (c) => c.id === selectedClipId && (c.trackType === 'video' || c.trackType === 'overlay')
    );
    if (!sel || !sel.mediaId) return;

    const freezeClip: TimelineClip = {
      ...sel,
      id: `freeze-${Date.now()}`,
      name: `${sel.name} (Freeze)`,
      startTime: Number((sel.startTime + sel.duration).toFixed(3)),
      duration: 2.5,
      animation: 'none',
      transitionIn: undefined,
    };
    commitClipsChange((prev) => [...prev, freezeClip]);
    setSelectedClipId(freezeClip.id);
  }, [project.clips, selectedClipId, commitClipsChange]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        handleSplitAtPlayhead();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedClipId) {
          e.preventDefault();
          handleDeleteClip(selectedClipId);
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsPlaying(false);
        setPlayheadTime((t) => Math.max(0, t - 1 / project.fps));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsPlaying(false);
        setPlayheadTime((t) => Math.min(totalDuration, t + 1 / project.fps));
      } else if (e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        handleToggleKeyframeAtPlayhead();
      } else if (e.key === 'm' || e.key === 'M') {
        setMasterMuted((m) => {
          audioEngine.setMasterMuted(!m);
          return !m;
        });
      } else if (e.key === '?') {
        setShowShortcuts((s) => !s);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleSplitAtPlayhead,
    handleToggleKeyframeAtPlayhead,
    handleDeleteClip,
    handleUndo,
    handleRedo,
    handleDuplicateSelected,
    selectedClipId,
    project.fps,
    totalDuration,
  ]);

  const edgeSwipeRef = useRef<{ x: number; y: number } | null>(null);

  const handleSelectClip = useCallback((clipId: string | null) => {
    setSelectedClipId(clipId);
    if (!clipId) {
      setMobileInspectorOpen(false);
    }
  }, []);

  const handleTapClip = useCallback((clipId: string) => {
    setSelectedClipId(clipId);
    setMobileDrawerOpen(false);
    setMobileInspectorOpen(true);
  }, []);

  const selectedClip = project.clips.find((c) => c.id === selectedClipId) || null;
  const activeVisualClip = findTargetVisualClip() || null;
  const activeAudioClip =
    project.clips.find((c) => c.id === selectedClipId && c.trackType === 'audio') ||
    project.clips.find((c) => c.trackType === 'audio') ||
    null;

  const deletedSamplesCount = useMemo(() => {
    const builtInIds = [...BUILTIN_MEDIA, ...BUILTIN_AUDIO].map((m) => m.id);
    const presentIds = new Set(project.media.map((m) => m.id));
    return builtInIds.filter((id) => !presentIds.has(id)).length;
  }, [project.media]);

  const memoizedCache = useMemo(() => {
    void mediaVersion;
    return mediaCacheRef.current;
  }, [mediaVersion]);

  return (
    <div
      onPointerDown={(e) => {
        if (window.innerWidth < 1024 && e.clientX <= 28) {
          edgeSwipeRef.current = { x: e.clientX, y: e.clientY };
        } else {
          edgeSwipeRef.current = null;
        }
      }}
      onPointerMove={(e) => {
        const s = edgeSwipeRef.current;
        if (!s) return;
        const dx = e.clientX - s.x;
        const dy = Math.abs(e.clientY - s.y);
        if (dx > 40 && dy < 45) {
          edgeSwipeRef.current = null;
          setMobileInspectorOpen(false);
          setMobileDrawerOpen(true);
        }
      }}
      onPointerUp={() => {
        edgeSwipeRef.current = null;
      }}
      onPointerCancel={() => {
        edgeSwipeRef.current = null;
      }}
      className={`studio-themed h-[100dvh] max-h-[100dvh] w-full max-w-[100vw] flex flex-col bg-[#121215] text-[#F1F3F5] overflow-hidden overflow-x-hidden ${
        fastMode ? 'fast-mode' : ''
      }`}
    >
      <TopBar
        projectName={project.name}
        onRenameProject={(name) => setProject((p) => ({ ...p, name }))}
        onNewProject={() => {
          setIsPlaying(false);
          setPlayheadTime(0);
          setHistoryPast([]);
          setHistoryFuture([]);
          setSelectedClipId(null);
          releaseRendererBuffers();
          setProject((prev) => ({
            ...prev,
            id: `proj-${Date.now()}`,
            name: 'Untitled Project',
            clips: [],
          }));
        }}
        onLoadDemo={() => {
          setIsPlaying(false);
          setPlayheadTime(0);
          setHistoryPast([]);
          setHistoryFuture([]);
          releaseRendererBuffers();
          saveDeletedMediaIds([]);
          const starter = createStarterProject();
          setProject({
            ...starter,
            trackOrder: DEFAULT_TRACK_ORDER,
            deletedBuiltInIds: [],
          });
          setSelectedClipId('clip-1');
        }}
        onOpenExport={() => {
          setIsPlaying(false);
          setShowExport(true);
        }}
        onOpenShortcuts={() => setShowShortcuts(true)}
        onOpenThemes={() => setShowThemes(true)}
        onOpenProfile={() => setShowProfile(true)}
        profile={profile}
        fastMode={fastMode}
        onToggleFastMode={() => {
          setFastMode((prev) => {
            const next = !prev;
            saveFastModePreference(next);
            return next;
          });
        }}
        aspectRatio={project.aspectRatio}
        fps={project.fps}
        lastSavedText={lastSavedText}
        lang={lang}
        onChangeLang={setLang}
      />

      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden relative">
        <LeftSidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          lang={lang}
          mobileDrawerOpen={mobileDrawerOpen}
          onToggleMobileDrawer={(open) => {
            setMobileDrawerOpen(open);
            if (open) setMobileInspectorOpen(false);
          }}
          mediaItems={project.media}
          activeVisualClip={activeVisualClip}
          activeAudioClip={activeAudioClip}
          onImportFiles={handleImportFiles}
          onAddMediaClip={handleAddMediaClip}
          onAddExternalAudioClip={handleAddExternalAudioClip}
          onAddTextClip={handleAddTextClip}
          onAddStickerClip={handleAddStickerClip}
          onApplyFilter={handleApplyFilter}
          onApplyEffect={handleApplyEffect}
          onApplyTransition={handleApplyTransition}
          onApplyEnhancePreset={handleApplyEnhancePreset}
          onOpenEnhanceStudio={() => {
            setIsPlaying(false);
            setShowEnhanceStudio(true);
          }}
          onOpenDressStudio={() => {
            setIsPlaying(false);
            setShowDressStudio(true);
          }}
          onOpenMagicBrush={() => {
            setIsPlaying(false);
            setShowMagicBrush(true);
          }}
          onUpdateBgRemover={handleUpdateBgRemover}
          onUpdateChromaKey={handleUpdateChromaKey}
          onEnableChromaKey={handleEnableChromaKey}
          onUseTemplate={handleUseTemplate}
          onAutoBeatSync={handleAutoBeatSync}
          onGenerateCaptions={handleGenerateCaptions}
          onSmartColorMatch={handleSmartColorMatch}
          onApplyVoiceEffect={handleApplyVoiceEffect}
          activeFilterId={activeVisualClip?.filterPreset}
          activeEffectId={activeVisualClip?.effect}
          activeEffectIntensity={activeVisualClip?.effectIntensity ?? 65}
          activeTransitionId={selectedClip?.transitionIn?.type}
          onAddAdjustmentLayer={handleAddAdjustmentLayer}
          onAddTextBehindPerson={handleAddTextBehindPerson}
          onUpdateEffectIntensity={handleUpdateEffectIntensity}
          onQuickPlayAndAddSfx={handleQuickPlayAndAddSfx}
          onDeleteMedia={handleDeleteMedia}
          onRestoreDefaultSamples={handleRestoreDefaultSamples}
          deletedSamplesCount={deletedSamplesCount}
        />

        <VideoPreview
          clips={project.clips}
          mediaItems={project.media}
          mediaCache={memoizedCache}
          playheadTime={playheadTime}
          totalDuration={totalDuration}
          isPlaying={isPlaying}
          aspectRatio={project.aspectRatio}
          fps={project.fps}
          bgColor={project.bgColor}
          selectedClipId={selectedClipId}
          masterMuted={masterMuted}
          trackOrder={project.trackOrder}
          fastMode={fastMode}
          lang={lang}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onSeek={(t) => {
            setIsPlaying(false);
            setPlayheadTime(Math.max(0, t));
          }}
          onSelectClip={handleSelectClip}
          onTapClip={handleTapClip}
          onUpdateClip={handleUpdateClip}
          onChangeAspectRatio={(ar: AspectRatio) =>
            setProject((p) => ({ ...p, aspectRatio: ar }))
          }
          onToggleMasterMute={() =>
            setMasterMuted((m) => {
              audioEngine.setMasterMuted(!m);
              return !m;
            })
          }
        />

        <InspectorPanel
          selectedClip={selectedClip}
          playheadTime={playheadTime}
          lang={lang}
          aspectRatio={project.aspectRatio}
          fps={project.fps}
          bgColor={project.bgColor}
          requestedTab={requestedInspectorTab}
          mobileOpen={mobileInspectorOpen}
          onCloseMobile={() => setMobileInspectorOpen(false)}
          onClearRequestedTab={() => setRequestedInspectorTab(null)}
          onQuickJump={handleQuickJump}
          onUpdateClip={handleUpdateClip}
          onDeleteClip={handleDeleteClip}
          onSeek={(t) => {
            setIsPlaying(false);
            setPlayheadTime(Math.max(0, t));
          }}
          onChangeAspectRatio={(ar: AspectRatio) =>
            setProject((p) => ({ ...p, aspectRatio: ar }))
          }
          onChangeFps={(fps) => setProject((p) => ({ ...p, fps }))}
          onChangeBgColor={(bgColor) => setProject((p) => ({ ...p, bgColor }))}
          onOpenEnhanceStudio={() => {
            setIsPlaying(false);
            setShowEnhanceStudio(true);
          }}
          onOpenDressStudio={() => {
            setIsPlaying(false);
            setShowDressStudio(true);
          }}
          onOpenMagicBrush={() => {
            setIsPlaying(false);
            setShowMagicBrush(true);
          }}
          onAddAdjustmentLayer={handleAddAdjustmentLayer}
        />
      </main>

      <Timeline
        clips={project.clips}
        mediaItems={project.media}
        playheadTime={playheadTime}
        totalDuration={totalDuration}
        selectedClipId={selectedClipId}
        canUndo={historyPast.length > 0}
        canRedo={historyFuture.length > 0}
        snapEnabled={snapEnabled}
        pixelsPerSecond={pixelsPerSecond}
        lang={lang}
        onSeek={(t) => {
          setIsPlaying(false);
          setPlayheadTime(Math.max(0, t));
        }}
        onSelectClip={handleSelectClip}
        onTapClip={handleTapClip}
        onUpdateClip={handleUpdateClip}
        onSplitAtPlayhead={handleSplitAtPlayhead}
        onDeleteSelected={() => selectedClipId && handleDeleteClip(selectedClipId)}
        onDuplicateSelected={handleDuplicateSelected}
        onFreezeFrame={handleFreezeFrame}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onToggleSnap={() => setSnapEnabled((s) => !s)}
        onChangeZoom={setPixelsPerSecond}
        onFitZoom={() => {
          const dur = Math.max(8, totalDuration);
          setPixelsPerSecond(Math.max(20, Math.min(120, Math.round(780 / dur))));
        }}
        onDropMediaToTrack={handleDropMediaToTrack}
        onOpenTransitionForClip={(clipId) => {
          setSelectedClipId(clipId);
          setActiveTab('transitions');
          setMobileInspectorOpen(false);
          setMobileDrawerOpen(true);
        }}
        onToggleKeyframe={handleToggleKeyframeAtPlayhead}
        scrollToTarget={timelineScrollTarget}
        trackOrder={project.trackOrder}
        onMoveTrack={handleMoveTrack}
      />

      <EnhanceStudioModal
        isOpen={showEnhanceStudio}
        onClose={() => setShowEnhanceStudio(false)}
        targetClip={activeVisualClip}
        mediaItems={project.media}
        mediaCache={memoizedCache}
        onApplyToClip={(clipId, adj) =>
          handleUpdateClip(clipId, { adjustments: adj })
        }
        onImportAndAddImage={handleImportAndAddToMain}
      />

      <DressStudioModal
        isOpen={showDressStudio}
        onClose={() => setShowDressStudio(false)}
        targetClip={activeVisualClip}
        mediaItems={project.media}
        mediaCache={memoizedCache}
        onApplyDressToClip={(clipId, config: DressSwapConfig) =>
          handleUpdateClip(clipId, { dressSwap: config })
        }
        onAddOutfitOverlay={handleAddOutfitOverlay}
        onImportFile={handleImportAndAddToMain}
        lang={lang}
      />

      <MagicBrushModal
        isOpen={showMagicBrush}
        onClose={() => setShowMagicBrush(false)}
        targetClip={activeVisualClip}
        mediaItems={project.media}
        mediaCache={memoizedCache}
        onApplyObjectRemover={handleApplyObjectRemover}
        onImportFile={handleImportAndAddToMain}
      />

      <ExportModal
        isOpen={showExport}
        onClose={() => setShowExport(false)}
        projectName={project.name}
        aspectRatio={project.aspectRatio}
        defaultFps={project.fps}
        bgColor={project.bgColor}
        clips={project.clips}
        mediaItems={project.media}
        mediaCache={memoizedCache}
        totalDuration={totalDuration}
        playheadTime={playheadTime}
        trackOrder={project.trackOrder}
        lang={lang}
      />

      <ShortcutsModal isOpen={showShortcuts} onClose={() => setShowShortcuts(false)} />

      <ThemeModal
        isOpen={showThemes}
        onClose={() => setShowThemes(false)}
        theme={theme}
        onChangeTheme={setTheme}
      />

      <ProfileModal
        isOpen={showProfile}
        onClose={() => setShowProfile(false)}
        profile={profile}
        onSaveProfile={setProfile}
        clipsCount={project.clips.length}
        mediaCount={project.media.length}
        totalDuration={totalDuration}
        lang={lang}
      />

      <OfflineIndicator />
      <SplashScreen />
    </div>
  );
}
