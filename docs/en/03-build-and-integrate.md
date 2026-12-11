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
- [ ] **Direct Figma Sync Enhancement**: Automatically merge Figma specs with live URL measurements under 4-tier authority without overwriting human locks.
- [ ] **Direct Frontend Repo Sync Enhancement**: Connect directly to existing frontend repositories to scan real components, design tokens, and routes, syncing them back into the product pack.
- [ ] **Automated Dark-Mode Visual Regression**: Extend 6+1 full-node audit and side-by-side diffs natively to `dark` themes.
- [ ] **One-Click Beta Feedback Bundling**: Automatically package repro URLs, side-by-side diffs, and `qa-report.json`.

---

## 🛠️ Multi-Stack Output Adapters (`--stack`) Guide

### 1. Natural-Language Workflow (Recommended)
- **Non-Engineers / Preview First**: Simply describe the page (e.g. *"Generate a Billing Management page using the `moark` pack"*). MDSS defaults silently to `react-tailwind` with a clickable preview. Once approved, say: *"Transpile this page to Vue 3 + Element Plus / Vue 3 + Ant Design Vue / React + Ant Design / Next.js / Vanilla HTML with theme config."* Transpiled files are isolated under `output/<product>/<slug>/<stack>/` without overwriting the original preview.
- **Engineers**: Mention your stack explicitly (e.g. *"Build a Settlement page in React + Ant Design"*) or pass your repo path (e.g. `../admin-web`) so MDSS auto-detects the stack via `scan-repo.js`. If only a framework is mentioned (*"in React"* or *"in Vue"*), the Agent asks at most 1 concise numbered question (including Ant Design, Element Plus, Tailwind, and Next.js).

### 2. Seven Standard Stacks & Theme Bridge Integration
| Stack ID | Aliases | Default Entry | Theme Bridges (`products/<id>/generated/adapters/`) | 3-Step Host Integration |
| :--- | :--- | :--- | :--- | :--- |
| `react-tailwind` | `react`, `tailwind`, `shadcn` | `page.tsx` | `generated/semantic.css` | Import `semantic.css` → copy page → reuse `ProductAppShell` |
| `nextjs` | `next`, `next.js` | `page.tsx` | `generated/semantic.css` | Import `semantic.css` in `app/globals.css` → place in `app/.../page.tsx` → lift shell to `layout.tsx` |
| `html` | `vanilla`, `static` | `index.html` | `vanilla-tokens.css` + `shell-config.json` | Keep `index.html` & `vanilla-tokens.css` side by side → open directly or deploy statically |
| `vue-tailwind` | `vue`, `vue3`, `vue-tw` | `Page.vue` | `semantic.css` + `shell-config.json` | Import `semantic.css` in `main.ts` → copy `Page.vue` → wire route |
| `vue-element-plus` | `element`, `element-plus`, `ep` | `Page.vue` | `element-plus.css` + `shell-config.json` | Import `element-plus.css` **after** `element-plus/dist/index.css` → copy `Page.vue` → wire route |
| `vue-antd` | `antdv`, `ant-design-vue`, `antd-vue` | `Page.vue` | `antd-theme.json` + `shell-config.json` | Wrap root with `<a-config-provider :theme="antdTheme.light">` → copy `Page.vue` → wire route |
| `react-antd` | `antd`, `ant-design` | `Page.tsx` | `antd-theme.json` + `shell-config.json` | Wrap root with `<ConfigProvider theme={antdTheme.light}>` → copy `Page.tsx` → wire route |

### 3. CLI Cheat Sheet
```bash
# Compile stack-specific theme bridges & shell-config.json on demand
node scripts/compile-pack.js --product moark --stack vue-element-plus
node scripts/compile-pack.js --product moark --stack all

# Auto-scan a host frontend repo and infer its recommended --stack
node scripts/scan-repo.js --repo ../my-admin-web

# Retrieve stack-aware context & adapter card (supports --stack or --repo auto-inference)
node scripts/mdss-build.js "Billing Details" --product moark --stack react-antd --dense

# Multi-stack strict static QA (auto-detects .tsx / .vue / .html; allows --el-* / --ant-*)
node scripts/verify-page.js output/moark/billing/Page.vue --product moark --stack vue-element-plus --strict

# Preview & Playwright dual-viewport QA (full for react-tailwind / nextjs / html; graceful source handoff for vue/antd)
node scripts/preview-page.js output/moark/billing/index.html --product moark --stack html --build --verify-states

# Inject stack-aware Agent rules into a host repo
node scripts/init-agent.js --target ../my-admin-web --product moark --stack react-antd
```

> **Single Source of Truth**: Official product packs (`products/<id>/`) remain canonical `react-tailwind` assets. `evolve-pack.js` blocks `.vue` / `.html` promotions so the official library stays maintainable with zero heavy dependency bloat.

---

## 🔭 Later

1. **Cross-Team Design Asset Marketplace**: Share and subscribe to official Blocks / Templates / Rules across multiple product lines.
2. **Visual Point-and-Tweak Workbench**: Lightweight browser studio for non-engineers to click sections, tweak via natural language, and compare side by side.
3. **CI/CD Production Visual Regression Gates**: Integrate into GitHub Actions / GitLab CI to automatically block off-brand UI changes on every PR.
