import React, { useId } from 'react';

interface BrandLogoProps {
  className?: string;
  title?: string;
}

/**
 * Self-contained neon cyan-and-purple scissors + filmstrip SVG logo for ClipCut.
 * Renders directly in JSX with zero external file requests.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  className = 'w-7 h-7',
  title = 'ClipCut',
}) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `${uid}-bg`;
  const rimId = `${uid}-rim`;
  const filmId = `${uid}-film`;
  const bladeAId = `${uid}-bladeA`;
  const bladeBId = `${uid}-bladeB`;
  const handleId = `${uid}-handle`;
  const sparkId = `${uid}-spark`;
  const glowId = `${uid}-glow`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      role="img"
      aria-label={title}
      className={className}
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#091d24" />
          <stop offset="50%" stopColor="#0d1320" />
          <stop offset="100%" stopColor="#1b0f26" />
        </linearGradient>

        <linearGradient id={rimId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#5ff8ff" stopOpacity="0.85" />
          <stop offset="48%" stopColor="#355162" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#c084fc" stopOpacity="0.8" />
        </linearGradient>

        <linearGradient id={filmId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#22e8ff" />
          <stop offset="38%" stopColor="#7a5cff" />
          <stop offset="68%" stopColor="#c06bff" />
          <stop offset="100%" stopColor="#19e5f0" />
        </linearGradient>

        <linearGradient id={bladeAId} x1="0.2" y1="0.9" x2="0.9" y2="0.1">
          <stop offset="0%" stopColor="#8fa7ba" />
          <stop offset="45%" stopColor="#dceaf5" />
          <stop offset="78%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#88e8ff" />
        </linearGradient>

        <linearGradient id={bladeBId} x1="0.1" y1="0.9" x2="1" y2="0.2">
          <stop offset="0%" stopColor="#7b8aa8" />
          <stop offset="52%" stopColor="#e3d5ff" />
          <stop offset="100%" stopColor="#b2ecff" />
        </linearGradient>

        <linearGradient id={handleId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f2f7fc" />
          <stop offset="50%" stopColor="#9ab0c4" />
          <stop offset="100%" stopColor="#5f7490" />
        </linearGradient>

        <radialGradient id={sparkId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="28%" stopColor="#35f3ff" stopOpacity="0.9" />
          <stop offset="60%" stopColor="#b65cff" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#120c24" stopOpacity="0" />
        </radialGradient>

        <filter id={glowId} x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation="2.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Outer dark glass badge */}
      <rect width="128" height="128" rx="28" fill={`url(#${bgId})`} />
      <rect
        x="8"
        y="8"
        width="112"
        height="112"
        rx="26"
        fill="#0d151d"
        fillOpacity="0.72"
        stroke={`url(#${rimId})`}
        strokeWidth="2.2"
      />
      {/* Subtle geometric facet sheen */}
      <polygon points="14,18 68,10 112,48 36,92" fill="#2ee8ff" fillOpacity="0.045" />
      <polygon points="116,104 62,118 28,62 96,42" fill="#b46eff" fillOpacity="0.05" />

      {/* Center neon AI burst */}
      <circle cx="66" cy="64" r="30" fill={`url(#${sparkId})`} />

      {/* Flowing AI circuit traces */}
      <g
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.6"
        filter={`url(#${glowId})`}
      >
        <path d="M58 50 V38 L64 32" stroke="#2df0ff" strokeOpacity="0.8" />
        <circle cx="64" cy="31" r="2.2" fill="#2df0ff" />

        <path d="M74 52 L82 44 H92" stroke="#c084fc" strokeOpacity="0.75" />
        <circle cx="94" cy="44" r="2" fill="#c084fc" />

        <path d="M76 66 H90 L96 72" stroke="#38f3ff" strokeOpacity="0.75" />
        <circle cx="97" cy="73" r="2" fill="#38f3ff" />

        <path d="M48 64 H38 L34 68" stroke="#38f3ff" strokeOpacity="0.6" />
        <circle cx="33" cy="69" r="1.8" fill="#38f3ff" />
      </g>

      {/* Curved Neon Cyan-to-Purple Filmstrip */}
      <g transform="rotate(-14 64 64)" filter={`url(#${glowId})`}>
        <path
          d="M22 46 C34 26, 56 34, 65 62 C74 90, 92 100, 107 82"
          fill="none"
          stroke={`url(#${filmId})`}
          strokeWidth="22"
          strokeLinecap="round"
          strokeOpacity="0.28"
        />
        <path
          d="M22 46 C34 26, 56 34, 65 62 C74 90, 92 100, 107 82"
          fill="none"
          stroke={`url(#${filmId})`}
          strokeWidth="18"
          strokeLinecap="round"
        />
        {/* Inner dark film lane */}
        <path
          d="M22 46 C34 26, 56 34, 65 62 C74 90, 92 100, 107 82"
          fill="none"
          stroke="#0a1622"
          strokeWidth="11"
          strokeLinecap="round"
          strokeOpacity="0.76"
        />
        {/* Film frame dividers */}
        <path
          d="M22 46 C34 26, 56 34, 65 62 C74 90, 92 100, 107 82"
          fill="none"
          stroke="#d7faff"
          strokeWidth="11"
          strokeDasharray="1.6 10"
          strokeOpacity="0.55"
        />
        {/* Sprocket perforations */}
        <path
          d="M22 46 C34 26, 56 34, 65 62 C74 90, 92 100, 107 82"
          fill="none"
          stroke="#08111c"
          strokeWidth="14"
          strokeDasharray="2.2 4.2"
          strokeOpacity="0.88"
        />
        <path
          d="M22 46 C34 26, 56 34, 65 62 C74 90, 92 100, 107 82"
          fill="none"
          stroke="#0a1622"
          strokeWidth="9.5"
          strokeLinecap="round"
          strokeOpacity="0.85"
        />
        <path
          d="M22 46 C34 26, 56 34, 65 62 C74 90, 92 100, 107 82"
          fill="none"
          stroke="#8ff6ff"
          strokeWidth="9.5"
          strokeDasharray="1.6 11"
          strokeOpacity="0.45"
        />
      </g>

      {/* Scissors Blades */}
      <g stroke="#1b2634" strokeWidth="0.9" strokeLinejoin="round">
        {/* Back blade */}
        <path
          d="M52 72 L96 42 C99 40, 100 42, 97 46 L61 78 Z"
          fill={`url(#${bladeBId})`}
        />
        {/* Front blade */}
        <path
          d="M50 76 L84 26 C86 23, 88 25, 86 30 L59 78 Z"
          fill={`url(#${bladeAId})`}
        />
      </g>

      {/* Scissors Blade Highlight Streaks */}
      <path d="M58 68 L83 31" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.9" />
      <path d="M62 68 L93 45" stroke="#c084fc" strokeWidth="1.1" strokeLinecap="round" strokeOpacity="0.7" />

      {/* Ergonomic Metallic Handles */}
      <g fill="none" stroke={`url(#${handleId})`} strokeWidth="5.2" strokeLinecap="round">
        {/* Upper handle stem + ring */}
        <path d="M54 74 L44 82" />
        <ellipse
          cx="35"
          cy="86"
          rx="10.5"
          ry="8.2"
          transform="rotate(-24 35 86)"
          strokeWidth="4.6"
        />
        {/* Lower handle stem + ring */}
        <path d="M58 76 L54 88" />
        <ellipse
          cx="51"
          cy="99"
          rx="8.5"
          ry="11"
          transform="rotate(14 51 99)"
          strokeWidth="4.6"
        />
      </g>
      <g fill="none" stroke="#182230" strokeWidth="1" opacity="0.65">
        <ellipse cx="35" cy="86" rx="10.5" ry="8.2" transform="rotate(-24 35 86)" />
        <ellipse cx="51" cy="99" rx="8.5" ry="11" transform="rotate(14 51 99)" />
      </g>

      {/* Pivot Screw */}
      <circle cx="58.5" cy="69" r="3.4" fill="#b7cade" stroke="#1e2a38" strokeWidth="1" />
      <line x1="56.5" y1="67" x2="60.5" y2="71" stroke="#304154" strokeWidth="1.1" />

      {/* Crisp Four-Point AI Sparkles */}
      <g fill="#eaffff" filter={`url(#${glowId})`}>
        <path d="M72 30 L73.4 34.4 L77.8 35.8 L73.4 37.2 L72 41.6 L70.6 37.2 L66.2 35.8 L70.6 34.4 Z" />
        <path
          d="M66 90 L67.1 93.2 L70.3 94.3 L67.1 95.4 L66 98.6 L64.9 95.4 L61.7 94.3 L64.9 93.2 Z"
          fill="#d9a8ff"
        />
        <circle cx="71" cy="64" r="2.2" fill="#ffffff" />
      </g>
    </svg>
  );
};
