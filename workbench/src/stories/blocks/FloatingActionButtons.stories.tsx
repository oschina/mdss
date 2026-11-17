import type { Meta, StoryObj } from "@storybook/react";
import { FloatingActionButtons } from "@/blocks/floating-action-buttons";

/**
 * ## MDSS Agent 规范摘要 (FloatingActionButtons)
 *
 * - **核心铁律**：固定在视口右下角（`fixed right-6 bottom-6`），提供意见反馈通道与滚动回顶。
 */
const meta = {
  title: "Blocks/FloatingActionButtons",
  component: FloatingActionButtons,
  parameters: {
    layout: "fullscreen",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System",
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof FloatingActionButtons>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <div className="relative h-[300px] w-full border rounded-lg bg-card p-6 overflow-hidden">
      <p className="text-xs text-muted-foreground">
        右下角固定呈现悬浮辅助按钮组（包含反馈与回到顶部按钮）：
      </p>
      <FloatingActionButtons className="absolute right-4 bottom-4" />
    </div>
  ),
};
