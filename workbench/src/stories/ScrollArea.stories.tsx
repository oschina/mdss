import type { Meta, StoryObj } from "@storybook/react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

/**
 * ## MDSS Agent 规范摘要 (ScrollArea)
 *
 * - **核心铁律**：用于自定义原生滚动条，提供跨平台一致的细线中性滑块，消除 Windows 宽丑滚动条。
 */
const meta = {
  title: "Components/ScrollArea",
  component: ScrollArea,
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
1. **长列表容器**：侧边栏长导航或浮层内长列表优先包裹 ScrollArea。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof ScrollArea>;

export default meta;
type Story = StoryObj<typeof meta>;

const TAGS = Array.from({ length: 30 }).map((_, i) => `Model-Release-v1.${30 - i}`);

export const Default: Story = {
  render: () => (
    <ScrollArea className="h-64 w-64 rounded-md border border-border p-4">
      <h4 className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        发布版本归档列表
      </h4>
      {TAGS.map((tag) => (
        <div key={tag}>
          <div className="text-sm py-1.5 text-foreground">{tag}</div>
          <Separator className="my-1" />
        </div>
      ))}
    </ScrollArea>
  ),
};
