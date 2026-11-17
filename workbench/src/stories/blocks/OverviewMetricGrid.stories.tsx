import type { Meta, StoryObj } from "@storybook/react";
import {
  OverviewMetricGrid,
  OverviewMetricGridSkeleton,
  DEFAULT_OVERVIEW_METRICS,
  type OverviewMetricItem,
} from "@/blocks/overview-metric-grid";
import { UsageTrendChart } from "@/blocks/usage-trend-chart";

/**
 * ## MDSS Agent 规范摘要 (OverviewMetricGrid)
 *
 * - **生产溯源**：基于生产原稿 `Node 923:11603 / 1:80800` (6AExmD4DmJ0I8gHjfvQDri)。
 * - **核心铁律**：4 联排标准网格 (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4`)。
 * - **图符规格**：48×48px 正方形图符容器，带轻量圆角与柔和主题色底衬。
 * - **等宽大字**：指标计数严格使用 `font-mono text-2xl font-bold`，杜绝数字跳动。
 * - **操作亲密性**：右上角常驻快捷新建 `+` 按钮，支持 Tooltip 提示，独立点击触发 `onAdd`。
 * - **图表无缝承接**：与下方的趋势监控图表（如 `UsageTrendChart`）垂直间距对齐 (`space-y-6`)。
 */
const meta = {
  title: "Blocks/OverviewMetricGrid",
  component: OverviewMetricGrid,
  parameters: {
    layout: "padded",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/6AExmD4DmJ0I8gHjfvQDri/MoArk?node-id=923-11603",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则
1. **标准 48px 图符**：卡片左上方图符尺寸锁定为 \`w-12 h-12\` (48px)，不得收缩为 32px 扁平图标。
2. **快捷新建按钮**：右上角 \`+\` 按钮仅作为次要快捷辅助入口，严禁使用实心 Primary 按钮争夺焦点。
3. **骨架屏对齐**：异步加载态必须使用配套的 \`OverviewMetricGridSkeleton\`，保证外框尺寸零跳动。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof OverviewMetricGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    items: DEFAULT_OVERVIEW_METRICS,
    isLoading: false,
  },
  render: (args) => (
    <div className="w-full max-w-7xl mx-auto">
      <OverviewMetricGrid {...args} />
    </div>
  ),
};

export const WithTrends: Story = {
  render: () => {
    const itemsWithTrends: OverviewMetricItem[] = [
      {
        ...DEFAULT_OVERVIEW_METRICS[0],
        trend: { value: "+16.8%", isUp: true },
        subText: "2 个推理端点运行中",
      },
      {
        ...DEFAULT_OVERVIEW_METRICS[1],
        trend: { value: "+5.2%", isUp: true },
        subText: "已挂载至 4 个模型微调任务",
      },
      {
        ...DEFAULT_OVERVIEW_METRICS[2],
        trend: { value: "-4.5%", isUp: false },
        subText: "昨日总调用 14,290 次 (环比微跌)",
      },
      {
        ...DEFAULT_OVERVIEW_METRICS[3],
        trend: { value: "+12.0%", isUp: true },
        subText: "共 3 个工作区 · 28 位成员",
      },
    ];

    return (
      <div className="w-full max-w-7xl mx-auto">
        <OverviewMetricGrid items={itemsWithTrends} />
      </div>
    );
  },
};

export const WithEmptyStates: Story = {
  render: () => {
    const itemsWithEmpty: OverviewMetricItem[] = [
      {
        ...DEFAULT_OVERVIEW_METRICS[0],
        count: 12,
      },
      {
        ...DEFAULT_OVERVIEW_METRICS[1],
        count: 0,
        emptyHint: "暂无私有数据集，点击上传",
      },
      {
        ...DEFAULT_OVERVIEW_METRICS[2],
        count: 0,
        emptyHint: "尚未构建应用，点击创建",
      },
      {
        ...DEFAULT_OVERVIEW_METRICS[3],
        count: 1,
      },
    ];

    return (
      <div className="w-full max-w-7xl mx-auto">
        <OverviewMetricGrid items={itemsWithEmpty} />
      </div>
    );
  },
};

export const LoadingSkeleton: Story = {
  args: {
    isLoading: true,
  },
  render: () => (
    <div className="w-full max-w-7xl mx-auto">
      <OverviewMetricGridSkeleton count={4} />
    </div>
  ),
};

const MOCK_DASHBOARD_TREND = [
  { date: "11-10", promptTokens: 18000000, completionTokens: 4200000, totalTokens: 22200000, requests: 42000, cost: 184.5 },
  { date: "11-11", promptTokens: 21000000, completionTokens: 5300000, totalTokens: 26300000, requests: 51000, cost: 218.0 },
  { date: "11-12", promptTokens: 19500000, completionTokens: 4900000, totalTokens: 24400000, requests: 48000, cost: 196.2 },
  { date: "11-13", promptTokens: 28000000, completionTokens: 7600000, totalTokens: 35600000, requests: 69000, cost: 295.4 },
  { date: "11-14", promptTokens: 32000000, completionTokens: 8900000, totalTokens: 40900000, requests: 84000, cost: 342.0 },
  { date: "11-15", promptTokens: 26000000, completionTokens: 6800000, totalTokens: 32800000, requests: 62000, cost: 268.5 },
  { date: "11-16", promptTokens: 34500000, completionTokens: 9700000, totalTokens: 44200000, requests: 91000, cost: 375.0 },
];

/**
 * 演示工作台总览：顶部 4 联排概览卡 + 下方无缝承接用量趋势图表
 */
export const WithTrendChartIntegration: Story = {
  render: () => {
    return (
      <div className="w-full max-w-7xl mx-auto space-y-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground">工作台总览</h2>
          <p className="text-sm text-muted-foreground mt-1">
            实时查看核心资产规模与全平台 Token 调用走势
          </p>
        </div>

        {/* 顶部 4 联排指标网格 */}
        <OverviewMetricGrid items={DEFAULT_OVERVIEW_METRICS} />

        {/* 下方无缝承接趋势图表 */}
        <UsageTrendChart
          title="全平台 Token 消耗与调用趋势"
          description="近 7 天累计消耗 186.42M Tokens，整体吞吐平稳"
          data={MOCK_DASHBOARD_TREND}
        />
      </div>
    );
  },
};
