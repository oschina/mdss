# Adapter: Next.js App Router + Tailwind CSS (`nextjs`)

> 面向 Next.js 14/15 App Router 工程栈。本地 `preview-page.js` 自动注入 `next/link`、`next/image`、`next/navigation` 轻量虚拟 alias，支持完整预览与 Playwright 交互体检。

## 1. 样式与 Token 接入方式
- 在 `app/globals.css` 顶部引入 `products/<id>/generated/semantic.css`（及可选 `generated/fonts.css`），确保 Tailwind `tailwind.config.*` 绑定 `hsl(var(--primary))` 等语义色。
- 所有含交互状态（`useState` / `useEffect` / 事件回调）的页面或客户端区块顶部显式声明 `'use client';`。
- 严禁在 TSX/CSS 中硬编码十六进制色值，统一通过 Tailwind 语义类或 `hsl(var(--...))` 消费。**注意**：`--status-*` / `--promo-*` 变量在 `semantic.css` 中本身已是完整色值，请直接使用语义类（如 `bg-status-success-bg text-status-success-fg border-status-success-border`）或 `var(--status-*)`，严禁套 `hsl(var(--status-*))`。

## 2. 高频 B 端核心组件 1:1 映射表
| 业务语义 | Next.js + Tailwind 实现 | 关键约定 |
| :--- | :--- | :--- |
| Link / 导航跳转 | `import Link from 'next/link'` | 站内跳转优先使用 `<Link href="...">`，兼容本地预览虚拟 alias |
| Image / 媒体 | `import Image from 'next/image'` 或标准 `<img>` | 显式声明 `width` / `height` 或 `alt`，防 CLS 抖动 |
| Router / 路由状态 | `usePathname` / `useRouter` / `useSearchParams` (`next/navigation`) | 筛选/Tab 可同步 query 参数；默认提供安全兜底值 |
| Button | 语义 `<button>` 或项目 `Button` 组件 | 全页唯一 1 个 Primary 主按钮，其余用次级/幽灵态 |
| Input / Select | `h-9 rounded-md border border-input bg-background px-3 text-sm` | 绑定 `value` + `onChange`，具备明确标签 |
| Dialog / Drawer | 受控 `open` 状态浮层（`role="dialog" aria-modal="true"`） | 支持 `Escape` 键与遮罩点击关闭 |
| Table | 语义 `<table>` + `overflow-x-auto` 容器 | 表头弱化、数值列 `tabular-nums text-right` |
| Tabs | 受控 `activeTab` + `role="tablist"` / `aria-selected` | 切换即时生效，支持键盘焦点环 |
| Badge / Tag | 语义胶囊（`--status-success-*` / `--status-warning-*` / `--status-danger-*`） | 语义色与业务状态严格对应 |
| Toast / Feedback | 页面右上轻量提示条（`role="status"`） | 提交/复制/导出后给出可见反馈 |
| Pagination | 受控 `page` 状态 + 上下页按钮 | 边界页正确设置 `disabled` |
| Empty | 居中空态卡（图标 + 文案 + 次级引导） | **严禁出现 Primary 主按钮** |
| Skeleton | `animate-pulse bg-muted rounded` 骨架屏 | 避免加载态塌陷 |
| Card / Stat Card | `rounded-lg border border-border bg-card p-5` | 指标使用 `tabular-nums`，严禁虚构字段 |
| Dropdown / Tooltip | 受控菜单（`aria-expanded`）+ `title` 提示 | 支持外部点击关闭 |

## 3. 壳层与导航复用方式
- 本地交付与预览时，若产品含 `products/<id>/blocks/app-shell.tsx`，可直接复用 `ProductAppShell`（增量传 `extraNavItems`/`extraNavGroups`）；迁入真实 Next.js 工程的 `app/(console)/layout.tsx` 时，将壳层提升至共享 Layout，页面本体保留在 `page.tsx`。
- 严禁在 `page.tsx` 内重复手写一套与宿主 Layout 冲突的 `<aside><nav>`。

## 4. 四态与窄屏响应写法
- 单页内完整演示 `normal` / `loading` / `empty` / `error` 四态（在正式接入 Next.js 后可将 `loading` / `error` 拆至同级 `loading.tsx` / `error.tsx`）。
- 窄屏（375px）单列流式排布，工具栏 `flex-wrap`，宽表 `overflow-x-auto`，零横向溢出。

## 5. 图标、动效与焦点契约
- 图标优先复用源站已加载的图标资源（`manifest.json` 的 `iconFont` / `iconStylesheetUrls`，如 Iconfont / FontAwesome / Material Icons / Iconify）或宿主图标库；无显式外部/宿主图标时默认使用 `lucide-react`；所有可交互控件带 `transition-colors`、`active:scale-[0.98]` 与 `focus-visible:ring-2 focus-visible:ring-ring`。
- 视觉媒体仅直接引用 `hotlink-ok` 远程资源，防盗链资源回退本地；垂直领域库（`domainLibraries`）优先通过 `--repo <宿主目录>` 或远程资源复用。

## 6. 常见反模式红线
- 严禁在客户端交互页遗漏 `'use client'`；严禁混用 Pages Router 的 `next/router`（应使用 `next/navigation`）。
- 严禁硬编码色值、严禁私建 `next.config.*` / `package.json`、严禁多 Primary 按钮或死按钮。

## 7. 单页 KISS 耗时预算、图表组件与质检预览
- **文件数护栏**：单页默认控制在 **1~3 个文件**内，严禁过度拆成 6~10 个碎片文件；严禁自建单测、自定义 verifier 或临时预览工程。
- **图表组件策略（严禁手写 SVG 统计图表）**：优先复用产品已有图表库（存量仓库可通过 `preview-page.js --repo <宿主目录>` 挂载宿主 `node_modules`）；无已有库时默认在 `'use client'` 组件中使用 `<ProductChart />`（`core/components-kit/chart.tsx`，客户端安全初始化 + 默认 `animation: false`）。配色遵循“源站固定色盘优先沿用，否则自动套用 `--chart-1..5`”；仅 5% 极简微指示器保留纯 HTML/CSS。
- **质检与预览**：拆分了子组件时传入页面目录路径一次性校验：`node scripts/verify-page.js <dir-or-file> --product <id> --stack nextjs --strict`；预览执行 `node scripts/preview-page.js <entry> --product <id> --stack nextjs --build --verify-states`。
