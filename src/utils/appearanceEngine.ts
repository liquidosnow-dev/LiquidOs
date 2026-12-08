export type AccentTheme = 'cyan' | 'amber' | 'magenta' | 'emerald' | 'slate';
export type SurfaceContrast = 'obsidian' | 'midnight' | 'high-contrast';
export type UiDensity = 'comfortable' | 'compact';
export type MotionMode = 'auto' | 'full' | 'reduced';

export interface AppearancePreferences {
  accentTheme: AccentTheme;
  surfaceContrast: SurfaceContrast;
  density: UiDensity;
  motionMode: MotionMode;
  shimmerEnabled: boolean;
  updatedAt: number;
}

export const DEFAULT_APPEARANCE_PREFS: AppearancePreferences = {
  accentTheme: 'cyan',
  surfaceContrast: 'obsidian',
  density: 'comfortable',
  motionMode: 'auto',
  shimmerEnabled: true,
  updatedAt: 0,
};

const VALID_ACCENTS = new Set<AccentTheme>(['cyan', 'amber', 'magenta', 'emerald', 'slate']);
const VALID_CONTRASTS = new Set<SurfaceContrast>(['obsidian', 'midnight', 'high-contrast']);
const VALID_DENSITIES = new Set<UiDensity>(['comfortable', 'compact']);
const VALID_MOTIONS = new Set<MotionMode>(['auto', 'full', 'reduced']);

export function sanitizeAppearancePreferences(
  raw: unknown,
  fallback: AppearancePreferences = DEFAULT_APPEARANCE_PREFS
): AppearancePreferences {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    accentTheme: VALID_ACCENTS.has(input.accentTheme as AccentTheme)
      ? (input.accentTheme as AccentTheme)
      : fallback.accentTheme,
    surfaceContrast: VALID_CONTRASTS.has(input.surfaceContrast as SurfaceContrast)
      ? (input.surfaceContrast as SurfaceContrast)
      : fallback.surfaceContrast,
    density: VALID_DENSITIES.has(input.density as UiDensity)
      ? (input.density as UiDensity)
      : fallback.density,
    motionMode: VALID_MOTIONS.has(input.motionMode as MotionMode)
      ? (input.motionMode as MotionMode)
      : fallback.motionMode,
    shimmerEnabled:
      typeof input.shimmerEnabled === 'boolean' ? input.shimmerEnabled : fallback.shimmerEnabled,
    updatedAt:
      typeof input.updatedAt === 'number' && Number.isFinite(input.updatedAt) && input.updatedAt >= 0
        ? input.updatedAt
        : Date.now(),
  };
}

export interface AppearanceCommandOutcome {
  matched: boolean;
  summary: string;
  changes: string[];
  updated: AppearancePreferences;
}

export function parseAppearanceCommand(
  instruction: string,
  current: AppearancePreferences
): AppearanceCommandOutcome {
  const text = (instruction || '').trim().toLowerCase();
  if (!text) {
    return { matched: false, summary: 'No appearance instruction provided.', changes: [], updated: current };
  }

  if (/\b(reset|restore)\s+(appearance|theme|ui|defaults?)\b/.test(text)) {
    const resetPrefs: AppearancePreferences = {
      ...DEFAULT_APPEARANCE_PREFS,
      updatedAt: Date.now(),
    };
    return {
      matched: true,
      summary: 'Reset appearance preferences to obsidian defaults (cyan accent, comfortable density, auto motion).',
      changes: ['reset_defaults'],
      updated: resetPrefs,
    };
  }

  const next: AppearancePreferences = { ...current };
  const changes: string[] = [];

  if (/\b(amber|canary|gold|warm)\b/.test(text)) {
    next.accentTheme = 'amber';
    changes.push('accent:amber');
  } else if (/\b(magenta|allocator|fuchsia|plum)\b/.test(text)) {
    next.accentTheme = 'magenta';
    changes.push('accent:magenta');
  } else if (/\b(cyan|sanitizer|aqua|teal)\b/.test(text)) {
    next.accentTheme = 'cyan';
    changes.push('accent:cyan');
  } else if (/\b(emerald|mint|green)\b/.test(text)) {
    next.accentTheme = 'emerald';
    changes.push('accent:emerald');
  } else if (/\b(slate|monochrome|neutral|silver)\b/.test(text)) {
    next.accentTheme = 'slate';
    changes.push('accent:slate');
  }

  if (/\b(high[\s-]?contrast|accessible|contrast)\b/.test(text)) {
    next.surfaceContrast = 'high-contrast';
    changes.push('contrast:high-contrast');
  } else if (/\b(midnight|deep)\b/.test(text)) {
    next.surfaceContrast = 'midnight';
    changes.push('contrast:midnight');
  } else if (/\b(obsidian|default surface)\b/.test(text)) {
    next.surfaceContrast = 'obsidian';
    changes.push('contrast:obsidian');
  }

  if (/\b(compact|dense|tight)\b/.test(text)) {
    next.density = 'compact';
    changes.push('density:compact');
  } else if (/\b(comfortable|spacious|relaxed)\b/.test(text)) {
    next.density = 'comfortable';
    changes.push('density:comfortable');
  }

  if (/\b(reduce[d]?\s*motion|disable\s+motion|no\s+motion|calm\s+motion|static)\b/.test(text)) {
    next.motionMode = 'reduced';
    next.shimmerEnabled = false;
    changes.push('motion:reduced', 'shimmer:off');
  } else if (/\b(full\s+motion|enable\s+motion|restore\s+motion)\b/.test(text)) {
    next.motionMode = 'full';
    changes.push('motion:full');
  } else if (/\b(auto\s+motion)\b/.test(text)) {
    next.motionMode = 'auto';
    changes.push('motion:auto');
  }

  if (/\b(disable|off|hide|no)\s+shimmer\b|\bshimmer\s+(off|disabled?|none)\b/.test(text)) {
    next.shimmerEnabled = false;
    changes.push('shimmer:off');
  } else if (/\b(enable|on|show)\s+shimmer\b|\bshimmer\s+(on|enabled?)\b/.test(text)) {
    next.shimmerEnabled = true;
    changes.push('shimmer:on');
  }

  if (changes.length === 0) {
    return {
      matched: false,
      summary: 'No matching appearance tokens found.',
      changes: [],
      updated: current,
    };
  }

  next.updatedAt = Date.now();
  return {
    matched: true,
    summary: `Applied appearance updates: ${changes.join(', ')}.`,
    changes,
    updated: next,
  };
}
