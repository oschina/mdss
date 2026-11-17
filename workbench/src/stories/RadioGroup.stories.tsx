import type { Meta, StoryObj } from "@storybook/react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";

/**
 * ## MDSS Agent 规范摘要 (RadioGroup)
 *
 * - **核心铁律**：用于表单内互斥单选，尺寸严格锁定 16×16px (`h-4 w-4`)。
 * - **反模式**：多选场景严禁使用 RadioGroup（改用 Checkbox）。
 */
const meta = {
  title: "Components/RadioGroup",
  component: RadioGroup,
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
1. **统一尺寸**：严格保持 \`h-4 w-4\`，配合 Label 实现点击联动。
2. **两项即时配置**：即时生效的独立布尔量开关改用 Switch，表单内选择方案用 RadioGroup。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof RadioGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 实例计费模式单选
export const BillingModeRadio: Story = {
  render: () => (
    <RadioGroup defaultValue="pay-as-you-go" className="w-80 space-y-2">
      <div className="flex items-start space-x-2 p-3 border rounded-lg bg-card">
        <RadioGroupItem value="pay-as-you-go" id="r1" className="mt-0.5" />
        <div className="grid gap-1">
          <Label htmlFor="r1" className="cursor-pointer font-semibold">按量后付费 (Pay-As-You-Go)</Label>
          <span className="text-xs text-muted-foreground">根据实际生成的每千 Token 计费，无预付门槛。</span>
        </div>
      </div>

      <div className="flex items-start space-x-2 p-3 border rounded-lg bg-card">
        <RadioGroupItem value="subscription" id="r2" className="mt-0.5" />
        <div className="grid gap-1">
          <Label htmlFor="r2" className="cursor-pointer font-semibold">预付费包月独占实例</Label>
          <span className="text-xs text-muted-foreground">享有专属独占 GPU 资源，保障高峰期 0 排队。</span>
        </div>
      </div>
    </RadioGroup>
  ),
};
