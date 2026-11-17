import type { Meta, StoryObj } from "@storybook/react";
import { CodeSnippetBox } from "@/blocks/code-snippet-box";

/**
 * ## MDSS Agent 规范摘要 (CodeSnippetBox)
 *
 * - **核心铁律**：用于多语言 SDK 代码调用接入展示，深色高对比代码块 + 一键复制。
 */
const meta = {
  title: "Blocks/CodeSnippetBox",
  component: CodeSnippetBox,
  parameters: {
    layout: "centered",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System",
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof CodeSnippetBox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <div className="w-[520px]">
      <CodeSnippetBox title="DeepSeek-R1-Distill 快速接入范例" />
    </div>
  ),
};
