---
name: plan-page
description: 在写任何业务页面代码之前，先检索产品档案、目标技术栈规范卡与通用骨架，输出一份清晰的「页面小蓝图」与用户对齐，再动工组装页面或执行两阶段多栈转译。
---

# 画页面先出小蓝图技能 (`plan-page`)

## 核心原则
**先对齐方向，再高效闭环。** 避免盲写 500 行跑偏，也避免在明确单页需求上过度追问耗尽轮次而跳过静态质检与编译预览闭环。

> **跨产品绝对隔离红线（P0）**：为 `<product-id>` 规划或生成页面时，**严禁列举、读取、复制或 import 任何其他产品的 `products/<other-id>/` 或 `output/<other-id>/` 文件**；查规范仅允许读取 `core/` 与 `docs/`，跨产品导入会被 `verify-page.js` 以 `[P0:cross-product-import]` 直接拦截。

### 需求分流（防前置确认过重）
- **模糊 / 复杂多模块需求**（目标、字段或交互边界不清晰）：严格执行下方步骤 1→3，输出精简页面小蓝图待用户确认后再写代码。
- **明确单页需求**（用户已给出清晰页面目标、参考产品/URL、核心模块或交互诉求）：无需反复多轮追问，直接先输出 5 行极简蓝图摘要（语言/跨语言提示 / 骨架与目标技术栈回显 / 唯一 Primary / 核心区块 / 四态与壳层策略），随即进入步骤 4 完成编码、`verify-page.js <dir-or-file> --stack <id> --strict` 质检与 `preview-page.js --build --verify-states` 预览闭环。
- **跨语言冲突显式提醒**：当用户 Prompt 语言与 `products/<id>/manifest.json` 中的 `defaultLocale` 不一致时（例如中文提问但档案为 `en`），**必须在 5 行极简蓝图第 1 行显式醒目标注**：「当前按档案默认英文输出，如需中文请直接说明」（反之亦然），绝不静默切换造成体验割裂。

### 单页 KISS 耗时预算护栏（严禁过度工程化）
- **文件数护栏**：单个功能页默认控制在 **1~3 个文件**内（入口页 + 可选数据/子组件文件），禁止未经用户要求过度拆成 6~10 个碎片组件。
- **图表组件三层选型与配色约定**：严禁手写纯 SVG 自造折线/柱状/饼图等 95% 标准统计图表（仅单行进度条、3~5 段占比条等 5% 极简微指示器保留纯 HTML/CSS）。按优先级选型：① 存量仓库复用 `scan-repo.js` 探测到的宿主图表库（预览加 `--repo <宿主目录>`）；② 在线产品优先复用 `manifest.json` 记录的源站图表库/远程脚本（`chartScriptUrl`）或标准 CDN（保留本地 `echarts` 离线兜底）；③ 无已有库时统一默认使用 **`echarts`** 轻量封装（默认 `animation: false`）。配色上若 `manifest.json` 记录源站固定色盘（`charting.colorMode === 'fixed'`）则沿用 `fixedPalette`，否则套用产品 Color Tokens（`--chart-1..5` / `antdTheme.charts` / `--mdss-chart-1..5`）。
- **严禁自造周边脚手架**：禁止为单页自建单元测试套件、自定义 verifier 脚本、完整游标分页 SDK 或临时预览工程——质检统一走 `verify-page.js <dir-or-file> --product <id> --stack <id> --strict`（拆分了子组件时传入页面目录路径一次性校验全部文件），预览统一走 `preview-page.js <entry> --product <id> --stack <id> --build --verify-states`。

## 执行步骤
0. **若目标产品尚未建档（从 0 到 1 直接生页场景）**：
   - 采用**轻量极速建档**：运行阶段 1 建基获得完整底座（`Foundations + BrandLogo + ProductIcons + Motion + AppShell + Footer`），阶段 2 仅按需抽象与本页面强相关的区块，跳过无关营销长页区块，再直接进入下方步骤 1。
1. **解析目标技术栈并调用单入口检索**：
   - 按 `core/skills/guide/SKILL.md` 的 4 级优先级确定 `--stack`（对话显式指定 > `--repo` 自动扫描 `scan-repo.js` > `manifest.json` 的 `defaultStack` > 默认 `react-tailwind`）；
   - 非 `react-tailwind` / `nextjs` 栈时，先按需编译主题桥接与壳层配置：
     ```bash
     node scripts/compile-pack.js --product <product-id> --stack <stack-id>
     ```
   - 运行单入口检索：
     ```bash
     node scripts/mdss-build.js "<页面需求>" --product <product-id> --stack <stack-id> --dense
     ```
2. **读取产品上下文、适配器规范卡与诀窍卡**：
   - 读取目标栈规范卡 `core/adapters/<stack-id>.md`（60 行精简卡，含组件 1:1 映射与反模式红线）；
   - 读取 `products/<id>/domain.md`（真实业务术语与字段）与 `products/<id>/rules.md`（专属规矩）；
   - 读取工具推荐的 `core/craft/*.md` 做页诀窍卡；
   - 若返回 `dynamic-skeleton`，同时阅读对应的 `core/archetypes/<id>.md` 骨架规范；
   - 非 React 栈额外读取 `products/<id>/generated/adapters/shell-config.json`（真实导航与布局尺寸）。
3. **按 `core/schemas/blueprint.schema.json` 输出精简页面小蓝图**：
   - 页面目标、目标技术栈（`targetStack`，1 行回显确认）与选用的页面骨架；
   - 页面唯一主按钮（Primary）是什么、放在哪；
   - 核心业务区域与真实字段清单；
   - 四态与窄屏策略（正常 / 加载骨架屏 / 空状态 / 报错重试 / `< lg` 窄屏表现）。
4. **用户确认后再生成代码（严格产出物隔离 + 语言跟随源站 + 壳层复用 + 质检与预览）**：
   - **默认界面语言跟随源站**：页面所有可见 UI 文案默认严格遵循 `products/<id>/manifest.json` 中的 `defaultLocale`；仅当用户明确要求其他语言时才覆盖（质检时可追加 `--locale zh-CN` 豁免）；
   - **壳层复用分工**：
     - **`react-tailwind` / `nextjs` 参考栈**：若产品档案已提供 `products/<id>/blocks/app-shell.tsx`，必须直接复用 `<ProductAppShell>`（`top-only` 零覆写沿用顶栏与 Footer；侧边栏通过 `extraNavGroups` / `extraNavItems` 增量挂载，严禁全量覆写 `navGroups` 或手拼 `<aside>`）；
     - **`vue-tailwind` / `vue-element-plus` / `react-antd` / `html` 栈**：严禁去 import `.tsx` 壳层，改为读取 `products/<id>/generated/adapters/shell-config.json`，用目标栈原生布局组件（`<el-container>` / `<Layout>` / `<header><aside><nav>`）还原一致壳层与导航；
   - **优先复用产品组件与主题桥接**：禁止硬编码 `#hex` 色值，禁止在同目录另写臃肿旁路 `.css`（>60 行布局绕过、`!important` 或 `#root` hack）；
   - **输出目录组织约定**：
     - 单栈新建页面：写入 `output/<product-id>/<page-slug>/<entry>`（`page.tsx` / `Page.tsx` / `Page.vue` / `index.html`）+ 同目录主题桥接文件（如 `element-plus.css` / `antd-theme.json` / `vanilla-tokens.css`）；
     - **严禁**未经审核写入 `products/<id>/templates/`，**严禁**在 `output/` 下私建 `.storybook/`、`tsconfig.json`、`package.json`、`vite.config.*`、`*.stories.tsx`；
   - **质检与预览闭环（7 大标准栈统一支持）**：
     ```bash
     # 单文件传入口文件路径；若拆分了子组件（1~3 个文件），传页面目录路径一次性校验全部组件：
     node scripts/verify-page.js output/<product-id>/<page-slug> --product <product-id> --stack <stack-id> --strict
     # 全部 7 大标准栈统一执行本地编译与 Playwright 双视口自检（外部框架栈首次自动在 ~/.cache/mdss/preview-runtimes/ 缓存运行时，后续秒级复用；离线或加 --no-install 自动优雅降级）：
     node scripts/preview-page.js output/<product-id>/<page-slug>/<entry> --product <product-id> --stack <stack-id> --build --verify-states
     ```
   - **验收后沉淀**：仅当用户验收满意并明确确认时，基于 **`react-tailwind` 参考栈 `.tsx`** 通过 `node scripts/evolve-pack.js promote-template|promote-block|promote-component [--update]` 正式沉淀进 `products/<id>/` 官方档案库（非 `.tsx`/`.jsx` 会被真源守卫自动拦截）。

## 两阶段一键转译协议（参考栈预览验收后导出其他技术栈）
当用户在参考栈 `preview/index.html` 验收满意后，触发“帮我转成 Vue 3 + Element Plus / Vue 3 + Ant Design Vue / React + Ant Design / Vue + Tailwind / Next.js / 原生 HTML 代码”时：
1. **唯一真源**：以已验收的 `output/<product>/<slug>/page.tsx` + `products/<id>/generated/adapters/shell-config.json` + 目标栈规范卡 `core/adapters/<stack>.md` 为输入，保证业务字段、文案语言、模块布局与 4 态（正常/加载/空态/报错）100% 一致，禁止重新发散；
2. **输出目录隔离**：保留根目录 `page.tsx` 与 `preview/index.html` 不被覆盖，将转译产物输出至 `output/<product>/<slug>/<stack>/<entry>`，同步复制配套主题桥接文件（`element-plus.css` / `antd-theme.json` / `vanilla-tokens.css`）并附带 3 步接入说明；
3. **自动体检**：强制执行 `node scripts/verify-page.js output/<product>/<slug>/<stack> --product <product> --stack <stack> --strict` 与 `node scripts/preview-page.js output/<product>/<slug>/<stack>/<entry> --product <product> --stack <stack> --build --verify-states`（离线时可加 `--no-install` 优雅降级）。
