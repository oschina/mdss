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
- [x] **Smart Chart-Library Detection & Reuse (No Hand-Rolled SVG Charts)**: 3-tier chart strategy — Brownfield repos auto-detect and reuse host chart libraries via `scan-repo.js` & `preview-page.js --repo` (supporting monorepos and `exports` subpaths); URL onboarding detects source chart libraries, remote script URLs, and fixed color palettes for direct reuse; fallback defaults to a lightweight `echarts/core` wrapper (`<ProductChart />`) with automatic Color Tokens, dark-mode reactivity, 200ms capture-safe rendering, and `verify-page.js` palette enforcement.
- [x] **Full-Pipeline Remote Asset Reuse (Fonts / Icon Fonts / Visual Media / Domain Libraries)**: Added Playwright passive network sniffing (bypassing cross-origin CSS & SVG Sprite CORS limits); fixed Webfonts subset truncation, CJK font matching, multi-weight collisions, Next.js hash normalization, and `html` stack `fonts.css` closure; protected Icon Fonts (Iconfont / FontAwesome / Material Symbols / RemixIcon) from text-font overrides; cataloged CSS backgrounds, hero media, light/dark logos & favicons into `source/media.json` with hotlink reachability & broken-image checks; expanded vertical domain library detection (syntax highlighters, math/diagrams, motion/3D, maps, rich text, grids/calendars) and `scan-repo.js` host scanning.
- [ ] **Direct Figma Sync Enhancement**: Merge Figma Variables & component specs with live URL measurements via 4-tier authority without overwriting human-locked decisions.
- [ ] **Direct Frontend Repo Sync Enhancement**: Connect directly to existing frontend repositories to extract real component APIs, design tokens, and routing structures back into the product pack.
- [ ] **Automated Dark-Mode Visual Regression**: Extend 6+1 full-node audits and side-by-side repair natively to dual light/dark themes.
- [ ] **One-Click Beta Feedback Bundling**: Automatically collect repro URLs, side-by-side diffs, and `qa-report.json` for effortless bug reports.

---

## 🔭 Later

- [ ] **Cross-Team Design Asset Marketplace**: Share and subscribe to official Blocks / Templates / Rules across multiple product lines.
- [ ] **Visual Point-and-Tweak Workbench**: Lightweight browser studio where non-engineers click a section, describe a tweak in plain language, and compare instantly.
- [ ] **CI/CD Production Visual Regression Gates**: Wire `verify-render.js --batch` into GitHub Actions / GitLab CI to block off-brand PRs automatically.
