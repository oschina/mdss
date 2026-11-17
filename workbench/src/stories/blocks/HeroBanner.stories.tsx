import type { Meta, StoryObj } from "@storybook/react";
import { HeroBanner } from "@/blocks/hero-banner";

/**
 * ## MDSS Agent 规范摘要 (HeroBanner)
 *
 * - **核心铁律**：用于官网与产品首页核心视觉，深色背景 (`bg-slate-950`) + 蓝紫渐变高亮字。
 */
const meta = {
  title: "Blocks/HeroBanner",
  component: HeroBanner,
  parameters: {
    layout: "fullscreen",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System",
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof HeroBanner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <div className="p-6 max-w-5xl mx-auto">
      <HeroBanner />
    </div>
  ),
};
