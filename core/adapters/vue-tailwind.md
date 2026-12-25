# Adapter: Vue 3 (`<script setup>`) + Tailwind CSS (`vue-tailwind`)

> 面向 Vue 3 + Tailwind CSS 工程栈（单文件组件 `.vue`）。复用 `products/<id>/generated/semantic.css` 与 `shell-config.json`，支持 `verify-page.js --stack vue-tailwind --strict` 严格静态质检与 `preview-page.js --build --verify-states` 隔离缓存运行时一键预览。

## 1. 样式与 Token 接入方式
- 在宿主 Vue 项目入口 `main.ts`（或全局 `style.css`）引入 `products/<id>/generated/semantic.css`（及可选 `generated/fonts.css`），Tailwind 配置沿用 `hsl(var(--primary))` 等语义色映射。
- 组件采用 `<script setup lang="ts">`，样式优先使用 Tailwind 语义工具类（`bg-background`、`bg-card`、`text-foreground`、`text-muted-foreground`、`border-border`、`bg-primary text-primary-foreground`、`bg-status-success-bg text-status-success-fg border-status-success-border`）；`--status-*` / `--promo-*` 本身是完整色值，严禁外包 `hsl(...)`。
- `<style scoped>` 仅用于极少量 keyframes 或局部过渡，严禁在 `<template>` 或 `<style>` 中手写 `#hex` / `rgb()`。

## 2. 高频 B 端核心组件 1:1 映射表
| 业务语义 | Vue 3 + Tailwind 推荐写法 | 关键约定 |
| :--- | :--- | :--- |
| Button | 语义 `<button type="button" :class="...">` 或宿主 `UiButton` | 全页唯一 1 个主按钮（`bg-primary text-primary-foreground`） |
| Input / Search | `<input v-model="keyword" class="h-9 rounded-md border border-input bg-background px-3 text-sm" />` | 绑定 `v-model` 与清晰 `aria-label` |
| Select | `<select v-model="statusFilter" class="h-9 rounded-md border border-input bg-background px-3 text-sm">` | 选项变动即时触发 `computed` 过滤 |
| Dialog / Modal | `<Teleport to="body">` + `v-if="dialogOpen"`（`role="dialog" aria-modal="true"`） | 监听 `keydown.esc` 与遮罩 `@click.self` 关闭 |
| Drawer | `<Teleport to="body">` 右侧抽屉 `w-full max-w-md` | 详情查看不挤压主表 |
| Table | `overflow-x-auto` + 语义 `<table>` + `v-for` 渲染 | 数值列 `tabular-nums text-right`，行悬停 `hover:bg-muted/50` |
| Tabs | `role="tablist"` + `:aria-selected="activeTab === tab.id"` | `@click="activeTab = tab.id"` 实时切换 |
| Badge / Tag | 语义胶囊类，绑定状态映射对象 | 消费 `--status-*-fg/bg/border` |
| Toast | 响应式 `toastMessage = ref('')` + `<Transition>` 浮层（`role="status"`） | 异步动作后提示并自动清空 |
| Pagination | `currentPage = ref(1)` + 上下页 `@click` 按钮 | 边界 `:disabled` 防越界 |
| Empty | `v-if="viewState === 'empty'"` 居中引导卡 | **严禁放置 Primary 主按钮** |
| Skeleton | `v-if="viewState === 'loading'"` + `animate-pulse bg-muted` | 保持骨架与列表视觉高度一致 |
| Card / KPI | `rounded-lg border border-border bg-card p-5` | 真实业务字段 + `tabular-nums` |
| Dropdown | `menuOpen = ref(false)` + `:aria-expanded="menuOpen"` | 选中项后自动关闭菜单 |
| Tooltip | `:title="..."` 或轻量浮层 | 不隐藏关键操作说明 |

## 3. 壳层与导航复用方式
- 读取 `products/<id>/generated/adapters/shell-config.json` 的 `layout` 与 `navGroups`/`navItems`，在 SFC 中声明对应 `navGroups` 常量并以 `<header>` / `<aside>` / `<nav>` 还原产品壳层骨架；接入宿主工程后可直接替换主内容区接入宿主 `Layout.vue`。
- 激活导航项标注 `:aria-current="item.id === activeNav ? 'page' : undefined"`。

## 4. 四态与窄屏响应写法
- 用 `const viewState = ref<'normal' | 'loading' | 'empty' | 'error'>('normal')` 完整覆盖四态并提供交互切换/重试；`error` 态提供次级“重新加载”按钮。
- 窄屏（375px）：网格 `grid-cols-1 md:grid-cols-3`、工具栏 `flex-wrap`、表格 `overflow-x-auto`、侧栏支持移动端抽屉显隐。

## 5. 图标、动效与焦点契约
- 图标优先复用源站已加载的图标资源（`manifest.json` 的 `iconFont` / `iconStylesheetUrls`，如 Iconfont / FontAwesome / Material Icons / Iconify）或宿主已有图标库；无显式外部/宿主图标时默认使用 `lucide-vue-next`（尺寸 `class="h-4 w-4"`，`:stroke-width="1.75"`）。
- 视觉媒体仅直接引用 `hotlink-ok` 远程资源，防盗链资源回退本地；垂直领域库（`domainLibraries`）优先通过 `--repo <宿主目录>` 或远程资源复用。
- 所有按钮与交互项带 `transition-colors active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`。

## 6. 常见反模式红线
- 严禁在 `.vue` 中 `import` `.tsx` 参考栈壳层；严禁硬编码 `#hex` 色值。
- 严禁超长 `<style>` 布局绕过（>120 行）或使用 `!important` 覆盖主题；严禁无 `@click`/`v-model` 的死控件。

## 7. 单页 KISS 耗时预算、图表组件与质检预览
- **文件数护栏**：单页默认控制在 **1~3 个文件**内（`Page.vue` + 可选数据/子组件），严禁过度拆成 6~10 个碎片文件；严禁在 `output/` 下私建临时 Vite/Vue 预览工程、单测或自定义 verifier。
- **图表组件策略（严禁手写 SVG 统计图表）**：优先复用宿主已有图表库（预览加 `--repo <宿主目录>` 挂载宿主 `node_modules`）；无已有库时直接使用缓存运行时预置的 `echarts/core`（在 `onMounted` 初始化 + `ResizeObserver` + `onUnmounted` `dispose()`，默认 `animation: false`）。配色遵循“源站固定色盘优先沿用，否则读取 `--chart-1..5`”；仅 5% 极简微指示器保留纯 HTML/CSS。
- **质检与预览**：拆分了子组件时传入页面目录路径一次性校验：`node scripts/verify-page.js <dir-or-file> --product <id> --stack vue-tailwind --strict`；预览统一走 `node scripts/preview-page.js <entry> --product <id> --stack vue-tailwind --build --verify-states`（本机缓存运行时秒级复用，离线可加 `--no-install` 优雅降级）。
