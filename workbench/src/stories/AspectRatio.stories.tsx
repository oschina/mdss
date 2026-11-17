import type { Meta, StoryObj } from "@storybook/react";
import { AspectRatio } from "@/components/ui/aspect-ratio";

/**
 * ## MDSS Agent 规范摘要 (AspectRatio)
 *
 * - **核心铁律**：用于固定卡片图片、封面图或视频的物理长宽比例（如 16:9, 4:3, 1:1），防止异步加载变形。
 */
const meta = {
  title: "Components/AspectRatio",
  component: AspectRatio,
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
1. **防止抖动**：异步图片外层必须包裹 AspectRatio，避免图片加载前高度为 0 导致页面跳动。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof AspectRatio>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 16:9 比例封面容器
export const SixteenByNine: Story = {
  render: () => (
    <div className="w-80 overflow-hidden rounded-lg border border-border shadow-sm">
      <AspectRatio ratio={16 / 9}>
        <img
          src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop&q=80"
          alt="MoArk AI Cover"
          className="h-full w-full object-cover"
        />
      </AspectRatio>
    </div>
  ),
};
