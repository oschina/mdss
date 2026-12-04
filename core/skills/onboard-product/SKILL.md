---
name: onboard-product
description: 接手任意新产品时，根据用户手头的零散资料（线上网址、Figma、文档、截图或一句话）建立或增量更新该产品的专属档案包（products/<id>/）。
---

# 新产品建档与增量更新技能 (`onboard-product`)

## 何时使用
- 第一次接手一个非 MoArk 的新产品，需要为它建立配色、字体、业务词典与专属规矩；
- 产品后续补交了新资料（如原先只有网址，现在补了 Figma 或 PRD），或品牌改版换了主色，需要**增量更新但不丢失人工拍板配置**。

## 执行步骤（强制两阶段闭环）
1. **收集手头物料（不挑食）**：哪怕只有一个线上网址、几张截图或一段产品描述都能开工。
2. **阶段 1：脚本确定性实测建基（绝不凭空瞎猜）**：
   - 新建档案运行：
     ```bash
     node scripts/onboard-product.js --id <product-id> --name "<产品名>" --preset <预设> [--url <网址>] [--primary <#主色>]
     ```
   - 补交新资料增量更新运行：
     ```bash
     node scripts/onboard-product.js --id <product-id> --update [--url <新网址>] [--figma <链接>] [--primary <#新主色>] [--trust official|human]
     ```
   - 有 `--url` 实测时，脚本仅生成 100% 确定性的 **全 7 维 Foundations Token（Color / Typography / Spacing & Size / Shape / Elevation / Motion & Interaction / Icons，含实测 `--surface-hover` 扩展令牌）+ 源站真实 `brand-logo.tsx` + 去重无冲突 `components/product-icons.tsx` + 零依赖通用动效原语 `components/motion.tsx`（`AnimatedPresenceSurface` / `SharedViewportMorph`）+ Snapshot 驱动的 `blocks/app-shell.tsx`（含 `max-w-container`、右侧动作区、浮卡/全宽双模式、多层嵌套 Surface 壳层、多列与列间分割线、SVG 图标、真实指针 Hover 背景与圆角、入退场与横向轮换动效）+ `generated/fonts.css`（策略 A）+ Token 换皮通用组件底座**，并落盘 `source/snapshots/<id>/{spec.json, *.png, item-rest.png, item-hover.png}`（含 `surfaceLayers`、`interactionDiffs`、`transitions`）、`source/icons/{index.json, *.svg}`、`source/fonts/fonts.json`、`source/page-sections.json`、`source/interactions.json`、`source/synthesis-brief.md`、`source/reference-desktop.png` 与 `source/reference-fullpage.png`。**脚本不会再往 `blocks/` 与 `templates/` 灌入无关的通用 B 端假模板。**
3. **阶段 2：按场景分流执行 AI 语义抽象（强制执行，未完成不得汇报“档案已就绪”）**：
   - 先根据用户意图区分两种建档模式：
     - **全站完整建档**（用户明确要求“为某 URL 建立完整产品档案”）：执行下方完整 4 项交付，跨页归并抽象全站真实业务区块与核心路由模板。
     - **从 0 到 1 轻量极速建档**（用户意图是“参考某 URL 直接做一个新页面”）：在阶段 1 已产出的完整底座（`Foundations + BrandLogo + ProductIcons + Motion + AppShell + Footer`）之上，阶段 2 仅按需抽象与目标页面强相关的区块并补齐最小必需 `domain.md` 术语，**跳过无关的营销长页区块**，待用户直接进入 `plan-page` 生页与验收。
   - 当阶段 1 生成了 `products/<id>/source/synthesis-brief.md` 时，Agent **必须**完成对应范围的以下 4 项交付：
     1. **通读多页实测素材与 Snapshot 基准**：读取 `products/<id>/tokens.json`、`source/synthesis-brief.md`、`source/snapshots/index.json` 及各 `source/snapshots/<id>/{spec.json, *.png}`、`source/icons/index.json`、`source/fonts/fonts.json`、`source/page-sections.json`、`source/interactions.json`、`source/dom-skeletons/` 以及各代表页参考截图 `source/screenshots/*.png`。
     2. **编写源站真实业务区块（`blocks/` + `stories/blocks/`）**：全站完整建档模式下按全站覆盖率跨页归并去重（不设人为数量上限）；轻量极速建档模式下仅抽象目标页强相关区块与 `Footer`。凡有对应 `source/snapshots/<id>/` 的区块，必须严格对照 `spec.json` 与基准截图还原布局、多层嵌套 `surfaceLayers`、真实 Hover（使用 `hover:bg-surface-hover` 与局部圆角）、SVG 图标（优先复用 `components/product-icons.tsx` 与 `max-w-container`）以及状态迁移动效（优先复用 `components/motion.tsx` 的 `AnimatedPresenceSurface` / `SharedViewportMorph`）；100% 消费本产品 `components/`、`semantic.css` 全 7 维语义 Token 与实测动效曲线，并系统落地 **7 类交互事件与状态矩阵**。配齐对应 `stories/blocks/*.stories.tsx` 并更新 `blocks/README.md`。严禁复制无关的合同台账或 Quick Chat 假积木。
     3. **拼装页面模板（`templates/` + `stories/templates/`）**：全站完整建档模式下复用 `ProductAppShell`（含实测 Header + Footer）与上述真实 Blocks 为核心路由拼装真实页面模板；轻量极速建档模式可跳过无关全站模板，直接进入目标新页面构建。
     4. **填实业务词典与强制 Auto-Repair Loop 闭环（未达标严禁交付）**：根据实测页面内容补齐 `products/<id>/domain.md` 中的真实核心业务实体、常见状态与文案风格；对新建的 Blocks / Templates 逐个运行静态门禁 `node scripts/verify-page.js <文件> --product <id> --strict` 确保零 P0/P1 违规，并对有 Snapshot 基准的组件/区块强制执行 **Auto-Repair Loop（最多 3~5 轮）**：
        - **默认优先使用批量复用命令**一次性校验全部状态与动效（仅启动 1 次 Vite + 1 次 Chromium）：
          ```bash
          node scripts/verify-render.js <文件> --product <id> --snapshot <snapshot-id> --all-states --verify-motion
          ```
          需要连续验收多个 Snapshot 时，使用 `node scripts/verify-render.js --batch <manifest.json>` 共享单个浏览器实例；
        - **必须用 `read_file` 亲自审阅生成的 `side-by-side.png` 三联对比图**（源站 `expected.png` / 本地 `actual.png` / 差异高亮 `diff.png`），并结合 `summary.json`、**6 维全量节点 1:1 审计报告（`layers.audit`）** 与 **去白底前景掩码 + 3×3 分区热力图（`layers.l3`）**，逐项排查漏项、色彩层次错位（ΔE > 10）、水平底栏/平级排版错位、顶部分割线缺失与局部热区异常；
        - 只要存在任意 P0 或三联图肉眼可见差异，立即自动修复代码并重跑验证，**直到全量节点审计 0 P0、前景分区热力达标、且三联图视觉走查零明显差异**，才允许向用户汇报完成；
        - **严禁针对单体截图做破坏真实页面的硬编码**：修复 `ProductFooter` 等可复用区块时，严禁为了凑齐截图视口高度而注入 `min-h-screen`、`h-screen` 或写死固定行高，确保其嵌入真实业务页时自然流式排布。
4. **核对确认单与冲突单**：
   - 若生成了 `products/<id>/OPEN-QUESTIONS.md`，向产品经理或设计师列出简短待确认清单（标注哪些是实测、哪些是临时推断或待确认的商业字体）；
   - 若增量更新触发了 `products/<id>/CONFLICT-REVIEW.md`（新资料与人工拍板项冲突），**绝不偷偷覆盖**，展示对比单让用户拍板后再决定是否加 `--force-override`。
