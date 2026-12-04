<div align="center">

<a href="https://ais-pre-l36jlplablyh2erjqwoesh-753226578336.us-west2.run.app/?launch=preview">
  <img src="public/github-cover.svg" alt="LiquidOS ONE — Click to Launch Live Preview" width="100%" />
</a>

<br />

<a href="https://ais-pre-l36jlplablyh2erjqwoesh-753226578336.us-west2.run.app/?launch=preview">
  <img src="https://img.shields.io/badge/Launch%20Live%20Preview-06b6d4?style=for-the-badge&logo=vercel&logoColor=white" alt="Launch Live Preview" />
</a>
<a href="https://ais-pre-l36jlplablyh2erjqwoesh-753226578336.us-west2.run.app/?launch=split">
  <img src="https://img.shields.io/badge/Open%20Split%20Workbench-0f172a?style=for-the-badge&logo=visualstudiocode&logoColor=38bdf8" alt="Open Split Workbench" />
</a>
<a href="https://ais-pre-l36jlplablyh2erjqwoesh-753226578336.us-west2.run.app/?launch=training">
  <img src="https://img.shields.io/badge/Concept%20Training%20Suite-0f172a?style=for-the-badge&logo=vitest&logoColor=34d399" alt="Concept Training Suite" />
</a>
<a href="https://ais-pre-l36jlplablyh2erjqwoesh-753226578336.us-west2.run.app/?launch=stage">
  <img src="https://img.shields.io/badge/Spatial%20Stage-0f172a?style=for-the-badge&logo=react&logoColor=e2e8f0" alt="Spatial Command Stage" />
</a>

### LiquidOS ONE · Precision Obsidian Control Plane & Cloud Sandbox

*Click the cover banner or **Launch Live Preview** above to open the live isolated sandbox preview directly from GitHub.*

</div>

---

## Direct Launch Entrypoints

| Entrypoint | Deep Link | Opens Directly Into |
| :--- | :--- | :--- |
| **Live App Preview** | [`?launch=preview`](https://ais-pre-l36jlplablyh2erjqwoesh-753226578336.us-west2.run.app/?launch=preview) | Full-screen isolated preview sandbox & live console drawer |
| **Split Code + Preview** | [`?launch=split`](https://ais-pre-l36jlplablyh2erjqwoesh-753226578336.us-west2.run.app/?launch=split) | Side-by-side live code editor & resizable sandbox pane |
| **Concept Training Suite** | [`?launch=training`](https://ais-pre-l36jlplablyh2erjqwoesh-753226578336.us-west2.run.app/?launch=training) | Training Advisor AI, wave pipeline dry-runs & alignment scoring |
| **Spatial Command Stage** | [`?launch=stage`](https://ais-pre-l36jlplablyh2erjqwoesh-753226578336.us-west2.run.app/?launch=stage) | Directional workspace command matrix & multi-project studio |
| **Presentation Studio Foyer** | [`?launch=foyer`](https://ais-pre-l36jlplablyh2erjqwoesh-753226578336.us-west2.run.app/?launch=foyer) | Split-screen AI narrative & deck composer |

---

## Repository & Architecture Highlights

- **6-Domain Layered Workbench**: `Canvas`, `Files`, `Terminal`, `Test & Train`, `System`, and `Publish` with contextual stacked sub-tabs.
- **Cross-Runtime Determinism (`AN-EVC-001`)**: TypeScript + Python 3.10 RFC 8785 (JCS) canonicalization parity and SHA-256 attestation receipts.
- **Control Plane & Containment**: Ed25519 permit fencing, `GLOBAL-MODE-001` transitions, and isolated `node:vm` + `python3 -I` execution sandboxes.
- **Build Verification & Testing-Day Counter**: Live telemetry for testing days, streak continuity, unit suite pass counts, and Hosted Preview vs. External Publish distinction.

---

## Run Locally

```bash
npm install
npm run dev
```

### Test & Production Build

```bash
npm test          # Vitest verification suite
npm run lint      # TypeScript type-check (tsc --noEmit)
npm run build     # Production Vite SPA + PWA bundle
```

### GitHub Pages Mirror (Optional)

This repository includes `.github/workflows/deploy-pages.yml`. Enabling **GitHub Pages (GitHub Actions)** under repository **Settings -> Pages** builds a static client mirror automatically on pushes to `main`. For full-stack AI advisor, sandbox execution, and server snapshot routes, launch via the Hosted Cloud Run preview links above.
