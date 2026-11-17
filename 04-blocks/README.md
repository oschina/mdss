# 区块 (Blocks)

block 是由组件（Components）拼装而成的高内聚业务片段。
MDSS 的 Block 严格遵循 **「不凭空编造，从 MoArk 真实生产页面与 Figma 规范中抽取共性」** 的原则。

把每个 MoArk 业务页面想成**一摞清晰命名的 Block**：
一个顶栏、一个侧栏、一个页面标头、一组指标卡、一个工具行、一个网格/表格、一个空状态容灾卡。当你能给页面每一部分精准起名字，Agent 就能照着这些积木一块一块零偏差搭建。

---

## 文档模板

```markdown
# <block 名>

## 用途
一句话说明这个 block 是什么、出现在哪、解决什么问题。

## 依赖的组件 (Components)
- …

## 真实视觉规范与 Token 映射
| 区域 / 元素 | 规范值 / 变量 | Tailwind 对应 | 备注 |

## 结构解构 (ASCII Diagram)

## 代码示例 (TSX)
```

---

## 全量已入库区块索引 (23 个核心业务区块)

### 1. 全局框架与导航类 (Shell & Navigation)
- [nav-shell](./nav-shell.md) — 控制台全局布局外壳（顶层组合 global-nav + sidebar + 主内容自适应滚动区）
- [global-nav](./global-nav.md) — 全局顶栏（严格 60px 高度，含 Logo、组织微标签切换器、产品主导航、40px 搜索/通知按钮与头像）
- [sidebar](./sidebar.md) — 垂直侧边栏（严格 272px 宽度，含顶置工作台、带(+)快捷新建按钮的资源分组、严格 40px 单项高度锁定 h-10、数量徽标）
- [page-header](./page-header.md) — 统一页面标头（面包屑 + 24px 大标题 + 分类微标 + 承载页面唯一实心 Primary 按钮）
- [global-footer](./global-footer.md) — 全局统一页脚（覆盖全站公共门户，5 业务分组、双重备案号与多语言切换）

### 2. 筛选与操作检索类 (Filter & Toolbar)
- [filter-chip-group](./filter-chip-group.md) — 分类筛选胶囊组（横向多维度过滤，严格 32px 高度，全圆角，选中项蓝边蓝字浅蓝底，全量 18 真实分类）
- [toolbar-row](./toolbar-row.md) — 列表工具行（排序选择 + 搜索输入带一键清空 + 网格/列表视图切换，高度绝对齐平 h-9 / 36px）
- [invoice-summary-banner](./invoice-summary-banner.md) — 待开票汇总通栏横梁区块（Node 1:44758 / 1:44368，高 70px 浅灰底边线横梁 bg-slate-50，左侧等宽大数字展示「待开票金额：X 元」，右侧承载页面唯一实心 Primary 按钮「申请开票」或双动作）
- [floating-action-buttons](./floating-action-buttons.md) — 悬浮辅助操作组（右下角常驻在线客服与反馈圆形按钮）

### 3. 数据展示与实体卡片类 (Cards & Data Display)
- [hero-banner](./hero-banner.md) — 首屏营销与价值号召区块（超大标题 + 特性胶囊 + 双 CTA 行，单页唯一 Primary 按钮）
- [model-card](./model-card.md) — 核心模型卡片（贴角推荐挂标、左图右两行排布、单价 /M、两行截断、能力胶囊带箭头）
- [app-card](./app-card.md) — 应用市场卡片（48px 大圆角应用图标、官方认证标、两行简介、热度指标与体验按钮）
- [stats-metric-card](./stats-metric-card.md) — 指标概览卡片（工作台总览与报表核心卡，24px 加粗等宽大数字，红/绿趋势微标）
- [overview-metric-grid](./overview-metric-grid.md) — 工作台总览核心指标卡片群（Node 923:11603 / 1:80800，4 联排资产概览卡，带 48px 正方图符、指标计数与右上角快捷新建 `+` 按钮，支持空态展示与骨架屏，下方可无缝承接趋势图表）
- [config-spec-selector](./config-spec-selector.md) — 算力与模型微调实例规格选配区块（Node 17437:45854 / 1:63715，卡片式单选网格，支持当前选中项蓝边高亮 border-primary bg-blue-50/20、售罄库存不足禁用态与即时费用换算）
- [usage-trend-chart](./usage-trend-chart.md) — 用量与负载趋势图表（响应式轻量自适应 SVG 架构，支持 Token/调用量/费用三维度切换、悬浮准星 Tooltip 与 Top 模型分布条）
- [quota-usage-card](./quota-usage-card.md) — 配额用量监控卡（Token 包与算力时数用量，数字比例 + 动态阈值预警进度条）

### 4. 容器与数据管理类 (Containers & Table Shell)
- [data-table-shell](./data-table-shell.md) — 通用数据表格区块（40px 浅灰表头、复选框批量操作、状态角标列、行末 `...` 操作菜单、底部分页条）
- [expandable-data-table](./expandable-data-table.md) — 主从折叠展开数据表格（开放式主表 + 内嵌调用流水/从属子表展开抽屉，colSpan 通栏包裹与弱对比背景）
- [dialog-modal](./dialog-modal.md) — 通用表单对话框（居中 512px 弹窗、表单布局、取消与唯一主提交按钮）
- [api-key-dialog-modal](./api-key-dialog-modal.md) — 访问令牌与凭证管理弹窗族（支持创建多维度授权令牌、Secret 仅展示一次安全警告及一键复制、破坏性撤销二次确认对话框）
- [code-snippet-box](./code-snippet-box.md) — 多语言代码调用示例块（cURL / Python / Node.js 切换，纯黑 Menlo 字体，1.8 秒自动复位复制反馈）
- [empty-state-card](./empty-state-card.md) — 标准空状态与容灾卡（居中 48px 圆底图标 + 16px 标题 + 解释说明 + 严格 Outline 次要重置按钮）
