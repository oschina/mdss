import type { Meta, StoryObj } from "@storybook/react";
import { Kbd } from "@/components/ui/kbd";

/**
 * ## MDSS Agent 规范摘要 (Kbd)
 *
 * - **核心铁律**：用于向用户指示键盘快捷键（如 ⌘K, ↵, ESC）。
 * - **视觉风格**：等宽代码字体（`--font-mono`），浅灰微底衬，高度 20px。
 * - **反模式**：不得将 Kbd 误用为普通 Badge 或可点击按钮。
 */
const meta = {
  title: "Components/Kbd",
  component: Kbd,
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
1. **纯指示性**：Kbd 是行内指示符，严禁给其绑定 onClick 事件（改用 Button）。
2. **等宽字体**：必须保留 \`font-mono\` 保证键位字符等宽居中。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Kbd>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 基础按键
export const Default: Story = {
  render: () => <Kbd>⌘K</Kbd>,
};

// 2. 搜索框伴随快捷键演示
export const SearchWithKbd: Story = {
  render: () => (
    <div className="relative flex items-center w-72 h-9 border border-input rounded-md px-3 bg-background shadow-sm">
      <span className="text-sm text-muted-foreground flex-1">快速检索模型...</span>
      <div className="flex gap-1">
        <Kbd>⌘</Kbd>
        <Kbd>K</Kbd>
      </div>
    </div>
  ),
};
