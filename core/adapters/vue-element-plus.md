# Adapter: Vue 3 (`<script setup>`) + Element Plus (`vue-element-plus`)

> 面向 Vue 3 + Element Plus 企业中后台栈。配套编译产物 `products/<id>/generated/adapters/element-plus.css`（含全语义与 Menu/Table/Card 等高频组件变量、明暗派生色阶与 `--mdss-chart-1..5`）与 `shell-config.json`，支持 `preview-page.js --build --verify-states` 隔离缓存运行时一键预览。

## 1. 样式与 Token 接入方式
- 在宿主 Vue 入口 `main.ts` 中，**在 `element-plus/dist/index.css` 之后**引入 `./element-plus.css`（覆盖 `--el-color-primary` 及 `-light-3/5/7/8/9`、`-dark-2`、背景/边框/文字/圆角与 `html.dark` 暗色变量）；若产品存在 `products/<id>/generated/fonts.css`，同步引入以还原源站字体与图标字体（`preview-page.js` 预览壳已自动注入）。
- 组件内仅使用 Element Plus 语义变量（`var(--el-bg-color)`、`var(--el-bg-color-page)`、`var(--el-text-color-primary)`、`var(--el-text-color-secondary)`、`var(--el-border-color)`、`var(--el-color-primary)`），严禁写裸 `#hex` 色值。

## 2. 高频 B 端核心组件 1:1 映射表
| 业务语义 | Element Plus 组件 | 关键约定 |
| :--- | :--- | :--- |
| Button | `<el-button>` | 全页仅 1 个 `type="primary"` 主按钮，其余用默认 / `plain` / `text` |
| Input / Search | `<el-input v-model="keyword" clearable>` | 配 `prefix-icon="Search"`，即时过滤 |
| Select | `<el-select v-model="status">` + `<el-option>` | 绑定 `clearable` 与合理占位符 |
| Dialog / Modal | `<el-dialog v-model="dialogVisible" width="520px">` | 底部确认按钮仅在弹层内使用，不与页顶主按钮冲突 |
| Drawer | `<el-drawer v-model="drawerVisible" size="460px">` | 承载详情查看与侧滑编辑 |
| Table | `<el-table :data="pagedRows" stripe>` + `<el-table-column>` | 数值列 `align="right"` + `tabular-nums` 类 |
| Tabs | `<el-tabs v-model="activeTab">` + `<el-tab-pane>` | 切换同步过滤数据 |
| Badge / Tag | `<el-tag :type="statusTagType(row.status)" effect="light">` | `success` / `warning` / `danger` / `info` 语义映射 |
| Toast / Notice | `ElMessage.success(...)` / `ElMessage.error(...)` | 异步提交、复制、导出均给出反馈 |
| Pagination | `<el-pagination v-model:current-page="page" layout="total, prev, pager, next" />` | 与列表总数联动 |
| Empty | `<el-empty description="...">` + 默认次级 `<el-button>` | **严禁在空态放 `type="primary"` 按钮** |
| Skeleton | `<el-skeleton :rows="5" animated />` | 用于 `loading` 状态占位 |
| Card / KPI | `<el-card shadow="never">` | 遵循产品极简边框风格，禁用厚重阴影 |
| Tooltip | `<el-tooltip content="..." placement="top">` | 辅助解释缩写与状态 |
| Dropdown | `<el-dropdown @command="onCommand">` + `<el-dropdown-menu>` | 收纳行内次级批量操作 |
| Alert / Error | `<el-alert type="error" :closable="false" show-icon>` + 重试按钮 | 明确错误信息与恢复操作 |

## 3. 壳层与导航复用方式
- 参考 `products/<id>/generated/adapters/shell-config.json` 的 `layout` 与 `navGroups`，使用 `<el-container>` + `<el-aside>`（或 `<el-header>`）+ `<el-menu :default-active="activeNav">` + `<el-main>` 还原产品壳层骨架。
- 窄屏（<768px）隐藏固定 `<el-aside>`，改由顶栏按钮触发 `<el-drawer direction="ltr">` 展示菜单。

## 4. 四态与窄屏响应写法
- 使用 `const viewState = ref<'normal' | 'loading' | 'empty' | 'error'>('normal')` 完整实现四态切换与真实交互（筛选、分页、抽屉、弹层、操作反馈）。
- 栅格使用 `<el-row :gutter="16">` + `<el-col :xs="24" :sm="12" :lg="6">`，宽表自动横向滚动不撑破外层容器。

## 5. 图标、动效与焦点契约
- 图标优先复用源站已加载的图标资源（`manifest.json` 的 `iconFont` / `iconStylesheetUrls`，如 Iconfont / FontAwesome / Material Icons / Iconify）或宿主已有图标库；若无显式远程/宿主图标，默认使用 `@element-plus/icons-vue`（按需导入 `Search` / `Plus` / `Refresh` 等）。
- 视觉媒体仅直接引用 `hotlink-ok` 远程资源，防盗链资源回退本地；垂直领域库（`domainLibraries`）优先通过 `--repo <宿主目录>` 或远程资源复用。
- 保持 Element Plus 内置焦点与过渡体系，不通过 `outline: none` 破坏键盘可达性。

## 6. 常见反模式红线
- 严禁遗漏引入 `element-plus.css` 导致页面退化为 Element 默认蓝 `#409eff`。
- 严禁硬编码 `#hex` 色值、严禁超过 1 个页级 `type="primary"` 按钮、严禁 `!important` 暴力覆写 `.el-*` 内部结构。

## 7. 单页 KISS 耗时预算、图表组件与质检预览
- **文件数护栏**：单页默认控制在 **1~3 个文件**内（`Page.vue` + 可选数据/子组件），严禁过度拆成 6~10 个碎片文件；严禁私建临时 Vite 预览工程、单测或自定义 verifier。
- **图表组件策略（严禁手写 SVG 统计图表）**：优先复用宿主已有图表库（预览加 `--repo <宿主目录>`）；无已有库时直接使用缓存运行时预置的 `echarts/core`（`onMounted` 初始化 + `ResizeObserver` + `onUnmounted` `dispose()`，默认 `animation: false`）。配色遵循“源站固定色盘优先沿用，否则读取 `var(--mdss-chart-1..5)`”；仅 5% 极简微指示器保留纯 HTML/CSS。
- **质检与预览**：拆分了子组件时传入页面目录路径一次性校验：`node scripts/verify-page.js <dir-or-file> --product <id> --stack vue-element-plus --strict`；预览统一走 `node scripts/preview-page.js <entry> --product <id> --stack vue-element-plus --build --verify-states`（本机缓存运行时秒级复用，离线可加 `--no-install` 优雅降级）。
