# 06. 前端仓库直连补料增强（Repo Enrichment）

> 直连存量业务前端仓库（支持本地目录与 Gitee Remote MCP 零克隆远程读取），自动提取真实组件接口、样式 Token、路由结构与宿主工程规范并反向同步至产品档案，贯通自动定栈、编译、检索、质检与预览全链路。

---

## 1. 核心特性与设计原则

- **多级降级只读通道（`scripts/lib/repo-provider.js`）**：
  - **L1（远程零克隆首选）**：`GiteeMcpProvider` — 直连 Gitee Remote MCP（`https://api.gitee.com/mcp`）`get_file_content` 与 v5 `branches` SHA + `git/trees` 树索引（完整支持含斜杠分支名如 `refactor/repo-revamp`），v5 不可用时自动降级为 MCP 目录遍历。
  - **L3（万能保底）**：`LocalRepoProvider` — 本地文件系统只读扫描，零网络、零鉴权，内置噪音目录黑名单（`node_modules`、`dist`、`build`、`.next`、`.nuxt`、`coverage`、`backstop_data` 等）。
- **5 维缺项免疫提取（`scripts/lib/repo-extractors.js`）**：
  1. **多包与依赖栈识别**：解析 Monorepo `workspaces` / `pnpm-workspace.yaml` / `packages/*`，支持 `--subpath` 聚焦子包并自动合并根 `package.json` 共享依赖。
  2. **四层样式 Token + 跨文件解引用 + 暗色捕获**：支持 CSS / SCSS / Less / Stylus / `tailwind.config.*` / `themeConfig.*`，自动跨文件解引用 `var(--*)` 与 RGB 通道（`140, 146, 164`），捕获 `.dark` / `[data-theme="dark"]` / `dark.scss` 暗色变量，并归一化为 MDSS HSL 语义槽位。
  3. **真实组件接口 + Storybook 白名单标记**：提取 `.d.ts`、React TSX/JSX、Vue SFC 组件 Props/Emits；自动过滤 `*.stories.*` 不作为组件重复提取，而在对应组件条目附加 `hasStory: true` 并排序置前。
  4. **多模式路由图谱**：支持 Next.js Pages/App Router、Nuxt `pages/`、JS/TS 嵌套路由数组与 JSX `<Route>`，自动过滤同名算法文件（如 `manhattan/router`）。
  5. **宿主规范指针感知**：轻量摘录 `AGENTS.md` / `CLAUDE.md` / `docs/design-system/*` 中的核心组件与样式约束（严控 `<= 2 KB`）。
- **4 级可信度与双源互校（`scripts/lib/sync-repo-to-product.js`）**：
  - 仓库提取的样式 Token 默认标记为 `official`（可升级 `inferred`/`measured`，**严禁覆盖 `human` 人工锁定项**），并自动产出 `driftWarnings` 提示源码与线上实测的色差漂移。
  - 独立落盘 `source/repo-profile.json`、`source/repo-components.json`、`source/repo-routes.json`，**绝不破坏既有 `source/site-map.json` 与手写 `components/README.md`**。
  - 内置 `commitSha` 增量检测：相同 Commit 未传 `--force` 自动快速跳过。
- **全链路自动定栈**：同步时自动将识别结果写入 `manifest.defaultStack`（未锁定时），并由 `compile-pack.js` 自动连带编译目标栈适配器产物，`mdss-build.js`、`verify-page.js`、`preview-page.js` 与 MCP 工具在未显式传 `--stack` 时自动继承 `manifest.defaultStack`（同时尊重实际文件扩展名）。

---

## 2. 远程 Gitee 访问配置（零凭据泄露红线）

复制示例文件并填入只读访问令牌（`.env.local` 已被 `.gitignore` 忽略）：

```bash
cp MDSS/.env.example MDSS/.env.local
# 在 MDSS/.env.local 中填写 GITEE_ACCESS_TOKEN=<你的令牌>
```

> 令牌读取优先级：API 入参 `opts.token` → 环境变量 `GITEE_ACCESS_TOKEN` → `MDSS/.env.local`（为防止凭据进入 shell 历史与进程列表，CLI 故意不提供 `--token` 参数）。令牌仅驻留内存，所有落盘 JSON、日志与报错堆栈均强制脱敏且二次拦截校验。

---

## 3. CLI 与 MCP 常用命令

### 3.1 独立扫描与反向同步（`scan-repo.js`）

```bash
# 1. 远程深度扫描 Gitee 仓库指定分支与 Monorepo 子包（只读 JSON 输出）
node scripts/scan-repo.js \
  --repo https://gitee.com/oschina/gitee-ent-web.git \
  --ref refactor/repo-revamp \
  --subpath packages/gitee-community-web \
  --deep --json

# 2. 反向同步至指定产品档案（自动写入三件套、合并 official Token、自动定栈并重编译）
node scripts/scan-repo.js \
  --repo https://gitee.com/oschina/gitee-ent-web.git \
  --ref refactor/repo-revamp \
  --subpath packages/gitee-community-web \
  --deep --sync-product my-product

# 3. 沙箱目录验证（不污染官方 products/ 目录）与 --force 强制重同步
node scripts/scan-repo.js \
  --repo /path/to/local-frontend-repo \
  --deep --sync-product demo-app \
  --products-root /tmp/mdss-sandbox-products --force
```

### 3.2 与线上 URL 联合建档（`onboard-product.js`）

```bash
# 线上 URL 实测 (measured) + 业务前端仓源码 (official) 双源融合建档
node scripts/onboard-product.js \
  --id my-product --name "我的产品" \
  --url "https://example.com" \
  --repo "https://gitee.com/org/web.git" \
  --repo-ref "main" \
  --repo-subpath "packages/web"
```

### 3.3 下游检索与自动定栈

```bash
# 未传 --stack 时自动继承 manifest.defaultStack，并在 --dense (<= 35 行) 输出宿主组件与路由摘要
node scripts/mdss-build.js "权限管理列表页" --product my-product --dense

# verify-page.js 与 preview-page.js 同样自动继承 manifest.defaultStack（并尊重 .vue/.html 等文件扩展名）
node scripts/verify-page.js output/my-product/roles/page.tsx --product my-product --strict
node scripts/preview-page.js output/my-product/roles/page.tsx --product my-product --build --verify-states
```

### 3.4 MCP 工具调用（`mdss_scan_repo`）

`scripts/mcp-server.js` 保持 5 个标准工具不变，`mdss_scan_repo` 现已支持以下参数：

| 参数 | 类型 | 说明 |
|---|---|---|
| `repo` / `repoPath` | `string` | 本地目录路径或 Gitee URL（兼容旧字段 `repoPath`） |
| `ref` | `string` | 可选远程分支、标签或 Commit |
| `subpath` | `string` | 可选 Monorepo 子包路径 |
| `deep` | `boolean` | 是否启用 5 维深度提取 |
| `syncProduct` | `string` | 可选目标产品档案 ID（自动反向同步与重编译） |
| `productsRoot` | `string` | 可选自定义产品档案根目录 |
| `force` | `boolean` | 忽略 `commitSha` 增量缓存强制重同步 |
| `emitPack` | `boolean` | 是否在本地目标仓库生成 `.design-pack/` 复用档案 |

---

## 4. MDSS 与前端代码仓库双向同步指南

MDSS 与宿主业务前端仓库保持**物理隔离、零侵入耦合**（绝不将 MDSS 脚本或视觉回归依赖塞进业务仓库）。二者之间的资产流转遵循统一治理原则：**「上游只读增量拉取（Repo → MDSS） + 下游受控导出回流（MDSS → Repo PR）」**，严禁静默双向直写主分支。

```text
  前端代码仓库 (宿主生产真源)                              MDSS 产品档案 (设计资产中枢)
  ┌─────────────────────────┐                           ┌──────────────────────────────┐
  │ 1. Repo → MDSS 只读拉取  │ ── scan-repo --sync ────► │ source/repo-*.json (独立隔离) │
  │    (commitSha 增量检测)  │                           │ tokens.json (official 合并)   │
  │                         │                           │ manifest.defaultStack 自动定栈│
  └───────────▲─────────────┘                           └──────────────┬───────────────┘
              │                                                        │
              │ 3. 走宿主常规 PR 合入                                    │ 2. MDSS → Repo 受控回流
              │    合入后再跑一次 Repo → MDSS 完成闭环收口                 │    - Token: compile-pack 桥接补丁
              └────────────────────────────────────────────────────────┘    - 组件/Block: 按 defaultStack 转译落地
```

### 4.1 方向一：代码仓库 → MDSS（自动化、幂等、无损拉取）

当业务前端仓库新增了公共组件、更新了主题变量或调整了路由时，直接执行一次增量同步即可刷新 MDSS 产品档案：

```bash
# 日常增量刷新（未传 --force 时先比对远端 commitSha，无新提交立即快速跳过）
node scripts/scan-repo.js \
  --repo https://gitee.com/org/web.git \
  --ref main \
  --subpath packages/web \
  --deep --sync-product my-product

# 若需忽略 commitSha 缓存强制重新拉取全量提取结果
node scripts/scan-repo.js \
  --repo https://gitee.com/org/web.git \
  --ref main \
  --subpath packages/web \
  --deep --sync-product my-product --force
```

内置 3 道安全护栏确保同步幂等且零误伤：
1. **`commitSha` 快速增量检测**：同步前先比对远端分支最新 `commitSha` 与 `source/repo-profile.json#commitSha`；未变化则在拉取树与文件前直接短路返回 `skipped: true`，零额外网络读取。
2. **独立目录隔离不误伤**：仅刷新 `source/repo-profile.json`、`source/repo-components.json`、`source/repo-routes.json` 与 `manifest.json` 指针，**绝不触碰**手写沉淀的 `components/`、`blocks/`、`templates/`、`rules.md` 与 `source/site-map.json`。
3. **4 级可信度守卫与漂移告警**：仓库提取的样式 Token 以 `official` 级别合入 `tokens.json`，自动升级 `inferred`/`measured` 项，**严禁覆盖人工锁定的 `human` 项**；若源码 `official` 与既有 `measured`/`human` 存在明显色差，会在 `source/repo-profile.json#driftWarnings` 中显式报告差异供团队裁决。

### 4.2 方向二：MDSS → 代码仓库（受控导出 + 宿主 PR 闭环）

MDSS **严禁**直接推送或静默改写业务仓库主分支。当团队在 MDSS 中确认了新的视觉 Token、高保真页面或复用 Block，按以下受控流程回流宿主仓库：

1. **Token 变更回流**：
   - 运行 `node scripts/compile-pack.js my-product`（自动连带编译 `manifest.defaultStack` 对应的适配器桥接产物，如 `generated/adapters/antd-theme.json`、`element-plus.css`、`vanilla-tokens.css` 或 `generated/semantic.css`）。
   - 对照 `source/repo-profile.json#rawTokens` 与 `mappedTokenDetails` 中的源码映射位置，将确认后的色值/圆角变更整理为补丁，更新业务仓对应的 `styles/globals.scss`、`dark.scss`、`tailwind.config.*` 或 `themeConfig.ts`，提交常规 PR 走代码评审合入。
2. **组件 / Block / 页面代码回流**：
   - 借助已自动对齐 `manifest.defaultStack` 的 `mdss-build.js` + `repo-components.json`（含 Storybook 白名单）+ `docsHints`（宿主工程红线）生成贴合宿主架构的代码（优先复用宿主 `@components/*` 封装组件与语义 Token）。
   - 将通过 `verify-page.js --strict` 与渲染自检的代码放入业务仓对应目录（如 `common/components/`、`modules/` 或 `pages/`），接通真实 API / 状态管理并补齐 Story 与单测后提 PR 合入。
3. **合入收口（闭环保鲜）**：
   - PR 合入业务仓库后，重新执行 4.1 中的 **Repo → MDSS** 增量同步命令：MDSS 自动检测到新的 `commitSha`，吸收刚合入的新 Token 与新组件接口，更新 `repo-profile.json` 并自动消除原有的 `driftWarnings`，完成双向同步闭环。
