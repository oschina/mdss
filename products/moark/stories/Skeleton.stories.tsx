import type { Meta, StoryObj } from "@storybook/react";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * ## MDSS Agent 规范摘要 (Skeleton)
 *
 * - **核心铁律**：所有数据驱动的列表或卡片网格必须配套 Skeleton 骨架屏（AGENTS.md 强制规则）。
 * - **防抖对齐**：骨架屏的外层外框、padding 与 gap 必须与目标真实卡片绝对一致，消除首屏跳动。
 * - **微动效**：采用呼吸脉冲微动效 (`animate-pulse`)，柔和告知异步加载中。
 */
const meta = {
  title: "Components/Skeleton",
  component: Skeleton,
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
1. **防遗漏**：Agent 往往容易只写“正常数据”和“空状态 Empty”，必须补全初次加载时的 Skeleton 分支。
2. **像素级一致**：模型卡片骨架必须完整呈现“左图右两行”以及底部操作条的几何占位。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 基础单行骨架条
export const Default: Story = {
  render: () => <Skeleton className="h-4 w-60" />,
};

// 2. 规范的模型卡片骨架屏 (ModelCardSkeleton 完整复现)
export const ModelCardSkeleton: Story = {
  render: () => (
    <div className="relative w-[360px] p-4 rounded-lg border border-border bg-card space-y-4">
      {/* 头部左图右两行 */}
      <div className="flex items-start gap-3">
        <Skeleton className="h-10 w-10 rounded-lg shrink-0" />
        <div className="space-y-2 flex-1">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-20" />
        </div>
      </div>

      {/* 文本描述两行 */}
      <div className="space-y-1.5 pt-1">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-4/5" />
      </div>

      {/* 底部属性与操作 */}
      <div className="flex items-center justify-between pt-3 border-t border-border">
        <div className="flex gap-2">
          <Skeleton className="h-5 w-16 rounded" />
          <Skeleton className="h-5 w-14 rounded" />
        </div>
        <Skeleton className="h-7 w-20 rounded" />
      </div>
    </div>
  ),
};

// 3. 数据表格骨架加载态
export const TableSkeleton: Story = {
  render: () => (
    <div className="w-[450px] space-y-3 p-4 border rounded-lg bg-card">
      <div className="flex justify-between items-center pb-2 border-b">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-20 rounded-md" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
    </div>
  ),
};
