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
- [x] **Smart Chart-Library Detection & Reuse (No Hand-Rolled SVG Charts)**: Auto-detects host repo (`scan-repo.js` + `preview-page.js --repo`) and live-site chart libraries, remote script URLs, and fixed color palettes for direct reuse; defaults to a lightweight `echarts/core` wrapper (`<ProductChart />`) with automatic Color Tokens and `verify-page.js` palette gates, slashing chart generation tokens and time.
- [x] **Full-Pipeline Remote Asset Reuse (Fonts / Icon Fonts / Visual Media / Domain Libraries)**: Added Playwright passive network sniffing, Webfonts pipeline fixes (CJK open-source fonts, Next.js hash normalization, subset preservation, `html` stack `fonts.css`), Icon Font protection & cross-origin SVG Sprite fetching, `source/media.json` with hotlink checks, plus vertical domain library & `scan-repo.js` detection.
- [ ] **Direct Figma Sync Enhancement**: Automatically merge Figma specs with live URL measurements under 4-tier authority without overwriting human locks.
- [ ] **Direct Frontend Repo Sync Enhancement**: Connect directly to existing frontend repositories to scan real components, design tokens, and routes, syncing them back into the product pack.
- [ ] **Automated Dark-Mode Visual Regression**: Extend 6+1 full-node audit and side-by-side diffs natively to `dark` themes.
- [ ] **One-Click Beta Feedback Bundling**: Automatically package repro URLs, side-by-side diffs, and `qa-report.json`.

---

## 🔭 Later

1. **Cross-Team Design Asset Marketplace**: Share and subscribe to official Blocks / Templates / Rules across multiple product lines.
2. **Visual Point-and-Tweak Workbench**: Lightweight browser studio for non-engineers to click sections, tweak via natural language, and compare side by side.
3. **CI/CD Production Visual Regression Gates**: Integrate into GitHub Actions / GitLab CI to automatically block off-brand UI changes on every PR.
