import type { Meta, StoryObj } from "@storybook/react";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

/**
 * ## MDSS Agent 规范摘要 (Textarea)
 *
 * - **核心铁律**：用于超过 40 字符的多行长文本场景（System Prompt、数据集描述等）。
 * - **高度规范**：默认最小高度 `80px` (`min-h-[80px]`)，避免过扁导致文字仅露出一半。
 * - **单行禁止**：单行短输入或搜索栏严禁使用 Textarea。
 */
const meta = {
  title: "Components/Textarea",
  component: Textarea,
  parameters: {
    layout: "centered",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System?node-id=8-268",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则
1. **多行唯一**：System Prompt 或长指令输入严禁使用 Input 撑大，必须使用 Textarea。
2. **禁止横向拉伸**：限制拉伸方向为纵向或固定高度，避免破坏整体布局栅格。
        `,
      },
    },
  },
  tags: ["autodocs"],
  argTypes: {
    placeholder: { control: "text" },
    disabled: { control: "boolean" },
    error: { control: "boolean" },
  },
} satisfies Meta<typeof Textarea>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 默认多行文本框
export const Default: Story = {
  args: {
    placeholder: "请输入系统提示词或微调任务描述...",
    className: "w-96",
  },
};

// 2. 真实 System Prompt 配置表单场景
export const SystemPromptField: Story = {
  render: () => (
    <div className="grid w-96 gap-2">
      <div className="flex justify-between items-center">
        <Label htmlFor="sys-prompt">系统预设指令 (System Prompt)</Label>
        <span className="text-xs text-muted-foreground">支持 Markdown</span>
      </div>
      <Textarea
        id="sys-prompt"
        defaultValue="你是一个专注于代码重构与架构设计的专家，请始终使用中文回答，并在建议前先梳理第一性原理。"
        className="min-h-[120px] font-mono text-xs leading-relaxed"
      />
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>输入纯文本，按 Shift+Enter 换行</span>
        <span>78 / 2000 字符</span>
      </div>
    </div>
  ),
};

// 3. 校验错误状态
export const ErrorState: Story = {
  args: {
    error: true,
    defaultValue: "超长无效输入...",
    className: "w-96",
  },
};
