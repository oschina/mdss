import type { Meta, StoryObj } from "@storybook/react";
import { GlobalNav } from "@/blocks/global-nav";

/**
 * ## MDSS Agent 规范摘要 (GlobalNav)
 *
 * - **基准来源**：Figma 原稿 Node `24312:13801` (`nav`)。
 * - **核心铁律**：主航道导航序列在视口中必须绝对水平居中（`absolute left-1/2 -translate-x-1/2`）。
 * - **按钮形态**：右侧快捷操作与通知按钮统一采用 40×40px 正圆形（`rounded-full`）。
 */
const meta = {
  title: "Blocks/GlobalNav",
  component: GlobalNav,
  parameters: {
    layout: "fullscreen",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/6AExmD4DmJ0I8gHjfvQDri?node-id=24312-13801",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则
1. **绝对居中**：主航道导航严禁使用普通 flex 左右拉扯挤压，必须保持绝对水平居中。
2. **正圆按钮**：搜索和铃铛按钮严格使用 40px 正圆 \`rounded-full\`，严禁使用常规矩形圆角破坏头部呼吸感。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof GlobalNav>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    currentOrg: "计科二班",
    orgType: "教育",
    userName: "张",
  },
};
