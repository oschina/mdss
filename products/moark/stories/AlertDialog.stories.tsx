import type { Meta, StoryObj } from "@storybook/react";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/**
 * ## MDSS Agent 规范摘要 (AlertDialog)
 *
 * - **核心铁律**：用于删除容器实例、注销密钥、清空数据等无法撤回的高危二次确认。
 * - **视觉规范**：确认按钮必须使用红色 `destructive` 变体，取消按钮必须使用 `outline`。
 * - **文案准则**：必须在描述中清晰注明该操作产生的影响且不可撤回。
 */
const meta = {
  title: "Components/AlertDialog",
  component: AlertDialog,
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
1. **强制模态**：禁止允许点击外部遮罩随意退出破坏性弹窗，必须强制用户做出显式二选一决策。
2. **高危色彩隔离**：确认操作按钮强制使用 Destructive 红色，严禁使用 Primary 蓝色混淆危险等级。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof AlertDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 危险销毁端点实例
export const DeleteEndpointConfirm: Story = {
  render: () => (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive">销毁计算实例</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>确认销毁当前 GPU 算力实例？</AlertDialogTitle>
          <AlertDialogDescription>
            此操作不可逆！销毁后，运行在 <code className="font-mono text-foreground font-semibold">gpu-pod-a100-prod-02</code> 上的实时推理连接将立刻中断，挂载的临时缓存盘数据将被彻底释放清空。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>再想想 (取消)</AlertDialogCancel>
          <AlertDialogAction>确认销毁</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ),
};
