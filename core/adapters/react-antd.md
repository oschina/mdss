# Adapter: React 18 + Ant Design v5 (`react-antd`)

> 面向 React 18 + Ant Design v5 工程栈。配套编译产物 `products/<id>/generated/adapters/antd-theme.json`（含 `light`/`dark` 全量 16 组件族 Token 与 `charts` 图表色板）与 `shell-config.json`，支持 `preview-page.js --build --verify-states` 隔离缓存运行时一键预览。

## 1. 样式与 Token 接入方式
- 在页面或应用根部导入 `./antd-theme.json`，通过 `<ConfigProvider theme={isDark ? antdTheme.dark : antdTheme.light}>` 注入产品专属主题（暗色模式组合 `theme.darkAlgorithm`）；若产品存在 `products/<id>/generated/fonts.css`，在入口样式中一并引入（`preview-page.js` 预览壳已自动注入）。
- 局部自定义布局通过 `theme.useToken()` 读取 `token.colorBgContainer`、`token.colorBorderSecondary`、`token.colorTextSecondary`、`token.colorPrimary` 等语义 Token，严禁在 TSX/style 中手写 `#hex` 色值。

## 2. 高频 B 端核心组件 1:1 映射表
| 业务语义 | Ant Design v5 组件 | 关键约定 |
| :--- | :--- | :--- |
| Button | `<Button>` | 全页仅 1 个 `type="primary"` 主按钮，其余用 `default` / `text` / `link` |
| Input / Search | `<Input allowClear prefix={<SearchOutlined />} />` | 受控 `value` + `onChange` 实时过滤 |
| Select | `<Select allowClear options={...} />` | 统一样式高度，与筛选栏对齐 |
| Dialog / Modal | `<Modal open={open} onCancel={...} onOk={...}>` | 支持 `Escape` 与遮罩关闭 |
| Drawer | `<Drawer open={open} width={480} onClose={...}>` | 详情查看与侧滑编辑首选 |
| Table | `<Table columns={columns} dataSource={rows} scroll={{ x: 'max-content' }} />` | 数值列 `align: 'right'` + `fontVariantNumeric: 'tabular-nums'` |
| Tabs | `<Tabs activeKey={tab} items={...} onChange={setTab} />` | 使用 v5 `items` API，禁止废弃 `TabPane` |
| Badge / Tag | `<Tag color="success | warning | error | default">` / `<Badge status="..." />` | 严格对应语义状态 |
| Toast / Notice | `message.useMessage()`（`messageApi.success(...)`） | 异步保存/导出/复制必须给可见反馈 |
| Pagination | 内置 `Table` `pagination` 或独立 `<Pagination>` | 展示总数并联动当前页 |
| Empty | `<Empty description="...">` + 次级 `<Button>` | **严禁在空态放 `type="primary"` 按钮** |
| Skeleton | `<Skeleton active paragraph={{ rows: 5 }} />` | 用于 `loading` 态骨架占位 |
| Card / KPI | `<Card bordered>` + `<Statistic>` | 真实业务字段，禁用厚重阴影 |
| Tooltip | `<Tooltip title="...">` | 解释缩写与操作约束 |
| Dropdown | `<Dropdown menu={{ items, onClick }}>` | 使用 v5 `menu` API，收纳次级操作 |
| Alert / Error | `<Alert type="error" showIcon action={<Button size="small">重试</Button>} />` | 明确报错信息与恢复动作 |

## 3. 壳层与导航复用方式
- 读取 `products/<id>/generated/adapters/shell-config.json` 的 `layout` 与 `navGroups`，使用 `<Layout>` + `<Layout.Sider>`（或 `<Layout.Header>`）+ `<Menu selectedKeys={[activeNav]} items={...} />` + `<Layout.Content>` 还原产品壳层骨架。
- 窄屏（`Grid.useBreakpoint()` 检测 `!screens.md`）自动折叠侧栏为 `<Drawer placement="left">` 抽屉导航。

## 4. 四态与窄屏响应写法
- 通过 `useState<'normal' | 'loading' | 'empty' | 'error'>('normal')` 完整实现四态展示与恢复交互。
- 栅格使用 `<Row gutter={[16, 16]}>` + `<Col xs={24} sm={12} lg={6}>`，`<Table scroll={{ x: 'max-content' }} />` 避免 375px 横向撑破。

## 5. 图标、动效与焦点契约
- 图标优先复用源站已加载的图标资源（`manifest.json` 的 `iconFont` / `iconStylesheetUrls`，如 Iconfont / FontAwesome / Material Icons / Iconify）或宿主已有图标库；若无显式远程/宿主图标，默认使用 `@ant-design/icons`（如 `SearchOutlined`、`PlusOutlined`、`ReloadOutlined`）。
- 视觉媒体仅直接引用 `hotlink-ok` 远程资源，防盗链资源回退本地；垂直领域库（`domainLibraries`）优先通过 `--repo <宿主目录>` 或远程资源复用。
- 遵循 AntD v5 键盘焦点环与 motion Token，禁止全局 `outline: none` 破坏无障碍访问。

## 6. 常见反模式红线
- 严禁绕过 `<ConfigProvider theme={...}>` 导致页面退化为 AntD 默认蓝 `#1677ff`。
- 严禁使用 AntD v4 废弃写法（`TabPane` / `overlay`）；严禁硬编码 `#hex` 色值、多 Primary 按钮或无交互死按钮。

## 7. 单页 KISS 耗时预算、图表组件与质检预览
- **文件数护栏**：单页默认控制在 **1~3 个文件**内（`Page.tsx` + 可选数据/子组件），严禁过度拆成 6~10 个碎片文件；严禁私建临时 Vite 预览工程、单测或自定义 verifier。
- **图表组件策略（严禁手写 SVG 统计图表）**：优先复用宿主已有图表库（如 `@ant-design/charts` / `echarts`，预览加 `--repo <宿主目录>`）；无已有库时直接使用缓存运行时预置的 `echarts/core`（默认 `animation: false`）。配色遵循“源站固定色盘优先沿用，否则使用 `antdTheme.charts`”；仅 5% 极简微指示器保留纯 HTML/CSS。
- **质检与预览**：拆分了子组件时传入页面目录路径一次性校验：`node scripts/verify-page.js <dir-or-file> --product <id> --stack react-antd --strict`；预览统一走 `node scripts/preview-page.js <entry> --product <id> --stack react-antd --build --verify-states`（本机缓存运行时秒级复用，离线可加 `--no-install` 优雅降级）。
