import React, { useState } from 'react';
import { DownloadCloud, Laptop, Share, Smartphone, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) return;
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="Install ClipCut Edit AI as a standalone app (Chrome, Android, iOS, Desktop)"
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium border border-[#2E2E38] bg-[#22222A] hover:border-[#00E5D4] text-[#E2E4E9] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <DownloadCloud className="w-3.5 h-3.5 text-[#00E5D4]" />
        <span className="hidden sm:inline">Install App</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#1A1A20] border border-[#2F2F3A] rounded-xl shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#282832] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <img
                  src="/logo.png"
                  alt="ClipCut Edit AI"
                  className="w-5 h-5 rounded object-cover shrink-0"
                />
                <h3 className="text-sm font-semibold text-white">Install ClipCut Edit AI</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 rounded text-[#8F94A3] hover:text-white hover:bg-[#282832] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs text-[#C8CCD6]">
              <p className="text-[#9CA1B0]">
                Run <strong className="text-white">ClipCut Edit AI</strong> as a standalone desktop or mobile app with offline caching:
              </p>

              {isIOS ? (
                <div className="p-3 rounded-lg bg-[#22222A] border border-[#2F2F3B] space-y-1.5">
                  <div className="font-semibold text-white flex items-center gap-1.5">
                    <Share className="w-3.5 h-3.5 text-[#00E5D4]" />
                    iPhone / iPad (Safari)
                  </div>
                  <p className="text-[11px] leading-relaxed">
                    1. Tap the <strong>Share</strong> icon in the Safari toolbar.<br />
                    2. Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                  </p>
                </div>
              ) : (
                <>
                  <div className="p-3 rounded-lg bg-[#22222A] border border-[#2F2F3B] space-y-1.5">
                    <div className="font-semibold text-white flex items-center gap-1.5">
                      <Laptop className="w-3.5 h-3.5 text-[#00E5D4]" />
                      Windows / Mac (Chrome or Edge)
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      Click the <strong>Install</strong> icon in Chrome&apos;s address bar, or open Chrome Menu <strong>(⋮) → Cast, save, and share → Install ClipCut Edit AI</strong>.
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-[#22222A] border border-[#2F2F3B] space-y-1.5">
                    <div className="font-semibold text-white flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 text-[#00E5D4]" />
                      Android (Chrome) / iOS (Safari)
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      On Android Chrome, tap Menu <strong>(⋮) → Add to Home screen / Install app</strong>. On iOS Safari, tap <strong>Share → Add to Home Screen</strong>.
                    </p>
                  </div>
                </>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="px-4 py-2 rounded-md bg-[#00E5D4] text-[#0A1114] text-xs font-bold cursor-pointer"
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
