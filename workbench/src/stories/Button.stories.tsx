import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "@/components/ui/button";
import { Trash2, Mail } from "lucide-react";

/**
 * ## MDSS Agent 规范摘要 (Button)
 *
 * - **核心铁律**：每个页面 / 一个弹层内，`default`(Primary) 实心蓝色底只用一次。
 * - **默认变体**：`default` (Primary) 统一采用蓝色 `#2563eb` (`--primary`)，Hover 态为 `#1d4ed8`。
 * - **次要动作**：使用 `outline`、`subtle` 或 `ghost`，严禁多实心按钮堆叠。
 * - **对齐依据**：已与 Figma 组件集 `button` (Node 1:85) 100% 对齐。
 */
const meta = {
  title: "Components/Button",
  component: Button,
  parameters: {
    layout: "centered",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System?node-id=1-85",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则
1. **唯一主按钮原则**：若同一屏出现两个 Primary 按钮，用户将无法快速判断核心操作流程。
2. **即时搜索栏不得配 Primary 按钮**：搜索框通常由输入防抖或回车触发，右侧放置 Primary 会掠夺视觉焦点。
        `,
      },
    },
  },
  tags: ["autodocs"],
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "destructive", "outline", "subtle", "ghost", "link"],
      description: "按钮视觉变体样式",
    },
    size: {
      control: "select",
      options: ["default", "sm", "lg", "icon"],
      description: "按钮尺寸规格",
    },
    isLoading: {
      control: "boolean",
      description: "是否处于异步加载状态",
    },
    disabled: {
      control: "boolean",
      description: "是否禁用交互",
    },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 默认主按钮 (Primary)
export const Primary: Story = {
  args: {
    variant: "default",
    children: "主要动作 (Primary)",
  },
};

// 2. 危险/破坏性操作按钮 (Destructive)
export const Destructive: Story = {
  args: {
    variant: "destructive",
    children: "删除端点 (Destructive)",
  },
};

// 3. 次要边框按钮 (Outline)
export const Outline: Story = {
  args: {
    variant: "outline",
    children: "取消操作 (Outline)",
  },
};

// 4. 浅色灰底按钮 (Subtle)
export const Subtle: Story = {
  args: {
    variant: "subtle",
    children: "复制 API Key (Subtle)",
  },
};

// 5. 幽灵透明按钮 (Ghost)
export const Ghost: Story = {
  args: {
    variant: "ghost",
    children: "查看详情 (Ghost)",
  },
};

// 6. 链接样式按钮 (Link)
export const Link: Story = {
  args: {
    variant: "link",
    children: "帮助文档 (Link)",
  },
};

// 7. 加载中状态 (Loading)
export const LoadingState: Story = {
  args: {
    variant: "default",
    isLoading: true,
    children: "正在部署...",
  },
};

// 8. 全变体矩阵展示
export const AllVariantsOverview: Story = {
  render: () => (
    <div className="flex flex-col gap-6 p-6 border rounded-lg bg-card text-card-foreground">
      <div className="text-sm font-semibold text-muted-foreground">变体矩阵 (Variants)</div>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="default">Primary</Button>
        <Button variant="destructive"><Trash2 className="w-4 h-4 mr-2" />Destructive</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="subtle">Subtle</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="link">Link</Button>
      </div>

      <div className="text-sm font-semibold text-muted-foreground">尺寸规范 (Sizes)</div>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm">Small (h-8)</Button>
        <Button size="default">Default (h-9)</Button>
        <Button size="lg">Large (h-10)</Button>
        <Button size="icon" variant="outline"><Mail className="w-4 h-4" /></Button>
      </div>

      <div className="text-sm font-semibold text-muted-foreground">交互状态 (States)</div>
      <div className="flex flex-wrap items-center gap-3">
        <Button isLoading>加载中</Button>
        <Button disabled>禁用状态 (Disabled)</Button>
        <Button variant="outline" disabled>禁用 Outline</Button>
      </div>
    </div>
  ),
};
