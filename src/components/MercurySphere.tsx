import React from 'react';
import liquidOsOneLogo from '../assets/images/liquidos_one_logo_1795968114855.jpg';

export type MercuryVoiceState = 'standby' | 'listening' | 'speaking';

interface MercurySphereProps {
  size?: 'xs' | 'sm' | 'md' | 'focal';
  isActive?: boolean;
  voiceState?: MercuryVoiceState;
  label?: string;
  className?: string;
}

/**
 * LiquidOS ONE sculpted liquid-mercury & Liquid Glass emblem with
 * concentric acoustic wave readiness for native voice recognition.
 */
export const MercurySphere: React.FC<MercurySphereProps> = ({
  size = 'sm',
  isActive = false,
  voiceState = 'standby',
  label = 'LiquidOS ONE Mercury Emblem',
  className = '',
}) => {
  const sizeClass =
    size === 'xs'
      ? 'w-6 h-6'
      : size === 'sm'
        ? 'w-7 h-7'
        : size === 'md'
          ? 'w-9 h-9'
          : 'w-12 h-12';

  const voiceActive = isActive || voiceState !== 'standby';

  const haloClass =
    voiceState === 'listening'
      ? 'border-cyan-300/65 shadow-[0_0_20px_rgba(34,211,238,0.45)] animate-pulse'
      : voiceState === 'speaking'
        ? 'border-emerald-300/65 shadow-[0_0_20px_rgba(52,211,153,0.45)] animate-pulse'
        : 'border-slate-200/25 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.38),0_8px_24px_-8px_rgba(148,163,184,0.28)]';

  return (
    <span
      role="img"
      aria-label={label}
      data-voice-state={voiceState}
      data-voice-ready="true"
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 select-none ${sizeClass} ${className}`}
    >
      {(size === 'focal' || voiceActive) && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-1.5 rounded-full border transition-all duration-300 ${haloClass}`}
        />
      )}

      <span
        aria-hidden="true"
        className="relative w-full h-full rounded-full overflow-hidden border border-slate-200/40 bg-[#05070B] shadow-[inset_0_1.5px_3px_rgba(255,255,255,0.45),0_4px_14px_-4px_rgba(148,163,184,0.38)]"
      >
        <img
          src={liquidOsOneLogo}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover scale-[1.16] contrast-110 brightness-105 pointer-events-none"
        />

        <span
          className={`pointer-events-none absolute inset-0 rounded-full mix-blend-screen opacity-45 ${
            voiceActive ? 'mercury-caustic-drift-active' : 'mercury-caustic-drift'
          }`}
          style={{
            background:
              'radial-gradient(60% 45% at 32% 24%, rgba(255,255,255,0.65) 0%, rgba(186,230,253,0.18) 52%, transparent 80%)',
          }}
        />
      </span>
    </span>
  );
};
