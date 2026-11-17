import type { Meta, StoryObj } from "@storybook/react";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";

/**
 * ## MDSS Agent 规范摘要 (Slider)
 *
 * - **核心铁律**：用于在大模型推理控制台中微调连续数值（如 Temperature 0~2.0, Top-P, MaxTokens）。
 * - **视觉风格**：轨道 6px (`h-1.5`)，滑动小球 16×16px，激活填充主色蓝色 `--primary`。
 */
const meta = {
  title: "Components/Slider",
  component: Slider,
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
1. **纯进度展示**：仅用于展示百分比且禁止拖拽时改用 Progress。
2. **伴随数值展示**：Slider 右上方通常需要配合展示当前具体数值指示（如 0.7）。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Slider>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 模型温度 (Temperature) 调节器
export const TemperatureSlider: Story = {
  render: () => (
    <div className="w-80 space-y-3 p-4 border rounded-lg bg-card">
      <div className="flex justify-between items-center">
        <Label htmlFor="temp">采样随机度 (Temperature)</Label>
        <span className="font-mono text-xs font-semibold text-primary">0.70</span>
      </div>
      <Slider defaultValue={[70]} max={100} step={1} />
      <p className="text-xs text-muted-foreground">较高的值会使输出更加随机，较低的值会使其更具确定性。</p>
    </div>
  ),
};
