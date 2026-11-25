import type { Meta, StoryObj } from "@storybook/react";
import { Separator } from "@/components/ui/separator";

/**
 * ## MDSS Agent 规范摘要 (Separator)
 *
 * - **核心铁律**：线条粗细严格锁定为 `1px`，颜色严格取自 `--border` (`--slate-200` / 深色 `--slate-800`)。
 * - **克制原则**：能通过 padding/margin 留白区隔开的元素严禁加分割线，避免视觉琐碎。
 */
const meta = {
  title: "Components/Separator",
  component: Separator,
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
1. **严格 1px**：水平方向使用 \`h-[1px] w-full\`，垂直方向使用 \`h-full w-[1px]\`。
2. **严禁自定义灰度**：必须使用语义类 \`bg-border\`，确保双主题下自动切换无断裂感。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Separator>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 水平分隔
export const Horizontal: Story = {
  render: () => (
    <div className="w-80 space-y-4">
      <div>
        <h4 className="text-sm font-semibold text-foreground">集群基础配置</h4>
        <p className="text-xs text-muted-foreground">控制当前实例的基础网络与调度策略。</p>
      </div>
      <Separator />
      <div className="text-xs text-muted-foreground">
        实例生命周期：自动跟随负载伸缩 (0 ~ 8 副本)
      </div>
    </div>
  ),
};

// 2. 垂直分隔 (常见于工具栏内并列项)
export const VerticalInToolbar: Story = {
  render: () => (
    <div className="flex h-6 items-center space-x-4 text-sm">
      <span className="font-medium text-foreground">全部模型</span>
      <Separator orientation="vertical" />
      <span className="text-muted-foreground hover:text-foreground cursor-pointer">最近调用</span>
      <Separator orientation="vertical" />
      <span className="text-muted-foreground hover:text-foreground cursor-pointer">我的收藏</span>
    </div>
  ),
};
