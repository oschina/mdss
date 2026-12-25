# MDSS Product Roadmap

> **Stop prompting pixels. Ship on-brand UI with AI.**  
> [简体中文](./ROADMAP.md) | **English**  
> A transparent overview of what is ready in Beta today, what we are building next, and our long-term vision.

---

## ✅ Available Now (Beta)

### 1. Zero-Barrier Onboarding & 4-Layer Asset System
- **Zero-CLI Auto Initialization**: `scripts/doctor.js --fix` checks Node / Chrome / workbench dependencies and repairs them silently so non-engineers only need natural language.
- **4-Layer Asset Architecture**: `Tokens → Components → Blocks → Pages`. Full 435 KB specs compress to ~1.6 KB (20 lines) on demand, while new pages `import` existing AppShells and business blocks directly.
- **Proactive Agent Guidance**: Vague requests trigger a 3-step interactive wizard, and every delivery suggests 5 next-step actions (including one-click transpile to other stacks) without burdening non-engineers with stack choices.
- **Source-Locale Matching**: Automatically reads `manifest.defaultLocale` so English source sites default to English pages, preventing mixed-language UI.

### 2. High-Fidelity Capture & Restoration
- **Live Browser Measurement**: Extracts 7-dimension Tokens, deduplicated inline SVG sprites, metric-calibrated font fallbacks (Strategy A), nested surface frames, real pointer hover deltas (`--surface-hover`), and 2D footer grids (`panelFooter`).
- **Incremental Sidebar Shell & Strict QA Gates**: Sidebar `ProductAppShell` natively supports `extraNavItems` / `extraNavGroups` mounting; `verify-page.js` enforces sidebar reuse, `output/` scaffold hygiene, and sidecar CSS guardrails.
- **Zero-Dependency Motion Primitives**: Built-in `AnimatedPresenceSurface` (enter/exit) and `SharedViewportMorph` (smooth shared viewport resizing + directional horizontal transitions).
- **Custom Controllable Component Base**: `ProductSelect` powered by `@radix-ui/react-select`, layered Focus contract (0px fused form inputs vs 2px keyboard focus rings on buttons), and full Storybook state matrix (`Default / Focus / OpenMenu / Error / Disabled`).

### 3. Automated Visual Loop & Acceleration
- **6+1 Universal Audit Engine**: Audits sibling topology, 4-side padding/clipping, borders & shadows, per-node text color ΔE, typography line counts, motion trajectories (L4), and 3×3 foreground diff heatmaps.
- **Side-by-Side Auto-Repair Loop**: Automatically composites `side-by-side.png` (source / local / diff) to drive Agent self-repair down to 0 P0 issues.
- **Batch Single-Instance Speedup**: `verify-render.js --all-states / --batch` reuses one Vite server + one Chromium instance; `preview-page.js --build --verify-states` outputs interactive previews with desktop/mobile self-checks in one pass.

---

## 🚧 Next

- [x] **Authenticated Console Capture**: Supports `--cdp-url` (reuse a logged-in Chrome session), `--storage-state` (import Cookies / Storage State snapshots), and `--interactive-login` (human login handoff), with built-in PII & secret redaction before saving probe artifacts.
- [x] **Multi-Stack Output Adapters (`--stack`)**: Keep one canonical `react-tailwind` source of truth while outputting `react-tailwind`, `nextjs`, `html`, `vue-tailwind`, `vue-element-plus`, `vue-antd`, and `react-antd` on demand — with recursive token compilation (`element-plus.css`, `antd-theme.json`, `vanilla-tokens.css`, `shell-config.json`) and full-pipeline `scan-repo` / `mdss-build` / `verify-page` / `preview-page` / `evolve-pack` / MCP integration.
- [x] **Update Notification & Safe Self-Updater (`update.js`)**: Zero-blocking 24h cached Git-tag version check (automatically following the user's GitHub/Gitee `origin`) wired into CLI/MCP entrypoints with gentle Agent handoff reminders, paired with `scripts/update.js` fast-forward upgrades that preserve custom `products/` & `output/` assets and auto-sync `workbench` dependencies via `doctor.js --fix`.
- [x] **Smart Source & Host Asset Detection & Reuse (No Reinventing the Wheel)**: Built on Playwright passive network sniffing (bypassing cross-origin CSS & SVG Sprite CORS limits) for full-pipeline reuse of chart libraries, Webfonts, Icon Fonts, visual media, and vertical domain libraries — Brownfield repos reuse host dependencies via `scan-repo.js` & `preview-page.js --repo`; live sites preserve source chart scripts & fixed palettes (falling back to lightweight `echarts/core` + `verify-page.js` palette gates), fix CJK/Next.js Webfont subsets & `html` stack `fonts.css`, protect Icon Fonts from text-font overrides, catalog CSS backgrounds/dual-theme logos/favicons with hotlink & broken-image checks, and detect syntax highlighters, math/diagrams, motion/3D, maps, rich text, and grids/calendars.
- [ ] **Direct Figma Sync Enhancement**: Merge Figma Variables & component specs with live URL measurements via 4-tier authority without overwriting human-locked decisions.
- [x] **Direct Frontend Repo Sync Enhancement**: Connects directly to local repos or remote Gitee repos via Gitee Remote MCP + v5 tree indexing (with automatic MCP directory-walk fallback, slash-branch SHA resolution, and Monorepo `--subpath` scoping) to extract 5 decoupled dimensions — dependency stack, 4-tier style tokens (`var(--*)` cross-file dereferencing, RGB channels & `darkTokens`), real component interfaces (with Storybook whitelist badges), multi-mode routes, and host engineering doc hints — syncing independently into `source/repo-*.json`, merging `official` tokens without overwriting `human` (with `driftWarnings`), `commitSha` incremental skip, and automatic full-pipeline `manifest.defaultStack` alignment.
- [ ] **Automated Dark-Mode Visual Regression**: Extend 6+1 full-node audits and side-by-side repair natively to dual light/dark themes.
- [ ] **One-Click Beta Feedback Bundling**: Automatically collect repro URLs, side-by-side diffs, and `qa-report.json` for effortless bug reports.

---

## 🔭 Later

- [ ] **Cross-Team Design Asset Marketplace**: Share and subscribe to official Blocks / Templates / Rules across multiple product lines.
- [ ] **Visual Point-and-Tweak Workbench**: Lightweight browser studio where non-engineers click a section, describe a tweak in plain language, and compare instantly.
- [ ] **CI/CD Production Visual Regression Gates**: Wire `verify-render.js --batch` into GitHub Actions / GitLab CI to block off-brand PRs automatically.
