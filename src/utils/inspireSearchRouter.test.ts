import { describe, expect, test } from 'vitest';
import {
  DEFAULT_QUICK_COMMANDS,
  TRI_BRAIN_BRANCHES,
  exportCommandPackJson,
  importCommandPackJson,
  loadQuickCommands,
  resolveSemanticKeywordRouting,
  saveQuickCommands,
  type QuickCommandItem,
} from './inspireSearchRouter';

describe('inspireSearchRouter (semantic chained routing, tri-branch brainstorm & JSON packs)', () => {
  test('expands semantic matches into ordered multi-step chained routes without cycles', () => {
    const result = resolveSemanticKeywordRouting({
      contextText: 'Build a hono d1 api route and wire r2 upload',
      commands: DEFAULT_QUICK_COMMANDS,
    });

    expect(result.matchedKeywords).toContain('hono');
    expect(result.matchedKeywords).toContain('d1');
    expect(result.chainedCommands.map((c) => c.id)).toEqual([
      'hono-d1-api',
      'r2-upload',
      'edge-deploy',
    ]);
    expect(result.composedChainPrompt).toContain('1. Add a Hono API endpoint');
    expect(result.recommendedLibraries.some((l) => l.id === 'lib-hono-docs')).toBe(true);
  });

  test('prevents infinite loops even when custom commands declare cyclic chainedRouteIds', () => {
    const cyclic: QuickCommandItem[] = [
      {
        id: 'loop-a',
        label: '+ Loop A',
        category: 'Custom',
        prompt: 'Step A',
        keywords: ['alpha'],
        chainedRouteIds: ['loop-b'],
      },
      {
        id: 'loop-b',
        label: '+ Loop B',
        category: 'Custom',
        prompt: 'Step B',
        keywords: ['beta'],
        chainedRouteIds: ['loop-a'],
      },
    ];

    const res = resolveSemanticKeywordRouting({
      contextText: 'alpha',
      commands: cyclic,
      seedCommandId: 'loop-a',
    });

    expect(res.chainedCommands.map((c) => c.id)).toEqual(['loop-a', 'loop-b']);
  });

  test('supports Tri-Branch 5x Recursion brainstorm routing', () => {
    expect(TRI_BRAIN_BRANCHES).toHaveLength(3);
    const res = resolveSemanticKeywordRouting({
      contextText: 'brainstorm 5x recursion adversarial audit',
      commands: DEFAULT_QUICK_COMMANDS,
    });

    expect(res.chainedCommands.some((c) => c.id === 'tri-brain-main-5x')).toBe(true);
    expect(res.chainedCommands.some((c) => c.id === 'tri-brain-adversarial')).toBe(true);
  });

  test('exports and imports JSON quick command packs cleanly and persists to storage', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };

    const custom: QuickCommandItem = {
      id: 'custom-pack-item',
      label: '+ Pack Item',
      category: 'Custom',
      prompt: 'Run custom invariant audit',
      keywords: ['pack', 'audit'],
      chainedRouteIds: [],
      isCustom: true,
    };

    saveQuickCommands([custom, ...DEFAULT_QUICK_COMMANDS], storage);
    const reloaded = loadQuickCommands(storage);
    expect(reloaded[0].id).toBe('custom-pack-item');

    const json = exportCommandPackJson([custom]);
    const imported = importCommandPackJson(json, DEFAULT_QUICK_COMMANDS);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.addedCount).toBe(1);
      expect(imported.commands.some((c) => c.id === 'custom-pack-item')).toBe(true);
    }

    const bad = importCommandPackJson('not-json');
    expect(bad.ok).toBe(false);
  });
});
