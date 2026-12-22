# Adapter: Vue 3 (`<script setup>`) + Ant Design Vue v4 (`vue-antd`)

> 面向 Vue 3 + Ant Design Vue v4 工程栈。配套编译产物复用 `products/<id>/generated/adapters/antd-theme.json`（含 `light`/`dark` 全量 16 组件族 Token 与 `charts` 图表色板）与 `shell-config.json`，支持 `preview-page.js --build --verify-states` 隔离缓存运行时一键预览。

## 1. 样式与 Token 接入方式
- 在页面或应用根部导入 `./antd-theme.json`，通过 `<a-config-provider :theme="isDark ? darkTheme : antdTheme.light">` 注入产品专属主题（暗色模式组合 `theme.darkAlgorithm`）；若产品存在 `products/<id>/generated/fonts.css`，在入口样式中一并引入（`preview-page.js` 预览壳已自动注入）。
- 局部自定义布局通过 `theme.useToken()` 读取 `token.value.colorBgContainer`、`token.value.colorBorderSecondary`、`token.value.colorTextSecondary`、`token.value.colorPrimary` 等语义 Token，严禁在模板或 `<style>` 中手写 `#hex` 色值。

## 2. 高频 B 端核心组件 1:1 映射表
| 业务语义 | Ant Design Vue v4 组件 | 关键约定 |
| :--- | :--- | :--- |
| Button | `<a-button>` | 全页仅 1 个 `type="primary"` 主按钮，其余用 `default` / `text` / `link` |
| Input / Search | `<a-input v-model:value="keyword" allow-clear>` | 配 `<template #prefix><SearchOutlined /></template>`，实时过滤 |
| Select | `<a-select v-model:value="status" allow-clear :options="options" />` | 统一样式高度，与筛选栏对齐 |
| Dialog / Modal | `<a-modal v-model:open="modalOpen" @ok="handleOk">` | 使用 v4 `v-model:open`，支持 `Escape` 与遮罩关闭 |
| Drawer | `<a-drawer v-model:open="drawerOpen" :width="480">` | 详情查看与侧滑编辑首选 |
| Table | `<a-table :columns="columns" :data-source="rows" :scroll="{ x: 'max-content' }" />` | 数值列 `align: 'right'` + `tabular-nums` |
| Tabs | `<a-tabs v-model:activeKey="activeTab">` + `<a-tab-pane>` | 切换同步过滤数据 |
| Badge / Tag | `<a-tag color="success | warning | error | default">` / `<a-badge status="..." />` | 严格对应语义状态 |
| Toast / Notice | `message.success(...)` / `message.error(...)` | 异步保存/导出/复制必须给可见反馈 |
| Pagination | 内置 `a-table` `:pagination` 或独立 `<a-pagination>` | 展示总数并联动当前页 |
| Empty | `<a-empty description="...">` + 次级 `<a-button>` | **严禁在空态放 `type="primary"` 按钮** |
| Skeleton | `<a-skeleton active :paragraph="{ rows: 5 }" />` | 用于 `loading` 态骨架占位 |
| Card / KPI | `<a-card :bordered="true">` + `<a-statistic>` | 真实业务字段，禁用厚重阴影 |
| Tooltip | `<a-tooltip title="...">` | 解释缩写与操作约束 |
| Dropdown | `<a-dropdown>` + `<template #overlay><a-menu @click="onMenuClick">` | 收纳行内次级批量操作 |
| Alert / Error | `<a-alert type="error" show-icon>` + 重试 `<a-button size="small">` | 明确报错信息与恢复动作 |

## 3. 壳层与导航复用方式
- 读取 `products/<id>/generated/adapters/shell-config.json` 的 `layout` 与 `navGroups`，使用 `<a-layout>` + `<a-layout-sider>`（或 `<a-layout-header>`）+ `<a-menu v-model:selectedKeys="selectedKeys" :items="menuItems" />` + `<a-layout-content>` 还原产品壳层骨架。
- 窄屏（<768px）隐藏固定侧栏，由顶栏按钮触发 `<a-drawer placement="left">` 抽屉导航。

## 4. 四态与窄屏响应写法
- 通过 `const viewState = ref<'normal' | 'loading' | 'empty' | 'error'>('normal')` 完整实现四态展示与恢复交互。
- 栅格使用 `<a-row :gutter="[16, 16]">` + `<a-col :xs="24" :sm="12" :lg="6">`，`<a-table :scroll="{ x: 'max-content' }" />` 避免 375px 横向撑破。

## 5. 图标、动效与焦点契约
- 图标优先复用源站已加载的图标资源（`manifest.json` 的 `iconFont` / `iconStylesheetUrls`，如 Iconfont / FontAwesome / Material Icons / Iconify）或宿主已有图标库；若无显式远程/宿主图标，默认使用 `@ant-design/icons-vue`（如 `SearchOutlined`、`PlusOutlined`、`ReloadOutlined`）。
- 视觉媒体仅直接引用 `hotlink-ok` 远程资源，防盗链资源回退本地；垂直领域库（`domainLibraries`）优先通过 `--repo <宿主目录>` 或远程资源复用。
- 遵循 Ant Design Vue v4 键盘焦点环与 motion Token，禁止全局 `outline: none` 破坏无障碍访问。

## 6. 常见反模式红线
- 严禁绕过 `<a-config-provider :theme="...">` 导致页面退化为 AntD 默认蓝 `#1677ff`。
- 严禁使用 v3 废弃 `v-model:visible`（v4 统一 `v-model:open`）；严禁硬编码 `#hex` 色值、多 Primary 按钮或 `!important` 暴力覆写。

## 7. 单页 KISS 耗时预算、图表组件与质检预览
- **文件数护栏**：单页默认控制在 **1~3 个文件**内（`Page.vue` + 可选数据/子组件），严禁过度拆成 6~10 个碎片文件；严禁私建临时 Vite/Vue 预览工程、单测或自定义 verifier。
- **图表组件策略（严禁手写 SVG 统计图表）**：优先复用宿主已有图表库（预览加 `--repo <宿主目录>`）；无已有库时直接使用缓存运行时预置的 `echarts/core`（`onMounted` 初始化 + `ResizeObserver` + `onUnmounted` `dispose()`，默认 `animation: false`）。配色遵循“源站固定色盘优先沿用，否则使用 `antdTheme.charts`”；仅 5% 极简微指示器保留纯 HTML/CSS。
- **质检与预览**：拆分了子组件时传入页面目录路径一次性校验：`node scripts/verify-page.js <dir-or-file> --product <id> --stack vue-antd --strict`；预览统一走 `node scripts/preview-page.js <entry> --product <id> --stack vue-antd --build --verify-states`（本机缓存运行时秒级复用，离线可加 `--no-install` 优雅降级）。
