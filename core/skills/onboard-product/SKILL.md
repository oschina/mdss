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
   - 有 `--url` 实测时，脚本仅生成 100% 确定性的 **全 7 维 Foundations Token（Color / Typography / Spacing & Size / Shape / Elevation / Motion & Interaction / Icons）+ 源站真实 `brand-logo.tsx` + 源站真实 `app-shell.tsx`（顶栏下拉浮层脱离文档流且平滑过渡）+ Token 换皮通用组件底座**，并输出 `source/page-sections.json`、`source/interactions.json`、`source/synthesis-brief.md`、`source/reference-desktop.png` 与 `source/reference-fullpage.png`。**脚本不会再往 `blocks/` 与 `templates/` 灌入无关的通用 B 端假模板。**
3. **阶段 2：AI 语义抽象生成全站真实 Blocks 与 Templates（强制执行，未完成不得汇报“档案已就绪”）**：
   - 当阶段 1 生成了 `products/<id>/source/synthesis-brief.md` 时，Agent **必须**继续完成以下 4 项交付，才能向用户汇报建档完成：
     1. **通读多页实测素材**：读取 `products/<id>/tokens.json`、`source/synthesis-brief.md`、`source/page-sections.json`（含入口页与同源代表页的完整区块清单）、`source/interactions.json`（含顶栏 Hover 子菜单、Hover/Active 差值、Tab 键盘 `focus-visible` 焦点环、实测动效曲线、滚动吸顶态与 7 类交互状态矩阵）、`source/dom-skeletons/` 以及各代表页参考截图 `source/screenshots/*.png`。
     2. **按全站覆盖率编写源站真实业务区块（`blocks/` + `stories/blocks/`）**：跨页归并去重——源站有多少种真实可复用的业务区块（如 Hero、Pricing Tier Grid、Feature Comparison Matrix、Customer Proof / Logo Wall、Solutions Grid、Resources Cards、FAQ Accordion、CTA Banner、Footer 等），就完整抽象出多少个高复用 TSX 区块，**不设人为数量上限**。所有区块 100% 消费本产品 `components/`、`semantic.css` 全 7 维语义 Token 与实测动效曲线（`duration-fast` / `duration-normal` / `duration-panel` / `ease-smooth`），并系统落地 **7 类交互事件与状态矩阵**（① 指针态 `hover`/`group-hover`/`active` 按压反馈；② 键盘与焦点态 `focus-visible`/`Escape`/`Enter`/`Arrow`；③ 选择与展开态 `role="tab"`+`aria-selected`/`aria-pressed`/`aria-expanded`；④ 表单校验态 `focus`/`aria-invalid`/`disabled`；⑤ 滚动与视口响应态；⑥ 浮层 `absolute`/`fixed` 脱离文档流+平滑入退场；⑦ 异步加载骨架屏与空态重置），严禁产出不可点击的死 Tab/死按钮或挤动文档流的下拉层。配齐对应 `stories/blocks/*.stories.tsx` 并更新 `blocks/README.md`。严禁复制无关的合同台账或 Quick Chat 假积木。
     3. **拼装覆盖全站核心路由的真实页面模板（`templates/` + `stories/templates/`）**：复用 `ProductAppShell`（含实测 Header + Footer）与上述真实 Blocks，为每个代表性页面类别/一级导航路由拼装对应的真实页面模板，配齐 `stories/templates/*.stories.tsx` 并更新 `templates/README.md`。
     4. **填实业务词典与自动质检**：根据实测页面内容补齐 `products/<id>/domain.md` 中的真实核心业务实体、常见状态与文案风格；对新建的 Blocks / Templates 逐个运行 `node scripts/verify-page.js <文件> --product <id> --strict` 确保零 P0/P1 违规。
4. **核对确认单与冲突单**：
   - 若生成了 `products/<id>/OPEN-QUESTIONS.md`，向产品经理或设计师列出简短待确认清单（标注哪些是实测、哪些是临时推断或待确认的商业字体）；
   - 若增量更新触发了 `products/<id>/CONFLICT-REVIEW.md`（新资料与人工拍板项冲突），**绝不偷偷覆盖**，展示对比单让用户拍板后再决定是否加 `--force-override`。
