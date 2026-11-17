import type { Meta, StoryObj } from "@storybook/react";
import { GlobalFooter } from "@/blocks/global-footer";

/**
 * ## MDSS Agent 规范摘要 (GlobalFooter)
 *
 * - **核心铁律**：用于全域页面的统一多列底栏，展示产品导航、文档与系统健康状态。
 */
const meta = {
  title: "Blocks/GlobalFooter",
  component: GlobalFooter,
  parameters: {
    layout: "fullscreen",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System",
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof GlobalFooter>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => <GlobalFooter />,
};
