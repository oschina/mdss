<p align="center">
  <img src="./assets/brand/mdss-banner.svg" alt="MDSS — Stop prompting pixels. Ship on-brand UI with AI." width="100%" />
</p>

<p align="center">
  <strong>Stop prompting pixels. Ship on-brand UI with AI.</strong><br />
  Product Design System Engine for AI Agents · Zero-CLI One-Line Quickstart · 4-Layer Block Reuse
</p>

<p align="center">
  <a href="./README.md">简体中文</a> | <strong>English</strong>
</p>

<p align="center">
  <a href="./VERSION">🏷️ v0.5.1</a> ·
  <a href="https://oschina.github.io/mdss/?lang=en">🌐 Interactive Docs & Website</a> ·
  <a href="https://github.com/oschina/mdss">🐙 GitHub</a> ·
  <a href="https://gitee.com/oschina/mdss">🇨🇳 Gitee Mirror</a> ·
  <a href="./ROADMAP.en.md">🗺️ Roadmap</a>
</p>

---

## What is MDSS?

**MDSS is a product design system engine built for AI Agents** — it captures your product's visual language, reusable UI blocks, and automated QA standards into a structured product pack with a self-healing visual loop, making it effortless for **designers, product managers, operations, and engineers** alike to ship 100% on-brand pages with any AI Agent (Codex / Claude Code / Cursor).

> In plain English: **Traditional design systems are reference manuals for humans. MDSS is an executable "design brain + visual QA inspector" for AI Agents.**

### Why MDSS? (4 Real-World Production Bottlenecks Solved)

- **Flashy single-page demos are easy; pixel-level consistency across dozens of real product pages breaks down**: Unconstrained AI output turns high generation speed into a massive QA & bug-fixing pit → **4-layer block reuse + 6D automated visual QA loop**.
- **Most products only have a live website — no complete design library for AI to follow**: Building a design system from scratch takes months → **Drop one URL to reverse-engineer an executable product pack in a live browser**.
- **Even with Figma & UI kits, PM, Design, and Engineering stay siloed**: PM mocks up a prototype → UI redraws it → Engineers recode it from scratch → **Zero-CLI natural language workflow on one shared, production-ready asset pack**.
- **AI has "goldfish memory" — every fix is a one-off cost with zero compounding**: Starting a new chat repeats old mistakes, while stuffing full specs burns tokens → **Deterministic 20-line context injection (>95% smaller) + persistent rule evolution**.

---

## 30-Second Zero-CLI Quickstart (No Coding Required)

No terminal commands, no product IDs, no wall-of-text prompts. Open **Codex / Claude Code / Cursor** and paste a single sentence:

| Scenario | Copy & Send to Your Agent |
| :--- | :--- |
| **First-Time Tryout (All-in-One)** | `Clone https://github.com/oschina/mdss.git locally and initialize the environment, then use MDSS to onboard https://example.com and generate a "Service Status Monitor" page with a clickable preview.` |
| **0 to 1 (Repo Already Cloned)** | `Reference https://example.com, onboard the product pack and generate a "Service Status Monitor" page.` |
| **URL Onboarding Only** | `Create a product design pack from https://example.com.` |
| **Generate New Page from Pack** | `Using the <product-id> pack, generate a "Billing & Invoices" page.` |
| **Target Stack / One-Click Transpile** | `Using the moark pack, generate a "Billing Details" page in Vue 3 + Element Plus (or React + Ant Design / Next.js / Vanilla HTML)` — or after previewing, say: `Transpile this page to React + Ant Design with theme config.` |
| **Not Sure Where to Start?** | Simply say: `I want to try MDSS`, and the Agent will launch a 3-step interactive guide. |
| **Safe Upgrade MDSS** | Simply say: `Update MDSS to the latest version` (preserves your custom product packs & generated pages, auto-syncs dependencies). |

> **Mirror Tip**: Users in China mainland can replace the clone URL with the high-speed Gitee mirror `https://gitee.com/oschina/mdss.git`.  
> **Recommended Models**: Because MDSS relies on multi-step tool calls and visual inspection of side-by-side diff screenshots, pair Codex / Claude Code / Cursor with a **frontier multimodal Coding model** (e.g., Claude / GPT / Gemini flagship models).

---

## 5 Core Capabilities

1. **One-URL Onboarding**: No Figma file or spec doc required upfront. MDSS measures real colors, typography, spacing, SVG icons, double-layer frames, real Hover & Click interaction feedback, and motion directly in a live browser.
2. **4-Layer Asset Architecture, Multi-Page Consistency**: Structured as **`Tokens → Components → Blocks → Pages`**. Every new page automatically reuses the same AppShell, custom interactive controls, and source locale — never looking like a different product per page.
3. **Onboard Once, Save More Every Time (Proven Token & Time Savings)**:
   - **On-Demand Context Compression (>95%)**: ~**435 KB (~124K Tokens)** of full specifications are deterministically indexed down to **20 focused lines (~1.6 KB / ~480 Tokens)** per page generation;
   - **Direct Block `import` Reuse**: A single multi-column `ProductAppShell` block is ~**69 KB (~2,000 lines)**. Subsequent pages reuse it with one `import` instead of regenerating from scratch, cutting massive output tokens and rework.
4. **Automated Visual Loop, Zero Manual Pixel-Polishing**: Built-in static rules + 6-dimension full-node audit + 3×3 foreground diff heatmap + side-by-side Auto-Repair Loop fix missing elements, color drift, typography, clipping, and motion before delivery.

   <p align="center">
     <img src="./docs/assets/side-by-side-appshell.jpg" alt="MDSS Real Side-by-Side Visual Audit (Source / Local / Pixel Diff)" width="92%" />
     <br />
     <sub>▲ Real side-by-side visual audit output: Source (top), MDSS local render (middle), and pixel-level diff highlight (bottom) driving automated self-repair</sub>
   </p>
5. **Platform-Free & Continuously Evolving**: Plain local files compatible with any Coding Agent. Every correction becomes a permanent product rule, approved pages promote into official templates in one sentence, and 100% of assets stay in your repo.

---

## Why MDSS? (Comparison)

| Alternative | Positioning / Common Pain Points | **MDSS Advantage** |
| :--- | :--- | :--- |
| **Bare AI Agent** | Guessing pixels via long prompts; inconsistent style and generic AI look; redrawing navbars & components every page burns tokens | **Measured Truth + 4-Layer Block Reuse**: ~1.6 KB on-demand context & direct Block imports — faster, cheaper, and more consistent over time |
| **Open Design** | Open-source local multi-media AI canvas (web/slides/images) focused on preset big-tech style packs for creative prototyping | **Faithful to Your Own Product DNA**: Never slaps on generic skins; extracts 4-layer assets from your live URL with 6D visual regression |
| **Traditional UI Kits / Figma** | Specs written for humans; AI cannot reliably read or enforce them, still requiring heavy manual coding and QA | **Executable Design for AI**: Non-engineers generate clickable previews and production-ready code with zero CLI |
| **Hosted Prototype Tools (v0 / Bolt / Google Stitch)** | Generic templates that miss product details; even partially open-source tools tie you to hosted accounts & cloud APIs | **100% Local & Open Assets**: Zero platform or API lock-in, works with any Agent, all code and design assets stay private to your team |

---

## Multi-Stack Output Adapters (`--stack`) Quick Reference

MDSS keeps **`react-tailwind` as the single canonical source of truth** while outputting 7 mainstream frontend stacks on demand (registered in `core/adapters/registry.json`):

| Stack ID | Target Stack | Compiled Theme Bridge Artifacts | Preview & QA Support |
| :--- | :--- | :--- | :--- |
| `react-tailwind` | React 18 + Tailwind (default) | `generated/semantic.css` | Full Vite preview + Playwright `--verify-states` |
| `nextjs` | Next.js App Router + Tailwind | `generated/semantic.css` | Full preview (virtual `next/link`, `next/image`, `next/navigation` aliases) + `--verify-states` |
| `html` | Vanilla HTML5 + Semantic CSS + ES6 | `adapters/vanilla-tokens.css` + `shell-config.json` | Built-in static HTTP preview + `--verify-states` |
| `vue-tailwind` | Vue 3 (`<script setup>`) + Tailwind | `semantic.css` + `adapters/shell-config.json` | Cached Vite runtime preview + Playwright `--verify-states` + static QA |
| `vue-element-plus` | Vue 3 (`<script setup>`) + Element Plus | `adapters/element-plus.css` (full semantic + component vars + tint/shade scales) + `shell-config.json` | Cached Vite runtime preview + Playwright `--verify-states` + static QA |
| `vue-antd` | Vue 3 (`<script setup>`) + Ant Design Vue v4 | `adapters/antd-theme.json` (16 component families + chart palette) + `shell-config.json` | Cached Vite runtime preview + Playwright `--verify-states` + static QA |
| `react-antd` | React 18 + Ant Design v5 | `adapters/antd-theme.json` (16 component families + chart palette) + `shell-config.json` | Cached Vite runtime preview + Playwright `--verify-states` + static QA |

```bash
# 1. Compile target-stack theme bridges on demand
node scripts/compile-pack.js --product moark --stack vue-element-plus
# 2. Retrieve stack-aware context & adapter card (or pass --repo ../your-web to auto-detect)
node scripts/mdss-build.js "Billing Details" --product moark --stack react-antd --dense
# 3. Run strict multi-stack static QA (accepts single file or page directory)
node scripts/verify-page.js output/moark/billing --product moark --stack vue-element-plus --strict
# 4. Build standalone preview & run Playwright dual-viewport QA for all 7 stacks (pass --no-install for offline graceful fallback)
node scripts/preview-page.js output/moark/billing/Page.vue --product moark --stack vue-element-plus --build --verify-states
```

> **UX Principle**: Non-engineers default silently to `react-tailwind` for instant clickable previews and can transpile to any stack in one sentence after approval (`output/<product>/<slug>/<stack>/`). Developers pointing to a local repo or Gitee URL get automatic stack inference and repo enrichment (`--ref` / `--subpath` / `--deep` / `--sync-product`). See [docs/en/06-repo-enrichment.md](./docs/en/06-repo-enrichment.md) and [docs/en/03-build-and-integrate.md](./docs/en/03-build-and-integrate.md) for full details.

---

## Roadmap Overview

- **✅ Available Now (Beta)**: One-URL onboarding, **direct frontend repo sync enhancement** (local directory & Gitee Remote MCP zero-clone access, 5-dimension extraction for stack/tokens/`darkTokens`/component APIs+Storybook/routes/doc hints, `official` token merge protecting `human` with `driftWarnings`, `commitSha` incremental skip & automatic full-pipeline `manifest.defaultStack` alignment — see [docs/06-repo-enrichment.md](./docs/06-repo-enrichment.md)), multi-stack output adapters (`--stack` for React+Tailwind / Next.js / Vanilla HTML / Vue 3+Tailwind / Vue 3+Element Plus / Vue 3+Ant Design Vue / React+Ant Design with theme bridge compilation & guided UX), authenticated console capture (`--cdp-url` / `--storage-state` / `--interactive-login` + automatic PII/secret redaction), smart source & host asset detection and reuse (Playwright passive network sniffing for charts, Webfonts, Icon Fonts, visual media & domain libraries, `--repo` host dependency mounting, lightweight `echarts/core` fallback, and palette/hotlink gates), 4-layer asset system (`Tokens → Components → Blocks → Pages`), incremental sidebar shell mounting (`extraNavItems` / `extraNavGroups`), 6D node audit + side-by-side auto-repair, double-frame / real Hover & Click interactions / zero-dep motion primitives, custom `@radix-ui/react-select` & layered focus contract, automatic source-locale matching, `--all-states` batch acceleration, `--verify-states` preview self-check, zero-CLI environment self-healing (`doctor.js --fix`), update notifications & safe self-updater (`update.js`).
- **🚧 Next**: Direct Figma sync enhancement, automated dark-mode visual regression, one-click beta feedback bundling.
- **🔭 Later**: Cross-team design asset marketplace, visual point-and-tweak browser workbench, CI/CD visual regression gates.

See the full roadmap in [ROADMAP.en.md](./ROADMAP.en.md), explore the interactive docs at [https://oschina.github.io/mdss/?lang=en](https://oschina.github.io/mdss/?lang=en), and view the [MIT License](./LICENSE).
