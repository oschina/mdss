import type { Meta, StoryObj } from "@storybook/react";
import { EmptyStateCard } from "@/blocks/empty-state-card";

/**
 * ## MDSS Agent 规范摘要 (EmptyStateCard)
 *
 * - **核心铁律**：空状态只提供次要/重置操作，严禁放 Primary 按钮（AGENTS.md 强制规则）。
 */
const meta = {
  title: "Blocks/EmptyStateCard",
  component: EmptyStateCard,
  parameters: {
    layout: "centered",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则
1. **次要操作铁律**：引导按钮强制使用 Outline 变体，严禁使用 Primary 蓝色按钮。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof EmptyStateCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    title: "未找到任何匹配的推理端点",
    description: "当前筛选标签下没有已部署运行的容器服务，请尝试切换标签或清除关键字。",
    actionText: "重置所有过滤条件",
  },
  render: (args) => (
    <div className="w-[500px]">
      <EmptyStateCard {...args} />
    </div>
  ),
};
