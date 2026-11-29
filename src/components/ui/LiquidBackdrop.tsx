import React from 'react';

/**
 * Chromatic Liquid-Glass Backdrop
 * Renders sweeping sculpted emerald, crimson-rose, cyan, and pearl-silver liquid-glass waves
 * and the bottom metallic plinth reflection behind the obsidian GlassPanel matrix.
 */
export const LiquidBackdrop: React.FC = () => {
  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 select-none"
      aria-hidden="true"
    >
      {/* Deep obsidian base gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(90% 80% at 50% 44%, rgba(10, 28, 48, 0.45) 0%, rgba(4, 7, 15, 0.94) 68%, #020308 100%)',
        }}
      />

      {/* Luminous Ambient Chromatic Wells */}
      <div
        className="galactic-orb absolute -top-28 -left-24 w-[620px] h-[440px] rounded-full opacity-55 blur-[110px]"
        style={{
          background:
            'radial-gradient(circle, rgba(52, 211, 153, 0.62) 0%, rgba(34, 211, 238, 0.28) 50%, transparent 75%)',
        }}
      />
      <div
        className="galactic-orb absolute -top-24 right-[-6%] w-[580px] h-[440px] rounded-full opacity-55 blur-[115px]"
        style={{
          animationDelay: '-7s',
          background:
            'radial-gradient(circle, rgba(244, 63, 94, 0.65) 0%, rgba(168, 85, 247, 0.28) 52%, transparent 76%)',
        }}
      />
      <div
        className="galactic-orb absolute bottom-[-16%] left-[8%] w-[580px] h-[440px] rounded-full opacity-52 blur-[115px]"
        style={{
          animationDelay: '-12s',
          background:
            'radial-gradient(circle, rgba(16, 185, 129, 0.62) 0%, rgba(251, 113, 133, 0.28) 54%, transparent 76%)',
        }}
      />
      <div
        className="galactic-orb absolute bottom-[-16%] right-[6%] w-[580px] h-[440px] rounded-full opacity-52 blur-[115px]"
        style={{
          animationDelay: '-16s',
          background:
            'radial-gradient(circle, rgba(251, 113, 133, 0.62) 0%, rgba(52, 211, 153, 0.34) 52%, transparent 76%)',
        }}
      />

      {/* Flowing Sculptural Liquid-Glass Aurora Ribbons */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="los-aurora-ribbons absolute inset-0 w-full h-full"
      >
        <defs>
          <linearGradient id="los-ribbon-emerald" x1="0%" y1="0%" x2="100%" y2="40%">
            <stop offset="0%" stopColor="rgba(248, 250, 252, 0.16)" />
            <stop offset="28%" stopColor="rgba(52, 211, 153, 0.85)" />
            <stop offset="56%" stopColor="rgba(248, 250, 252, 0.92)" />
            <stop offset="82%" stopColor="rgba(34, 211, 238, 0.74)" />
            <stop offset="100%" stopColor="rgba(16, 185, 129, 0.16)" />
          </linearGradient>

          <linearGradient id="los-ribbon-crimson" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(251, 113, 133, 0.18)" />
            <stop offset="26%" stopColor="rgba(244, 63, 94, 0.88)" />
            <stop offset="52%" stopColor="rgba(248, 250, 252, 0.9)" />
            <stop offset="76%" stopColor="rgba(52, 211, 153, 0.72)" />
            <stop offset="100%" stopColor="rgba(56, 189, 248, 0.14)" />
          </linearGradient>

          <linearGradient id="los-ribbon-silver" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(148, 163, 184, 0.12)" />
            <stop offset="30%" stopColor="rgba(248, 250, 252, 0.72)" />
            <stop offset="52%" stopColor="rgba(255, 255, 255, 0.95)" />
            <stop offset="75%" stopColor="rgba(52, 211, 153, 0.68)" />
            <stop offset="100%" stopColor="rgba(251, 113, 133, 0.18)" />
          </linearGradient>

          <filter id="los-ribbon-glow" x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="11" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Upper sweeping emerald & silver glass crest framing header */}
        <path
          d="M -60 120 C 240 16, 480 96, 760 40 C 1030 -10, 1240 72, 1500 14"
          fill="none"
          stroke="url(#los-ribbon-emerald)"
          strokeWidth="28"
          strokeOpacity="0.44"
          filter="url(#los-ribbon-glow)"
        />
        <path
          d="M -40 132 C 260 24, 520 105, 790 48 C 1060 -2, 1260 76, 1510 22"
          fill="none"
          stroke="url(#los-ribbon-silver)"
          strokeWidth="3.2"
          strokeOpacity="0.82"
        />

        {/* Diagonal crimson-to-emerald sweep across upper right & core */}
        <path
          d="M 1490 -24 C 1220 140, 1080 340, 810 470 C 520 610, 260 660, -60 870"
          fill="none"
          stroke="url(#los-ribbon-crimson)"
          strokeWidth="36"
          strokeOpacity="0.38"
          filter="url(#los-ribbon-glow)"
        />
        <path
          d="M 1500 8 C 1235 162, 1095 360, 825 488 C 535 628, 275 680, -40 886"
          fill="none"
          stroke="url(#los-ribbon-silver)"
          strokeWidth="2.6"
          strokeOpacity="0.7"
        />

        {/* Lower sweeping emerald-gold-rose wave */}
        <path
          d="M -80 560 C 190 730, 470 845, 780 825 C 1095 805, 1280 710, 1510 830"
          fill="none"
          stroke="url(#los-ribbon-emerald)"
          strokeWidth="36"
          strokeOpacity="0.4"
          filter="url(#los-ribbon-glow)"
        />
        <path
          d="M -70 578 C 205 745, 485 860, 795 838 C 1105 818, 1285 724, 1510 842"
          fill="none"
          stroke="url(#los-ribbon-silver)"
          strokeWidth="2.4"
          strokeOpacity="0.66"
        />

        {/* Left & right perimeter sculpted liquid curls */}
        <path
          d="M -40 150 C 92 285, 42 520, 138 742 C 194 862, 320 915, 480 920"
          fill="none"
          stroke="url(#los-ribbon-crimson)"
          strokeWidth="22"
          strokeOpacity="0.36"
          filter="url(#los-ribbon-glow)"
        />
        <path
          d="M 1475 170 C 1340 325, 1412 560, 1280 760 C 1210 865, 1080 905, 920 915"
          fill="none"
          stroke="url(#los-ribbon-emerald)"
          strokeWidth="22"
          strokeOpacity="0.36"
          filter="url(#los-ribbon-glow)"
        />
      </svg>

      {/* Bottom Center Metallic Plinth / Horizon Ring Reflection */}
      <div
        className="hidden lg:block absolute bottom-10 left-1/2 -translate-x-1/2 w-[420px] h-[58px] rounded-[100%] border border-slate-100/35 opacity-85"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(248, 250, 252, 0.24) 0%, rgba(52, 211, 153, 0.16) 45%, transparent 76%)',
          boxShadow:
            'inset 0 1.5px 0 rgba(255, 255, 255, 0.48), 0 0 38px -4px rgba(52, 211, 153, 0.4)',
        }}
      />
    </div>
  );
};
