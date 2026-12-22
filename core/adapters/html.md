# Adapter: 原生 HTML5 + 语义 CSS + ES6 (`html`)

> 零框架、零打包依赖单页交付栈。配套编译产物 `vanilla-tokens.css` 与 `shell-config.json`，支持内置静态 HTTP 预览与 Playwright 双视口自动体检。

## 1. 样式与 Token 接入方式
- 在 `<head>` 中优先引入同目录（或产品编译目录）的 `<link rel="stylesheet" href="./vanilla-tokens.css" />`，若产品存在 `generated/fonts.css`，同步引入 `<link rel="stylesheet" href="./fonts.css" />`（`preview-page.js --build` 与内置静态服务器均自动复制/托管 `fonts.css` 与本地字体）。该文件已递归展开全部基元变量并内置轻量化 reset，**无需依赖 Tailwind 或 `primitives.css`**。
- 若需单文件邮件/微信分享，可将 `vanilla-tokens.css` 内容内联至 `<style id="mdss-tokens">` 块中。
- 页面局部样式只消费 `var(--background)`、`var(--foreground)`、`var(--primary)`、`var(--border)`、`var(--card)`、`var(--muted-foreground)` 等语义变量，严禁写裸 `#hex` / `rgb()`。

## 2. 高频 B 端核心组件 1:1 映射表
| 业务语义 | 原生 HTML5 + 语义 CSS 写法 | 关键约定 |
| :--- | :--- | :--- |
| Button | `<button type="button" class="btn btn-primary" data-variant="primary">` | 全页仅 1 个 `btn-primary`，其余用 `btn-secondary` / `btn-ghost` |
| Input / Search | `<input type="search" class="field-input" aria-label="...">` | 高度 `var(--control-height)`，圆角 `var(--radius-control)` |
| Select | `<select class="field-select">` | 绑定 `addEventListener('change', ...)` |
| Dialog / Modal | 原生 `<dialog class="mdss-dialog">` 或 `role="dialog" aria-modal="true"` | 支持关闭按钮、遮罩与 `Escape` 键关闭 |
| Drawer | `<aside class="mdss-drawer" role="dialog" hidden>` | 右侧滑出 `max-width: 440px`，打开时锁定焦点 |
| Table | `<div class="table-wrap"><table class="data-table">` | `overflow-x: auto`，数值列 `font-variant-numeric: tabular-nums; text-align: right` |
| Tabs | `<div role="tablist"><button role="tab" aria-selected="true">` | 点击切换 `aria-selected` 与对应面板 `hidden` |
| Badge / Tag | `<span class="badge badge-success">` | 消费 `var(--status-success-fg/bg/border)` 等语义色 |
| Toast | `<div id="toast" class="toast" role="status" aria-live="polite" hidden>` | 操作后展示并 2.5s 自动淡出 |
| Pagination | `<nav aria-label="分页" class="pagination">` | 上下页按钮实时更新 `disabled` 状态 |
| Empty | `<section class="empty-state">`（图标 + 说明 + `btn-secondary`） | **严禁放 `btn-primary`** |
| Skeleton | `<div class="skeleton-row" aria-busy="true">` + `@keyframes pulse` | 模拟表格/卡片真实高度 |
| Card / KPI | `<article class="card">` + `tabular-nums` | 边框 `1px solid var(--border)`，背景 `var(--card)` |
| Dropdown | `<button aria-expanded="false">` + `<div class="menu" hidden>` | 点击外部或 `Escape` 自动收起 |
| Tooltip | 原生 `title` 属性或轻量 `[data-tooltip]` | 不隐藏必要信息 |

## 3. 壳层与导航复用方式
- 读取 `products/<id>/generated/adapters/shell-config.json` 中的 `layout`（`archetype`、`sidebarWidth`、`headerHeight`）与 `navGroups` / `navItems`，用语义 `<header>`、`<aside>`、`<nav>`、`<main>` 还原产品一致壳层。
- 当前激活导航项必须标注 `aria-current="page"`；窄屏通过汉堡按钮切换侧栏抽屉。

## 4. 四态与窄屏响应写法
- 通过 ES6 `<script>` 状态机驱动 `normal` / `loading` / `empty` / `error` 四态切换（附状态切换条或真实筛选联动），保证每个按钮、搜索、分页、抽屉均有真实 `addEventListener` 行为。
- 媒体查询 `@media (max-width: 768px)`：网格退化单列、侧栏收起为抽屉、工具栏 `flex-wrap: wrap`，杜绝 375px 横向溢出。

## 5. 图标、动效与焦点契约
- 优先复用源站已加载的图标资源（`manifest.json` 登记的 `iconStylesheetUrls` 如 Iconfont / FontAwesome / Material Icons / RemixIcon / Iconify 等）；若源站无外部图标字体，则采用精简内联 `<svg width="16" height="16" stroke="currentColor" stroke-width="1.75" fill="none">`（零外部 CDN 依赖）。
- 视觉媒体仅直接引用 `source/media.json` 中探测为 `hotlink-ok` 的远程资源，防盗链（`blocked-403-or-cors`）资源改用本地缓存或回退；源站已有垂直领域库（`manifest.json` 的 `domainLibraries`）允许按需加载对应远程脚本/样式表复用。
- 所有交互控件必须定义 `:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }` 与 `transition: background-color 150ms, border-color 150ms, transform 120ms`。

## 6. 常见反模式红线
- 允许加载源站已使用的图表库远程脚本（`manifest.json` 的 `chartScriptUrl`）或标准图表 CDN，并推荐附带本地离线兜底 `./echarts.min.js`（`preview-page.js` 自动复制/托管）；严禁未声明的野 Hex 色值硬编码。
- 严禁超过 1 个 `btn-primary` / `data-variant="primary"`；严禁保留无事件监听的静态假按钮。

## 7. 单页 KISS 耗时预算、图表组件与质检预览
- **文件数护栏**：单页默认控制在 **1~3 个文件**内（`index.html` + 配套 `vanilla-tokens.css` / 可选脚本），严禁过度拆分或自建外部脚手架。
- **图表组件策略（严禁手写 SVG 统计图表）**：优先加载源站 `manifest.json` 记录的远程图表库地址（`chartScriptUrl`）或标准 CDN，若无则默认加载本地兜底 `<script src="./echarts.min.js"></script>` 并设 `animation: false`；配色遵循“源站固定色盘优先沿用，否则读取 `getComputedStyle` 中的 `--chart-1..5`”。仅 5% 极简微指示器保留纯 HTML/CSS。
- **质检与预览**：目录内多文件一次性校验：`node scripts/verify-page.js <dir-or-file> --product <id> --stack html --strict`；预览执行 `node scripts/preview-page.js <entry> --product <id> --stack html --build --verify-states`。
