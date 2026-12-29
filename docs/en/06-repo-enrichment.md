# 06. Frontend Repo & Official Storybook Enrichment + Bidirectional Sync

> Connect directly to existing frontend repositories (local directories or zero-clone remote Gitee repositories via Gitee Remote MCP) and official live Storybook sites (`--storybook-url`). Using a **"Reference + Link + Controlled PR Handoff"** model instead of copying heavy host source trees into MDSS, this workflow extracts real component interfaces, official usage docs, design tokens, route graphs, and host engineering guidelines into MDSS product packs with end-to-end automatic stack inference and governed backporting.

---

## 1. Key Capabilities & Architecture

- **Multi-Level Read-Only Provider (`scripts/lib/repo-provider.js`)**:
  - **L1 (Zero-Clone Remote First)**: `GiteeMcpProvider` — connects to Gitee Remote MCP (`https://api.gitee.com/mcp`) `get_file_content` plus v5 `branches` SHA resolution (supports slash branch names like `refactor/repo-revamp`) and `git/trees` indexing, automatically falling back to MCP directory walking when v5 is unavailable or truncated.
  - **L3 (Local Fallback)**: `LocalRepoProvider` — zero-network, zero-auth local directory scanner with built-in noise directory exclusions (`node_modules`, `dist`, `build`, `.next`, `.nuxt`, `coverage`, `backstop_data`, etc.).
- **5-Dimension Fault-Tolerant Extractors (`scripts/lib/repo-extractors.js`)**:
  1. **Monorepo & Stack Detection**: Parses `workspaces`, `pnpm-workspace.yaml`, `packages/*`, and supports `--subpath` with root `package.json` dependency merging.
  2. **4-Layer Style Tokens + Geometry/Typography/Focus Extraction + Dark Capture**: Supports CSS / SCSS / Less / Stylus / `tailwind.config.*` / `themeConfig.*`, resolves `var(--*)` and RGB channel tokens across files, prioritizes component-level geometry (`Button/Input/Select.borderRadius` → `--radius-control`, `Card/Modal.borderRadiusLG` → `--radius-card`, `Tag/Badge.borderRadiusSM` → `--radius-chip`), control heights, typography (preventing `--text-caption > --text-label` inversion), `--border-hairline` (`colorBorderSecondary`), and fully tokenized Focus variables (`--focus-border-color`, `--focus-input-shadow`, `--focus-ring-width`, `--focus-ring-offset`), while aligning `--ring` and `inferred` dark primary colors when light `--primary` is upgraded by `official` sources.
  3. **Real Component Interfaces + Storybook Whitelist**: Extracts props/emits from `.d.ts`, React TSX/JSX, and Vue SFCs; excludes `*.stories.*` from component lists while tagging covered components with `hasStory: true` and ranking them first.
  4. **Multi-Mode Route Graph**: Supports Next.js Pages/App Router, Nuxt `pages/`, nested JS/TS route arrays, and JSX `<Route>`, filtering non-route algorithm files.
  5. **Host Engineering Hints**: Lightly extracts component/styling rules from `AGENTS.md`, `CLAUDE.md`, and `docs/design-system/*` (capped at `<= 2 KB`).
- **3-Layer Official Storybook Integration (`scripts/lib/storybook-provider.js`)**:
  - **L1 Full Catalog Fetch (Zero-Browser, Default)**: Normalizes `storybookUrl` and fetches `/index.json` (Storybook v7/v8) with `/stories.json` fallback via `proxy-utils.js` (supporting intranet proxies). Aggregates all stories by component `title` (splitting category, English/Chinese display names, `importPath`, `componentPath`, `iframeUrl`) and computes a deterministic SHA-256 `catalogHash`.
  - **L2 Repo Source Enrichment (Zero-Browser, Default)**: Uses category-balanced quotas (prioritizing `Common/`, `Project/`, and core `Atoms`) instead of alphabetical truncation to fetch `*.stories.tsx` and sibling `types.ts` files — extracting `parameters.docs.description.component`, story `args` snippets, and standalone TypeScript `Props` definitions (solving `propsCount: 0` on wrapped atom components). Gracefully degrades when a live Storybook story file does not exist on the target Git branch.
  - **L3 Headless Computed-Style & Focus Probe (Default On with `--storybook-url`; pass `--no-storybook-probe` to skip)**: Aimed at maximum UI fidelity, automatically visits `/iframe.html?id=<encodedId>&viewMode=story` for core atoms (`Button`, `Input`, `Select`, `Tag`, `Tabs`, `Switch`, `Card`), samples real `borderRadius`, `height`, `fontSize`, `fontWeight`, `borderColor`, `boxShadow`, and live `Input` `click()` focus states (`focusBorderColor`, `focusBoxShadow`, `focusOutline`), then normalizes them via `deriveTokensFromStorybookProbe()` into `official`-trust tokens (never overwriting `human` locks; gracefully degrades to `[]` if Playwright/Chromium is unavailable).
- **4-Tier Trust Authority & Dual-Fingerprint Sync (`scripts/lib/sync-repo-to-product.js`)**:
  - Repository tokens default to `official` trust (upgrading `inferred`/`measured`, **never overwriting `human` locks**) and emit `driftWarnings` when source tokens diverge from live measurements.
  - Persists `source/repo-profile.json`, `source/repo-components.json`, `source/repo-routes.json`, and `source/storybook-catalog.json`, registering `manifest.externalStorybookUrl` and `sources[]` (`type: "storybook", trustLevel: "official"`) **without touching existing `source/site-map.json` or hand-authored `components/README.md`**.
  - Built-in **`commitSha` + `catalogHash` dual-fingerprint fast-path** skips redundant fetches unless `--force` is specified, and automatically detects `promotedToOfficial` when locally incubated blocks appear in the official Storybook.
- **End-to-End Automatic Stack Alignment & Component Recall**: Automatically aligns `manifest.defaultStack`, writes `storybookEnrichment` into `generated/tokens-index.json`, and enables keyword-based Top-8 official component recall in `mdss-build.js` (keeping `--dense` strictly `<= 35` lines).

---

## 2. Gitee Remote Access Setup (Zero Token Leak Guardrail)

Copy the example env file and add a read-only access token (`.env.local` is ignored by `.gitignore`):

```bash
cp MDSS/.env.example MDSS/.env.local
# Set GITEE_ACCESS_TOKEN=<your-token> inside MDSS/.env.local
```

> Token resolution order: programmatic API `opts.token` → environment variable `GITEE_ACCESS_TOKEN` → `MDSS/.env.local` (by design, the CLI does not accept `--token` to prevent credential leakage into shell history or process lists). Tokens remain in memory only and are strictly redacted/checked before writing any artifact or log.

---

## 3. CLI & MCP Reference

### 3.1 Combined Repo + Official Storybook Sync (`scan-repo.js`)

```bash
# 1. Remote deep scan + official Storybook catalog, source enrichment & L3 real style/focus probe (default)
node scripts/scan-repo.js \
  --repo https://gitee.com/oschina/gitee-ent-web.git \
  --ref refactor/repo-revamp \
  --subpath packages/gitee-community-web \
  --storybook-url https://storybook.runjs.cn/ \
  --deep --sync-product my-product

# 2. Skip L3 headless browser probe in offline or fast-check environments
node scripts/scan-repo.js \
  --repo https://gitee.com/oschina/gitee-ent-web.git \
  --ref refactor/repo-revamp \
  --subpath packages/gitee-community-web \
  --storybook-url https://storybook.runjs.cn/ \
  --no-storybook-probe --deep --sync-product my-product

# 3. Sandbox verification (isolated from official products/) with --force
node scripts/scan-repo.js \
  --repo /path/to/local-frontend-repo \
  --storybook-url https://storybook.example.com/ \
  --deep --sync-product demo-app \
  --products-root /tmp/mdss-sandbox-products --force
```

### 3.2 Tri-Source Onboarding: Live URL + Repo + Storybook (`onboard-product.js`)

```bash
node scripts/onboard-product.js \
  --id my-product --name "My Product" \
  --url "https://example.com" \
  --repo "https://gitee.com/org/web.git" \
  --repo-ref "main" \
  --repo-subpath "packages/web" \
  --storybook-url "https://storybook.example.com/"
```

> **Fail-Fast Source Guard**: If any user-specified source (`--url`, `--repo`, or `--storybook-url`) fails (HTTP 404/403, login wall, missing token, invalid ref, or unreachable), `onboard-product.js` and `scan-repo.js` abort immediately with exit code `2` without leaving a half-baked product pack, printing `[STOP_AND_ASK_USER]` so the agent asks the user before proceeding. Pass `--allow-partial-sources` only after the user explicitly confirms skipping the failed source.

### 3.3 Downstream Recall, Verification & Controlled Export

```bash
node scripts/mdss-build.js "Repository filter bar and settings sidebar" --product my-product --dense
node scripts/verify-page.js output/my-product/roles/page.tsx --product my-product --strict
node scripts/preview-page.js output/my-product/roles/page.tsx --product my-product --build --verify-states

# Controlled PR handoff export (TSX + CSF3 Story + token-diff.md + PR-HANDOFF.md)
node scripts/export-to-host.js output/my-product/roles/RoleFilterBar.tsx \
  --product my-product --tier common
```

### 3.4 MCP Tool (`mdss_scan_repo`)

`scripts/mcp-server.js` retains all 5 standard tools; `mdss_scan_repo` supports:

| Parameter | Type | Description |
|---|---|---|
| `repo` / `repoPath` | `string` | Local path or Gitee URL (`repoPath` kept for backward compatibility) |
| `ref` | `string` | Optional remote branch, tag, or commit |
| `subpath` | `string` | Optional Monorepo subpackage path |
| `storybookUrl` | `string` | Optional official Storybook URL (enables L1 + L2 + L3 enrichment by default) |
| `storybookProbe` | `boolean` | Headless L3 computed-style & focus probe (defaults to `true` when `storybookUrl` is set; pass `false` to skip) |
| `deep` | `boolean` | Enable 5-dimension deep extraction |
| `syncProduct` | `string` | Optional product pack ID to sync & recompile |
| `productsRoot` | `string` | Optional custom products root directory (e.g. sandbox) |
| `force` | `boolean` | Bypass `commitSha` + `catalogHash` dual-fingerprint skip cache |
| `emitPack` | `boolean` | Emit `.design-pack/` in a local repository |

---

## 4. Bidirectional Sync & Three-Layer Handoff Governance

MDSS and the host frontend repository remain **physically decoupled and zero-invasion**. Asset flow follows one governance rule: **"Direction A: Upstream Read-Only Incremental Pull (Official → MDSS) + Direction B: Three-Layer Governed Controlled Export via Host PR (MDSS → Official) + Post-Merge Reconciliation"** — MDSS never silently pushes to host main branches.

### 4.1 End-to-End Bidirectional Architecture

```mermaid
flowchart LR
  subgraph Official["Official Source of Truth (Host Git Repo + CI Storybook)"]
    Git["Host Frontend Repo\ncommon/components + types.ts + *.stories.tsx + styles/"]
    SB["Official Live Storybook\n/index.json + /iframe.html"]
    Git -->|"CI Build & Deploy"| SB
  end

  subgraph MDSS["MDSS Design Intelligence Hub (products/<id>/)"]
    Pull["1. Incremental Pull\nstorybook-provider.js + repo-extractors.js\ncommitSha + catalogHash dual fingerprint"]
    Catalog["Product Pack Official Registry\nsource/storybook-catalog.json\nsource/repo-components.json\nmanifest.externalStorybookUrl"]
    Build["2. Smart Recall & Page Generation\nmdss-build.js reuses official components\nIncubate missing blocks in MDSS"]
    Export["3. Controlled Handoff Export\nexport-to-host.js generates 4 artifacts\nTSX + CSF3 Story + token-diff + PR-HANDOFF"]
    Pull --> Catalog --> Build --> Export
  end

  Git -->|"Read-only *.stories.tsx & types.ts"| Pull
  SB -->|"/index.json catalog & opt-in probe"| Pull
  Export -->|"Standard Host PR Review"| Git
```

### 4.2 Direction A: Official Source → MDSS (Automated, Idempotent Pull)

Re-run `scan-repo.js --deep --storybook-url <url> --sync-product <id>` whenever the host repo or CI Storybook updates:
1. **Dual-Fingerprint Fast-Path Skip**: Compares remote `commitSha` and Storybook `catalogHash` before fetching trees or files; unchanged pairs return `skipped: true` immediately (pass `--force` to override).
2. **Isolated Directory Persistence**: Only refreshes `source/repo-*.json`, `source/storybook-catalog.json`, and `manifest.json` pointers — never touches hand-authored `components/`, `blocks/`, `templates/`, `rules.md`, or `source/site-map.json`.
3. **4-Tier Trust & Drift Guard**: Merges tokens at `official` trust (never overwriting `human` locks) and logs color divergences in `source/repo-profile.json#driftWarnings`.
4. **Automatic Promotion Reconciliation (`promotedToOfficial`)**: Detects locally incubated `blocks/*.tsx` components that have now been published to the official Storybook and records them in `repo-profile.json#promotedToOfficial`.

### 4.3 Direction B: MDSS → Official Source (Three-Layer Decision Governance)

Who decides what flows back into the official component library? MDSS enforces **three-layer decision separation + Rule of Three**:

```mermaid
flowchart TD
  S1["MDSS Page or Block Iteration Complete"] --> Check{"AI Detects 3 Candidate Signals\n1. Missing Official Component  2. Reused >= 2 Pages  3. Human Token Drift"}
  Check -->|"No Signal"| KeepLocal["Stay in output/<id>/<slug>/\nZero noise to official library"]
  Check -->|"Signal Detected"| Propose["Layer 1: AI Discovery & Proposal\nEmit candidate list — never auto-push"]
  Propose --> Human1{"Layer 2: Requester Confirmation\nDesigner / PM / Dev confirms promotion?"}
  Human1 -->|"Experimental Draft"| KeepLocal
  Human1 -->|"Confirmed"| RunExport["Run export-to-host.js\nGenerate 4-piece PR Handoff Bundle\nTSX + CSF3 Story + token-diff.md + PR-HANDOFF.md"]
  RunExport --> Route{"Layer 3: Route by Asset Tier to Host CODEOWNERS"}
  Route -->|"Token / Atoms (--tier atom)"| OwnerDS["PR to styles/ or common/components/atoms/\nDesign System Owner + Designer"]
  Route -->|"Shared Component (--tier common, Rule of Three)"| OwnerFE["PR to common/components/\nFrontend Shared CODEOWNERS"]
  Route -->|"Domain Block / Page (--tier module|page)"| OwnerBiz["PR to modules/<domain>/ or pages/\nDomain Tech Lead"]
  OwnerDS --> Gate{"Host CI + Code Review\nESLint / TypeScript / Storybook Build"}
  OwnerFE --> Gate
  OwnerBiz --> Gate
  Gate -->|"Rejected or Scoped Down"| KeepBiz["Revise or keep in domain modules/"]
  Gate -->|"Merged to Main"| CI["CI Rebuilds Official Storybook"]
  CI --> PullBack["Next MDSS Incremental Pull\nMarks promotedToOfficial & clears driftWarnings"]
```

- **Layer 1 (AI Discovery & Proposal)**: Detects missing official components, cross-page reuse candidates (`>= 2` pages), or `human` token drift — proposes only, never auto-commits to host repositories.
- **Layer 2 (Requester Confirmation)**: The designer, PM, or engineer confirms the asset is production-worthy rather than an exploratory draft, then runs `scripts/export-to-host.js` (which checks official Storybook overlap warnings and emits `<Name>.tsx`, CSF3 `<Name>.stories.tsx`, `token-diff.md`, and `PR-HANDOFF.md`).
- **Layer 3 (Host `CODEOWNERS` Final Decision)**: Standard host PR review enforces the **Rule of Three** (keep one-off blocks in `modules/`; promote to `common/components/` once validated across 2–3 scenarios) and host CI gates. After merge and CI Storybook deployment, run the reconciliation `scan-repo.js` command in `PR-HANDOFF.md` to close the loop.

### 4.4 Fully Tokenized Focus Engine, Component Reuse & Direct-PR Safety Guardrails

- **Zero Hardcoded Focus Styles**: Product packs expose `--focus-border-color`, `--focus-input-shadow`, `--focus-ring-width`, and `--focus-ring-offset` calibrated from repo sources, Storybook L3, and live probes. `components/focus-ring.ts` and scaffolded shells consume these variables exclusively so soft-glow, bold-ring, and border-only styles adapt automatically.
- **Reuse Product Pack Components First**: Generated pages should import `products/<id>/components/` primitives (`ProductButton`, `ProductTextInput`, `ProductSelect`, `ProductCard`, etc.) rather than writing raw HTML controls that bypass tokens.
- **Direct Host PR Guardrails**: If the requester explicitly authorizes opening a PR directly against the host repository, always branch off the target ref (never push to main), ask for explicit confirmation of target repo/branch/files before pushing, and mark the PR as **Draft** whenever host `lint` / `type-check` / `build-storybook` cannot be verified locally.
