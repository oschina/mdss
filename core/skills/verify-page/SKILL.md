---
name: verify-page
description: 在 AI 写完或改完任何产品业务页面后，运行自动化静态质检（拦截 AI 廉价感、多主按钮、幽灵变量、硬编码色阶），按精准行号完成自修闭环。
---

# 页面自动质检技能 (`verify-page`)

## 核心原则
**先靠程序抓出 80% 客观毛病，再交给人做审美与业务终审。**

## 执行步骤（两层质检门禁）
1. **第 1 层：静态代码门禁（零依赖秒级扫描）**：
   ```bash
   node scripts/verify-page.js <页面文件或目录路径> --product <product-id> --strict
   ```
   - **P0（阻断级，必须全清零）**：多 Primary 主按钮、AI 廉价紫蓝/蓝青渐变、Emoji 充当图标、编造假指标/Lorem 占位文案、幽灵 CSS 变量、非法错版 Tailwind 类名、死交互按钮、非脱离文档流下拉菜单、未复用 `ProductAppShell` / 覆写顶栏或全量覆写侧栏（`sidebar-nav-overridden` / `duplicate-local-sidebar-shell`）、**未通过壳层三联对比验收硬拦截（`unverified-product-shell-snapshot`：产品存在 `requiredForGate: true` 或 `app-shell`/`footer` 快照但缺失有效 `verify-receipts.json` 凭证、或对应 TSX/`brand-logo.tsx` 已被修改导致 SHA-256 失配，校验 `products/<id>/blocks/` 本身自动豁免，显式 `--skip-render-gate` 可跳过）**、交付目录私建预览脚手架（`output-private-scaffold`：`.storybook/`、`tsconfig.json`、`*.stories.tsx`）、交付页旁路 CSS 臃肿/布局绕过/权重 hack（`sidecar-css-bloat` / `sidecar-css-layout-bypass` / `sidecar-css-specificity-hack`）；
   - **P1（建议级，强烈建议清零）**：硬编码原始 Tailwind 色阶、内联裸十六进制色值、旁路 CSS 硬编码色值或像素字号、数据列表页疑似遗漏骨架屏/空状态、缺失过渡动效、语言不一致。
2. **第 2 层：渲染态 6+1 全维度审计与三联图多模态视觉门禁（有 Snapshot 基准时强制执行）**：
   ```bash
   node scripts/verify-render.js <TSX或Story文件路径> --product <product-id> --snapshot <snapshot-id> [--state rest|open:Solutions] [--verify-motion]
   # 或通过 verify-page.js 一步桥接：
   node scripts/verify-page.js <文件路径> --product <product-id> --strict --render --snapshot <snapshot-id>
   ```
   - **L1 DOM 结构门禁（P0）**：核验关键槽位、列数、菜单项数与 SVG 图标覆盖率；
   - **L2 ComputedStyle 数值门禁（P0/P1）**：核验容器宽/高、浮层模式（`floating-card` vs `full-width`）、圆角、阴影、**多层嵌套 Surface 壳层数（`surfaceLayers`）** 以及 **真实指针 `page.mouse.move` 实测 Hover 背景色 ΔE 色差与局部圆角**；
   - **Audit 6 维全量节点 1:1 审计（P0/P1）**：对区域内所有可见文本节点做 1:1 文本对齐，拦截漏项（P0）、水平平级行组变竖排/Y 坐标漂移（P0）、逐节点文字色彩 ΔE > 10 错位（P0）、逐节点字号偏差 > 1px（P0）与底栏顶部分割线/四向边框缺失（P0）；
   - **L3 前景掩码 + 3×3 分区热力 Pixel Diff + 三联对比图**：产出 `actual.png`、`expected.png`、`diff.png` 与垂直堆叠三联图 **`side-by-side.png`**，计算去白底前景掩码差异率（`foregroundDiffRatio`）与 9 格分区热力网格（`gridHeatmap`），消除白底均值稀释；
   - **L4 Motion 动效门禁（P0）**：在不禁用 CSS 动画的通道下，通过 `document.getAnimations({ subtree: true })` 核验入退场（`enter`/`exit`）`opacity`/`transform` 动画、横向切换时的共享视口 `width`/`height` 平滑变形及方向性 `translateX` 内容轮换动效。
3. **强制 Auto-Repair Loop 与验收凭证闭环（最多 3~5 轮）**：
   - 每次生成或修改组件并跑完 `verify-render.js` 后，Agent **必须通过 `read_file` 亲自审阅 `side-by-side.png` 三联对比图**，结合 6 维全量节点审计报告与 3×3 分区热力图列出所有机器与肉眼差异；
   - 逐条自动修复并重跑验证，最多自动迭代 **3~5 轮**，**直到全量节点审计 0 P0、L1/L2/L4 全绿、前景分区热力达标且三联图肉眼零明显差异**，此时 `verify-render.js` 自动写入带 SHA-256 哈希防篡改的 `source/snapshots/verify-receipts.json`，解锁 `mdss-build.js --dense`、`verify-page.js --strict` 与 `preview-page.js --verify-states` 业务页门禁；若超限仍有业务语义争议，直接呈报人类拍板。
4. **验收通过后沉淀**：若验收中发现新的产品专属偏好，顺手调用 `evolve-pack.js add-rule` 记入档案。
