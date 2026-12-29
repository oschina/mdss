---
name: onboard-product
description: 接手任意新产品时，根据用户手头的零散资料（线上网址、Figma、文档、截图或一句话）建立或增量更新该产品的专属档案包（products/<id>/）。
---

# 新产品建档与增量更新技能 (`onboard-product`)

## 何时使用
- 第一次接手一个非 MoArk 的新产品，需要为它建立配色、字体、业务词典与专属规矩；
- 产品后续补交了新资料（如原先只有网址，现在补了 Figma 或 PRD），或品牌改版换了主色，需要**增量更新但不丢失人工拍板配置**。

> **跨产品绝对隔离红线（P0）**：为 `<product-id>` 建档与执行阶段 2 语义抽象期间，**严禁列举、读取、模仿或 import 任何其他产品目录 `products/<other-id>/` 或 `output/<other-id>/`**（包括历史样板或其他已建档产品）；查阅结构规范仅允许读取 `core/schemas/`、`core/craft/` 与 `docs/`。
>
> **参考源失效即停红线（P0 Fail-Fast）**：若用户显式指定的 `--url`、`--repo` 或 `--storybook-url` 任一来源返回 404/401/403/5xx、登录墙、缺令牌或不可达，脚本默认会立即以退出码 `2` 终止且不落盘半成品目录（输出 `[STOP_AND_ASK_USER]`）。此时 **Agent 必须第一时间停下来向用户说明失败源和原因，请用户三选一确认（修正地址或登录态重试 / 明确同意放弃失效源后才可追加 `--allow-partial-sources` / 取消任务）**，严禁私自更换其他公开 URL 顶替，严禁未经确认擅自降级继续生页浪费时间与 Token。
>
> **宿主机浏览器隐私安全红线（P0）**：排查登录态或权限问题时，**严禁读取或查询宿主机个人浏览器 Profile 目录与 Cookies 数据库**（如 `~/Library/Application Support/Google/Chrome/...`、Edge/Firefox Cookies SQLite 或系统 Keychain）；复用登录态仅允许使用官方 `--cdp-url`、`--storage-state` 或 `--interactive-login`。

## 执行步骤（强制两阶段闭环）
1. **收集手头物料（不挑食）**：哪怕只有一个线上网址、几张截图或一段产品描述都能开工。
2. **阶段 1：脚本确定性实测建基（绝不凭空瞎猜）**：
   - 新建档案运行：
     ```bash
     node scripts/onboard-product.js --id <product-id> --name "<产品名>" --preset <预设> [--url <网址>] [--primary <#主色>]
     ```
   - 需登录的后台系统建档（原生鉴权会话桥接 + 自动脱敏守卫，绝不因登录墙放弃确定性采集）：
     ```bash
     # 方式 1：复用本机已登录 Chrome 的 CDP 调试端点（采集结束不关闭用户浏览器）
     node scripts/onboard-product.js --id <product-id> --name "<产品名>" --url <后台网址> --cdp-url "http://127.0.0.1:9222" [--locale zh-CN]
     # 方式 2：导入 Playwright storageState JSON 登录态快照
     node scripts/onboard-product.js --id <product-id> --name "<产品名>" --url <后台网址> --storage-state "/path/to/auth-state.json" [--locale zh-CN]
     # 方式 3：打开交互式浏览器人工登录后自动接管（登录成功后默认自动落盘临时快照到系统 tmp 目录便于重试与复采，切勿提交到 Git）
     node scripts/onboard-product.js --id <product-id> --name "<产品名>" --url <后台网址> --interactive-login [--save-storage-state "/tmp/auth-state.json"] [--locale zh-CN]
     ```
     > **一步登录与语言继承提示**：若目标站点需要登录且 Agent 内置浏览器无法共享会话给 CLI，**不要先让用户在内置浏览器里白登一次再切换窗口**，请直接启动 `--interactive-login`（或复用 `--cdp-url`）一步登录到位；采集窗口默认自动继承宿主机系统 Locale（也可传 `--locale zh-CN` / `--locale en-US` 显式指定）。
     > **自动脱敏守卫**：采集结果与落盘文件（`evidence.md`、`site-map.json`、`page-sections.json`、`interactions.json`、`snapshots/`、`dom-skeletons/`）在写入前会自动检测并脱敏 Cookie、Bearer Token / JWT、API Key、URL 敏感参数及真实邮箱/手机号/身份证号，并在 `evidence.md` 记录脱敏统计（绝不回显原始值）。
   - 补交新资料增量更新运行：
     ```bash
     node scripts/onboard-product.js --id <product-id> --update [--url <新网址>] [--figma <链接>] [--primary <#新主色>] [--trust official|human]
     ```
   - 有 `--url` 实测时，脚本仅生成 100% 确定性的 **全 7 维 Foundations Token（Color / Typography / Spacing & Size / Shape / Elevation / Motion & Interaction / Icons，含实测 `--surface-hover` 扩展令牌）+ 源站真实 `brand-logo.tsx` + 去重无冲突 `components/product-icons.tsx` + 零依赖通用动效原语 `components/motion.tsx`（`AnimatedPresenceSurface` / `SharedViewportMorph`）+ Snapshot 驱动的 `blocks/app-shell.tsx`（含 `max-w-container`、右侧动作区、浮卡/全宽双模式、多层嵌套 Surface 壳层、多列与列间分割线、SVG 图标、真实指针 Hover 背景与圆角、入退场与横向轮换动效）+ `generated/fonts.css`（策略 A）+ Token 换皮通用组件底座**，并落盘 `source/snapshots/<id>/{spec.json, *.png, item-rest.png, item-hover.png}`（含 `surfaceLayers`、`interactionDiffs`、`transitions`）、`source/icons/{index.json, *.svg}`、`source/fonts/fonts.json`、`source/page-sections.json`、`source/interactions.json`、`source/synthesis-brief.md`、`source/reference-desktop.png` 与 `source/reference-fullpage.png`。**脚本不会再往 `blocks/` 与 `templates/` 灌入无关的通用 B 端假模板。**
3. **阶段 2：按场景分流执行 AI 语义抽象（强制执行，未完成不得汇报“档案已就绪”）**：
   - 先根据用户意图区分两种建档模式：
     - **全站完整建档**（用户明确要求“为某 URL 建立完整产品档案”）：执行下方完整 4 项交付，跨页归并抽象全站真实业务区块与核心路由模板。
     - **从 0 到 1 轻量极速建档**（用户意图是“参考某 URL 直接做一个新页面”）：在阶段 1 已产出的完整底座（`Foundations + BrandLogo + ProductIcons + Motion + AppShell + Footer`）之上，阶段 2 仅按需抽象与目标页面强相关的区块并补齐最小必需 `domain.md` 术语，**跳过无关的营销长页区块**，待用户直接进入 `plan-page` 生页与验收。
   - **建档收敛预算与反 DOM/CSS 克隆红线（划清“设计系统资产提炼”与“存量页面复刻”边界）**：
     - **视觉回归基准数量上限**：单次建档的渲染态 Snapshot 基准收敛在 **3~4 个核心骨架/浮层基准**（如 `app-shell` / 主导航、核心列表或卡片网格、关键弹窗或抽屉、`footer`），严禁把整站所有存量页面逐一做成像素克隆回归；
     - **高频图标分层入库策略**：仅将导航、操作栏与核心业务的高频专属矢量图标入库 `components/product-icons.tsx`，通用 UI 图标一律复用 `lucide-react`，一次性营销大图/插画不堆进图标组件；
     - **反 DOM/CSS 克隆红线**：严禁整段拷贝源站生产 CSS 样式表到旁路 `.css`，严禁使用 `!important` 或高权重选择器 hack（如 `[class*=...]`、`#root ...`）替代语义 Token 与组件抽象；
     - **双轨预览分工**：官方产品档案库浏览统一用 `node scripts/storybook-product.js dev <product-id>`；待验收新页面交付预览统一用 `node scripts/preview-page.js <page.tsx> --product <product-id> --build --verify-states`。
   - 当阶段 1 生成了 `products/<id>/source/synthesis-brief.md` 时，Agent **必须**完成对应范围的以下 4 项交付：
     1. **通读多页实测素材与 Snapshot 基准**：读取 `products/<id>/tokens.json`、`source/synthesis-brief.md`、`source/snapshots/index.json` 及各 `source/snapshots/<id>/{spec.json, *.png}`、`source/icons/index.json`、`source/fonts/fonts.json`、`source/page-sections.json`、`source/interactions.json`、`source/dom-skeletons/` 以及各代表页参考截图 `source/screenshots/*.png`。
     2. **编写源站真实业务区块（`blocks/` + `stories/blocks/`）**：全站完整建档模式下按核心可复用区块跨页归并去重（遵循上述 3~4 个视觉回归基准收敛预算）；轻量极速建档模式下仅抽象目标页强相关区块与 `Footer`。凡有对应 `source/snapshots/<id>/` 的区块，必须严格对照 `spec.json` 与基准截图还原布局、多层嵌套 `surfaceLayers`、真实 Hover（使用 `hover:bg-surface-hover` 与局部圆角）、SVG 图标（优先复用 `components/product-icons.tsx` 与 `max-w-container`）以及状态迁移动效（优先复用 `components/motion.tsx` 的 `AnimatedPresenceSurface` / `SharedViewportMorph`）；100% 消费本产品 `components/`、`semantic.css` 全 7 维语义 Token 与实测动效曲线，并系统落地 **7 类交互事件与状态矩阵**。配齐对应 `stories/blocks/*.stories.tsx` 并更新 `blocks/README.md`。严禁复制无关的合同台账或 Quick Chat 假积木。
     3. **拼装页面模板（`templates/` + `stories/templates/`）**：全站完整建档模式下复用 `ProductAppShell`（含实测 Header + Footer）与上述真实 Blocks 为核心路由拼装真实页面模板；轻量极速建档模式可跳过无关全站模板，直接进入目标新页面构建。
     4. **填实业务词典与强制 Auto-Repair Loop 闭环（未达标严禁交付）**：根据实测页面内容补齐 `products/<id>/domain.md` 中的真实核心业务实体、常见状态与文案风格；对新建的 Blocks / Templates 逐个运行静态门禁 `node scripts/verify-page.js <文件> --product <id> --strict` 确保零 P0/P1 违规，并对有 Snapshot 基准的组件/区块强制执行 **Auto-Repair Loop（最多 3~5 轮）**：
        - **默认优先使用批量复用命令**一次性校验全部状态与动效（仅启动 1 次 Vite + 1 次 Chromium）：
          ```bash
          node scripts/verify-render.js <文件> --product <id> --snapshot <snapshot-id> --all-states --verify-motion
          ```
          需要连续验收多个 Snapshot 时，使用 `node scripts/verify-render.js --batch <manifest.json>` 共享单个浏览器实例；
        - **必须用 `read_file` 亲自审阅生成的 `side-by-side.png` 三联对比图**（源站 `expected.png` / 本地 `actual.png` / 差异高亮 `diff.png`），并结合 `summary.json`、**6 维全量节点 1:1 审计报告（`layers.audit`）** 与 **去白底前景掩码 + 3×3 分区热力图（`layers.l3`）**，逐项排查漏项、色彩层次错位（ΔE > 10）、水平底栏/平级排版错位、顶部分割线缺失与局部热区异常；
        - 只要存在任意 P0 或三联图肉眼可见差异，立即自动修复代码并重跑验证，**直到全量节点审计 0 P0、前景分区热力达标、且三联图视觉走查零明显差异**，才允许向用户汇报完成；
        - **P0 硬门禁与验收凭证签发**：`onboard-product.js` 会为 `kind === 'block'` 的必验壳层快照（如 `app-shell`、`footer`）自动写入 `requiredForGate: true`；只有当 `verify-render.js` 校验完全通过（`passed === true` 且 `l1P0 === 0 && l2P0 === 0 && auditP0 === 0`）时，才会自动签发含目标 TSX 与 `brand-logo.tsx` SHA-256 哈希的 `source/snapshots/verify-receipts.json`（文件改动后凭证立即失效）。未签发有效凭证前，后续 `mdss-build.js --dense`、`verify-page.js --strict`（`[P0:unverified-product-shell-snapshot]`）与 `preview-page.js --verify-states` 将全面硬阻断业务页面交付；
        - **严禁针对单体截图做破坏真实页面的硬编码**：修复 `ProductFooter` 等可复用区块时，严禁为了凑齐截图视口高度而注入 `min-h-screen`、`h-screen` 或写死固定行高，确保其嵌入真实业务页时自然流式排布。
4. **核对确认单与冲突单**：
   - 若生成了 `products/<id>/OPEN-QUESTIONS.md`，向产品经理或设计师列出简短待确认清单（标注哪些是实测、哪些是临时推断或待确认的商业字体）；
   - 若增量更新触发了 `products/<id>/CONFLICT-REVIEW.md`（新资料与人工拍板项冲突），**绝不偷偷覆盖**，展示对比单让用户拍板后再决定是否加 `--force-override`。
