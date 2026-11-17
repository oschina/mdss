import type { Meta, StoryObj } from "@storybook/react";
import { Toggle } from "@/components/ui/toggle";
import { Bookmark } from "lucide-react";

/**
 * ## MDSS Agent 规范摘要 (Toggle)
 *
 * - **核心铁律**：用于二元压下式开关（如「收藏/取消收藏」、「加粗」、「只看在线」）。
 * - **高度规范**：默认高度 36px (`h-9`)，紧凑小尺寸 32px (`h-8`)。
 */
const meta = {
  title: "Components/Toggle",
  component: Toggle,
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
1. **压下状态**：选中后背景激活为 \`bg-accent text-accent-foreground\`。
2. **两项互斥**：多选互斥组使用 ToggleGroup，单项独立二元开关使用 Toggle。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Toggle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Toggle aria-label="Toggle bookmark">
      <Bookmark className="h-4 w-4 mr-2" /> 收藏该模型
    </Toggle>
  ),
};

export const OutlineVariant: Story = {
  render: () => (
    <Toggle variant="outline" defaultPressed aria-label="Toggle pin">
      <Bookmark className="h-4 w-4 mr-2" /> 已置顶
    </Toggle>
  ),
};
