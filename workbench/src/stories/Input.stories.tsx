import type { Meta, StoryObj } from "@storybook/react";
import { Input } from "@/components/ui/input";
import { Search, Key } from "lucide-react";

/**
 * ## MDSS Agent 规范摘要 (Input)
 *
 * - **核心铁律**：工具栏复合行内所有控件的高度必须绝对齐平（统一 36px / `h-9`）。
 * - **聚焦光晕**：聚焦时出现 2px 主色蓝色光晕环 (`#2563eb`)，绝不使用系统原生黑框。
 * - **搜索模式**：即时搜索栏严禁在右侧配置实心 Primary 按钮，避免抢夺核心视线。
 */
const meta = {
  title: "Components/Input",
  component: Input,
  parameters: {
    layout: "centered",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System?node-id=2440-13174",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则
1. **统一高度**：严格使用 \`h-9\` (36px)，不得出现 38px 或 40px 的散碎尺寸。
2. **多行文本**：多行提示词或长文本输入严禁使用 Input 强撑高，必须切换为 Textarea 组件。
        `,
      },
    },
  },
  tags: ["autodocs"],
  argTypes: {
    placeholder: {
      control: "text",
      description: "占位提示文案",
    },
    disabled: {
      control: "boolean",
      description: "是否禁用",
    },
    error: {
      control: "boolean",
      description: "是否展示校验错误态",
    },
  },
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 默认标准输入框
export const Default: Story = {
  args: {
    placeholder: "请输入端点别名或模型名称...",
    className: "w-80",
  },
};

// 2. 带图标搜索框模式
export const SearchWithIcon: Story = {
  render: () => (
    <div className="relative w-80">
      <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
      <Input
        type="text"
        placeholder="搜索模型、标签或厂商..."
        className="pl-9 h-9 text-sm"
      />
    </div>
  ),
};

// 3. 密码/API Key 输入框
export const ApiKeyInput: Story = {
  render: () => (
    <div className="relative w-80">
      <Key className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
      <Input
        type="password"
        defaultValue="sk-moark-prod-837482910"
        className="pl-9 h-9 font-mono text-xs"
      />
    </div>
  ),
};

// 4. 校验错误状态
export const ErrorState: Story = {
  args: {
    error: true,
    defaultValue: "invalid_model_identifier",
    className: "w-80",
  },
};

// 5. 禁用状态
export const DisabledState: Story = {
  args: {
    disabled: true,
    value: "系统托管端点 (不可更改)",
    className: "w-80",
  },
};
