import type { Meta, StoryObj } from "@storybook/react";
import {
  UsageTrendChart,
  UsageTrendChartSkeleton,
  TrendDataPoint,
  ModelDistributionItem,
} from "@/blocks/usage-trend-chart";

const MOCK_TREND_DATA: TrendDataPoint[] = [
  {
    date: "11-06",
    fullDate: "2026-11-06 (周五)",
    promptTokens: 14200000,
    completionTokens: 4100000,
    totalTokens: 18300000,
    requests: 38200,
    cost: 142.5,
  },
  {
    date: "11-07",
    fullDate: "2026-11-07 (周六)",
    promptTokens: 12500000,
    completionTokens: 3800000,
    totalTokens: 16300000,
    requests: 31000,
    cost: 124.0,
  },
  {
    date: "11-08",
    fullDate: "2026-11-08 (周日)",
    promptTokens: 16800000,
    completionTokens: 5200000,
    totalTokens: 22000000,
    requests: 45600,
    cost: 188.2,
  },
  {
    date: "11-09",
    fullDate: "2026-11-09 (周一)",
    promptTokens: 24500000,
    completionTokens: 7800000,
    totalTokens: 32300000,
    requests: 68900,
    cost: 268.4,
  },
  {
    date: "11-10",
    fullDate: "2026-11-10 (周二)",
    promptTokens: 28900000,
    completionTokens: 9100000,
    totalTokens: 38000000,
    requests: 84200,
    cost: 315.6,
  },
  {
    date: "11-11",
    fullDate: "2026-11-11 (周三)",
    promptTokens: 26400000,
    completionTokens: 8200000,
    totalTokens: 34600000,
    requests: 76500,
    cost: 289.0,
  },
  {
    date: "11-12",
    fullDate: "2026-11-12 (今日)",
    promptTokens: 18800000,
    completionTokens: 6100000,
    totalTokens: 24900000,
    requests: 52400,
    cost: 200.8,
  },
];

const MOCK_DISTRIBUTIONS: ModelDistributionItem[] = [
  {
    modelName: "DeepSeek-V3",
    tokens: 101000000,
    percentage: 54.2,
    colorClass: "bg-blue-600 dark:bg-blue-500",
  },
  {
    modelName: "Claude 3.5 Sonnet",
    tokens: 50000000,
    percentage: 26.8,
    colorClass: "bg-purple-600 dark:bg-purple-500",
  },
  {
    modelName: "Qwen 2.5 72B",
    tokens: 23100000,
    percentage: 12.4,
    colorClass: "bg-emerald-600 dark:bg-emerald-500",
  },
  {
    modelName: "GLM-4-Plus",
    tokens: 12300000,
    percentage: 6.6,
    colorClass: "bg-amber-500 dark:bg-amber-400",
  },
];

/**
 * ## MDSS Agent 规范摘要 (UsageTrendChart)
 *
 * - **核心铁律**：用量趋势图表采用自适应 SVG 架构，无外部重量级图表库依赖。
 * - **双轴与悬浮**：内置精密 Y 轴单位缩写换算与垂直 Hover 标尺提示，支持按 Token / 请求次数 / 费用金额三种核心指标切换。
 * - **数据状态齐备**：提供正常趋势图、模型占比进度条、空数据状态与配套骨架屏 (Skeleton)。
 */
const meta = {
  title: "Blocks/UsageTrendChart",
  component: UsageTrendChart,
  parameters: {
    layout: "padded",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System",
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof UsageTrendChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DefaultTokenTrends: Story = {
  args: {
    title: "Token 与调用用量趋势",
    data: MOCK_TREND_DATA,
    distributions: MOCK_DISTRIBUTIONS,
  },
};

export const RequestsMetricMode: Story = {
  args: {
    title: "API 请求次数波动",
    data: MOCK_TREND_DATA,
    metric: "requests",
  },
};

export const CostMetricMode: Story = {
  args: {
    title: "费用扣减趋势",
    data: MOCK_TREND_DATA,
    metric: "cost",
  },
};

export const SinglePointToday: Story = {
  args: {
    title: "今日单点即时用量",
    data: [
      {
        date: "11-12",
        fullDate: "2026-11-12 (今日)",
        promptTokens: 18800000,
        completionTokens: 6100000,
        totalTokens: 24900000,
        requests: 52400,
        cost: 200.8,
      },
    ],
  },
};

export const EmptyState: Story = {
  args: {
    title: "Token 与调用用量趋势",
    data: [],
  },
};

export const LoadingSkeleton: Story = {
  args: {
    data: [],
    isLoading: true,
  },
  render: () => <UsageTrendChartSkeleton />,
};
