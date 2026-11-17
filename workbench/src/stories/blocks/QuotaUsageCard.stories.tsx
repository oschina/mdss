import type { Meta, StoryObj } from "@storybook/react";
import { QuotaUsageCard } from "@/blocks/quota-usage-card";

/**
 * ## MDSS Agent 规范摘要 (QuotaUsageCard)
 *
 * - **核心铁律**：用于展示资源包消耗，<80% 蓝色正常，>90% 进度条高危变红。
 */
const meta = {
  title: "Blocks/QuotaUsageCard",
  component: QuotaUsageCard,
  parameters: {
    layout: "centered",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System",
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof QuotaUsageCard>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 正常用量 (45.2%)
export const NormalUsage: Story = {
  args: {
    packageName: "通用 Token 基础资源包",
    usedAmount: "45.20 M",
    totalAmount: "100.00 M",
    percentage: 45.2,
    expireDate: "2026-12-31",
  },
  render: (args) => (
    <div className="w-[360px]">
      <QuotaUsageCard {...args} />
    </div>
  ),
};

// 2. 高危超额预警 (>90%)
export const CriticalWarning: Story = {
  args: {
    packageName: "企业高性能专享 GPU 算力包",
    usedAmount: "94.8 小时",
    totalAmount: "100.0 小时",
    percentage: 94.8,
    expireDate: "2026-11-20",
  },
  render: (args) => (
    <div className="w-[360px]">
      <QuotaUsageCard {...args} />
    </div>
  ),
};
