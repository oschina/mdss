import type { Meta, StoryObj } from "@storybook/react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

/**
 * ## MDSS Agent 规范摘要 (Checkbox)
 *
 * - **核心铁律**：复选框尺寸严格锁定为 `16×16px` (`h-4 w-4`)，严禁缩放为 18px 或 20px。
 * - **适用场景**：多选列表批量操作、二元协议同意确认。
 * - **反模式**：互斥单选严禁使用 Checkbox（改用 RadioGroup）。
 */
const meta = {
  title: "Components/Checkbox",
  component: Checkbox,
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
1. **统一尺寸**：始终配合 \`h-4 w-4 shrink-0\`，防多行文本将 Checkbox 挤压变形。
2. **状态区分**：即时生效的系统设置（如流式传输）严禁使用 Checkbox，必须改用 Switch。
        `,
      },
    },
  },
  tags: ["autodocs"],
  argTypes: {
    disabled: { control: "boolean" },
  },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 默认未选中
export const Default: Story = {
  args: {},
};

// 2. 默认勾选态
export const Checked: Story = {
  args: {
    defaultChecked: true,
  },
};

// 3. 协议同意表单组合
export const AgreementForm: Story = {
  render: () => (
    <div className="flex items-start space-x-2 w-80">
      <Checkbox id="terms-agree" className="mt-0.5" defaultChecked />
      <div className="grid gap-1.5 leading-none">
        <Label htmlFor="terms-agree" className="cursor-pointer">
          开启生产环境跨区高可用容灾
        </Label>
        <p className="text-xs text-muted-foreground">
          主可用区异常时，流量将自动在 500ms 内无感路由至备用节点。
        </p>
      </div>
    </div>
  ),
};

// 4. 表格批量多选列表演示
export const MultiSelectList: Story = {
  render: () => (
    <div className="flex flex-col gap-3 p-4 border rounded-lg bg-card text-card-foreground w-80">
      <div className="text-sm font-semibold text-muted-foreground pb-2 border-b">选择待导出的模型列表</div>
      <div className="flex items-center space-x-2">
        <Checkbox id="m1" defaultChecked />
        <Label htmlFor="m1">DeepSeek-R1 (Distill 70B)</Label>
      </div>
      <div className="flex items-center space-x-2">
        <Checkbox id="m2" defaultChecked />
        <Label htmlFor="m2">Qwen-2.5-Coder (32B)</Label>
      </div>
      <div className="flex items-center space-x-2">
        <Checkbox id="m3" />
        <Label htmlFor="m3">Llama-3.3 (70B-Instruct)</Label>
      </div>
    </div>
  ),
};
