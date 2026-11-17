import type { Meta, StoryObj } from "@storybook/react";
import { Badge } from "@/components/ui/badge";

/**
 * ## MDSS Agent 规范摘要 (Badge / Status)
 *
 * - **核心铁律**：营销角标与系统运行状态角标属于两套独立体系，严禁混淆。
 * - **状态语义**：绿/黄/红只在表达真实运行状态时使用，绝不做普通装饰。
 * - **双主题反转**：深色模式下，状态角标采用实色底 + 浅色字（如 running: green-500 底 + green-50 字），确保对比度。
 */
const meta = {
  title: "Components/Badge",
  component: Badge,
  parameters: {
    layout: "centered",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System?node-id=136-1343",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则
1. **状态色隔离**：绝不能用“免费”的 green-600 纯文字样式去替代“运行中”的 Status-Running 胶囊。
2. **默认通用变体**：分类标签展示时，默认采用 \`secondary\`（浅灰底深灰字），避免抢夺卡片主体内容的视觉焦点。
        `,
      },
    },
  },
  tags: ["autodocs"],
  argTypes: {
    variant: {
      control: "select",
      options: [
        "secondary",
        "default",
        "outline",
        "destructive",
        "running",
        "pending",
        "processing",
        "error",
        "paused",
        "scaled",
        "recommended",
        "hot",
        "free",
      ],
      description: "角标语义变体",
    },
  },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 默认通用分类角标
export const DefaultSecondary: Story = {
  args: {
    variant: "secondary",
    children: "多模态 32K",
  },
};

// 2. 运行中状态角标
export const StatusRunning: Story = {
  args: {
    variant: "running",
    children: "● 运行中 (Running)",
  },
};

// 3. 等待中状态角标
export const StatusPending: Story = {
  args: {
    variant: "pending",
    children: "● 等待调度",
  },
};

// 4. 构建中状态角标
export const StatusProcessing: Story = {
  args: {
    variant: "processing",
    children: "● 实例构建中",
  },
};

// 5. 错误/异常中止角标
export const StatusError: Story = {
  args: {
    variant: "error",
    children: "● 异常中止",
  },
};

// 6. 营销角标 (贴角/推荐)
export const MarketingRecommended: Story = {
  args: {
    variant: "recommended",
    children: "平台推荐",
  },
};

// 7. 全变体与状态分类矩阵
export const SystemMatrix: Story = {
  render: () => (
    <div className="flex flex-col gap-6 p-6 border rounded-lg bg-card text-card-foreground max-w-xl">
      <div>
        <div className="text-sm font-semibold mb-2 text-muted-foreground">
          1. 通用分类展示 (General Tags)
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">文本生成</Badge>
          <Badge variant="secondary">视觉多模态</Badge>
          <Badge variant="outline">开源模型</Badge>
          <Badge variant="default">官方提供</Badge>
        </div>
      </div>

      <div>
        <div className="text-sm font-semibold mb-2 text-muted-foreground">
          2. 系统运行生命周期 (Runtime Status - 双主题自适应)
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="running">运行中</Badge>
          <Badge variant="pending">等待中</Badge>
          <Badge variant="processing">初始化中</Badge>
          <Badge variant="paused">已暂停</Badge>
          <Badge variant="scaled">缩容至 0</Badge>
          <Badge variant="error">启动失败</Badge>
        </div>
      </div>

      <div>
        <div className="text-sm font-semibold mb-2 text-muted-foreground">
          3. 商业导流与营销 (Marketing Badges)
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="recommended">精选推荐</Badge>
          <Badge variant="hot">HOT 热销</Badge>
          <Badge variant="free">限免体验</Badge>
        </div>
      </div>
    </div>
  ),
};
