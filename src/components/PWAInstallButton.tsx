import React, { useState } from 'react';
import {
  CheckCircle2,
  DownloadCloud,
  Laptop,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const result = await install();
      if (result === 'accepted' || result === 'dismissed') return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="Install ClipCut on your phone or computer"
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium border border-[#2E2E38] bg-[#22222A] hover:border-[#00E5D4] text-[#E2E4E9] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <DownloadCloud className="w-3.5 h-3.5 text-[#00E5D4]" />
        <span className="sm:hidden">Install</span>
        <span className="hidden sm:inline">Install App</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md bg-[#090d16] border border-[#233047] rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#1b263b] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/icon-192.png"
                  alt="ClipCut logo"
                  className="w-10 h-10 rounded-xl border border-[#00E5D4]/30 shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white leading-tight">Install ClipCut</h3>
                  <p className="text-[11px] text-[#8ea1bd] truncate">
                    Add directly to your home screen
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install dialog"
                className="p-1.5 rounded-lg text-[#8ea1bd] hover:text-white hover:bg-[#162033] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs text-[#cfd8e8]">
              {isInstallable && (
                <button
                  type="button"
                  onClick={handleClick}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#00E5D4] hover:bg-[#19F2E2] text-[#090d16] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <DownloadCloud className="w-4 h-4" />
                  Install ClipCut Now
                </button>
              )}

              {isIOS ? (
                <div className="p-3.5 rounded-xl bg-[#11192a] border border-[#00E5D4]/35 space-y-3">
                  <div className="font-semibold text-white flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-[#00E5D4]" />
                    iPhone / iPad (Safari)
                  </div>
                  <ol className="space-y-2.5 text-[11px] leading-relaxed">
                    <li className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-lg bg-[#00E5D4]/15 border border-[#00E5D4]/40 flex items-center justify-center shrink-0">
                        <Share className="w-3.5 h-3.5 text-[#00E5D4]" />
                      </span>
                      <span>
                        1. Tap the <strong>Share</strong> button in Safari&apos;s toolbar
                      </span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-lg bg-[#00E5D4]/15 border border-[#00E5D4]/40 flex items-center justify-center shrink-0">
                        <PlusSquare className="w-3.5 h-3.5 text-[#00E5D4]" />
                      </span>
                      <span>
                        2. Scroll down and tap <strong>Add to Home Screen</strong>
                      </span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-lg bg-[#00E5D4]/15 border border-[#00E5D4]/40 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#00E5D4]" />
                      </span>
                      <span>
                        3. Tap <strong>Add</strong> — ClipCut appears on your home screen
                      </span>
                    </li>
                  </ol>
                </div>
              ) : (
                <>
                  <div
                    className={`p-3.5 rounded-xl bg-[#11192a] border space-y-3 ${
                      isAndroid ? 'border-[#00E5D4]/45' : 'border-[#233047]'
                    }`}
                  >
                    <div className="font-semibold text-white flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-[#00E5D4]" />
                      Android (Chrome / Edge)
                    </div>
                    <ol className="space-y-2.5 text-[11px] leading-relaxed">
                      <li className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-lg bg-[#00E5D4]/15 border border-[#00E5D4]/40 flex items-center justify-center shrink-0">
                          <MoreVertical className="w-3.5 h-3.5 text-[#00E5D4]" />
                        </span>
                        <span>
                          1. Tap browser menu <strong>(⋮)</strong> in the top-right corner
                        </span>
                      </li>
                      <li className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-lg bg-[#00E5D4]/15 border border-[#00E5D4]/40 flex items-center justify-center shrink-0">
                          <DownloadCloud className="w-3.5 h-3.5 text-[#00E5D4]" />
                        </span>
                        <span>
                          2. Tap <strong>Add to Home screen / Install app</strong>
                        </span>
                      </li>
                      <li className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-lg bg-[#00E5D4]/15 border border-[#00E5D4]/40 flex items-center justify-center shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#00E5D4]" />
                        </span>
                        <span>
                          3. Tap <strong>Install</strong> to place the neon scissors icon on your phone
                        </span>
                      </li>
                    </ol>
                  </div>

                  {!isAndroid && (
                    <div className="p-3 rounded-xl bg-[#11192a] border border-[#233047] space-y-1.5">
                      <div className="font-semibold text-white flex items-center gap-2">
                        <Laptop className="w-4 h-4 text-[#00E5D4]" />
                        Windows / Mac (Chrome or Edge)
                      </div>
                      <p className="text-[11px] leading-relaxed text-[#a8b6cc]">
                        Click the <strong>Install</strong> icon in the address bar, or open menu{' '}
                        <strong>(⋮) → Cast, save, and share → Install ClipCut</strong>.
                      </p>
                    </div>
                  )}
                </>
              )}

              <p className="text-[10px] text-[#7a8da8] leading-relaxed">
                Tip: Opening inside WhatsApp, Instagram, or TikTok? Tap menu <strong>(⋮)</strong> and choose <strong>Open in Chrome / Safari</strong> first to install.
              </p>

              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="px-4 py-2 rounded-lg bg-[#00E5D4] hover:bg-[#19F2E2] text-[#090d16] text-xs font-bold cursor-pointer"
                >
                  Got It
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-[#0A1114] shadow-lg">
      <span className="h-2 w-2 rounded-full bg-[#0A1114] animate-pulse" />
      Offline Mode — Cached editor active
    </div>
  );
};
