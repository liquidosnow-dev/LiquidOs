import type { WorkspaceTabType } from '../components/PreviewCanvas';

export interface InitialLaunchState {
  isFoyerOpen: boolean;
  workbenchOpen: boolean;
  rightPanelTab: WorkspaceTabType;
  launchParam: string | null;
}

const VALID_WORKBENCH_TABS: readonly WorkspaceTabType[] = [
  'preview',
  'split',
  'files',
  'contract',
  'code',
  'testing',
  'training',
  'benchmarks',
  'jarvis',
  'duality',
  'immune',
  'terminal',
  'metrics',
  'commits',
  'publish',
  'play_audit',
  'backups',
  'architecture',
  'origin_nexus',
  'settings',
  'tutorial',
];

function isWorkspaceTabType(value: string): value is WorkspaceTabType {
  return (VALID_WORKBENCH_TABS as readonly string[]).includes(value);
}

/**
 * Resolves deep-link query/hash parameters (e.g. `?launch=preview`, `?launch=split`,
 * `?launch=training`, `?launch=stage`, `?tab=preview`, or `#preview`) so links
 * clicked from a GitHub README cover page land directly in the requested surface.
 */
export function resolveInitialLaunchTarget(
  search: string = (typeof window !== 'undefined' ? window.location?.search : '') ?? '',
  hash: string = (typeof window !== 'undefined' ? window.location?.hash : '') ?? ''
): InitialLaunchState {
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const rawLaunch = params.get('launch')?.trim().toLowerCase() || '';
  const rawTab = params.get('tab')?.trim().toLowerCase() || '';
  const cleanHash = hash.replace(/^#\/?/, '').trim().toLowerCase();

  const candidate = rawLaunch || rawTab || cleanHash;

  if (!candidate || candidate === 'foyer' || candidate === 'studio') {
    return {
      isFoyerOpen: true,
      workbenchOpen: false,
      rightPanelTab: 'split',
      launchParam: candidate || null,
    };
  }

  if (candidate === 'stage' || candidate === 'home') {
    return {
      isFoyerOpen: false,
      workbenchOpen: false,
      rightPanelTab: 'split',
      launchParam: candidate,
    };
  }

  if (isWorkspaceTabType(candidate)) {
    return {
      isFoyerOpen: false,
      workbenchOpen: true,
      rightPanelTab: candidate,
      launchParam: candidate,
    };
  }

  return {
    isFoyerOpen: true,
    workbenchOpen: false,
    rightPanelTab: 'split',
    launchParam: null,
  };
}

export interface GitHubCoverLinkSet {
  previewUrl: string;
  splitUrl: string;
  trainingUrl: string;
  stageUrl: string;
  foyerUrl: string;
}

export function buildGitHubCoverUrls(baseUrl: string): GitHubCoverLinkSet {
  const cleanBase = baseUrl.trim().replace(/\/+$/, '');
  return {
    previewUrl: `${cleanBase}/?launch=preview`,
    splitUrl: `${cleanBase}/?launch=split`,
    trainingUrl: `${cleanBase}/?launch=training`,
    stageUrl: `${cleanBase}/?launch=stage`,
    foyerUrl: `${cleanBase}/?launch=foyer`,
  };
}

export function buildGitHubCoverReadme(opts: {
  baseUrl: string;
  repoOwner?: string;
  repoName?: string;
  bannerPath?: string;
}): string {
  const urls = buildGitHubCoverUrls(opts.baseUrl);
  const banner = opts.bannerPath || 'public/github-cover.svg';
  const owner = opts.repoOwner || 'liquidosnow';
  const repo = opts.repoName || 'liquidos-hono-sandbox';

  return `<div align="center">

<a href="${urls.previewUrl}">
  <img src="${banner}" alt="LiquidOS ONE — Click to Launch Live Preview" width="100%" />
</a>

<br />

<a href="${urls.previewUrl}">
  <img src="https://img.shields.io/badge/Launch%20Live%20Preview-06b6d4?style=for-the-badge&logo=vercel&logoColor=white" alt="Launch Live Preview" />
</a>
<a href="${urls.splitUrl}">
  <img src="https://img.shields.io/badge/Open%20Split%20Workbench-0f172a?style=for-the-badge&logo=visualstudiocode&logoColor=38bdf8" alt="Open Split Workbench" />
</a>
<a href="${urls.trainingUrl}">
  <img src="https://img.shields.io/badge/Concept%20Training%20Suite-0f172a?style=for-the-badge&logo=vitest&logoColor=34d399" alt="Concept Training Suite" />
</a>
<a href="${urls.stageUrl}">
  <img src="https://img.shields.io/badge/Spatial%20Stage-0f172a?style=for-the-badge&logo=react&logoColor=e2e8f0" alt="Spatial Command Stage" />
</a>

### LiquidOS ONE · Precision Obsidian Control Plane & Cloud Sandbox

*Click the cover banner or **Launch Live Preview** above to open the live isolated sandbox preview directly from GitHub.*

</div>

---

## Direct Launch Entrypoints

| Entrypoint | Deep Link | Opens Directly Into |
| :--- | :--- | :--- |
| **Live App Preview** | [\`?launch=preview\`](${urls.previewUrl}) | Full-screen isolated preview sandbox & live console drawer |
| **Split Code + Preview** | [\`?launch=split\`](${urls.splitUrl}) | Side-by-side live code editor & resizable sandbox pane |
| **Concept Training Suite** | [\`?launch=training\`](${urls.trainingUrl}) | Training Advisor AI, wave pipeline dry-runs & alignment scoring |
| **Spatial Command Stage** | [\`?launch=stage\`](${urls.stageUrl}) | Directional workspace command matrix & multi-project studio |
| **Presentation Studio Foyer** | [\`?launch=foyer\`](${urls.foyerUrl}) | Split-screen AI narrative & deck composer |

---

## Repository & Architecture Highlights

- **6-Domain Layered Workbench**: \`Canvas\`, \`Files\`, \`Terminal\`, \`Test & Train\`, \`System\`, and \`Publish\` with contextual stacked sub-tabs.
- **Cross-Runtime Determinism (\`AN-EVC-001\`)**: TypeScript + Python 3.10 RFC 8785 (JCS) canonicalization parity and SHA-256 attestation receipts.
- **Control Plane & Containment**: Ed25519 permit fencing, \`GLOBAL-MODE-001\` transitions, and isolated \`node:vm\` + \`python3 -I\` execution sandboxes.
- **Build Verification & Testing-Day Counter**: Live telemetry for testing days, streak continuity, unit suite pass counts, and Hosted Preview vs. External Publish distinction.

---

## Run Locally

\`\`\`bash
npm install
npm run dev
\`\`\`

### Test & Production Build

\`\`\`bash
npm test          # Vitest verification suite
npm run lint      # TypeScript type-check (tsc --noEmit)
npm run build     # Production Vite SPA + PWA bundle
\`\`\`

### GitHub Pages Mirror (Optional)

This repository (${owner}/${repo}) includes \`.github/workflows/deploy-pages.yml\`. Enabling **GitHub Pages (GitHub Actions)** under repository **Settings -> Pages** builds a static client mirror automatically on pushes to \`main\`. For full-stack AI advisor, sandbox execution, and server snapshot routes, launch via the Hosted Cloud Run preview links above.
`;
}
