import type { Meta, StoryObj } from "@storybook/react";
import { StatsMetricCard, StatsMetricCardSkeleton } from "@/blocks/stats-metric-card";
import { Coins, Zap, Clock } from "lucide-react";

/**
 * ## MDSS Agent 规范摘要 (StatsMetricCard)
 *
 * - **核心铁律**：主数值采用 24px 粗体等宽字体（`font-mono font-bold`），配合微趋势角标。
 */
const meta = {
  title: "Blocks/StatsMetricCard",
  component: StatsMetricCard,
  parameters: {
    layout: "centered",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System",
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof StatsMetricCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DefaultTokenConsumption: Story = {
  args: {
    title: "本月 Token 消耗总额",
    value: "128.45 M",
    icon: <Coins className="h-4 w-4" />,
    trend: {
      value: "+14.2%",
      direction: "up",
      isPositiveGood: true,
    },
    comparisonLabel: "较上月同期",
  },
  render: (args) => (
    <div className="w-[300px]">
      <StatsMetricCard {...args} />
    </div>
  ),
};

export const LatencyCard: Story = {
  args: {
    title: "P99 推理首字时延",
    value: "142 ms",
    icon: <Clock className="h-4 w-4" />,
    trend: {
      value: "-18.5%",
      direction: "down",
      isPositiveGood: true,
    },
    comparisonLabel: "性能较上周提升",
  },
  render: (args) => (
    <div className="w-[300px]">
      <StatsMetricCard {...args} />
    </div>
  ),
};

export const DashboardRow: Story = {
  args: {
    title: "监控概览",
    value: "3 个指标",
  },
  render: () => (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-[800px]">
      <StatsMetricCard
        title="实时吞吐 QPS"
        value="1,842"
        icon={<Zap className="h-4 w-4" />}
        trend={{ value: "+8.4%", direction: "up", isPositiveGood: true }}
      />
      <StatsMetricCard
        title="活跃推理实例"
        value="24 Pods"
        icon={<Coins className="h-4 w-4" />}
        trend={{ value: "持平", direction: "neutral" }}
      />
      <StatsMetricCardSkeleton />
    </div>
  ),
};
