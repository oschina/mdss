import type { Meta, StoryObj } from "@storybook/react";
import { DialogModal } from "@/blocks/dialog-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * ## MDSS Agent 规范摘要 (DialogModal)
 *
 * - **核心铁律**：用于预置业务模态对话框，底部仅保留 1 个实心 Primary 按钮与 1 个 Outline 取消按钮。
 */
const meta = {
  title: "Blocks/DialogModal",
  component: DialogModal,
  parameters: {
    layout: "centered",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System",
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof DialogModal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    title: "申请接入私有大模型",
    description: "提交您的模型 HuggingFace / ModelScope 权重地址与显存规格需求。",
    children: null,
  },
  render: (args) => (
    <DialogModal
      {...args}
      trigger={<Button>申请新模型接入</Button>}
    >
      <div className="space-y-3 py-2">
        <div className="space-y-1">
          <Label htmlFor="m-url">模型镜像仓库地址</Label>
          <Input id="m-url" placeholder="huggingface.co/org/model-name" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="m-gpu">预期 GPU 卡数</Label>
          <Input id="m-gpu" defaultValue="4 卡 A100 (80GB)" />
        </div>
      </div>
    </DialogModal>
  ),
};
