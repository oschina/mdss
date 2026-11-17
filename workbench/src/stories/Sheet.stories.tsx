import type { Meta, StoryObj } from "@storybook/react";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * ## MDSS Agent 规范摘要 (Sheet)
 *
 * - **核心铁律**：用于从右侧滑出的全高度抽屉，适合承载深度模型配置表单或详细日志流。
 */
const meta = {
  title: "Components/Sheet",
  component: Sheet,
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
1. **抽屉定位**：长表单或日志详情使用右侧 Sheet，短表单使用居中 Dialog。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Sheet>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 右侧滑出推理参数调优抽屉
export const EndpointConfigSheet: Story = {
  render: () => (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline">打开高级模型参数抽屉</Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-[400px]">
        <SheetHeader>
          <SheetTitle>模型推理高级参数调优</SheetTitle>
          <SheetDescription>
            修改以下超参数将即时同步至当前端点的分布式推理引擎。
          </SheetDescription>
        </SheetHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-1.5">
            <Label htmlFor="s1">Top-P 核心采样率</Label>
            <Input id="s1" defaultValue="0.95" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="s2">最大生成 Tokens (MaxTokens)</Label>
            <Input id="s2" defaultValue="4096" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="s3">重复惩罚 (Presence Penalty)</Label>
            <Input id="s3" defaultValue="1.1" />
          </div>
        </div>
        <SheetFooter>
          <Button>保存并热生效</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  ),
};
