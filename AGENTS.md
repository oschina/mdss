# AGENTS.md — MDSS 设计规则（通用底座 + MoArk 样板档案）

> **双层架构说明（阶段 1 已完成分家）**：
> - **通用底座 (`core/`)**：所有 B 端后台 / SaaS / AI 工具类产品通用的排版手艺、表格/表单/异步 4 态规范、防 AI 廉价感红线，按需加载 `core/craft/*.md`。
> - **产品档案包 (`products/<产品名>/`)**：每个产品独立存放品牌色/字体（`tokens.json`）、业务词典（`domain.md`）和专属规矩（`rules.md`）。默认 0 号样板产品为 `products/moark/`。
>
> 每条规则 = 一句话 + 紧跟的理由。理由帮助你处理没被明确写到的边界情况。
> **首次运行或环境自愈**：执行任何建档、预览或渲染验证前，若发现 `workbench/node_modules` 缺失，**必须先自动运行 `node scripts/doctor.js --fix` 完成环境初始化与体检**，绝不要把依赖缺失或命令行报错甩给非程序员用户自己处理。
> **主动交互引导**：当用户发出模糊指令（如“我想试用 MDSS”“帮我做个页面”但未提供网址或产品 ID）时，遵循 `core/skills/guide/SKILL.md` 用大白话提供 3 选 1 快捷向导，执行中按 3 阶段播报进展，交付后主动给出下一步快捷选项（含“第 5 快捷动作：一键转译导出其他技术栈”）；严禁向非程序员反问技术栈选型。
> **版本更新提醒与安全升级**：执行脚本或 MCP 工具时若输出包含 `[MDSS_UPDATE_AVAILABLE]`，**不要打断当前任务**，仅在交付末尾用 1 句人话顺带提醒用户（同一会话最多提醒一次）；当用户回复“帮我更新 MDSS”时，自动执行 `node scripts/update.js` 安全升级（保护用户自建 `products/` 与 `output/`，依赖变更时自动联动 `doctor.js --fix`）。
> 构建/修改任何页面前，先运行 `node scripts/mdss-build.js "<需求>" --product <产品ID> [--stack <栈ID>] --dense`，再按需读取对应 `core/adapters/<栈ID>.md`、`core/craft/` 卡片与 `products/<产品ID>/rules.md`。

### 极速命令直达表（双源建档 / 三联验收 / 生页闭环）

| 场景 | 一键命令 |
|---|---|
| 单 URL / URL+仓库+官方 Storybook 联合建档 | `node scripts/onboard-product.js --id <id> --name "<名>" --preset enterprise-neutral --url <url> [--repo <local\|gitee-url> --ref <branch> --subpath <dir>] [--storybook-url <url>]` |
| 增量同步前端仓库 + 官方在线 Storybook | `node scripts/scan-repo.js --repo <local\|gitee-url> [--ref <branch>] [--subpath <dir>] [--storybook-url <url>] --deep --sync-product <id>` |
| 壳层与业务 Block 三联对比验收 | `node scripts/verify-render.js <block.tsx> --product <id> --snapshot <snapshot-id> --all-states --verify-motion`（多快照用 `--batch <manifest.json>`） |
| 建页前单入口上下文检索 | `node scripts/mdss-build.js "<需求>" --product <id> [--stack <栈ID>] --dense` |
| 交付页严格静态质检 + 编译预览 | `node scripts/verify-page.js output/<id>/<slug> --product <id> --strict && node scripts/preview-page.js output/<id>/<slug>/page.tsx --product <id> --build --verify-states` |
| 受控回流导出宿主 PR 交接 4 件套 | `node scripts/export-to-host.js <component.tsx> --product <id> --tier <atom\|common\|module\|page>` |

> **跨产品绝对隔离红线（P0 铁律）**：为 `<id>` 建档、抽象区块或生成页面时，**严禁列举、读取、参考或 import 任何其他产品的 `products/<other-id>/` 或 `output/<other-id>/` 目录与文件**；查询规范或数据结构仅允许读取 `core/`（`core/schemas/`、`core/craft/`、`core/adapters/`）与 `docs/`。任何跨产品 `import` / `require` 均会被 `verify-page.js` 以 **`[P0:cross-product-import]`** 硬拦截。

## 一、通用底座规则（所有 B 端产品适用，详见 `core/craft/`）

### 取值

**一切值都从 `01-primitives/primitives.css` 取,不要造新值。**
出现 13.5px 字号或 10px 间距这类"不知从哪来"的数字,会让产品慢慢失控。

**组件里优先用 `02-semantic/semantic.css` 的语义 token,而不是基元。**
语义 token 表达意图(`--muted-foreground`、`--background`、`--card`),换肤和保持一致都更容易。

**绿 / 黄 / 红只在表达状态(成功 / 警告 / 错误)时使用,不作装饰。**
颜色一旦被拿来装饰,它承载的"含义"就读不出来了。

## 页面

**通过 `--url` 为新产品建档时必须按场景分流执行“两阶段闭环”与“渲染态 Auto-Repair Loop”，绝不允许跑完阶段 1 脚本就直接汇报“档案已就绪”。**
阶段 1（`onboard-product.js`）仅负责确定性实测（Foundations Token、源站真实 `brand-logo.tsx`、`components/product-icons.tsx`、`components/motion.tsx`、`blocks/app-shell.tsx`、`source/snapshots/`、`source/page-sections.json`、整页参考截图与 `source/synthesis-brief.md`）；若生成了 `source/synthesis-brief.md`，必须紧接着按用户意图分流执行阶段 2：
- **全站完整建档**（用户明确要求“为某 URL 建立完整产品档案”）：读取 `source/snapshots/`、实测区块与截图为该产品抽象可复用的专属 `blocks/`、`templates/`、对应 Stories 并补齐 `domain.md`。
- **从 0 到 1 轻量极速建档**（用户意图是“参考某 URL 直接做一个新页面”）：在阶段 1 完整底座（`Foundations + BrandLogo + ProductIcons + Motion + AppShell + Footer`）基础上，阶段 2 仅按需抽象与目标页面强相关的区块，跳过无关营销长页区块，避免无谓消耗时间与上下文。
- **需登录的后台系统建档**：严禁因登录墙而放弃 Phase 1 确定性实测，直接通过 `onboard-product.js` 的 `--cdp-url`（复用已登录 Chrome）、`--storage-state`（导入登录态快照）或 `--interactive-login`（人工登录后自动接管）走通标准确定性采集；采集素材落盘前自动触发敏感凭据（Cookie / Bearer Token / JWT / API Key / URL Token）与隐私数据（真实邮箱 / 手机号 / 身份证号）脱敏守卫。
- **前端仓库与官方 Storybook 直连补料、全链路自动定栈与三层受控回流**：当产品已有业务前端仓库（本地目录或 Gitee URL）或官方在线 Storybook（`--storybook-url`）时，通过 `scan-repo.js --repo ... [--storybook-url <url>] --deep --sync-product <id>` 或 `onboard-product.js` 以“认主归宗”策略同步全量官方组件目录（L1 `/index.json` + L2 仓库 `*.stories.tsx` 文档与 `types.ts` Props + **L3 无头真实样式与交互态实测默认开启**，目标极致 UI 统一，离线/快速场景可加 `--no-storybook-probe` 跳过）、四层样式 Token（含组件级圆角/高度/字号/`--border-hairline`/全 Token 化 Focus 交互态，`official` 可信度，严禁覆盖 `human`）、多模式路由与宿主规范指针至 `source/repo-*.json` 与 `source/storybook-catalog.json`（登记 `manifest.externalStorybookUrl` 并支持 `commitSha` + `catalogHash` 双指纹快检与 `promotedToOfficial` 收口检测）。同步后自动对齐 `manifest.defaultStack`，`mdss-build.js` 按需求关键词召回官方 Storybook 真组件。需要把 MDSS 孵化的组件/Block/Token 回流至官方仓库时，严格执行**三层决策权治理（AI 发现提案 → 发起人确认 → 宿主仓 `CODEOWNERS` 常规 PR + 三次法则裁决）**，通过 `scripts/export-to-host.js` 导出规范 4 件套（TSX + CSF3 Story + `token-diff.md` + `PR-HANDOFF.md`），**严禁静默直写宿主仓库主分支**。若用户进一步明确授权直接向宿主仓库提交 PR，**必须遵守直提 PR 安全护栏**：独立切出功能分支（严禁直推主分支）、提交前向用户二次确认目标仓库/目标分支/改动文件清单，且当本地无法执行宿主 `lint` / `type-check` / `build-storybook` 时默认创建为 **Draft PR** 交由宿主 CI 与 `CODEOWNERS` 复核。访问私有/限流 Gitee 仓库时通过 `GITEE_ACCESS_TOKEN` 环境变量或被 `.gitignore` 忽略的 `MDSS/.env.local`（参考 `.env.example`）内存读取，严禁将明文令牌写入任何产物或日志。
- **全 Token 化 Focus 交互引擎与优先复用档案组件库**：所有页面内的按钮、输入框、下拉框、开关、标签与卡片必须**优先复用 `products/<id>/components/` 基础组件**（`ProductButton` / `ProductTextInput` / `ProductSelect` / `ProductSwitch` / `ProductCard` 等），避免手写原生 `<button>` / `<input>` 绕过设计系统；Focus 态严格零风格硬编码，禁止写死 `ring-2 ring-ring`，统一通过 `components/focus-ring.ts`（`CONTROL_FOCUS_RING` / `CONTROL_FOCUS_WITHIN_RING` / `ACTION_FOCUS_RING`）消费语义变量 `--focus-border-color`、`--focus-input-shadow`、`--focus-ring-width`、`--focus-ring-offset`，由各产品真源实测决定具体视觉形态。
- **建档收敛预算与反克隆红线（资产提炼 ≠ 存量页面复刻）**：单次建档的渲染态视觉回归 Snapshot 基准建议控制在 **3~4 个核心骨架/浮层基准**（如 AppShell、核心数据容器、关键弹窗/抽屉、页脚），高频导航与业务图标分层入库 `components/product-icons.tsx`（通用 UI 图标用 `lucide-react`）；**严禁整段拷贝源站生产 CSS 或使用 `!important` / 高权重选择器 hack（`[class*=...]`、`#root ...`）替代语义 Token 与组件抽象**。
所有新建/修改的 Blocks 与 Templates 除通过静态门禁 `verify-page.js --strict`（0 P0 / 0 P1）外，凡有对应 `source/snapshots/<id>/` 基准的，默认优先运行批量复用命令 `node scripts/verify-render.js <文件> --product <产品ID> --snapshot <id> --all-states --verify-motion`（多快照连续校验可用 `--batch <manifest.json>`），亲自读取生成的 `side-by-side.png` 三联对比图并结合 6 维全量节点审计与 3×3 分区热力报告执行 **Auto-Repair Loop（最多 3~5 轮）**，直至全量审计 0 P0 且三联图肉眼无明显视觉差异才算建档完成。
- **P0 壳层三联对比硬门禁（绝不可绕过）**：`onboard-product.js` 为 `kind === 'block'` 的核心壳层快照（如 `app-shell`、`footer`）自动标记 `requiredForGate: true`；仅当 `verify-render.js` 校验通过（`passed === true` 且 `l1P0 === 0 && l2P0 === 0 && auditP0 === 0`）时，才会自动签发带目标 TSX 与 `brand-logo.tsx` SHA-256 哈希防篡改的 `products/<id>/source/snapshots/verify-receipts.json`（修改任一文件后凭证自动失效须重验）。只要存在未通过验收的必验壳层快照，`verify-page.js`（校验业务页面时触发 **`[P0:unverified-product-shell-snapshot]`** 硬阻断，非 `blocks/` 本身且未传 `--skip-render-gate`）、`mdss-build.js --dense`（`First Action:` 首行醒目阻断）与 `preview-page.js --verify-states`（判 `FAIL`，除非显式 `--allow-unverified-shell`）三点联动守门，彻底杜绝跳过壳层三联对比。

**新生成页面的界面文案语言默认严格跟随产品档案 `manifest.json` 的 `defaultLocale`（即参考 URL 源站的语言），仅当用户在 Prompt 中明确指定其他语言时才覆盖。**
若源站壳层（`ProductAppShell`）为英文而新页面正文顺着中文提问写成中文，会造成严重的中英割裂感；英文产品档案（`defaultLocale: "en"`）默认全页输出英文，中文档案默认输出中文。当用户 Prompt 语言与 `defaultLocale` 不一致时，必须在 5 行极简蓝图第 1 行显式醒目标注提醒用户；采集建档时可通过 `onboard-product.js --locale <lang>` 显式透传浏览器采集语言。

**日常使用 MDSS 生成的新页面必须输出到独立交付区（`output/<产品ID>/<page-slug>/page.tsx` 或用户指定的业务工程路径），严禁未经审核直接写入 `products/<产品ID>/templates/`、`stories/` 或擅自修改 `products/<产品ID>/blocks/` 官方积木。**
`products/<产品ID>/` 是团队共享的官方设计系统资产库，而日常需求画出的页面是待验收交付物；只有用户在预览满意并明确同意沉淀时，才通过 `node scripts/evolve-pack.js promote-template|promote-block|promote-component` 经门禁正式入库（每次变更会自动递增 `manifest.json` 版本号并保存本地回退快照，随时可用 `history` / `rollback` 复原；团队多人协作时优先使用 `node scripts/evolve-pack.js ... --propose` 切出提案分支提 PR 经 Owner 审批合入）。

**每次生成新页面后，必须自动执行严格质检（`verify-page.js --strict`），并按目标技术栈执行对应的预览或源码交付闭环。**
- **双轨预览入口边界**：浏览官方产品设计系统档案库（`products/<产品ID>/`）统一使用 `node scripts/storybook-product.js dev|build <产品ID>`；待验收新业务页面（`output/<产品ID>/<page-slug>/<entry>`）统一使用 `node scripts/preview-page.js <页面路径> --product <产品ID> [--stack <栈ID>] --build --verify-states` 产出可独立打开的 `preview/index.html` 与 `qa-report.json` / `desktop.png` / `mobile.png`。**严禁在 `output/` 交付目录下私建 `.storybook/`、`tsconfig.json`、`package.json`、`vite.config.*` 或 `*.stories.tsx` 等独立预览脚手架**（会被门禁 P0 阻断）。
- **多技术栈输出适配器（`--stack`）与单一参考栈真源**：MDSS 支持按需输出 `react-tailwind`（默认参考栈）、`nextjs`、`html`、`vue-tailwind`、`vue-element-plus`、`vue-antd`、`react-antd` 七大技术栈（统一注册于 `core/adapters/registry.json`）。非参考栈输出前先运行 `node scripts/compile-pack.js --product <产品ID> --stack <栈ID>` 经统一 Canonical Token IR 生成全组件族主题桥接文件与 `shell-config.json`；**全部 7 大标准栈均统一支持 `preview-page.js --build --verify-states` 独立预览与双视口自检**（其中 `vue-*` 与 `react-antd` 通过 `~/.cache/mdss/preview-runtimes/<stack>/` 隔离缓存运行时秒级复用，绝不污染 `workbench/` 与 `output/`；传 `--no-install` 或离线失败时优雅降级为源码接入提示）。官方产品档案库（`products/<产品ID>/`）始终保持 `react-tailwind` 单一参考栈真源，仅允许 `.tsx`/`.jsx` 晋升入库。
- **单页 KISS 耗时预算护栏**：单页默认控制在 **1~3 个文件**内（禁止过度拆成 6~10 个碎片组件）；**严禁为单页自造单元测试、自定义 verifier 脚本、完整分页 SDK 或临时预览工程**；拆分了子组件时，直接向 `verify-page.js` 传入页面目录路径一次性校验全部文件。
- **图表组件三层选型与配色铁律（严禁手写 SVG 造统计图表）**：
  1. **95% 标准统计图表一律用图表库**：先探测目标产品是否已有图表库——存量仓库优先复用 `scan-repo.js` 识别出的宿主图表库（预览时附加 `preview-page.js --repo <宿主目录>` 挂载宿主 `node_modules`）；在线 URL 建档允许直接使用源站已加载的远程脚本（`manifest.json` 的 `chartScriptUrl`）或标准 CDN，并保留本地预置 `echarts` 离线兜底；若目标产品未探测到任何图表库，统一默认使用 **`echarts`**（React/Next.js 直接复用 `core/components-kit/chart.tsx` 的 `<ProductChart />`，底层按需注册 `echarts/core` 且默认 `animation: false` 适配 200ms 截图窗口）。仅 **5% 极简微指示器**（单行进度条、3~5 段横向占比条、微型状态点）保留纯 HTML/CSS。
  2. **图表配色沿用源站优先，否则套用产品 Color Tokens**：若 `manifest.json` 标明源站图表使用写死固定色盘（`charting.colorMode === 'fixed'`），生成页面时直接沿用 `charting.fixedPalette`（`verify-page.js` 放行）；否则必须自动套用产品 Color Tokens（`--chart-1..5` / `--mdss-chart-1..5` / `antdTheme.charts`），严禁随意硬编码野 Hex 色号。
- **源站远程资产复用规范（字体、图标字体、视觉媒体、垂直领域库）**：
  1. **Webfonts 与 `generated/fonts.css`**：优先通过 `products/<产品ID>/generated/fonts.css`（及 `manifest.json` / `source/fonts/fonts.json` 登记的远程字体样式表）加载开源/授权字体；仅对确认在 Google Fonts 目录的字体生成 CSS2 导入，商业字体无本地授权文件时使用度量校准回退栈。
  2. **图标字体防覆写与优先复用**：源站已加载的 Iconfont / FontAwesome / Material Icons / RemixIcon / Iconify / 外部 SVG Sprite 等图标资源（登记于 `manifest.json` 的 `iconLibrary` / `iconFont` / `iconStylesheetUrls`）**必须优先复用**，严禁将图标字体覆写为正文字体回退（如 `local("Inter")`）；若源站无显式图标资源，再回退到目标技术栈默认图标库。
  3. **视觉媒体与防盗链策略**：品牌 Logo、Hero/卡片配图、CSS 背景图等视觉资产登记于 `source/media.json` 与 `manifest.json` 的 `remoteAssets`。仅直接复用无 Referer 探测通过（`hotlink-ok`）的远程媒体；若标记为 `blocked-403-or-cors` 或 `unreachable`，必须改用本地缓存资产、矢量占位或安全回退，严禁在交付页留下破图。
  4. **垂直领域库优先复用**：当源站或宿主仓库已探测到代码高亮/编辑器（Prism / Highlight.js / Shiki / Monaco / CodeMirror）、公式/画布（KaTeX / MathJax / Mermaid / React Flow / AntV X6/G6）、动效/3D/轮播（Lottie / Rive / Spline / Three.js / GSAP / Swiper）、地图（AMap / BMap / Mapbox / Leaflet）、富文本（TipTap / Quill / Vditor）或复杂网格/日历/PDF（AG Grid / Handsontable / VTable / FullCalendar / PDF.js）时（见 `manifest.json` 的 `domainLibraries` 或 `.design-pack/repo-profile.json`），优先通过远程脚本/样式表或 `preview-page.js --repo <宿主目录>` 直接复用，避免低保真手写替代。

**产品档案已提供 `ProductAppShell` 时必须直接复用，且保留源站真实主导航、右上角操作区与内置 `ProductFooter`。**
- **`top-only`（官网/营销站纯顶栏）壳层**：直接写 `<ProductAppShell>` 保留源站真实顶栏主导航与完整 Footer，**严禁**传入自定义 `navGroups` / `navItems` / `headerActions` 顶掉源站导航，**严禁**传 `showFooter={false}` 或 `<ProductFooter groups={[]} />` 替换源站页脚；本页锚点或子导航应放在正文区（如面包屑、子导航条或 Tabs）。
- **侧边栏（`top-and-side` / `sidebar-only` / `sidebar-only-compact` / `dual-nav`）壳层**：需要新增侧栏入口时，**必须通过 `extraNavGroups` / `extraNavItems` 增量挂载**（保留源站原有导航组并统一处理激活与跳转，自动兼容桌面、折叠与窄屏抽屉），**严禁传入 `navGroups` / `navItems` 全量覆写源站侧栏，严禁绕过壳层手写本地 `<aside>` 导航**。

**每个页面只用一个主按钮(primary)。**
如果什么都重要,就等于什么都不重要。

**即时搜索栏不要配 Primary 按钮。**
列表搜索框通常依赖输入防抖(debounce)或回车触发,右侧再配一个实心 primary 按钮不仅多余,还会抢夺页面唯一核心动作的视觉焦点。

**空状态(Empty)只提供次要/重置操作,不放 Primary 按钮。**
筛选或搜索无结果时,引导用户"重置筛选条件"应用 outline 或 subtle 变体,保持页面主次逻辑严密。

**数据驱动的列表或卡片网格必须配套 Skeleton 骨架屏。**
Agent 容易只处理正常数据与 Empty 两个分支,遗漏异步初次加载时的骨架屏会导致页面白屏跳动。骨架屏外框与 padding 应与卡片完全一致。

**微交互反馈的临时状态色必须限时自动复位。**
复制成功、保存等轻量反馈若借用绿色图标,必须在 1.5~2 秒内自动恢复初始态,避免被用户误读为对象的常驻运行状态。

## 二、MoArk 0 号样板专属规则（完整归档于 `products/moark/rules.md`）

**卡片重点营销挂标采用绝对贴角定位（`absolute top-0 right-0`），严禁降级为行内普通胶囊。**
贴角挂标能营造强视觉引导与商业心智张力；塞进行内会挤占标题空间、破坏标题与紧随复制按钮的操作亲密性，并降低识别度。

**卡片核心信息流必须保持“左图右两行（名称+紧随复制 / 价格行）”，严禁价格通栏截断。**
计费价格是模型的最核心属性之一，必须紧随标题垂直排布在 Logo 右侧；把价格拉成通栏掉到 Logo 底部会人为割裂卡片主信息的连续性。

**营销角标与系统运行状态角标属于两套独立体系，严禁混淆。**
营销角标（推荐=橙、HOT=红、免费=纯绿字）用于导流与商业特性表达；系统运行状态角标（Running=绿色反色、Pending=黄色等）用于端点与实例生命周期。两者语义完全不同，暗色模式下的底色反转规则也不同，绝不能混为一谈。

**工具栏复合行内所有控件的高度必须绝对齐平（统一 36px / `h-9`）。**
搜索框、排序下拉、操作按钮等并排控件若高度存在哪怕 2px 偏差，都会破坏专业控制台界面的工整与严密感。

**控制台侧边栏导航单项高度严格锁定为 40px (`h-10`)，内边距 `px-3 py-2`。**
Figma 官方业务原稿（Node 25827:36854）与线上生产环境均采用严格 40px 高度（宽 248px 高 40px）；压缩为 32px 会导致侧栏上下比例失调，文字与图标局促扁平。

**控制台侧边栏菜单项默认文字采用高对比正文色（`text-foreground`），字号 14px (`text-sm font-normal`)，图标采用弱化前景色（`text-muted-foreground`）。**
侧栏作为核心一级导航，未激活条目文字仍需具备高对比可读性；误用低对比度的淡灰会导致辨识度显著降低，与生产环境产生明显反差。

**控制台侧边栏激活项采用中性浅底搭配深色加粗字（`bg-muted text-foreground font-semibold`）。**
控制台主视觉焦点在工作区内容本身，侧栏激活项若使用大面积高饱和彩色背景（如浅蓝底蓝字）会抢夺主内容区视觉重心，中性灰底既能清晰指示位置又保持专业克制。

**控制台侧边栏菜单项强制单行防折行（`flex-nowrap whitespace-nowrap`，图标与数量微标 `shrink-0`）。**
多字业务菜单项（如“额度设置与审核”）在较窄侧栏中若被挤压折行，会严重破坏导航列表的垂直节奏与工整度。

**全局顶栏主航道导航序列在视口中必须绝对水平居中（`absolute left-1/2 -translate-x-1/2`）。**
顶栏产品与业务主入口属于全站核心航道，必须在居中轴线上保持视觉平衡；简单使用常规 flex 左右两端挤压会导致大屏下主导航向左偏移。

**全局顶栏右侧操作与工具按钮统一采用 40×40px 正圆形（`rounded-full`）。**
顶栏产品与业务主入口属于全站核心航道，必须在居中轴线上保持视觉平衡；搜索、通知铃铛与主题切换等全局快捷工具按钮，在生产环境与 Figma 原稿中均为正圆形架构；严禁使用通用矩形圆角破坏头部呼吸感。

**控制台核心页面标头（Page Header）横向 100% 撑满 Main Area 宽度，采用柔和浅底（`bg-surface-subtle`）与底边线（`border-b border-border`）。**
页面标头是划分功能域全局语境的关键横梁，必须通栏贯通 Main Area 形成清晰的上下层级分割；缩在受限宽度内会导致页面缺乏纵深感和工业级严密性。

**分类筛选胶囊行（Filter Chips）强制多行自然平铺展示（`flex-wrap`），严禁单行横向滚动截断，高度锁定为 28px (`h-7`)。**
业务分类是用户高频切换维度的第一触点，隐藏在横向滚动条后的选项会造成严重的认知盲区；28px 紧凑高度能在大屏下平铺呈现 15~20 个分类而不侵占过多纵向视口。

**模型与应用卡片网格在 1280px+ 桌面视口下标准排布为 3 列（`grid-cols-1 md:grid-cols-2 xl:grid-cols-3`）。**
单张模型卡片的最佳黄金阅读宽度在 380~400px；在 1280px 工作区下若只排 2 列会导致单卡宽度超过 600px，文字横向过度拉伸、留白空洞失衡。

**模型卡片必须接入真实官方品牌矢量 Logo，严禁假字母缩写占位。**
模型资产是 AI 平台的核心商品，DeepSeek 鲸鱼、Qwen 棱镜、TokenRhythm 几何马头等官方 Logo 承载着极高的开发者信任度与辨识度，拼接假字母会严重降低产品生产级质感。

**卡片 Hover 态必须具备微抬升与多层次扩散立体阴影（`hover:-translate-y-0.5 hover:shadow-md`）。**
二维卡片网格需要清晰的三维空间深度层级反馈，微妙的向上浮动与深色阴影扩散让卡片在密集网格中具备鲜明的可交互实体感。

**控制台页面级主数据表格优先采用开放式边框（`variant="open"`），严禁外层强加卡片厚包边与大圆角。**
全屏数据列表页面以横向分割线划分行即可保持最佳通透可读性；强加四周封闭厚边框会造成“盒子套盒子”的局促感，压迫主视口呼吸空间。

**金融、金额与配额类表格列必须严格右对齐并使用等宽字体（`text-right font-mono`）。**
右对齐能保证不同数位的千分位和小数点纵向严格对齐，等宽数字避免字符宽度不均造成的视觉跳跃，便于用户在财务和资产核算时逐行垂直扫视比对。

**主从折叠展开（Master-Detail）子行必须全宽贯通（`colSpan`）且底色弱对比微凹陷（`bg-surface-subtle`），严禁破坏主表列宽。**
内嵌调用流水或从属明细是为了保持上下文对照；展开行若不全宽贯通或直接使用浮层弹窗，会切断用户对比主资产余额与子流水的连续思路；浅灰底色能建立清晰的主从层级归属。

**控制台数据表格的关键数据列与操作列强制单行防折行（`whitespace-nowrap`），超宽由外层水平滚动承载。**
金额数值（如“1,000,000.00 元”）、人员姓名及操作链接在视口紧缩时若被强行截断拆行，会导致数字与单位脱离、汉字逐字割裂（如“续/费”变成上下两行），严重破坏专业企业级界面的严密工整；宁可触发外层平滑水平滚动，绝不能破坏字符的完整连续性。

**图标严格遵循设计系统双轨体系：通用 UI 图标一律使用 `lucide-react`，MoArk 业务域图标一律使用 `@/components/ui/moark-icons`（来自 Figma Node `4:463`），严禁手写裸 `<svg>`、使用 Emoji 替代或混用其他图标库。**
手写裸 SVG 或混用多套图标库会导致线条粗细、视觉重心和语义色彩迅速失控；所有图标在 Flex 容器中必须携带 `shrink-0`，规范详见 `03-components/icon.md`。

**MoArk 品牌 Logo 必须使用官方矢量组件 `<BrandLogo />`（来自 Figma Node `18544:804`），中文产品默认 `full-cn`，英文产品使用 `full-en`，严禁字母方块占位、非等比拉伸或私改品牌色。**
品牌标志是产品的第一信任锚点，用蓝底字母 `M` 或纯文本拼凑会严重拉低生产级质感；`<BrandLogo />` 原生支持浅/深双主题自动切换，规范详见 `03-components/brand-logo.md`。

<!-- 下面是规则会生长的地方。每次 agent 产出不合格,就把它记成一条新规则: -->
<!-- - 规则(一句话)。 -->
<!--   理由(为什么)。 -->

## 未定值

**规范里没定义的值,不要猜。**
在 `OPEN-QUESTIONS.md` 记下并向人确认。合理的猜测会悄悄变成永久的设计决定。
