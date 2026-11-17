import type { Meta, StoryObj } from "@storybook/react";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { SlidersHorizontal } from "lucide-react";

/**
 * ## MDSS Agent 规范摘要 (Popover)
 *
 * - **核心铁律**：用于在锚点附近弹出轻量复合交互浮层（如过滤项多选、列可见性配置）。
 * - **视觉风格**：标准白底/卡片底，1px 中性细框，中等阴影（`shadow-md`），点击外部自动关闭。
 * - **反模式**：纯文本释义严禁使用 Popover（改用 Tooltip）。
 */
const meta = {
  title: "Components/Popover",
  component: Popover,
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
1. **轻量交互**：Popover 专用于轻量微调或小表单，严禁放入全高复杂向导（改用 Dialog 或 Sheet）。
2. **点击外部自闭**：默认启用 click-outside 机制，无需硬编码关闭按钮。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Popover>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 表格列展示配置气泡
export const ColumnVisibilityPopover: Story = {
  render: () => (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <SlidersHorizontal className="h-4 w-4" /> 自定义列配置
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3">
        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase">可见列设置</h4>
          <div className="space-y-2 text-sm">
            <div className="flex items-center space-x-2">
              <Checkbox id="col-name" defaultChecked />
              <Label htmlFor="col-name">模型别名</Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox id="col-price" defaultChecked />
              <Label htmlFor="col-price">每百万 Token 计费</Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox id="col-provider" defaultChecked />
              <Label htmlFor="col-provider">服务供应商</Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox id="col-qps" />
              <Label htmlFor="col-qps">实时吞吐 QPS</Label>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  ),
};
