import { describe, expect, it } from 'vitest';
import {
  MASTER_42_SOURCES,
  TECHNICAL_DOMAINS,
  buildMasterDirectoryHtmlReport,
  buildSourcesCatalogJson,
  filterMasterSources,
  runDomainInvariantAudit,
} from './masterSourcesCatalog';

describe('Master 42-Source Directory & 8-Domain Equivalence Catalog', () => {
  it('catalogs exactly 42 unique sources (SRC-01 through SRC-42) across 8 domains', () => {
    expect(MASTER_42_SOURCES).toHaveLength(42);
    expect(TECHNICAL_DOMAINS).toHaveLength(8);

    const ids = new Set(MASTER_42_SOURCES.map((s) => s.id));
    expect(ids.size).toBe(42);
    for (let i = 1; i <= 42; i++) {
      const expectedId = `SRC-${String(i).padStart(2, '0')}`;
      expect(ids.has(expectedId)).toBe(true);
    }

    const expectedCounts: Record<string, number> = {
      D1: 5,
      D2: 6,
      D3: 3,
      D4: 8,
      D5: 4,
      D6: 7,
      D7: 6,
      D8: 3,
    };

    for (const domain of TECHNICAL_DOMAINS) {
      const domainSources = MASTER_42_SOURCES.filter((s) => s.domainId === domain.id);
      expect(domainSources).toHaveLength(expectedCounts[domain.id]);
      expect(domain.sourceIds).toEqual(domainSources.map((s) => s.id));
      for (const s of domainSources) {
        expect(s.mappedRepoFiles.length).toBeGreaterThan(0);
        expect(s.relatedTestFiles.length).toBeGreaterThan(0);
        expect(s.enforcedInvariants.length).toBeGreaterThan(0);
      }
    }
  });

  it('filters sources accurately by domain, media format, and search query', () => {
    const d4All = filterMasterSources({ domainId: 'D4' });
    expect(d4All).toHaveLength(8);

    const pdfOnly = filterMasterSources({ format: 'PDF' });
    expect(pdfOnly.length).toBeGreaterThan(0);
    expect(pdfOnly.every((s) => s.format === 'PDF')).toBe(true);

    const ruleS4 = filterMasterSources({ query: 'Rule S4' });
    expect(ruleS4.some((s) => s.id === 'SRC-16')).toBe(true);

    const jcs = filterMasterSources({ query: 'contractRegistry.ts' });
    expect(jcs.some((s) => s.id === 'SRC-34')).toBe(true);
  });

  it('builds valid machine-readable sources_catalog.json payload matching /sources_catalog.json on disk', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const jsonText = buildSourcesCatalogJson();
    const parsed = JSON.parse(jsonText);

    expect(parsed.schema).toBe('liquid-os.sources-catalog/v1');
    expect(parsed.repository).toBe('liquidosnow-dev/LiquidOs');
    expect(parsed.totalSources).toBe(42);
    expect(parsed.totalDomains).toBe(8);
    expect(parsed.domains).toHaveLength(8);
    expect(parsed.crossDomainFileMapping).toHaveLength(42);
    expect(parsed.sources).toHaveLength(42);
    expect(parsed.sources[0].id).toBe('SRC-01');
    expect(parsed.sources[41].id).toBe('SRC-42');

    const diskContent = readFileSync(resolve(process.cwd(), 'sources_catalog.json'), 'utf8').trim();
    expect(diskContent).toBe(jsonText.trim());
  });

  it('generates a complete HTML architectural equivalence brief for Split Canvas', () => {
    const html = buildMasterDirectoryHtmlReport();
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('SRC-01');
    expect(html).toContain('SRC-42');
    expect(html).toContain('DOMAIN-08');
  });

  it('passes all 8 live Domain Invariant Audit checks deterministically', () => {
    const audit = runDomainInvariantAudit();
    expect(audit.totalSourcesMapped).toBe(42);
    expect(audit.totalDomainsCovered).toBe(8);
    expect(audit.totalChecks).toBe(8);
    expect(audit.passedChecks).toBe(8);
    expect(audit.checks.every((c) => c.passed)).toBe(true);
  });
});
