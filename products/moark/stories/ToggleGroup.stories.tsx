import type { Meta, StoryObj } from "@storybook/react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { LayoutGrid, List } from "lucide-react";

/**
 * ## MDSS Agent 规范摘要 (ToggleGroup)
 *
 * - **核心铁律**：用于紧凑互斥的多项选择（如「网格 / 列表」视图切换）。
 * - **高度规范**：统一 36px (`h-9`)，与工具栏输入框完全平齐。
 */
const meta = {
  title: "Components/ToggleGroup",
  component: ToggleGroup,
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
1. **视图切换**：控制台网格/列表切换强制使用 ToggleGroup，严禁自制普通 Button 拼凑。
2. **统一高节奏**：保持与 Toolbar 其他控件统一锁定为 36px。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof ToggleGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 网格与列表视图切换
export const ViewModeSwitch: Story = {
  args: {
    type: "single",
  },
  render: () => (
    <ToggleGroup type="single" defaultValue="grid" variant="outline">
      <ToggleGroupItem value="grid" aria-label="Toggle grid">
        <LayoutGrid className="h-4 w-4 mr-1.5" /> 网格视图
      </ToggleGroupItem>
      <ToggleGroupItem value="list" aria-label="Toggle list">
        <List className="h-4 w-4 mr-1.5" /> 列表视图
      </ToggleGroupItem>
    </ToggleGroup>
  ),
};
