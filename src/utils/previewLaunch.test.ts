import { describe, it, expect } from 'vitest';
import {
  buildGitHubCoverReadme,
  buildGitHubCoverUrls,
  resolveInitialLaunchTarget,
} from './previewLaunch';

describe('previewLaunch deep-link resolver & GitHub cover generator', () => {
  it('defaults to the Live Presentation Studio foyer when no launch parameter is supplied', () => {
    const state = resolveInitialLaunchTarget('', '');
    expect(state.isFoyerOpen).toBe(true);
    expect(state.workbenchOpen).toBe(false);
    expect(state.launchParam).toBeNull();
  });

  it('launches directly into the isolated preview tab for ?launch=preview or #preview', () => {
    const byQuery = resolveInitialLaunchTarget('?launch=preview', '');
    expect(byQuery.isFoyerOpen).toBe(false);
    expect(byQuery.workbenchOpen).toBe(true);
    expect(byQuery.rightPanelTab).toBe('preview');

    const byHash = resolveInitialLaunchTarget('', '#preview');
    expect(byHash.isFoyerOpen).toBe(false);
    expect(byHash.workbenchOpen).toBe(true);
    expect(byHash.rightPanelTab).toBe('preview');
  });

  it('supports split, training, benchmarks, and spatial stage deep links', () => {
    expect(resolveInitialLaunchTarget('?launch=split')).toMatchObject({
      isFoyerOpen: false,
      workbenchOpen: true,
      rightPanelTab: 'split',
    });
    expect(resolveInitialLaunchTarget('?launch=training')).toMatchObject({
      isFoyerOpen: false,
      workbenchOpen: true,
      rightPanelTab: 'training',
    });
    expect(resolveInitialLaunchTarget('?launch=stage')).toMatchObject({
      isFoyerOpen: false,
      workbenchOpen: false,
    });
  });

  it('generates clean cover URLs and README markdown linking the banner to ?launch=preview', () => {
    const urls = buildGitHubCoverUrls('https://example.run.app/');
    expect(urls.previewUrl).toBe('https://example.run.app/?launch=preview');
    expect(urls.splitUrl).toBe('https://example.run.app/?launch=split');

    const md = buildGitHubCoverReadme({
      baseUrl: 'https://example.run.app/',
      repoOwner: 'liquidosnow',
      repoName: 'liquidos-hono-sandbox',
    });
    expect(md).toContain('<a href="https://example.run.app/?launch=preview">');
    expect(md).toContain('src="public/github-cover.svg"');
    expect(md).toContain('?launch=training');
  });
});
