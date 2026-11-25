import type { Meta, StoryObj } from "@storybook/react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";

/**
 * ## MDSS Agent 规范摘要 (Label)
 *
 * - **核心铁律**：所有表单控件必须搭配语义化 Label，严禁仅依靠 placeholder 传达字段含义。
 * - **联动规范**：控件与 Label 必须通过 `htmlFor` / `id` 绑定，保证点击文字可聚焦或切换控件。
 * - **必填指示**：必填项使用红色星号 `<span className="text-destructive">*</span>`。
 */
const meta = {
  title: "Components/Label",
  component: Label,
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
1. **禁用联动**：控件禁用时，Label 必须通过 \`peer-disabled:opacity-70\` 同步置灰。
2. **严禁越界**：不得将 Label 滥用为主标题或分类状态胶囊（改用 Badge）。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Label>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 基础标签
export const Default: Story = {
  args: {
    children: "API 访问密钥名称",
  },
};

// 2. 带必填星号的表单字段组装
export const FormFieldWithRequired: Story = {
  render: () => (
    <div className="grid w-80 items-center gap-1.5">
      <Label htmlFor="model-name">
        模型别名 <span className="text-destructive">*</span>
      </Label>
      <Input id="model-name" placeholder="例如：my-deepseek-chat" />
      <p className="text-xs text-muted-foreground">用于在 SDK 中统一调用的自命名端点 ID。</p>
    </div>
  ),
};

// 3. 复选框左侧/右侧点击联动
export const WithCheckbox: Story = {
  render: () => (
    <div className="flex items-center space-x-2">
      <Checkbox id="terms" />
      <Label htmlFor="terms" className="cursor-pointer font-normal">
        我已阅读并同意《企业级服务协议》
      </Label>
    </div>
  ),
};
