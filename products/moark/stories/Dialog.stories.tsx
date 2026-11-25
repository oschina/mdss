import type { Meta, StoryObj } from "@storybook/react";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * ## MDSS Agent 规范摘要 (Dialog)
 *
 * - **核心铁律**：用于中断当前主流程以完成专注的表单输入或展示关键凭据。
 * - **尺寸与遮罩**：最大宽度统一锁定为 512px (`max-w-lg`)，50% 黑色遮罩加微模糊 (`backdrop-blur-sm`)。
 * - **反模式**：高风险或不可逆破坏性删除操作严禁使用常规 Dialog，必须使用 AlertDialog。
 */
const meta = {
  title: "Components/Dialog",
  component: Dialog,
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
1. **唯一主按钮**：DialogFooter 内通常只有一个实心 Primary「确认/提交」按钮，取消动作改用 Outline。
2. **轻量避免**：仅展示一两句纯文本说明或快捷操作项时，严禁滥用全屏模态 Dialog（改用 Popover 或 Tooltip）。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Dialog>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 新建 API Key 表单弹窗
export const CreateApiKeyDialog: Story = {
  render: () => (
    <Dialog>
      <DialogTrigger asChild>
        <Button>新建 API 密钥</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>创建新的 API 访问密钥</DialogTitle>
          <DialogDescription>
            密钥生成后仅在屏幕上完整显示一次，请妥善保存至您的安全密钥库。
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-1.5">
            <Label htmlFor="key-name">密钥别名 <span className="text-destructive">*</span></Label>
            <Input id="key-name" placeholder="例如：prod-agent-service-01" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="expire">有效期限</Label>
            <Input id="expire" defaultValue="30 天" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline">取消</Button>
          <Button>立即创建</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
};
