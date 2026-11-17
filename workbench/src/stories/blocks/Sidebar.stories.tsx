import type { Meta, StoryObj } from "@storybook/react";
import { Sidebar } from "@/blocks/sidebar";

/**
 * ## MDSS Agent 规范摘要 (Sidebar)
 *
 * - **基准来源**：Figma 官方业务原稿 Node `25827:36854`。
 * - **核心铁律**：控制台侧边栏导航单项高度严格锁定为 40px (`h-10`)，内边距 `px-3 py-2`（AGENTS.md 规则 46）。
 * - **高对比正文**：默认条目采用正文黑（`text-slate-900 dark:text-slate-100`），字号 14px (`text-sm`)，图标中性灰 (`text-slate-400 dark:text-slate-500`)。
 * - **克制高亮色彩**：激活项采用中性灰底深色字（`bg-slate-100 text-slate-900 font-semibold dark:bg-slate-800 dark:text-white`）。
 * - **防折行**：菜单项强制单行防折行（`flex-nowrap whitespace-nowrap`）。
 */
const meta = {
  title: "Blocks/Sidebar",
  component: Sidebar,
  parameters: {
    layout: "fullscreen",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/6AExmD4DmJ0I8gHjfvQDri?node-id=25827-36854",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则
1. **严格 40px**：单项高度锁定为 \`h-10 px-3 py-2\`，严禁压缩为 32px 或膨胀为其他尺寸，确保控制台垂直节奏工整。
2. **克制灰底**：侧栏激活项严禁使用大面积彩色背景抢夺视觉中心，保持中性灰底深色字。
3. **高对比文字**：默认文字采用高对比正文黑，辨识度对齐线上生产环境。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Sidebar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    currentPath: "/models",
  },
  render: (args) => (
    <div className="h-[680px] border rounded-lg overflow-hidden bg-background">
      <Sidebar {...args} />
    </div>
  ),
};

export const StatisticsActive: Story = {
  args: {
    currentPath: "/statistics",
  },
  render: (args) => (
    <div className="h-[680px] border rounded-lg overflow-hidden bg-background">
      <Sidebar {...args} />
    </div>
  ),
};
