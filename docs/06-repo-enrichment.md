# 06. 前端仓库与官方 Storybook 直连补料增强（Repo + Storybook Enrichment）

> 直连存量业务前端仓库（支持本地目录与 Gitee Remote MCP 零克隆远程读取）与官方在线 Storybook（`--storybook-url`），以**“认主归宗（引用 + 联动 + 受控 PR 回流）”**策略提取真实组件接口、官方中文规范、样式 Token、路由结构与宿主工程规范并同步至产品档案，贯通自动定栈、编译、检索、质检、预览与受控回流全链路。

---

## 1. 核心特性与设计原则

- **多级降级只读通道（`scripts/lib/repo-provider.js`）**：
  - **L1（远程零克隆首选）**：`GiteeMcpProvider` — 直连 Gitee Remote MCP（`https://api.gitee.com/mcp`）`get_file_content` 与 v5 `branches` SHA + `git/trees` 树索引（完整支持含斜杠分支名如 `refactor/repo-revamp`），v5 不可用时自动降级为 MCP 目录遍历。
  - **L3（万能保底）**：`LocalRepoProvider` — 本地文件系统只读扫描，零网络、零鉴权，内置噪音目录黑名单（`node_modules`、`dist`、`build`、`.next`、`.nuxt`、`coverage`、`backstop_data` 等）。
- **5 维缺项免疫提取（`scripts/lib/repo-extractors.js`）**：
  1. **多包与依赖栈识别**：解析 Monorepo `workspaces` / `pnpm-workspace.yaml` / `packages/*`，支持 `--subpath` 聚焦子包并自动合并根 `package.json` 共享依赖。
  2. **四层样式 Token + 几何/字号/Focus 交互态提取 + 暗色捕获**：支持 CSS / SCSS / Less / Stylus / `tailwind.config.*` / `themeConfig.*`，自动跨文件解引用 `var(--*)` 与 RGB 通道（`140, 146, 164`），优先提取组件级圆角（`Button/Input/Select.borderRadius` → `--radius-control`、`Card/Modal.borderRadiusLG` → `--radius-card`、`Tag/Badge.borderRadiusSM` → `--radius-chip`）、控件高度、字号（防 `--text-caption > --text-label` 倒挂）、`--border-hairline`（`colorBorderSecondary`）与全 Token 化 Focus 变量（`--focus-border-color` / `--focus-input-shadow` / `--focus-ring-width` / `--focus-ring-offset`），并在 `official` 升级 `--primary` 时联动校准 `--ring` 与 `inferred` 暗色主色。
  3. **真实组件接口 + Storybook 白名单标记**：提取 `.d.ts`、React TSX/JSX、Vue SFC 组件 Props/Emits；自动过滤 `*.stories.*` 不作为组件重复提取，而在对应组件条目附加 `hasStory: true` 并排序置前。
  4. **多模式路由图谱**：支持 Next.js Pages/App Router、Nuxt `pages/`、JS/TS 嵌套路由数组与 JSX `<Route>`，自动过滤同名算法文件（如 `manhattan/router`）。
  5. **宿主规范指针感知**：轻量摘录 `AGENTS.md` / `CLAUDE.md` / `docs/design-system/*` 中的核心组件与样式约束（严控 `<= 2 KB`）。
- **官方在线 Storybook 三层协议直连（`scripts/lib/storybook-provider.js`）**：
  - **L1 全量目录直读（零浏览器，默认开启）**：自动规范化 URL 并依次请求 `/index.json`（Storybook v7/v8）与 `/stories.json`（旧版兜底），复用 `proxy-utils.js` 透明支持系统代理/内网 Storybook；按 `title` 聚合全量组件、中文业务分类、Story 状态名、`importPath`、`componentPath`、`iframeUrl` 并计算稳定 SHA-256 `catalogHash`。
  - **L2 仓库源码深度联动（零浏览器，默认开启）**：打破字母序截断，采用分类均衡配额（优先覆盖 `Common/`、`Project/` 及核心 `Atoms`）并发拉取对应 `*.stories.tsx` 与同目录 `types.ts`，提取 `parameters.docs.description.component`（官方中文用法与设计约束）、Story `args` 片段以及独立类型文件中的完整 `Props` 定义（彻底解决原子封装组件 `propsCount: 0` 问题）；跨分支个别文件缺失时静默降级保留目录与预览链接。
  - **L3 无头单组件样式与聚焦态实测（传入 `--storybook-url` 默认开启，可传 `--no-storybook-probe` 跳过）**：面向极致 UI 统一目标，自动无头访问精选核心原子（`Button / Input / Select / Tag / Tabs / Switch / Card`）的 `/iframe.html?id=<encodedId>&viewMode=story`，采样真实 `borderRadius` / `height` / `fontSize` / `fontWeight` / `borderColor` / `boxShadow` 及 `Input` 真实 `click()` 聚焦态（`focusBorderColor` / `focusBoxShadow` / `focusOutline`），经 `deriveTokensFromStorybookProbe()` 归一化为 `official` 级 Token 合并入 `tokens.json`（永不覆盖 `human` 锁定；无 Playwright/Chrome 时优雅静默降级）。
- **4 级可信度与双指纹增量同步（`scripts/lib/sync-repo-to-product.js`）**：
  - 仓库提取的样式 Token 默认标记为 `official`（可升级 `inferred`/`measured`，**严禁覆盖 `human` 人工锁定项**），并自动产出 `driftWarnings` 提示源码与线上实测的色差漂移。
  - 独立落盘 `source/repo-profile.json`、`source/repo-components.json`、`source/repo-routes.json` 与 `source/storybook-catalog.json`，并在 `manifest.json` 登记 `externalStorybookUrl` 与 `sources[]`（`type: "storybook", trustLevel: "official"`），**绝不破坏既有 `source/site-map.json` 与手写 `components/README.md`**。
  - 内置 **`commitSha` + `catalogHash` 双指纹快检**：二者均未变化且未传 `--force` 时自动短路跳过；任一变化自动增量刷新并检测 `promotedToOfficial` 转正收口状态。
- **全链路自动定栈与组件召回**：同步时自动将识别结果写入 `manifest.defaultStack`（未锁定时），`compile-pack.js` 写入 `storybookEnrichment` 摘要并连带编译目标栈适配器产物；`mdss-build.js` 按页面需求关键词（中英文）动态召回 Top 8 官方 Storybook 组件，`--dense` 模式严守 `<= 35` 行。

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

### 3.1 联合直连仓库 + 官方 Storybook 同步（`scan-repo.js`）

```bash
# 1. 远程深度扫描 Gitee 仓库 + 联合直连官方在线 Storybook（默认开启 L1 + L2 + L3 真实样式与聚焦态实测）
node scripts/scan-repo.js \
  --repo https://gitee.com/oschina/gitee-ent-web.git \
  --ref refactor/repo-revamp \
  --subpath packages/gitee-community-web \
  --storybook-url https://storybook.runjs.cn/ \
  --deep --sync-product my-product

# 2. 离线或纯目录快检场景，可传 --no-storybook-probe 跳过 L3 无头浏览器采样
node scripts/scan-repo.js \
  --repo https://gitee.com/oschina/gitee-ent-web.git \
  --ref refactor/repo-revamp \
  --subpath packages/gitee-community-web \
  --storybook-url https://storybook.runjs.cn/ \
  --no-storybook-probe --deep --sync-product my-product

# 3. 沙箱目录验证（不污染官方 products/ 目录）与 --force 强制重同步
node scripts/scan-repo.js \
  --repo /path/to/local-frontend-repo \
  --storybook-url https://storybook.example.com/ \
  --deep --sync-product demo-app \
  --products-root /tmp/mdss-sandbox-products --force
```

### 3.2 与线上 URL 三源联合建档（`onboard-product.js`）

```bash
# 线上 URL 实测 (measured) + 业务前端仓源码 (official) + 官方在线 Storybook (official) 联合建档
node scripts/onboard-product.js \
  --id my-product --name "我的产品" \
  --url "https://example.com" \
  --repo "https://gitee.com/org/web.git" \
  --repo-ref "main" \
  --repo-subpath "packages/web" \
  --storybook-url "https://storybook.example.com/"
```

> 若暂未提供 `--repo`，也可单独传入 `--storybook-url` 先接入官方 Storybook 全量目录与 L3 实测校准，后续再随时补齐仓库源码联动。
>
> **参考源 Fail-Fast 保护**：用户显式指定的 `--url`、`--repo` 或 `--storybook-url` 任一来源失效（如 HTTP 404/403、登录墙、缺令牌、分支不存在或不可达）时，`onboard-product.js` 与 `scan-repo.js` 默认**立即以退出码 `2` 终止且不落盘半成品目录**，并输出 `[STOP_AND_ASK_USER]` 提示先向用户确认决策；仅在用户明确同意放弃失效源、只用其余可用源继续时，才可显式追加 `--allow-partial-sources`。

### 3.3 下游检索、自动定栈与受控回流导出

```bash
# 1. 未传 --stack 时自动继承 manifest.defaultStack，并按需求关键词召回官方 Storybook 真组件
node scripts/mdss-build.js "仓库列表筛选与设置侧边栏" --product my-product --dense

# 2. 质检与编译预览自动继承 manifest.defaultStack（并尊重 .vue/.html 等文件扩展名）
node scripts/verify-page.js output/my-product/roles/page.tsx --product my-product --strict
node scripts/preview-page.js output/my-product/roles/page.tsx --product my-product --build --verify-states

# 3. 经发起人确认后，导出宿主规范 4 件套供提 PR（TSX + CSF3 Story + token-diff.md + PR-HANDOFF.md）
node scripts/export-to-host.js output/my-product/roles/RoleFilterBar.tsx \
  --product my-product --tier common
```

### 3.4 MCP 工具调用（`mdss_scan_repo`）

`scripts/mcp-server.js` 保持 5 个标准工具不变，`mdss_scan_repo` 现已支持以下参数：

| 参数 | 类型 | 说明 |
|---|---|---|
| `repo` / `repoPath` | `string` | 本地目录路径或 Gitee URL（兼容旧字段 `repoPath`） |
| `ref` | `string` | 可选远程分支、标签或 Commit |
| `subpath` | `string` | 可选 Monorepo 子包路径 |
| `storybookUrl` | `string` | 可选官方在线 Storybook 地址（触发 L1+L2+L3 认主归宗与真实样式校准） |
| `storybookProbe` | `boolean` | 可选是否开启 L3 无头单组件样式与聚焦态采样（传入 `storybookUrl` 时默认 `true`，传 `false` 可跳过） |
| `deep` | `boolean` | 是否启用 5 维深度提取 |
| `syncProduct` | `string` | 可选目标产品档案 ID（自动反向同步与重编译） |
| `productsRoot` | `string` | 可选自定义产品档案根目录 |
| `force` | `boolean` | 忽略 `commitSha` + `catalogHash` 双指纹缓存强制重同步 |
| `emitPack` | `boolean` | 是否在本地目标仓库生成 `.design-pack/` 复用档案 |

---

## 4. MDSS 与官方真源（代码仓库 + Storybook）双向联动与回流治理

MDSS 与宿主业务前端仓库保持**物理隔离、零侵入耦合**（绝不将 MDSS 脚本或视觉回归依赖塞进业务仓库，也不硬拷贝全量重型业务组件源码进 MDSS）。双方资产流转遵循统一治理原则：**「方向 A：上游只读增量拉取（Official → MDSS） + 方向 B：三层决策权受控导出回流（MDSS → Official PR） + 合入后自动收口」**，严禁静默双向直写主分支。

### 4.1 端到端双向联动架构图

```mermaid
flowchart LR
  subgraph Official["官方工程真源（业务仓库 + CI Storybook）"]
    Git["前端业务仓库 Git\ncommon/components + types.ts + *.stories.tsx + styles/"]
    SB["官方在线 Storybook\n/index.json + /iframe.html"]
    Git -->|"CI 自动构建部署"| SB
  end

  subgraph MDSS["MDSS 设计智能中枢（products/<id>/）"]
    Pull["1. 增量拉取 Pull\nstorybook-provider.js + repo-extractors.js\ncommitSha + catalogHash 双指纹快检"]
    Catalog["产品档案官方真源\nsource/storybook-catalog.json\nsource/repo-components.json\nmanifest.externalStorybookUrl"]
    Build["2. 智能召回与页面生成\nmdss-build.js 优先复用官方组件\n缺件则在 MDSS 原型孵化 + 三联验收"]
    Export["3. 受控回流导出\nexport-to-host.js 生成规范 4 件套\nTSX + CSF3 Story + token-diff + PR 清单"]
    Pull --> Catalog --> Build --> Export
  end

  Git -->|"只读读取 *.stories.tsx 与 types.ts"| Pull
  SB -->|"/index.json 全量目录与按需采样"| Pull
  Export -->|"经三层决策与常规 PR 合入"| Git
```

### 4.2 方向 A：官方真源 → MDSS（自动化、幂等、无损拉取）

当业务前端仓库新增公共组件、更新主题变量、调整路由或 CI 发布新版官方 Storybook 时，执行一次增量同步即可刷新 MDSS 产品档案：

```bash
# 日常增量刷新（先比对 commitSha + catalogHash 双指纹，均无变化立即快速跳过）
node scripts/scan-repo.js \
  --repo https://gitee.com/org/web.git \
  --ref main \
  --subpath packages/web \
  --storybook-url https://storybook.example.com/ \
  --deep --sync-product my-product

# 若需忽略双指纹缓存强制全量刷新，追加 --force
```

内置 4 道安全护栏确保同步幂等且零误伤：
1. **`commitSha` + `catalogHash` 双指纹快检**：同步前先比对远端分支最新 `commitSha` 与官方 Storybook 目录哈希 `catalogHash`；二者均未变化时在拉取源码树前直接短路返回 `skipped: true`。
2. **独立目录隔离不误伤**：仅刷新 `source/repo-*.json`、`source/storybook-catalog.json` 与 `manifest.json` 指针，**绝不触碰**手写沉淀的 `components/`、`blocks/`、`templates/`、`rules.md` 与 `source/site-map.json`。
3. **4 级可信度守卫与漂移告警**：仓库提取的样式 Token 以 `official` 级别合入 `tokens.json`，自动升级 `inferred`/`measured` 项，**严禁覆盖人工锁定的 `human` 项**；若源码 `official` 与既有 `measured`/`human` 存在明显色差，自动写入 `source/repo-profile.json#driftWarnings`。
4. **自动转正收口检测（`promotedToOfficial`）**：扫描 `products/<id>/blocks/*.tsx` 导出的孵化区块并与官方 Storybook 目录比对，一旦某个本地孵化组件已被正式合入官方库，立即记入 `repo-profile.json#promotedToOfficial` 并提示切换至官方真源。

### 4.3 方向 B：MDSS → 官方真源（三层决策权回流治理流程）

谁来决定 MDSS 中新画的组件、Block 或 Token 变更应该回流到官方组件库？MDSS 实行**三层决策权分离 + 三次法则（Rule of Three）**，防止实验草稿污染生产组件库：

```mermaid
flowchart TD
  S1["MDSS 生页或组件迭代完成"] --> Check{"AI 自动检测 3 类候选信号\n1. 官方库缺件  2. 跨页复用(>=2页)  3. human Token 漂移"}
  Check -->|"未命中"| KeepLocal["留在单页交付区 output/<id>/<slug>/\n不打扰官方组件库"]
  Check -->|"命中"| Propose["第 1 层：AI 发现与提案权\n输出候选回流建议清单，绝不擅自回流"]
  Propose --> Human1{"第 2 层：需求发起人确认权\n设计师 / PM / 研发确认是否提议回流？"}
  Human1 -->|"暂不回流 / 实验草稿"| KeepLocal
  Human1 -->|"明确确认回流"| RunExport["执行 export-to-host.js\n输出宿主规范 4 件套\nTSX + CSF3 Story + token-diff.md + PR-HANDOFF.md"]
  RunExport --> Route{"第 3 层：按资产层级路由至对应 CODEOWNERS"}
  Route -->|"Token / Atoms (--tier atom)"| OwnerDS["PR 至 styles/ 或 common/components/atoms/\n设计系统 Owner + 设计师评审"]
  Route -->|"通用公共组件 (--tier common, 满足三次法则)"| OwnerFE["PR 至 common/components/\n前端公共组件 CODEOWNERS 评审"]
  Route -->|"领域区块 / 页面 (--tier module|page)"| OwnerBiz["PR 至 modules/<domain>/ 或 pages/\n对应业务线负责人评审"]
  OwnerDS --> Gate{"宿主仓 CI + Code Review\nESLint / TypeScript / Storybook Build"}
  OwnerFE --> Gate
  OwnerBiz --> Gate
  Gate -->|"打回或降级为业务私有"| KeepBiz["修订或留在业务 modules/，零污染官方公共库"]
  Gate -->|"评审通过合入主分支"| CI["CI 自动构建刷新官方 Storybook"]
  CI --> PullBack["MDSS 下次执行方向 A 增量 Pull\n自动识别 promotedToOfficial 并消除 driftWarnings"]
```

#### 三层决策权分工说明

| 层级 | 角色 | 权限边界 | 核心判据 |
|---|---|---|---|
| **第 1 层：发现与提案权** | MDSS / AI Agent | 仅做事实探测、冲突预警与建议提案，**绝不擅自推送或直写业务仓** | 官方库缺件、在 MDSS 内已被 `>= 2` 个页面复用、或存在 `human` Token 漂移 |
| **第 2 层：确认与发起权** | 需求发起人（设计师 / PM / 研发） | 决定“本次产出的资产是否值得沉淀”，显式触发 `export-to-host.js` | 区分一次性头脑风暴草稿与正式需求交付 |
| **第 3 层：最终裁决权** | 宿主业务仓 `CODEOWNERS`（前端 / 设计系统 Owner） | 通过宿主仓常规 PR + CI 门禁裁决是否合入及落点目录 | **三次法则（Rule of Three）**：1 次使用留在业务页/领域目录，2~3 次跨模块复用方晋升至 `common/components/`；原子层须与官方 Token 严格对齐 |

#### `export-to-host.js` 导出 4 件套说明

执行 `node scripts/export-to-host.js <source-tsx-file> --product <id> --tier <atom|common|module|page>` 后，默认在 `output/<id>/handoff/<kebab-name>/` 生成：
1. **`<ComponentName>.tsx`**：保留完整源码与 Props，顶部标注建议宿主目录与官方同名组件预警，并将 MDSS 内部导入行尾追加 `TODO(host-handoff)` 宿主路径替换提示。
2. **`<ComponentName>.stories.tsx`**：标准 CSF3（`Meta`/`StoryObj`、`tags: ['autodocs']`），内置 `Default`、`Loading`、`Empty`、`Error`、`Disabled` 五态矩阵模板。
3. **`token-diff.md`**：自动梳理 `manifest.provenance` 中的 `human` 锁定 Token 与 `repo-profile.json#driftWarnings`，对照 `rawTokens` 给出宿主样式文件补丁建议。
4. **`PR-HANDOFF.md`**：包含官方同名组件预警（若命中官方 Storybook 目录）、推荐落点与评审人、三次法则自检清单、宿主 `AGENTS.md` 红线摘录（来自 `docsHints`），以及 PR 合入后的反向收口命令。

#### 全 Token 化 Focus 交互引擎与档案组件优先复用

- **零风格硬编码 Focus 引擎**：`tokens-defaults.json` 与产品 `tokens.json` 共同提供 `--focus-border-color`、`--focus-input-shadow`、`--focus-ring-width`、`--focus-ring-offset` 四个通用语义 Token（由代码仓库、官方 Storybook L3 与线上实测按 4 级可信度自动校准）。`components/focus-ring.ts`（`CONTROL_FOCUS_RING` / `CONTROL_FOCUS_WITHIN_RING` / `ACTION_FOCUS_RING`）与脚手架顶栏搜索框仅消费变量，自动忠实还原细框微光、粗框实心或纯细边无光晕等不同产品风格。
- **优先复用档案组件库**：在 MDSS 内生成页面时，按钮、输入框、选择器、开关与卡片应优先导入 `products/<id>/components/` 基础组件，避免手写原生标签绕过语义 Token 与统一焦点契约。

#### 用户授权直提宿主 PR 时的安全护栏

当需求发起人除了生成本地 4 件套外，进一步明确授权 Agent 直接向宿主仓库切分支提 PR 时，必须严格遵守以下 3 条安全护栏：
1. **强制二次确认**：提交前向用户列出目标仓库、目标基础分支、新建功能分支名与改动文件清单，确认无误后再推送（严禁直推主分支）。
2. **默认 Draft PR**：若当前环境未安装宿主依赖、未能本地跑通宿主 `lint` / `type-check` / `build-storybook`，创建 PR 时**默认标为 Draft PR**（草稿态），并在 PR 描述中显式注明待宿主 CI 与 `CODEOWNERS` 复核项。
3. **零凭据与零 MDSS 内部导入残留**：所有 `TODO(host-handoff)` 内部导入替换为宿主真实原子组件与图标库，确保无明文 Token、无 `[REDACTED_*]` 原始脱敏标签落盘。

#### 合入收口（闭环保鲜）

当 PR 经 `CODEOWNERS` 评审合入宿主主分支且 CI 发布最新官方 Storybook 后，执行 `PR-HANDOFF.md` 末尾附带的 `scan-repo.js --repo ... --storybook-url ... --deep --sync-product <id>`：MDSS 自动检测到新的 `commitSha` / `catalogHash`，将新合入的组件与 Token 纳入官方真源，标记 `promotedToOfficial` 并清除已解决的 `driftWarnings`，完成完整的双向同步飞轮。
