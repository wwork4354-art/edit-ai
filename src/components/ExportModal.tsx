import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Film, Image as ImageIcon, Loader2, X } from 'lucide-react';
import { ASPECT_RATIOS } from '../data/presets';
import { AspectRatio, MediaItem, TimelineClip, TrackType } from '../types/editor';
import { audioEngine } from '../utils/audioSynth';
import { MediaCacheEntry, renderFrameToCanvas } from '../utils/canvasRenderer';
import { AppLanguage, getTranslations } from '../utils/i18n';
import { evaluateSpeedCurveMediaTime } from '../utils/keyframes';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: AppLanguage;
  projectName: string;
  aspectRatio: AspectRatio;
  defaultFps: 24 | 30 | 60;
  bgColor: string;
  playheadTime: number;
  clips: TimelineClip[];
  mediaItems: MediaItem[];
  mediaCache: Map<string, MediaCacheEntry>;
  totalDuration: number;
  trackOrder?: TrackType[];
}

type ExportResolution = '720p' | '1080p' | '2k' | '4k';

const TARGET_LONG_SIDE: Record<ExportResolution, number> = {
  '720p': 1280,
  '1080p': 1920,
  '2k': 2560,
  '4k': 3840,
};

const BITRATE_BY_RES: Record<ExportResolution, number> = {
  '720p': 4_500_000,
  '1080p': 8_000_000,
  '2k': 12_000_000,
  '4k': 18_000_000,
};

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  lang,
  projectName,
  aspectRatio,
  defaultFps,
  bgColor,
  playheadTime,
  clips,
  mediaItems,
  mediaCache,
  totalDuration,
  trackOrder,
}) => {
  const t = getTranslations(lang);
  const [exportType, setExportType] = useState<'video' | 'image'>('video');
  const [fileName, setFileName] = useState(projectName || 'ClipCut_Export');
  const [resolution, setResolution] = useState<ExportResolution>('1080p');
  const [imageFormat, setImageFormat] = useState<'png' | 'jpeg'>('png');
  const [fps, setFps] = useState<24 | 30 | 60>(defaultFps);
  const [status, setStatus] = useState<'idle' | 'exporting' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadedExt, setDownloadedExt] = useState<string>('webm');
  const [errorMsg, setErrorMsg] = useState('');

  const cancelRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFileName(projectName || 'ClipCut_Export');
      setFps(defaultFps);
      setStatus('idle');
      setProgress(0);
      setErrorMsg('');
      if (downloadUrl) {
        URL.revokeObjectURL(downloadUrl);
        setDownloadUrl(null);
      }
    }
    return () => {
      cancelRef.current = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, projectName, defaultFps]);

  if (!isOpen) return null;

  const baseSpec = ASPECT_RATIOS[aspectRatio];
  const baseLongSide = Math.max(baseSpec.width, baseSpec.height);
  const scaleMultiplier = TARGET_LONG_SIDE[resolution] / baseLongSide;
  const outW = Math.round((baseSpec.width * scaleMultiplier) / 2) * 2;
  const outH = Math.round((baseSpec.height * scaleMultiplier) / 2) * 2;

  const syncVideoElementsToTime = (sec: number) => {
    for (const clip of clips) {
      if (
        (clip.trackType === 'video' || clip.trackType === 'overlay') &&
        clip.mediaId &&
        sec >= clip.startTime &&
        sec < clip.startTime + clip.duration
      ) {
        const entry = mediaCache.get(clip.mediaId);
        if (entry && entry.type === 'video') {
          const vid = entry.element as HTMLVideoElement;
          const localTime = Math.max(0, sec - clip.startTime);
          const target = evaluateSpeedCurveMediaTime(clip, localTime);
          if (Math.abs(vid.currentTime - target) > 0.12) {
            vid.currentTime = Math.min(vid.duration || target, target);
          }
        }
      }
    }
  };

  const startImageExport = () => {
    setErrorMsg('');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not initialize image export canvas');

      syncVideoElementsToTime(playheadTime);
      renderFrameToCanvas(ctx, outW, outH, playheadTime, clips, mediaItems, mediaCache, bgColor, {
        isExporting: true,
        trackOrder,
      });

      const mime = imageFormat === 'png' ? 'image/png' : 'image/jpeg';
      const ext = imageFormat === 'png' ? 'png' : 'jpg';
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            setErrorMsg('Failed to generate image file.');
            setStatus('error');
            return;
          }
          const url = URL.createObjectURL(blob);
          setDownloadUrl(url);
          setDownloadedExt(ext);
          setProgress(100);
          setStatus('done');

          const a = document.createElement('a');
          a.href = url;
          a.download = `${fileName.trim() || 'ClipCut_Photo'}_${resolution}.${ext}`;
          a.click();

          canvas.width = 0;
          canvas.height = 0;
        },
        mime,
        imageFormat === 'jpeg' ? 0.94 : undefined
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Image export failed');
      setStatus('error');
    }
  };

  const startVideoExport = async () => {
    if (totalDuration <= 0.1) {
      setErrorMsg('Add at least one clip to the timeline before exporting.');
      setStatus('error');
      return;
    }

    cancelRef.current = false;
    setStatus('exporting');
    setProgress(0);
    setErrorMsg('');

    try {
      await audioEngine.preloadMediaAudio(mediaItems);

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not initialize export canvas');

      const videoStream = canvas.captureStream(fps);
      const audioStream = audioEngine.startPlayback(clips, mediaItems, 0, true);

      const combinedTracks = [...videoStream.getVideoTracks()];
      if (audioStream) {
        combinedTracks.push(...audioStream.getAudioTracks());
      }
      const combinedStream = new MediaStream(combinedTracks);

      const mimeCandidates = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const mimeType =
        mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';

      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: BITRATE_BY_RES[resolution],
      });
      recorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: mimeType }));
        };
      });

      recorder.start(200);

      const startPerf = performance.now();
      const durationMs = totalDuration * 1000;

      const tick = () => {
        if (cancelRef.current) {
          audioEngine.stopAll();
          if (recorder.state !== 'inactive') recorder.stop();
          return;
        }

        const elapsedMs = performance.now() - startPerf;
        const currentSec = Math.min(totalDuration, elapsedMs / 1000);

        syncVideoElementsToTime(currentSec);

        renderFrameToCanvas(ctx, outW, outH, currentSec, clips, mediaItems, mediaCache, bgColor, {
          isExporting: true,
          trackOrder,
        });

        const pct = Math.min(99, Math.round((elapsedMs / durationMs) * 100));
        setProgress(pct);

        if (elapsedMs < durationMs) {
          requestAnimationFrame(tick);
        } else {
          audioEngine.stopAll();
          recorder.stop();
        }
      };

      requestAnimationFrame(tick);

      const blob = await donePromise;
      canvas.width = 0;
      canvas.height = 0;
      if (cancelRef.current) return;

      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setDownloadedExt('webm');
      setProgress(100);
      setStatus('done');

      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileName.trim() || 'ClipCut_Export'}_${resolution}.webm`;
      a.click();
    } catch (err) {
      audioEngine.stopAll();
      setErrorMsg(err instanceof Error ? err.message : 'Export failed');
      setStatus('error');
    }
  };

  const handleClose = () => {
    cancelRef.current = true;
    audioEngine.stopAll();
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#1A1A20] border border-[#2F2F3A] rounded-xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#282832] flex items-center justify-between">
          <div className="flex items-center gap-2">
            {exportType === 'video' ? (
              <Film className="w-4 h-4 text-[#00E5D4]" />
            ) : (
              <ImageIcon className="w-4 h-4 text-[#00E5D4]" />
            )}
            <h3 className="text-sm font-semibold text-white">{t.exportTitle}</h3>
          </div>
          <button
            onClick={handleClose}
            className="p-1 rounded text-[#8F94A3] hover:text-white hover:bg-[#282832] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {status === 'idle' && (
            <>
              {/* Video / Image Switcher */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#121216] rounded-lg border border-[#282832]">
                <button
                  type="button"
                  onClick={() => setExportType('video')}
                  className={`py-2 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    exportType === 'video'
                      ? 'bg-[#00E5D4] text-[#0A1114]'
                      : 'text-[#9CA1B0] hover:text-white'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  {t.videoTab}
                </button>
                <button
                  type="button"
                  onClick={() => setExportType('image')}
                  className={`py-2 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    exportType === 'image'
                      ? 'bg-[#00E5D4] text-[#0A1114]'
                      : 'text-[#9CA1B0] hover:text-white'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  {t.imageTab}
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#B8BCC8]">{t.fileName}</label>
                <input
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  className="w-full bg-[#24242D] border border-[#343442] focus:border-[#00E5D4] rounded-md px-3 py-2 text-xs text-white outline-none"
                />
              </div>

              {/* Quick Quality Buttons */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#B8BCC8]">{t.resolution}</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: '720p', label: '720p', sub: 'HD' },
                      { id: '1080p', label: '1080p', sub: 'Full HD' },
                      { id: '2k', label: '2K', sub: '1440p' },
                      { id: '4k', label: '4K', sub: 'Ultra HD' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setResolution(opt.id)}
                      className={`py-2 px-1.5 rounded-lg border text-center cursor-pointer transition-colors ${
                        resolution === opt.id
                          ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4]'
                          : 'bg-[#24242D] border-[#343442] text-[#C8CCD6] hover:border-[#4A4A5A]'
                      }`}
                    >
                      <div className="text-xs font-bold leading-tight">{opt.label}</div>
                      <div className="text-[10px] opacity-80">{opt.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              {exportType === 'video' ? (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#B8BCC8]">{t.frameRate}</label>
                  <select
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value) as 24 | 30 | 60)}
                    className="w-full bg-[#24242D] border border-[#343442] rounded-md px-2.5 py-2 text-xs text-white outline-none"
                  >
                    <option value={24}>24 fps</option>
                    <option value={30}>30 fps</option>
                    <option value={60}>60 fps</option>
                  </select>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#B8BCC8]">{t.imageFormat}</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setImageFormat('png')}
                      className={`py-2 rounded-md border text-xs font-medium cursor-pointer ${
                        imageFormat === 'png'
                          ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4]'
                          : 'bg-[#24242D] border-[#343442] text-[#C8CCD6]'
                      }`}
                    >
                      PNG (Lossless HD)
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageFormat('jpeg')}
                      className={`py-2 rounded-md border text-xs font-medium cursor-pointer ${
                        imageFormat === 'jpeg'
                          ? 'bg-[#00E5D4]/15 border-[#00E5D4] text-[#00E5D4]'
                          : 'bg-[#24242D] border-[#343442] text-[#C8CCD6]'
                      }`}
                    >
                      JPG (Fast Share)
                    </button>
                  </div>
                </div>
              )}

              <div className="p-3 rounded-lg bg-[#141418] border border-[#262630] flex items-center justify-between text-xs">
                <span className="text-[#8F94A3]">{t.outputSize}</span>
                <span className="font-mono tabular-nums text-white">
                  {outW} × {outH}
                  {exportType === 'video' ? ` · ${totalDuration.toFixed(1)}s` : ` · ${imageFormat.toUpperCase()}`}
                </span>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  onClick={handleClose}
                  className="px-4 py-2 rounded-md text-xs font-medium text-[#B8BCC8] hover:text-white hover:bg-[#262630] cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  onClick={exportType === 'video' ? startVideoExport : startImageExport}
                  className="px-4 py-2 rounded-md bg-[#00E5D4] hover:bg-[#19F2E2] text-[#0A1114] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {exportType === 'video' ? t.startVideoExport : t.downloadImage}
                </button>
              </div>
            </>
          )}

          {status === 'exporting' && (
            <div className="py-4 space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-white font-medium">
                  <Loader2 className="w-4 h-4 text-[#00E5D4] animate-spin" />
                  Rendering {resolution.toUpperCase()} video...
                </span>
                <span className="font-mono tabular-nums text-[#00E5D4] font-semibold">
                  {progress}%
                </span>
              </div>

              <div className="w-full h-2 bg-[#262630] rounded-full overflow-hidden">
                <div
                  style={{ width: `${progress}%` }}
                  className="h-full bg-[#00E5D4] transition-all duration-150"
                />
              </div>

              <p className="text-[11px] text-[#8F94A3]">
                {outW}×{outH} · {fps}fps. Keep this tab open until export completes.
              </p>

              <div className="flex justify-end">
                <button
                  onClick={handleClose}
                  className="px-3.5 py-1.5 rounded text-xs font-medium text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                >
                  {t.cancel}
                </button>
              </div>
            </div>
          )}

          {status === 'done' && (
            <div className="py-3 space-y-4 text-center">
              <CheckCircle2 className="w-10 h-10 text-[#10B981] mx-auto" />
              <div>
                <h4 className="text-sm font-semibold text-white">{t.exportComplete}</h4>
                <p className="text-xs text-[#8F94A3] mt-1">
                  {fileName}_{resolution}.{downloadedExt} ({outW}×{outH})
                </p>
              </div>
              {exportType === 'image' && downloadUrl && (
                <div className="max-h-40 overflow-hidden rounded-lg border border-[#2E2E3A] bg-black inline-block">
                  <img src={downloadUrl} alt="Exported frame" className="max-h-40 object-contain" />
                </div>
              )}
              <div className="flex items-center justify-center gap-2">
                {downloadUrl && (
                  <a
                    href={downloadUrl}
                    download={`${fileName.trim() || 'ClipCut_Export'}_${resolution}.${downloadedExt}`}
                    className="px-4 py-2 rounded-md bg-[#00E5D4] text-[#0A1114] text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {t.downloadAgain}
                  </a>
                )}
                <button
                  onClick={handleClose}
                  className="px-4 py-2 rounded-md bg-[#262630] text-white text-xs font-medium hover:bg-[#32323E] cursor-pointer"
                >
                  {t.done}
                </button>
              </div>
            </div>
          )}

          {status === 'error' && (
            <div className="py-3 space-y-4 text-center">
              <p className="text-xs text-rose-400">{errorMsg}</p>
              <button
                onClick={() => setStatus('idle')}
                className="px-4 py-2 rounded-md bg-[#262630] text-white text-xs font-medium cursor-pointer"
              >
                Try Again
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
