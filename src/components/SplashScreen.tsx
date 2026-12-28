import React, { useEffect, useState } from 'react';

export const SplashScreen: React.FC = () => {
  const [phase, setPhase] = useState<'visible' | 'fading' | 'done'>('visible');

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setPhase('fading');
    }, 950);
    const doneTimer = window.setTimeout(() => {
      setPhase('done');
    }, 1280);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (phase === 'done') return null;

  return (
    <div
      onClick={() => setPhase('fading')}
      role="status"
      aria-label="Loading ClipCut Edit AI"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0d1a1f] transition-opacity duration-300 select-none ${
        phase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="relative flex flex-col items-center gap-4 px-6">
        <div className="relative">
          <div className="absolute -inset-4 rounded-[2rem] bg-[#00E5D4]/15 blur-2xl pointer-events-none" />
          <img
            src="/logo.png"
            alt="ClipCut Edit AI Logo"
            className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-[26px] object-cover shadow-2xl border border-[#2d4c55]"
          />
        </div>

        <div className="text-center space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            ClipCut Edit AI
          </h1>
          <p className="text-xs text-[#91b1ba] font-medium tracking-wide">
            Video &amp; Photo Editor Studio
          </p>
        </div>

        <div className="w-40 h-1 rounded-full bg-[#1a2e35] overflow-hidden mt-1">
          <div className="splash-progress-bar h-full w-full rounded-full bg-gradient-to-r from-[#00E5D4] via-[#66a8ff] to-[#c084fc]" />
        </div>
      </div>
    </div>
  );
};
