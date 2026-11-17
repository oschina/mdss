import type { Meta, StoryObj } from "@storybook/react";
import { ToolbarRow } from "@/blocks/toolbar-row";

/**
 * ## MDSS Agent 规范摘要 (ToolbarRow)
 *
 * - **核心铁律**：工具栏复合行内所有控件的高度必须绝对齐平（统一 36px / `h-9`）。
 * - **反模式**：即时搜索栏严禁在右侧配置实心 Primary 按钮，避免抢夺核心视线。
 */
const meta = {
  title: "Blocks/ToolbarRow",
  component: ToolbarRow,
  parameters: {
    layout: "padded",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则
1. **绝对对齐**：搜索框、排序下拉、视图模式切换按钮高度严格统一为 36px (\`h-9\`)，严禁 2px 偏差。
2. **搜索防抢焦点**：列表搜索基于输入防抖或回车触发，右侧禁止配实心 Primary。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof ToolbarRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    totalCount: 86,
    sortValue: "popular",
    viewMode: "grid",
  },
  render: (args) => (
    <div className="w-[720px] p-4 border rounded-lg bg-card">
      <ToolbarRow {...args} />
    </div>
  ),
};
