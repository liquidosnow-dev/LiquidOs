import type { Capability } from '../types/architecture';
import {
  type AppearanceCommandOutcome,
  type AppearancePreferences,
  parseAppearanceCommand,
} from './appearanceEngine';

export interface OperatorChatEntry {
  id: string;
  sender: 'user' | 'assistant' | 'system';
  content: string;
  model?: string;
  capabilityUsed?: Capability;
  timestamp: number;
}

export type OperatorIntent =
  | { kind: 'agent'; capability: 'google_drive'; query: string }
  | { kind: 'agent'; capability: 'search_console'; siteUrl?: string; query: string }
  | { kind: 'agent'; capability: 'perplexity'; query: string }
  | { kind: 'appearance'; outcome: AppearanceCommandOutcome }
  | { kind: 'model'; prompt: string };

export function classifyOperatorInput(
  rawInput: string,
  currentPrefs: AppearancePreferences
): OperatorIntent {
  const trimmed = rawInput.trim();
  const lower = trimmed.toLowerCase();

  const driveMatch = trimmed.match(/^(?:@drive|\/drive)\s*(.*)$/i);
  if (driveMatch) {
    return {
      kind: 'agent',
      capability: 'google_drive',
      query: (driveMatch[1] || '').trim(),
    };
  }

  const gscMatch = trimmed.match(/^(?:@gsc|\/gsc)\s*(.*)$/i);
  if (gscMatch) {
    const rest = (gscMatch[1] || '').trim();
    const urlMatch = rest.match(/(https?:\/\/\S+|sc-domain:\S+)/i);
    return {
      kind: 'agent',
      capability: 'search_console',
      siteUrl: urlMatch ? urlMatch[1] : undefined,
      query: rest,
    };
  }

  const pplxMatch = trimmed.match(/^(?:@perplexity|\/perplexity|@pplx)\s+([\s\S]+)$/i);
  if (pplxMatch) {
    return {
      kind: 'agent',
      capability: 'perplexity',
      query: pplxMatch[1].trim(),
    };
  }

  if (
    /\b(theme|accent|contrast|density|compact|comfortable|reduced motion|motion|shimmer|amber|cyan|emerald|magenta|high contrast)\b/.test(
      lower
    )
  ) {
    const outcome = parseAppearanceCommand(trimmed, currentPrefs);
    if (outcome.matched) {
      return { kind: 'appearance', outcome };
    }
  }

  return { kind: 'model', prompt: trimmed };
}

export function getOperatorChatStorageKey(uid?: string | null): string {
  const safeUid = (uid || 'local').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 64) || 'local';
  return `liquidos_operator_chat_v1_${safeUid}`;
}

export function loadOperatorMessages(
  uid?: string | null,
  storage: Pick<Storage, 'getItem'> | null = typeof window !== 'undefined' ? window.localStorage : null
): OperatorChatEntry[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(getOperatorChatStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((m) => m && typeof m.id === 'string' && typeof m.content === 'string')
      .slice(-50);
  } catch {
    return [];
  }
}

export function saveOperatorMessages(
  entries: OperatorChatEntry[],
  uid?: string | null,
  storage: Pick<Storage, 'setItem'> | null = typeof window !== 'undefined' ? window.localStorage : null
): void {
  if (!storage) return;
  try {
    storage.setItem(getOperatorChatStorageKey(uid), JSON.stringify(entries.slice(-50)));
  } catch {
    // Ignore storage quota errors
  }
}
