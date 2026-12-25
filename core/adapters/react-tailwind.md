# Adapter: React 18 + Tailwind CSS (`react-tailwind`)

> 默认参考栈（Reference Stack）。完整支持 Vite 本地编译预览、Playwright 双视口交互体检（`--verify-states`）与官方产品模板晋升。

## 1. 样式与 Token 接入方式
- 样式源：`products/<id>/generated/semantic.css`（及可选 `generated/fonts.css`），由 `workbench` 预览壳自动注入；交付至业务仓库时在全局入口引入该 CSS。
- 语义类映射：背景 `bg-background` / `bg-card` / `bg-muted`，正文 `text-foreground` / `text-muted-foreground`，主色 `bg-primary text-primary-foreground`，边框 `border-border`。
- 禁止在组件或 JSX 中手写 `#hex`、`rgb()`、`hsl()`，所有自定义颜色必须通过 `hsl(var(--...))`（裸 HSL 三元组变量）或 Tailwind 语义类消费。**注意**：`--status-*` / `--promo-*` 本身已是完整色值，直接使用 `bg-status-*-bg text-status-*-fg border-status-*-border` 或 `var(--status-*)`，严禁套 `hsl(var(--status-*))`。

## 2. 高频 B 端核心组件 1:1 映射表
| 业务语义 | 参考实现 / 推荐写法 | 关键约定 |
| :--- | :--- | :--- |
| Button | `Button`（`@/components/ui/button`）或原生 `<button>` | 全页仅 1 个 `variant="default"` 主按钮，其余用 `outline`/`secondary`/`ghost` |
| Input / Search | `Input` / `<input className="h-9 rounded-md border border-input bg-background px-3 text-sm">` | 带明确 `<label>` 或 `aria-label` |
| Select | `Select` / 原生 `<select>` 语义样式 | 高度统一 `h-9`，支持键盘焦点环 |
| Dialog / Modal | `Dialog`（`role="dialog" aria-modal="true"`） | 支持遮罩关闭与 `Escape` 键关闭 |
| Drawer / Sheet | `Sheet`（右侧滑出 `w-full max-w-md`） | 详情抽屉禁止挤压主表导致横向滚动 |
| Table | `Table` + `overflow-x-auto` 容器 | 表头 `text-muted-foreground`，数值列 `tabular-nums text-right` |
| Tabs | `Tabs`（`role="tablist"` / `aria-selected`） | 切换立即更新内容，保留焦点环 |
| Badge / Tag | `Badge` + `--status-*-fg/bg/border` | 状态色语义化，不可用主色蓝冒充成功绿 |
| Toast / Notice | 顶部/右上轻量反馈条（`role="status"`） | 异步操作（保存/导出/复制）必须有可见反馈 |
| Pagination | 简洁上下页 + 页码按钮 | 禁用态 `disabled:opacity-50` |
| Empty | 居中引导卡（图标 + 说明 + 次级按钮） | **严禁放 Primary 按钮**，仅允许 `outline`/`secondary` |
| Skeleton | `animate-pulse rounded bg-muted` 骨架占位 | 保持与真实内容一致的列数与行高 |
| Card | `rounded-lg border border-border bg-card text-card-foreground` | 内边距 `p-4`~`p-6`，层级克制 |
| Tooltip | `title` 或轻浮层（`role="tooltip"`） | 不承载核心交互 |
| Dropdown | 触发按钮 + `aria-expanded` 浮层菜单 | 支持点击外部与 `Escape` 关闭 |
| Stat / KPI Card | `Card` + `tabular-nums` 大字指标 + 趋势徽标 | 仅展示真实业务字段，严禁编造假指标 |

## 3. 壳层与导航复用方式
- 产品存在 `products/<id>/blocks/app-shell.tsx` 时，必须直接 `import { ProductAppShell }` 复用，通过 `activeNavId` 与增量 props（`extraNavItems` / `extraNavGroups`）挂载新页面，严禁复制整套 `<aside><nav>` 或全量覆写 `navGroups`。
- 无独立 `app-shell.tsx` 时（如 `moark`），遵循产品 `rules.md` 布局骨架尺寸（如 60px 顶栏、40px 侧栏项高）。

## 4. 四态与窄屏响应写法
- 必须内置真实交互状态：`normal`、`loading`（骨架屏）、`empty`（无 Primary 按钮）、`error`（重试按钮），可通过状态切换器或筛选条件触发验证。
- 窄屏（375px）策略：多列网格退化为 `grid-cols-1`，工具栏 `flex-wrap`，宽表包 `overflow-x-auto`，禁止产生整页横向滚动条。

## 5. 图标、动效与焦点契约
- 图标优先复用源站已加载的图标资源（`manifest.json` 的 `iconFont` / `iconStylesheetUrls`，如 Iconfont / FontAwesome / Material Icons / Iconify）或产品 `assets/icons` / 宿主图标库；无显式外部/宿主图标时默认使用 `lucide-react`，尺寸 `h-4 w-4` / `h-5 w-5`，`strokeWidth={1.75}`。
- 视觉媒体仅直接引用 `hotlink-ok` 远程资源，防盗链资源回退本地；垂直领域库（`domainLibraries`）优先通过 `--repo <宿主目录>` 或远程资源复用。
- 交互元素必须有 `transition-colors` / `active:scale-[0.98]` 反馈与 `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`。

## 6. 常见反模式红线
- 严禁硬编码 `#2563eb` / `#f8fafc` 等色值；严禁在 `output/` 下私建 `package.json` / `vite.config.*` / `.storybook`。
- 严禁创建超过 120 行的旁路 `.css` 文件或使用 `!important` / `#root` 覆盖主题。
- 严禁堆砌多个 Primary 主按钮；严禁无真实 `onClick`/`onChange` 的死按钮。

## 7. 单页 KISS 耗时预算、图表组件与质检预览
- **文件数护栏**：单页默认控制在 **1~3 个文件**内（入口页 + 可选数据/子组件），严禁过度拆成 6~10 个碎片文件；严禁自建单测、自定义 verifier 或临时预览工程。
- **图表组件策略（严禁手写 SVG 统计图表）**：优先复用产品已有图表库（存量仓库可通过 `preview-page.js --repo <宿主目录>` 挂载宿主 `node_modules`）；无已有库时默认使用 `core/components-kit/chart.tsx`（或 `@/components/ui/chart`）的 `<ProductChart />`（按需注册 `echarts/core`，默认 `animation: false`）。配色遵循“源站写死固定色盘（`manifest.json` 的 `charting.fixedPalette`）优先沿用，否则自动套用 `--chart-1..5`”。仅 5% 极简微指示器（进度条/占比条）保留纯 HTML/CSS。
- **质检与预览**：拆分了子组件时传入页面目录路径一次性校验：`node scripts/verify-page.js <dir-or-file> --product <id> --stack react-tailwind --strict`；预览执行 `node scripts/preview-page.js <entry> --product <id> --stack react-tailwind --build --verify-states`。
