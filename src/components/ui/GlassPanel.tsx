import React from 'react';
import { MercuryFrameGlow } from '../MercuryFrameGlow';
import { MercuryEdgeRipple } from '../MercuryEdgeRipple';
import { useMercuryFrameGlow } from '../../hooks/useMercuryFrameGlow';

export type GlassEdgeSpectrum =
  | 'crimson-emerald'
  | 'emerald-cyan'
  | 'cyan-crimson'
  | 'gold-emerald'
  | 'silver-cyan'
  | 'neutral';

const EDGE_SPECTRUM_STYLES: Record<GlassEdgeSpectrum, string> = {
  'crimson-emerald':
    'linear-gradient(135deg, rgba(248,250,252,0.75) 0%, rgba(244,63,94,0.82) 32%, rgba(52,211,153,0.75) 72%, rgba(226,232,240,0.62) 100%)',
  'emerald-cyan':
    'linear-gradient(135deg, rgba(52,211,153,0.82) 0%, rgba(34,211,238,0.68) 38%, rgba(244,63,94,0.65) 78%, rgba(248,250,252,0.72) 100%)',
  'cyan-crimson':
    'linear-gradient(135deg, rgba(52,211,153,0.72) 0%, rgba(226,232,240,0.62) 40%, rgba(251,113,133,0.85) 76%, rgba(52,211,153,0.72) 100%)',
  'gold-emerald':
    'linear-gradient(135deg, rgba(251,191,36,0.68) 0%, rgba(52,211,153,0.78) 48%, rgba(248,250,252,0.68) 84%, rgba(251,113,133,0.6) 100%)',
  'silver-cyan':
    'linear-gradient(135deg, rgba(248,250,252,0.75) 0%, rgba(56,189,248,0.62) 48%, rgba(52,211,153,0.65) 100%)',
  neutral:
    'linear-gradient(135deg, rgba(226,232,240,0.35) 0%, rgba(148,163,184,0.22) 50%, rgba(226,232,240,0.3) 100%)',
};

const EDGE_CORNER_HALO: Record<GlassEdgeSpectrum, string> = {
  'crimson-emerald':
    '0 0 26px -10px rgba(244,63,94,0.45), 0 0 24px -12px rgba(52,211,153,0.38)',
  'emerald-cyan':
    '0 0 28px -10px rgba(52,211,153,0.48), 0 0 24px -12px rgba(34,211,238,0.38)',
  'cyan-crimson':
    '0 0 26px -10px rgba(251,113,133,0.45), 0 0 24px -12px rgba(52,211,153,0.36)',
  'gold-emerald':
    '0 0 26px -10px rgba(52,211,153,0.45), 0 0 22px -12px rgba(251,191,36,0.32)',
  'silver-cyan':
    '0 0 24px -10px rgba(56,189,248,0.36), 0 0 22px -12px rgba(52,211,153,0.28)',
  neutral: '0 16px 36px -16px rgba(2,6,23,0.85)',
};

interface GlassPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  elevated?: boolean;
  withFrameGlow?: boolean;
  withEdgeRipple?: boolean;
  edgeSpectrum?: GlassEdgeSpectrum;
  rippleDurationSec?: number;
  rippleDelaySec?: number;
  children: React.ReactNode;
}

export const GlassPanel: React.FC<GlassPanelProps> = ({
  elevated = false,
  withFrameGlow = true,
  withEdgeRipple = false,
  edgeSpectrum = 'silver-cyan',
  rippleDurationSec = 14,
  rippleDelaySec = 0,
  className = '',
  children,
  ...rest
}) => {
  const { frameRef, glowHandlers } = useMercuryFrameGlow<HTMLDivElement>();

  return (
    <div
      ref={withFrameGlow ? frameRef : undefined}
      {...(withFrameGlow ? glowHandlers : {})}
      {...rest}
      style={{
        boxShadow: EDGE_CORNER_HALO[edgeSpectrum],
        ...(rest.style || {}),
      }}
      className={`relative rounded-[20px] overflow-hidden ${
        elevated ? 'los-glass-elevated' : 'los-glass-surface'
      } ${className}`}
    >
      {/* Sculpted chromatic bezel refraction mask */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] p-[1.5px]"
        style={{
          background: EDGE_SPECTRUM_STYLES[edgeSpectrum],
          opacity: 'calc(0.55 + var(--mercury-ripple-intensity, 1) * 0.3)',
          WebkitMask:
            'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          maskComposite: 'exclude',
        }}
      />
      {withFrameGlow && <MercuryFrameGlow />}
      {withEdgeRipple && (
        <MercuryEdgeRipple
          durationSeconds={rippleDurationSec}
          delaySeconds={rippleDelaySec}
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[12%] top-0 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-slate-100/65 to-transparent"
      />
      <div className="relative z-10 h-full w-full flex flex-col min-h-0">{children}</div>
    </div>
  );
};
