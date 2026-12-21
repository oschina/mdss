# usage-trend-chart

用量与负载趋势图表（Usage Trend Chart）是 MoArk 控制台「用量统计与分析 (Statistics)」、「费用中心」以及「Token 治理总览」的核心数据可视化 Block。它基于 MDSS 轻量 `ProductChart` 外壳（底层按需注册 `echarts/core`，遵循“先复用产品已有图表库 → 无则默认 `echarts` → 严禁手写纯 SVG 造统计图表”策略）构建，能够高密度呈现时间序列下的 Token 吞吐（输入/输出拆解）、API 调用频次与计费扣款趋势；底部 Top 模型占比条属于极简微指示器，保留纯 HTML/CSS。

---

## 用途

成块陈列于统计页面看板核心区，为开发者与企业管理员提供：
1. **多维度用量透视**：支持在「Token 消耗」、「API 调用量」、「费用金额」三种核心维度间无缝切换；
2. **粒度自由缩放**：支持「按日 (Daily)」与「按小时 (Hourly)」统计跨度；
3. **细分结构呈现**：在 Token 维度下同时绘制输入 (Prompt) 与总计 (Total) 双曲线，辅以渐变面积底衬；
4. **悬浮交互准星**：鼠标 Hover 任意时序节点，弹出高保真 Tooltip 详情，准星线实时对齐；
5. **模型消耗排行榜**：在图表底部动态附带 Top 模型消耗分布比例条与百分比图例；
6. **完善状态容灾**：原生配套骨架屏（`UsageTrendChartSkeleton`）与空数据（Empty）占位。

---

## 依赖的组件 (Components)

- **[`card`](../03-components/card.md)**：标准 8px 圆角卡片容器（`rounded-lg border border-border bg-card`）。
- **[`skeleton`](../03-components/skeleton.md)**：初次异步加载骨架屏。
- **[`badge`](../03-components/badge.md)**：辅助状态/图例指示。

---

## 真实视觉规范与 Token 映射

| 区域 / 元素 | 规范值 / Token | Tailwind 对应 | 业务含义 |
|---|---|---|---|
| **外层卡片** | 8px 圆角，浅色白底，1px `--border` | `rounded-lg border border-border bg-card p-6 shadow-sm` | 规整容器 |
| **标头标题** | 16px (`--text-base`), 粗体正文黑 | `text-base font-semibold text-foreground flex items-center gap-2` | 模块标识 |
| **切换互斥胶囊** | 浅灰中性底，内嵌圆角按钮 | `inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5` | 维度与粒度切换 |
| **选中项胶囊** | 白底（暗色深灰底）+ 柔和投影 | `bg-background text-foreground shadow-sm font-semibold` | 激活指示 |
| **未选胶囊** | 弱化灰文字，Hover 变深 | `text-muted-foreground hover:text-foreground` | 未激活指示 |
| **Y 轴网格线** | 虚线细分割线 (`dashed`) | ECharts `yAxis.splitLine` | 数值对齐辅助 |
| **Y 轴标签** | 11px 等宽字体 | `fontFamily: "var(--font-mono, monospace)"` | 刻度对照 |
| **曲线系列色板** | 默认套用产品 Color Tokens（`--chart-1..5`）；若源站写死固定色盘则通过 `fixedPalette` 沿用 | `ProductChart` 自动读取 `--chart-1..5` | 多产品一键换肤与源站保真 |
| **Hover 准星线** | 虚线指示器 | ECharts `tooltip.axisPointer` (`dashed`) | 垂直定位标尺 |
| **Tooltip 浮层** | 跟随 `--popover` / `--border` 语义变量，`confine: true` 防视口裁剪 | `ProductChart` 自动注入 | 详情卡片 |

---

## 结构解构 (ASCII Diagram)

```
┌────────────────────────────────────────────────────────────────────────┐
│ [📊] Token 与调用用量趋势             [ Token消耗 | 调用次数 | 费用金额 ] [按日|按小时] │
│ 近 7 天累计消耗 186.42M Tokens，日均 26.63M                               │
├────────────────────────────────────────────────────────────────────────┤
│ 40M ┤        .----*-.                                                  │
│     │       /        \        [ 2026-11-10 ]                           │
│ 30M ┤      /   *      \       总计 Token: 38,000,000                   │
│     │     /   / \      \      输入 Token: 28,900,000                   │
│ 20M ┤  .-*---*   \      *     API 调用量: 84,200 次                    │
│     │ /           \    /      当日消费:   ¥ 315.60                     │
│ 10M ┤*             \--*                                                │
│   0 ┴───┬─────┬─────┬─────┬─────┬─────┬────────────────────────────────┤
│       11-06 11-07 11-08 11-09 11-10 11-11 11-12                        │
├────────────────────────────────────────────────────────────────────────┤
│ ● 总计 Token    ● 输入 Token (Prompt)                         峰值: 40M │
├────────────────────────────────────────────────────────────────────────┤
│ Top 模型用量占比                                                        │
│ [████████████████████████████░░░░░░░░░░░░░░░▒▒▒▒▒▒▒▒▒▓▓▓▓]             │
│ ● DeepSeek-V3: 54.2%   ● Claude 3.5: 26.8%   ● Qwen: 12.4%  ● GLM: 6.6%│
└────────────────────────────────────────────────────────────────────────┘
```

---

## 代码示例 (TSX)

```tsx
import { UsageTrendChart, TrendDataPoint, ModelDistributionItem } from "@/blocks/usage-trend-chart";

const data: TrendDataPoint[] = [
  {
    date: "11-06",
    fullDate: "2026-11-06 (周五)",
    promptTokens: 14200000,
    completionTokens: 4100000,
    totalTokens: 18300000,
    requests: 38200,
    cost: 142.5,
  },
  // ... 更多按日或按小时数据点
];

const distributions: ModelDistributionItem[] = [
  { modelName: "DeepSeek-V3", tokens: 101000000, percentage: 54.2, colorClass: "bg-blue-600" },
  { modelName: "Claude 3.5 Sonnet", tokens: 50000000, percentage: 26.8, colorClass: "bg-purple-600" },
];

export function StatisticsUsageBlock() {
  return (
    <UsageTrendChart
      title="Token 与调用用量趋势"
      data={data}
      distributions={distributions}
      onMetricChange={(metric) => console.log("切换指标:", metric)}
      onGranularityChange={(g) => console.log("切换粒度:", g)}
    />
  );
}
```

---

## 反模式 (严禁违反)

1. **严禁手写纯 SVG 自造统计图表**：
   - 折线、面积、柱状、饼图等 95% 标准统计图表一律优先复用产品已有图表库，未探测到时默认使用 MDSS 轻量 `ProductChart`（`echarts/core`）；仅单行进度条、3~5 段横向占比条等 5% 极简微指示器保留纯 HTML/CSS。
2. **严禁无根据硬编码野 Hex 色号**：
   - 若源站图表未写死固定色盘，必须自动套用产品 Color Tokens（`--chart-1..5`）；若源站建档记录了固定色盘（`manifest.json` 的 `charting.fixedPalette`），可通过 `fixedPalette` 显式沿用。
3. **严禁在图表内部滥用 Primary 样式**：
   - 指标切换胶囊与粒度切换按钮属于次级交互，必须采用中性灰底与白色（深色下为深灰）提亮，严禁将未选或已选项做成大面积实心高亮蓝按钮抢夺全局视觉焦点。
4. **严禁使用非等宽字体渲染数值**：
   - 坐标刻度、Hover Tooltip 与峰值统计等所有数字必须显式使用等宽字体（`font-mono` / `var(--font-mono)`），避免动态数字增减引起的布局抖动。
5. **严禁忽略空状态、骨架屏与截图窗口兼容**：
   - 必须提供 `UsageTrendChartSkeleton` 与无数据分支，且默认关闭入场动画（`animation: false`），避免 `--verify-states` 200ms 截图窗口截到半截图表。
