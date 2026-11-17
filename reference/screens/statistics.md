# reference/screens — 用量统计与分析 (statistics)

**URL**: `https://moark.com/oschina/dashboard/statistics`  
**页面标题**: `用量统计与分析 - 工作台 - 模力方舟（Gitee AI）`  
**状态**: 第三个垂直切片 ✅ 真实生产页面 1:1 拆解与规范对齐 (2026-11-12)  
**主题**: 原生支持深浅双主题 (浅色模式为标准基准，深色模式遵循 `02-semantic/semantic.css`)  

这是一个专为企业级开发者、架构师与组织管理员设计的 **AI 计量中心与用量透视控制台页面**。页面集成了高频时间跨度筛选（DateRangePicker）、四维核心指标看板矩阵、自适应 SVG 时序用量趋势图表（Token/请求/费用三维度切换及悬浮准星 Tooltip），以及严格遵循 `AGENTS.md` 铁律的开放式无边框调用计量明细表格。

---

## 页面结构(自上而下)

1. **顶部全局导航条 (global-nav)**
   - 严格 60px 高度。
   - 左侧品牌 Logo + 组织选择器（当前选中为 `开源中国`，具备“切换工作台”入口）。
   - 主航道导航序列（`产品`、`模型广场`、`算力市场`、`模型微调`、`PocketClaw`[带红色 HOT 徽标]、`文档`），**在视口中绝对水平居中**。
   - 右侧 40×40px 正圆形（`rounded-full`）快捷搜索、异步任务、通知铃铛与用户头像。

2. **左侧垂直侧边栏 (sidebar)**
   - 严格 272px 宽度，组织工作台顶置（`开源中国 · 组织`）。
   - 业务分组（资源 / 治理 / 费用 / 团队与安全）。
   - 当前高亮激活项：**费用** 分组下的 **「用量统计与分析」**；
   - 激活样式严格遵守 `AGENTS.md`：**中性灰底（`bg-slate-100 dark:bg-slate-800`）+ 深色字（`text-slate-900 font-semibold dark:text-white`）**，单项锁定 40px 高度（`h-10`，内边距 `px-3 py-2`，规则 46），强制单行防折行（`whitespace-nowrap flex-nowrap`）。

3. **通栏页面标头 (page-header)**
   - **横向 100% 撑满 Main Area 宽度**，浅灰背景（`bg-slate-50 dark:bg-slate-900`）与底边细线，内部内容居中限宽 `max-w-[1440px]`。
   - 左侧图标：48×48px 渐变矢量图表图标（`linearGradient` 蓝/青/紫色底衬 + `BarChart2` 脉冲白图标）。
   - 主标题（H1）：`用量统计与分析`（`text-xl font-semibold text-slate-900 dark:text-white`）。
   - 副标题：`实时监控组织全域大模型 Token 吞吐、API 调用频次与扣费走势，支持按模型与凭据精细化对账`。
   - 右侧操作区：
     - **页面唯一实心 Primary 按钮**：「**导出用量报表**」（内置 `Download` 图标，`h-9 px-4` 实心蓝色，触发 CSV/Excel 导出）；
     - 辅助操作：数据自动刷新状态切换/刷新按钮（次级 Outline/Ghost 样式，带 1.8 秒自动复位反馈）。

4. **多维筛选与时间跨度控制栏 (DateRangePicker & Toolbar Row)**
   - 居中限宽容器内顶置，统一背景与边框。
   - **控件高度绝对齐平（统一 36px / `h-9`）**，严禁高低错落。
   - **时间跨度快捷切换器**：
     - 互斥胶囊组：`今日`、`近 7 天`（默认选中）、`近 30 天`、`本月`；
     - 日期区间选择器（DateRangePicker）：带日历图标，显示 `2026-11-06 ~ 2026-11-12`，支持点击展开自定义日期区间。
   - **多维度过滤下拉**：
     - 模型筛选（`Select`）：`全部模型 (All Models)`、`DeepSeek-V3`、`Claude 3.5 Sonnet`、`Qwen 2.5 72B`、`GLM-4-Plus`；
     - 凭据密钥筛选（`Select`）：`全部凭据 (All API Keys)`、`生产后端主 Key (prod-backend-key)`、`数据分析任务 (analytics-worker)`。
   - **即时搜索栏严禁配 Primary 按钮**，仅保留内置放大镜与清空图标。

5. **核心指标看板矩阵 (Stats Metric Cards Grid)**
   - 桌面端标准 4 栏网格（`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4`）。
   - 遵循 `AGENTS.md`：**数值必须采用等宽字体（`font-mono`）**，状态色严格用于语义指示。
   - **卡片 1：累计消耗 Token**
     - 主数值：`186,420,530`（24px `font-mono font-bold`）
     - 细分行：`输入: 142.1M / 输出: 44.3M`
     - 趋势微标：`▲ +18.4%` 较上周期（绿色 emerald-600）
   - **卡片 2：API 调用总次数**
     - 主数值：`452,180 次`（24px `font-mono font-bold`）
     - 细分行：`可用性: 99.85% / 失败: 678`
     - 趋势微标：`▲ +12.6%` 较上周期（绿色 emerald-600）
   - **卡片 3：累计消费金额**
     - 主数值：`¥ 1,428.60`（24px `font-mono font-bold`）
     - 细分行：`日均消费: ¥ 204.08`
     - 趋势微标：`▲ +9.2%` 较上周期（红色 rose-600，`isPositiveGood: false` 成本上升预警）
   - **卡片 4：平均响应耗时**
     - 主数值：`485 ms`（24px `font-mono font-bold`）
     - 细分行：`平均吞吐: 78.2 tok/s`
     - 趋势微标：`▼ -14.5%` 较上周期（绿色 emerald-600，时延下降为正向优化）
   - **原生骨架屏支持**：`StatsMetricCardSkeleton` 4 联排脉冲占位。

6. **核心用量趋势图表区块 (Usage Trend Chart Block)**
   - 引用标准化沉淀的 Block `MDSS/workbench/src/blocks/usage-trend-chart.tsx`。
   - 自适应 SVG 渲染，无外部重型图表库依赖。
   - 支持「Token 消耗 (输入+总计双面积曲线)」、「调用次数」、「费用金额」三种核心维度即时切换。
   - 支持「按日」与「按小时」粒度平滑重绘。
   - 鼠标悬浮 Hover 实时垂直标尺虚线，展示浮动 Tooltip（完整时间、Prompt Token、Completion Token、总量、调用量、当日费用）。
   - 底部内置 Top 模型用量多段比例条（DeepSeek-V3 54.2%、Claude 3.5 26.8%、Qwen 2.5 12.4%、GLM-4 6.6%）。

7. **细分调用计量明细数据表格 (Open Table & Metering Details)**
   - **遵循 `AGENTS.md` 铁律**：开放式形态（`variant="open"`），无四周卡片厚封闭框，仅横向 `border-b` 分割线。
   - **表格列配置 (9 列)**：
     1. `时间 (Time)`：`w-[160px]`，`text-xs font-mono text-muted-foreground`（如 `2026-11-12 16:45`）；
     2. `模型名称 (Model)`：`font-medium text-foreground`，配合彩色模型标签（如 `DeepSeek-V3`、`Claude 3.5 Sonnet`）；
     3. `API 凭据 / 来源 (Key & Source)`：`text-xs`，凭据名称 + 所属模块（如 `prod-backend-key (公有云/网关)`）；
     4. `输入 Tokens (Input)`：**严格右对齐 + 等宽字体**（`text-right font-mono`，如 `14,200`）；
     5. `输出 Tokens (Output)`：**严格右对齐 + 等宽字体**（`text-right font-mono`，如 `2,450`）；
     6. `总 Tokens (Total)`：**严格右对齐 + 等宽粗体**（`text-right font-mono font-semibold`，如 `16,650`）；
     7. `调用频次 (Requests)`：**严格右对齐 + 等宽字体**（`text-right font-mono`，如 `182 次`）；
     8. `消费金额 (Cost)`：**严格右对齐 + 等宽粗体**（`text-right font-mono font-medium text-foreground`，如 `¥ 0.0832`）；
     9. `状态与操作 (Actions)`：状态徽标（200 成功绿标）+ 纯文本操作流（`查看日志`、`Trace 溯源`）。
   - **全列强制单行防折行**（`whitespace-nowrap`），超宽由外层滚动条平滑承载。

8. **空状态与容灾体系 (Empty State & Skeleton Switching)**
   - 页面内置调试辅助开关（恢复数据 / 模拟空状态），验证时间区间无数据时的表现。
   - 空状态采用标准 `empty-state-card`，**严格遵守空状态仅提供 Outline 次要按钮（重置筛选条件），绝不放 Primary 按钮铁律**。

9. **右下角常驻悬浮操作组 (floating-action-buttons)**
   - 蓝色圆形客服耳机图标悬浮按钮 + 蓝色圆形反馈铅笔图标悬浮按钮。

---

## 依赖与组合的区块 (Blocks)

- [x] **[nav-shell](../../04-blocks/nav-shell.md)**: 顶层布局外壳（global-nav + sidebar + 通栏 page-header + 主自适应滚动区）。
- [x] **[global-nav](../../04-blocks/global-nav.md)**: 全局顶栏（组织选择器切为 `开源中国`，主航道绝对水平居中，右侧 40px 正圆工具群）。
- [x] **[sidebar](../../04-blocks/sidebar.md)**: 垂直侧边栏（`用量统计与分析` 项高亮，40px 严格高度 h-10，中性灰底深色字高亮）。
- [x] **[page-header](../../04-blocks/page-header.md)**: 通栏页面标头（横向 100% 撑满 Main Area，48px 图表图标，承载页面唯一实心 Primary 按钮「导出用量报表」）。
- [x] **[stats-metric-card](../../04-blocks/stats-metric-card.md)**: 核心指标看板矩阵（4 列网格，24px 加粗等宽主数值，正负向红绿趋势微标）。
- [x] **[usage-trend-chart](../../04-blocks/usage-trend-chart.md)**: 核心用量趋势图表（自适应 SVG 架构，Token/调用量/费用三维度切换，悬浮准星 Tooltip，Top 模型占比条）。
- [x] **[empty-state-card](../../04-blocks/empty-state-card.md)**: 空状态容灾卡片（严格 Outline 次要重置按钮）。
- [x] **[floating-action-buttons](../../04-blocks/floating-action-buttons.md)**: 右下角常驻在线客服与反馈悬浮组。

---

## 已确认的真实视觉值与 Token 映射

| 视觉维度 | 规范值 / 变量 | Tailwind 映射 | 业务含义 |
|---|---|---|---|
| **页面主背景** | `--background` | `bg-white dark:bg-slate-950` | 保持干净开阔 |
| **标头底色** | `--muted` / `--slate-50` | `bg-slate-50 dark:bg-slate-900 border-b border-border` | 通栏横向贯通分割 |
| **主操作按钮** | `--primary` | `bg-blue-600 text-white hover:bg-blue-700` | 页面唯一主动作（导出报表） |
| **工具栏控件高** | **统一 36px (`h-9`)** | `h-9 text-xs` | 保证复合行高度绝对齐平 |
| **表格边框形态** | **`open`（开放式）** | `w-full overflow-x-auto` + `variant="open"`，仅 `border-b`，严禁外层厚包边与圆角 (规则 79) | 避免多层盒子厚边框嵌套 |
| **金额与数值列** | **等宽 Menlo 字体 + 右对齐** | `text-right font-mono` | 保证千分位与小数点严整对齐 |
| **时延与吞吐** | **等宽字体** | `font-mono text-xs` | 性能指标精准对比 |
| **Token 面积曲线** | 品牌蓝 + 紫罗兰 | `#2563eb` (Prompt) / `#8b5cf6` (Total) | 双流分层渲染 |
| **Tooltip 浮层** | 毛玻璃微卡片 | `bg-popover/95 backdrop-blur-sm shadow-lg border border-border` | 数据细查 |
| **侧栏激活项** | 中性灰底 + 深色字 | `bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white` | 克制专业，不抢主内容视觉 |

---

## 页面级组装代码

完整实现见：[statistics.tsx](./statistics.tsx)。  
本地高保真双主题交互原型见：[preview-statistics.html](./preview-statistics.html)。
