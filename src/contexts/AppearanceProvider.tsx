import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import {
  AppearanceCommandOutcome,
  AppearancePreferences,
  DEFAULT_APPEARANCE_PREFS,
  parseAppearanceCommand,
  sanitizeAppearancePreferences,
} from '../utils/appearanceEngine';
import { useFirebase } from './FirebaseContext';
import { db, isConfigPlaceholder, syncAppearancePrefsToFirestore } from '../firebase';

const STORAGE_KEY = 'liquidos_appearance_prefs_v1';

interface AppearanceContextValue {
  preferences: AppearancePreferences;
  systemPrefersReducedMotion: boolean;
  effectiveReducedMotion: boolean;
  updatePreferences: (patch: Partial<AppearancePreferences>) => AppearancePreferences;
  applyAppearanceInstruction: (instruction: string) => AppearanceCommandOutcome;
  resetAppearance: () => void;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

function loadStoredPreferences(): AppearancePreferences {
  if (typeof window === 'undefined') return DEFAULT_APPEARANCE_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APPEARANCE_PREFS;
    return sanitizeAppearancePreferences(JSON.parse(raw));
  } catch {
    return DEFAULT_APPEARANCE_PREFS;
  }
}

export const AppearanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthReady } = useFirebase();
  const [preferences, setPreferences] = useState<AppearancePreferences>(loadStoredPreferences);
  const [systemPrefersReducedMotion, setSystemPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setSystemPrefersReducedMotion(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const effectiveReducedMotion =
    preferences.motionMode === 'reduced' ||
    (preferences.motionMode === 'auto' && systemPrefersReducedMotion);

  // Sync CSS variables & document attributes
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.setAttribute('data-appearance-accent', preferences.accentTheme);
    root.setAttribute('data-appearance-contrast', preferences.surfaceContrast);
    root.setAttribute('data-appearance-density', preferences.density);
    root.setAttribute('data-reduced-motion', String(effectiveReducedMotion));
    root.setAttribute(
      'data-shimmer-enabled',
      String(preferences.shimmerEnabled && !effectiveReducedMotion)
    );
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // Ignore storage quota errors
    }
  }, [preferences, effectiveReducedMotion]);

  // One-time load from Firestore when authenticated & verified (and Firebase provisioned)
  useEffect(() => {
    if (!isAuthReady || !user || !user.emailVerified || isConfigPlaceholder()) return;
    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'users', user.uid, 'preferences', 'appearance'));
        if (!cancelled && snap.exists()) {
          const remote = sanitizeAppearancePreferences(snap.data());
          setPreferences((prev) => (remote.updatedAt > prev.updatedAt ? remote : prev));
        }
      } catch {
        // Keep local preferences when remote profile is absent or unprovisioned
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthReady, user]);

  // Debounced sync to Firestore on user change
  useEffect(() => {
    if (!isAuthReady || !user || !user.emailVerified || isConfigPlaceholder()) return;
    if (preferences.updatedAt === 0) return;
    const timer = window.setTimeout(() => {
      void syncAppearancePrefsToFirestore(user, preferences).catch(() => {
        // Handled cleanly; localStorage remains source of truth offline
      });
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [isAuthReady, user, preferences]);

  const updatePreferences = useCallback(
    (patch: Partial<AppearancePreferences>): AppearancePreferences => {
      let nextComputed: AppearancePreferences = DEFAULT_APPEARANCE_PREFS;
      setPreferences((prev) => {
        nextComputed = sanitizeAppearancePreferences({
          ...prev,
          ...patch,
          updatedAt: Date.now(),
        });
        return nextComputed;
      });
      return nextComputed;
    },
    []
  );

  const applyAppearanceInstruction = useCallback(
    (instruction: string): AppearanceCommandOutcome => {
      let outcome: AppearanceCommandOutcome = {
        matched: false,
        summary: 'No matching appearance tokens found.',
        changes: [],
        updated: preferences,
      };
      setPreferences((prev) => {
        outcome = parseAppearanceCommand(instruction, prev);
        return outcome.matched ? outcome.updated : prev;
      });
      return outcome;
    },
    [preferences]
  );

  const resetAppearance = useCallback(() => {
    setPreferences({
      ...DEFAULT_APPEARANCE_PREFS,
      updatedAt: Date.now(),
    });
  }, []);

  return (
    <AppearanceContext.Provider
      value={{
        preferences,
        systemPrefersReducedMotion,
        effectiveReducedMotion,
        updatePreferences,
        applyAppearanceInstruction,
        resetAppearance,
      }}
    >
      {children}
    </AppearanceContext.Provider>
  );
};

export function useAppearance(): AppearanceContextValue {
  const ctx = useContext(AppearanceContext);
  if (!ctx) {
    throw new Error('useAppearance must be used inside AppearanceProvider');
  }
  return ctx;
}
