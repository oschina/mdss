import type { Meta, StoryObj } from "@storybook/react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

/**
 * ## MDSS Agent 规范摘要 (Switch)
 *
 * - **核心铁律**：用于即时生效的独立布尔量配置，用户点击后无需点击保存按钮。
 * - **尺寸规范**：紧凑轨道尺寸为 36×20px (`h-5 w-9`)，滑块为 16×16px 白球。
 * - **色彩规范**：激活状态统一采用主色蓝色 `--primary` (#2563eb)，严禁随意更换为绿色。
 */
const meta = {
  title: "Components/Switch",
  component: Switch,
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
1. **即时性**：有保存/提交按钮的常规表单项严禁使用 Switch（改用 Checkbox）。
2. **两项互斥**：非此即彼的开关语义，严禁多项平铺使用 Switch。
        `,
      },
    },
  },
  tags: ["autodocs"],
  argTypes: {
    disabled: { control: "boolean" },
  },
} satisfies Meta<typeof Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 默认关闭
export const Default: Story = {
  args: {},
};

// 2. 默认开启 (Primary 蓝色高亮)
export const Checked: Story = {
  args: {
    defaultChecked: true,
  },
};

// 3. 典型系统设置卡片
export const SettingRow: Story = {
  render: () => (
    <div className="flex items-center justify-between p-4 rounded-lg border border-border bg-card text-card-foreground w-[380px]">
      <div className="space-y-0.5 pr-4">
        <Label htmlFor="stream-mode" className="text-sm font-semibold cursor-pointer">
          启用流式输出 (Stream Mode)
        </Label>
        <p className="text-xs text-muted-foreground">
          开启后 Server-Sent Events (SSE) 分块实时传输 Token，降低首字延迟。
        </p>
      </div>
      <Switch id="stream-mode" defaultChecked />
    </div>
  ),
};

// 4. 禁用状态
export const Disabled: Story = {
  render: () => (
    <div className="flex items-center justify-between p-4 rounded-lg border border-border bg-card text-card-foreground w-[380px] opacity-60">
      <div className="space-y-0.5 pr-4">
        <Label htmlFor="ip-white" className="text-sm font-semibold">
          IP 访问白名单 (只读)
        </Label>
        <p className="text-xs text-muted-foreground">企业管理员已锁定此项策略配置。</p>
      </div>
      <Switch id="ip-white" disabled defaultChecked />
    </div>
  ),
};
