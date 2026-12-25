# 03. Product Roadmap

> A transparent view of what is available in Beta now, what we are building next, and our long-term roadmap. Full checklist is synced in [`ROADMAP.en.md`](../../ROADMAP.en.md).

---

## ✅ Available Now (Beta)

- **Zero-CLI Auto Initialization**: `scripts/doctor.js --fix` checks Node / Chrome / dependencies and repairs them silently so non-engineers start with one sentence.
- **4-Layer Reusable Asset System**: `Tokens → Components → Blocks → Pages`, compressing 435 KB specs to ~1.6 KB on demand and reusing AppShells & blocks via direct `import`.
- **Proactive Agent Guidance**: Vague prompts trigger a 3-step wizard, and deliveries proactively suggest 5 next-step actions (including one-click transpile to other stacks) without asking non-engineers about frameworks.
- **High-Fidelity Live Browser Capture**: 7D Tokens, deduplicated inline SVG sprites, double-layer surface frames, real Hover & Click interaction feedback (including `--surface-hover`), 2D footer grids, and automatic source-locale matching.
- **Incremental Sidebar Shell & Strict QA Gates**: Sidebar `ProductAppShell` supports `extraNavItems` / `extraNavGroups` mounting; `verify-page.js` enforces sidebar reuse, `output/` scaffold hygiene, and sidecar CSS guardrails.
- **Controllable Components & Zero-Dep Motion**: `@radix-ui/react-select` custom menus, layered Focus contract, `AnimatedPresenceSurface` / `SharedViewportMorph` transitions, and full Storybook state matrix.
- **6+1 Visual Audit & Batch Speedup**: 6D 1:1 node audit + 3×3 foreground heatmap + side-by-side Auto-Repair Loop, `--all-states` single-instance batching, and `--build --verify-states` preview self-checks.

---

## 🚧 Next

- [x] **Authenticated Console Capture**: Supports `--cdp-url`, `--storage-state`, and `--interactive-login` to onboard login-gated internal consoles and SaaS dashboards, with built-in PII & secret redaction before saving artifacts.
- [x] **Multi-Stack Output Adapters (`--stack`)**: Keep `react-tailwind` as the single canonical source of truth while outputting **React + Tailwind**, **Next.js**, **Vanilla HTML5/CSS**, **Vue 3 + Tailwind**, **Vue 3 + Element Plus**, **Vue 3 + Ant Design Vue (v4)**, and **React + Ant Design (v5)** with compiled theme bridges across the entire pipeline.
- [x] **Update Notification & Safe Self-Updater (`update.js`)**: Zero-blocking 24h cached Git-tag version check (following GitHub/Gitee `origin`) with gentle Agent reminders, paired with `scripts/update.js` fast-forward upgrades that preserve custom `products/` & `output/` and auto-sync dependencies.
- [x] **Smart Source & Host Asset Detection & Reuse (No Reinventing the Wheel)**: Powered by Playwright passive network sniffing, unifying detection and reuse for chart libraries, Webfonts, Icon Fonts, visual media, and domain libraries (syntax highlighters, math, maps, motion, etc.) — Brownfield repos reuse host dependencies (`scan-repo.js` + `preview-page.js --repo`), live sites preserve remote scripts, fonts, icons & fixed palettes, fallback defaults to lightweight `echarts/core` (`<ProductChart />`), with built-in palette gates and hotlink/broken-image checks.
- [ ] **Direct Figma Sync Enhancement**: Automatically merge Figma specs with live URL measurements under 4-tier authority without overwriting human locks.
- [x] **Direct Frontend Repo Sync Enhancement**: Supports local paths and zero-clone Gitee Remote MCP / v5 tree indexing (with automatic MCP fallback, slash branches, and Monorepo `--subpath`), 5-dimension extraction (stack, 4-tier tokens with cross-file `var(--*)` / RGB resolution & `darkTokens`, real component interfaces with Storybook whitelisting, multi-mode routes, and host doc hints), isolated `source/repo-*.json` persistence, `official` 4-tier merging (protecting `human` locks + `driftWarnings`), `commitSha` incremental fast-skip, and end-to-end `manifest.defaultStack` alignment (see [`docs/en/06-repo-enrichment.md`](./06-repo-enrichment.md)).
- [ ] **Automated Dark-Mode Visual Regression**: Extend 6+1 full-node audit and side-by-side diffs natively to `dark` themes.
- [ ] **One-Click Beta Feedback Bundling**: Automatically package repro URLs, side-by-side diffs, and `qa-report.json`.

---

## 🔭 Later

1. **Cross-Team Design Asset Marketplace**: Share and subscribe to official Blocks / Templates / Rules across multiple product lines.
2. **Visual Point-and-Tweak Workbench**: Lightweight browser studio for non-engineers to click sections, tweak via natural language, and compare side by side.
3. **CI/CD Production Visual Regression Gates**: Integrate into GitHub Actions / GitLab CI to automatically block off-brand UI changes on every PR.
