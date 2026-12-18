import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Film, Loader2, X } from 'lucide-react';
import { ASPECT_RATIOS } from '../data/presets';
import { AspectRatio, MediaItem, TimelineClip } from '../types/editor';
import { audioEngine } from '../utils/audioSynth';
import { MediaCacheEntry, renderFrameToCanvas } from '../utils/canvasRenderer';
import { evaluateSpeedCurveMediaTime } from '../utils/keyframes';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectName: string;
  aspectRatio: AspectRatio;
  defaultFps: 24 | 30 | 60;
  bgColor: string;
  clips: TimelineClip[];
  mediaItems: MediaItem[];
  mediaCache: Map<string, MediaCacheEntry>;
  totalDuration: number;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  projectName,
  aspectRatio,
  defaultFps,
  bgColor,
  clips,
  mediaItems,
  mediaCache,
  totalDuration,
}) => {
  const [fileName, setFileName] = useState(projectName || 'EditAI_Export');
  const [resolution, setResolution] = useState<'480p' | '720p' | '1080p'>('720p');
  const [fps, setFps] = useState<24 | 30 | 60>(defaultFps);
  const [status, setStatus] = useState<'idle' | 'exporting' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const cancelRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFileName(projectName || 'EditAI_Export');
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
  }, [isOpen, projectName, defaultFps]);

  if (!isOpen) return null;

  const baseSpec = ASPECT_RATIOS[aspectRatio];
  const scaleMultiplier = resolution === '1080p' ? 1.5 : resolution === '720p' ? 1 : 0.667;
  const outW = Math.round((baseSpec.width * scaleMultiplier) / 2) * 2;
  const outH = Math.round((baseSpec.height * scaleMultiplier) / 2) * 2;

  const startExport = async () => {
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
        videoBitsPerSecond: resolution === '1080p' ? 8_000_000 : resolution === '720p' ? 4_500_000 : 2_000_000,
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

      // Real-time frame loop synchronized with audio stream
      const tick = () => {
        if (cancelRef.current) {
          audioEngine.stopAll();
          if (recorder.state !== 'inactive') recorder.stop();
          return;
        }

        const elapsedMs = performance.now() - startPerf;
        const currentSec = Math.min(totalDuration, elapsedMs / 1000);

        // Sync any HTMLVideoElements to currentSec
        for (const clip of clips) {
          if (
            (clip.trackType === 'video' || clip.trackType === 'overlay') &&
            clip.mediaId &&
            currentSec >= clip.startTime &&
            currentSec < clip.startTime + clip.duration
          ) {
            const entry = mediaCache.get(clip.mediaId);
            if (entry && entry.type === 'video') {
              const vid = entry.element as HTMLVideoElement;
              const localTime = Math.max(0, currentSec - clip.startTime);
              const target = evaluateSpeedCurveMediaTime(clip, localTime);
              if (Math.abs(vid.currentTime - target) > 0.12) {
                vid.currentTime = Math.min(vid.duration || target, target);
              }
            }
          }
        }

        renderFrameToCanvas(ctx, outW, outH, currentSec, clips, mediaItems, mediaCache, bgColor, {
          isExporting: true,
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
      if (cancelRef.current) return;

      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setProgress(100);
      setStatus('done');

      // Trigger automatic download
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileName.trim() || 'EditAI_Export'}.webm`;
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
            <Film className="w-4 h-4 text-[#00E5D4]" />
            <h3 className="text-sm font-semibold text-white">Export Video</h3>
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
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#B8BCC8]">File Name</label>
                <input
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  className="w-full bg-[#24242D] border border-[#343442] focus:border-[#00E5D4] rounded-md px-3 py-2 text-xs text-white outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#B8BCC8]">Resolution</label>
                  <select
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value as '480p' | '720p' | '1080p')}
                    className="w-full bg-[#24242D] border border-[#343442] rounded-md px-2.5 py-2 text-xs text-white outline-none"
                  >
                    <option value="480p">480p (Fast)</option>
                    <option value="720p">720p HD</option>
                    <option value="1080p">1080p Full HD</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#B8BCC8]">Frame Rate</label>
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
              </div>

              <div className="p-3 rounded-lg bg-[#141418] border border-[#262630] flex items-center justify-between text-xs">
                <span className="text-[#8F94A3]">Output Dimensions</span>
                <span className="font-mono tabular-nums text-white">
                  {outW} × {outH} · {totalDuration.toFixed(1)}s
                </span>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  onClick={handleClose}
                  className="px-4 py-2 rounded-md text-xs font-medium text-[#B8BCC8] hover:text-white hover:bg-[#262630] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={startExport}
                  className="px-4 py-2 rounded-md bg-[#00E5D4] hover:bg-[#19F2E2] text-[#0A1114] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Start Export
                </button>
              </div>
            </>
          )}

          {status === 'exporting' && (
            <div className="py-4 space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-white font-medium">
                  <Loader2 className="w-4 h-4 text-[#00E5D4] animate-spin" />
                  Rendering video & audio...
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
                Recording at {outW}×{outH} · {fps}fps. Please keep this tab open until export completes.
              </p>

              <div className="flex justify-end">
                <button
                  onClick={handleClose}
                  className="px-3.5 py-1.5 rounded text-xs font-medium text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                >
                  Cancel Export
                </button>
              </div>
            </div>
          )}

          {status === 'done' && (
            <div className="py-3 space-y-4 text-center">
              <CheckCircle2 className="w-10 h-10 text-[#10B981] mx-auto" />
              <div>
                <h4 className="text-sm font-semibold text-white">Export Complete</h4>
                <p className="text-xs text-[#8F94A3] mt-1">
                  Your video ({fileName}.webm) has been rendered and downloaded.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2">
                {downloadUrl && (
                  <a
                    href={downloadUrl}
                    download={`${fileName.trim() || 'EditAI_Export'}.webm`}
                    className="px-4 py-2 rounded-md bg-[#00E5D4] text-[#0A1114] text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Again
                  </a>
                )}
                <button
                  onClick={handleClose}
                  className="px-4 py-2 rounded-md bg-[#262630] text-white text-xs font-medium hover:bg-[#32323E] cursor-pointer"
                >
                  Done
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
