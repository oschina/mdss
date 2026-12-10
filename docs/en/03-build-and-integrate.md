# 03. Product Roadmap

> A transparent view of what is available in Beta now, what we are building next, and our long-term roadmap. Full checklist is synced in [`ROADMAP.en.md`](../../ROADMAP.en.md).

---

## ✅ Available Now (Beta)

- **Zero-CLI Auto Initialization**: `scripts/doctor.js --fix` checks Node / Chrome / dependencies and repairs them silently so non-engineers start with one sentence.
- **4-Layer Reusable Asset System**: `Tokens → Components → Blocks → Pages`, compressing 435 KB specs to ~1.6 KB on demand and reusing AppShells & blocks via direct `import`.
- **Proactive Agent Guidance**: Vague prompts trigger a 3-step wizard, and deliveries proactively suggest next-step refinements.
- **High-Fidelity Live Browser Capture**: 7D Tokens, deduplicated inline SVG sprites, double-layer surface frames, real Hover & Click interaction feedback (including `--surface-hover`), 2D footer grids, and automatic source-locale matching.
- **Authenticated Console Capture**: Supports `--cdp-url`, `--storage-state`, and `--interactive-login` to onboard login-gated internal consoles and SaaS dashboards, with built-in PII & secret redaction before saving artifacts.
- **Incremental Sidebar Shell & Strict QA Gates**: Sidebar `ProductAppShell` supports `extraNavItems` / `extraNavGroups` mounting; `verify-page.js` enforces sidebar reuse, `output/` scaffold hygiene, and sidecar CSS guardrails.
- **Controllable Components & Zero-Dep Motion**: `@radix-ui/react-select` custom menus, layered Focus contract, `AnimatedPresenceSurface` / `SharedViewportMorph` transitions, and full Storybook state matrix.
- **6+1 Visual Audit & Batch Speedup**: 6D 1:1 node audit + 3×3 foreground heatmap + side-by-side Auto-Repair Loop, `--all-states` single-instance batching, and `--build --verify-states` preview self-checks.

---

## 🚧 Next

1. **Multi-Stack Output Adapters (`--stack`)**: Keep one canonical reference stack while outputting **Vue 3 + Tailwind / Element Plus**, **React + Ant Design**, **Next.js**, and **Vanilla HTML/CSS**.
2. **Direct Figma Sync Enhancement**: Automatically merge Figma specs with live URL measurements under 4-tier authority without overwriting human locks.
3. **Direct Frontend Repo Sync Enhancement**: Connect directly to existing frontend repositories to scan real components, design tokens, and routes, syncing them back into the product pack.
4. **Automated Dark-Mode Visual Regression**: Extend 6+1 full-node audit and side-by-side diffs natively to `dark` themes.
5. **One-Click Beta Feedback Bundling**: Automatically package repro URLs, side-by-side diffs, and `qa-report.json`.

---

## 🔭 Later

1. **Cross-Team Design Asset Marketplace**: Share and subscribe to official Blocks / Templates / Rules across multiple product lines.
2. **Visual Point-and-Tweak Workbench**: Lightweight browser studio for non-engineers to click sections, tweak via natural language, and compare side by side.
3. **CI/CD Production Visual Regression Gates**: Integrate into GitHub Actions / GitLab CI to automatically block off-brand UI changes on every PR.
