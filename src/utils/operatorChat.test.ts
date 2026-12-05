import { describe, expect, it } from 'vitest';
import {
  DEFAULT_APPEARANCE_PREFS,
} from './appearanceEngine';
import {
  classifyOperatorInput,
  getOperatorChatStorageKey,
  loadOperatorMessages,
  saveOperatorMessages,
} from './operatorChat';
import { DEFAULT_WORKER_AGENTS, findWorkerAgentsByCapability } from './workerAgents';

describe('workerAgents & operatorChat routing', () => {
  it('registers Canary, Sanitizer, Allocator, Drive, Search Console, and Perplexity agents', () => {
    expect(DEFAULT_WORKER_AGENTS.length).toBeGreaterThanOrEqual(6);
    expect(findWorkerAgentsByCapability('google_drive')[0]?.connectorId).toBe('google_drive');
    expect(findWorkerAgentsByCapability('search_console')[0]?.connectorId).toBe('search_console');
    expect(findWorkerAgentsByCapability('perplexity')[0]?.connectorId).toBe('perplexity');
    expect(DEFAULT_WORKER_AGENTS.every((a) => a.failClosed)).toBe(true);
  });

  it('routes @drive, @gsc, @perplexity, appearance directives, and plain model prompts accurately', () => {
    const d = classifyOperatorInput('@drive architecture spec', DEFAULT_APPEARANCE_PREFS);
    expect(d).toEqual({ kind: 'agent', capability: 'google_drive', query: 'architecture spec' });

    const g = classifyOperatorInput('@gsc https://liquidos.dev clicks', DEFAULT_APPEARANCE_PREFS);
    expect(g).toEqual({
      kind: 'agent',
      capability: 'search_console',
      siteUrl: 'https://liquidos.dev',
      query: 'https://liquidos.dev clicks',
    });

    const p = classifyOperatorInput('/perplexity Ed25519 deterministic verification', DEFAULT_APPEARANCE_PREFS);
    expect(p).toEqual({
      kind: 'agent',
      capability: 'perplexity',
      query: 'Ed25519 deterministic verification',
    });

    const a = classifyOperatorInput('enable emerald high contrast mode', DEFAULT_APPEARANCE_PREFS);
    expect(a.kind).toBe('appearance');
    if (a.kind === 'appearance') {
      expect(a.outcome.updated.accentTheme).toBe('emerald');
      expect(a.outcome.updated.surfaceContrast).toBe('high-contrast');
    }

    const m = classifyOperatorInput('Explain how Canary protects ingestion', DEFAULT_APPEARANCE_PREFS);
    expect(m.kind).toBe('model');
  });

  it('scopes localStorage thread history cleanly per user uid', () => {
    const backing = new Map<string, string>();
    const storageMock = {
      getItem: (k: string) => backing.get(k) ?? null,
      setItem: (k: string, v: string) => {
        backing.set(k, v);
      },
    };
    const key = getOperatorChatStorageKey('user_123');
    expect(key).toBe('liquidos_operator_chat_v1_user_123');

    saveOperatorMessages(
      [{ id: 'm1', sender: 'user', content: 'hello', timestamp: 100 }],
      'user_123',
      storageMock
    );
    expect(loadOperatorMessages('user_123', storageMock)).toHaveLength(1);
    expect(loadOperatorMessages('user_other', storageMock)).toHaveLength(0);
  });
});
