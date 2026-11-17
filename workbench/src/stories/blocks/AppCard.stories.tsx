import type { Meta, StoryObj } from "@storybook/react";
import { AppCard } from "@/blocks/app-card";

/**
 * ## MDSS Agent 规范摘要 (AppCard)
 *
 * - **核心铁律**：用于应用中心展示预置 Agent 或微调工作流模板。
 */
const meta = {
  title: "Blocks/AppCard",
  component: AppCard,
  parameters: {
    layout: "centered",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System",
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof AppCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    id: "app-code-reviewer",
    title: "智能代码审查与漏洞检测 Agent",
    author: "TokenRhythm Lab",
    description: "接入 GitHub/GitLab Webhook，基于 DeepSeek-Coder 进行像素级代码规范检查与安全审计。",
    tags: ["DevSecOps", "代码审查"],
    stars: 342,
    isPopular: true,
  },
  render: (args) => (
    <div className="w-[340px]">
      <AppCard {...args} />
    </div>
  ),
};
