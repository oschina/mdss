# 06. Frontend Repo Enrichment & Bidirectional Sync

> Connect directly to existing frontend repositories (local directories or zero-clone remote Gitee repositories via Gitee Remote MCP) to extract real component interfaces, design tokens, route graphs, and host engineering guidelines, syncing them back into MDSS product packs with end-to-end automatic stack inference.

---

## 1. Key Capabilities & Architecture

- **Multi-Level Read-Only Provider (`scripts/lib/repo-provider.js`)**:
  - **L1 (Zero-Clone Remote First)**: `GiteeMcpProvider` — connects to Gitee Remote MCP (`https://api.gitee.com/mcp`) `get_file_content` plus v5 `branches` SHA resolution (supports slash branch names like `refactor/repo-revamp`) and `git/trees` indexing, automatically falling back to MCP directory walking when v5 is unavailable or truncated.
  - **L3 (Local Fallback)**: `LocalRepoProvider` — zero-network, zero-auth local directory scanner with built-in noise directory exclusions (`node_modules`, `dist`, `build`, `.next`, `.nuxt`, `coverage`, `backstop_data`, etc.).
- **5-Dimension Fault-Tolerant Extractors (`scripts/lib/repo-extractors.js`)**:
  1. **Monorepo & Stack Detection**: Parses `workspaces`, `pnpm-workspace.yaml`, `packages/*`, and supports `--subpath` with root `package.json` dependency merging.
  2. **4-Layer Style Tokens + Cross-File Resolution + Dark Capture**: Supports CSS / SCSS / Less / Stylus / `tailwind.config.*` / `themeConfig.*`, resolves `var(--*)` and RGB channel tokens (`140, 146, 164`) across files, captures `.dark` / `[data-theme="dark"]` / `dark.scss` overrides into `darkTokens`, and normalizes into MDSS HSL slots.
  3. **Real Component Interfaces + Storybook Whitelist**: Extracts props/emits from `.d.ts`, React TSX/JSX, and Vue SFCs; excludes `*.stories.*` from component lists while tagging covered components with `hasStory: true` and ranking them first.
  4. **Multi-Mode Route Graph**: Supports Next.js Pages/App Router, Nuxt `pages/`, nested JS/TS route arrays, and JSX `<Route>`, filtering non-route algorithm files.
  5. **Host Engineering Hints**: Lightly extracts component/styling rules from `AGENTS.md`, `CLAUDE.md`, and `docs/design-system/*` (capped at `<= 2 KB`).
- **4-Tier Trust Authority & Isolated Persistence (`scripts/lib/sync-repo-to-product.js`)**:
  - Repository tokens default to `official` trust (upgrading `inferred`/`measured`, **never overwriting `human` locks**) and emit `driftWarnings` when source tokens diverge from live measurements.
  - Persists to `source/repo-profile.json`, `source/repo-components.json`, and `source/repo-routes.json` **without touching existing `source/site-map.json` or hand-authored `components/README.md`**.
  - Built-in `commitSha` incremental fast-path skips redundant remote fetches unless `--force` is specified.
- **End-to-End Automatic Stack Alignment**: Automatically writes detected stack to `manifest.defaultStack` (unless locked), compiles its adapter bridge in `compile-pack.js`, and inherits it across `mdss-build.js`, `verify-page.js`, `preview-page.js`, and MCP tools (while respecting actual file extensions like `.vue` or `.html`).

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

### 3.1 Scan & Sync (`scan-repo.js`)

```bash
# 1. Remote deep scan of a Gitee branch & Monorepo package (read-only JSON)
node scripts/scan-repo.js \
  --repo https://gitee.com/oschina/gitee-ent-web.git \
  --ref refactor/repo-revamp \
  --subpath packages/gitee-community-web \
  --deep --json

# 2. Sync into a product pack (writes source/repo-*.json, merges official tokens, sets defaultStack & compiles)
node scripts/scan-repo.js \
  --repo https://gitee.com/oschina/gitee-ent-web.git \
  --ref refactor/repo-revamp \
  --subpath packages/gitee-community-web \
  --deep --sync-product my-product

# 3. Sandbox verification (isolated from official products/) with --force
node scripts/scan-repo.js \
  --repo /path/to/local-frontend-repo \
  --deep --sync-product demo-app \
  --products-root /tmp/mdss-sandbox-products --force
```

### 3.2 Combined Live URL + Repo Onboarding (`onboard-product.js`)

```bash
node scripts/onboard-product.js \
  --id my-product --name "My Product" \
  --url "https://example.com" \
  --repo "https://gitee.com/org/web.git" \
  --repo-ref "main" \
  --repo-subpath "packages/web"
```

### 3.3 Downstream Automatic Stack Inheritance

```bash
node scripts/mdss-build.js "Role permissions table" --product my-product --dense
node scripts/verify-page.js output/my-product/roles/page.tsx --product my-product --strict
node scripts/preview-page.js output/my-product/roles/page.tsx --product my-product --build --verify-states
```

### 3.4 MCP Tool (`mdss_scan_repo`)

`scripts/mcp-server.js` retains all 5 standard tools; `mdss_scan_repo` supports:

| Parameter | Type | Description |
|---|---|---|
| `repo` / `repoPath` | `string` | Local path or Gitee URL (`repoPath` kept for backward compatibility) |
| `ref` | `string` | Optional remote branch, tag, or commit |
| `subpath` | `string` | Optional Monorepo subpackage path |
| `deep` | `boolean` | Enable 5-dimension deep extraction |
| `syncProduct` | `string` | Optional product pack ID to sync & recompile |
| `productsRoot` | `string` | Optional custom products root directory (e.g. sandbox) |
| `force` | `boolean` | Bypass `commitSha` incremental skip cache |
| `emitPack` | `boolean` | Emit `.design-pack/` in a local repository |

---

## 4. Bidirectional Sync Guide (MDSS ↔ Frontend Repo)

MDSS and the host frontend repository remain **physically decoupled and zero-invasion**. Asset flow follows one governance rule: **"Upstream Read-Only Incremental Pull (Repo → MDSS) + Downstream Controlled Export via Host PR (MDSS → Repo)"** — MDSS never silently pushes to host main branches.

### 4.1 Direction 1: Frontend Repo → MDSS (Automated, Idempotent, Lossless Pull)

Re-run `scan-repo.js --deep --sync-product <id>` whenever the host repo updates tokens, components, or routes:
1. **`commitSha` Fast-Path Skip**: Compares remote `commitSha` against `source/repo-profile.json#commitSha` before fetching trees or files; unchanged commits return `skipped: true` immediately (pass `--force` to override).
2. **Isolated Directory Persistence**: Only refreshes `source/repo-*.json` and `manifest.json` pointers — never touches hand-authored `components/`, `blocks/`, `templates/`, `rules.md`, or `source/site-map.json`.
3. **4-Tier Trust & Drift Guard**: Merges tokens at `official` trust (never overwriting `human` locks) and logs color divergences in `source/repo-profile.json#driftWarnings` for review.

### 4.2 Direction 2: MDSS → Frontend Repo (Controlled Export + Host PR Loop)

1. **Token Patch Backport**: Run `node scripts/compile-pack.js <product>` to generate stack-matched bridge artifacts (`antd-theme.json`, `element-plus.css`, `vanilla-tokens.css`, `semantic.css`). Map confirmed changes back to the host repo's `globals.scss`, `dark.scss`, `tailwind.config.*`, or `themeConfig.ts` using `source/repo-profile.json#mappedTokenDetails` and open a standard PR.
2. **Component / Block Delivery**: Use `mdss-build.js` (auto-aligned to `manifest.defaultStack`, `repo-components.json`, and `docsHints`) to produce host-idiomatic code, pass `verify-page.js --strict` and visual checks, place into the host repo's `common/components/` or `modules/`, wire real data hooks & tests, and submit a PR.
3. **Close the Loop**: Once the PR merges into the host repo, run **Repo → MDSS** sync again so MDSS picks up the new `commitSha`, absorbs the merged tokens/components, and clears resolved `driftWarnings`.
