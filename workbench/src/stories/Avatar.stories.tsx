import type { Meta, StoryObj } from "@storybook/react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

/**
 * ## MDSS Agent 规范摘要 (Avatar)
 *
 * - **核心铁律**：用于展示用户个人头像、组织/团队图标或大模型官方提供商品牌 Logo。
 * - **降级保护**：必须搭配 `AvatarFallback`，在图片缺失或加载失败时优雅呈现首字母。
 * - **反模式**：状态指示圆点严禁使用 Avatar（改用 8×8px 的纯状态 Dot）。
 */
const meta = {
  title: "Components/Avatar",
  component: Avatar,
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
1. **防融色**：Avatar 外边框必须保留 \`border border-border\`，防止白底头像与白底视口边缘融合。
2. **规范尺寸**：常规导航项采用 \`h-9 w-9\` 或 \`h-10 w-10\`，表格紧凑项使用 \`h-6 w-6\`。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 正常用户头像 (带真实图片)
export const WithImage: Story = {
  render: () => (
    <Avatar className="h-10 w-10">
      <AvatarImage src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80" alt="王工" />
      <AvatarFallback>王</AvatarFallback>
    </Avatar>
  ),
};

// 2. 图片加载失败/降级文字占位
export const FallbackInitials: Story = {
  render: () => (
    <div className="flex gap-3">
      <Avatar className="h-10 w-10">
        <AvatarImage src="/invalid-path.png" alt="张工" />
        <AvatarFallback className="bg-blue-50 text-primary dark:bg-blue-950/40">张</AvatarFallback>
      </Avatar>

      <Avatar className="h-10 w-10">
        <AvatarImage src="/invalid-path.png" alt="DeepSeek" />
        <AvatarFallback className="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40">DS</AvatarFallback>
      </Avatar>
    </div>
  ),
};

// 3. 多尺寸矩阵展示
export const SizeMatrix: Story = {
  render: () => (
    <div className="flex items-center gap-4">
      <Avatar className="h-6 w-6 text-[10px]">
        <AvatarFallback>S</AvatarFallback>
      </Avatar>
      <Avatar className="h-9 w-9 text-xs">
        <AvatarFallback>M</AvatarFallback>
      </Avatar>
      <Avatar className="h-12 w-12 text-sm">
        <AvatarFallback>L</AvatarFallback>
      </Avatar>
    </div>
  ),
};
