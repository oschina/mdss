import type { Meta, StoryObj } from "@storybook/react";
import { Toast, ToastTitle, ToastDescription } from "@/components/ui/toast";
import { CheckCircle2, AlertCircle } from "lucide-react";

/**
 * ## MDSS Agent 规范摘要 (Toast)
 *
 * - **核心铁律**：用于轻量、瞬时的微交互反馈（如「复制成功」、「保存成功」），必须限时自动复位/关闭。
 * - **反模式**：长篇大段的系统警告通知严禁使用 Toast（改用 Alert）。
 */
const meta = {
  title: "Components/Toast",
  component: Toast,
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
1. **自动复位**：微交互的临时状态色（如绿字复制成功）必须在 1.5~2 秒内自动消失或复位。
2. **轻量反馈**：严禁在 Toast 内塞入复杂表单或大量正文。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Toast>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 成功通知 (带有绿色柔和边框)
export const SuccessToast: Story = {
  render: () => (
    <div className="w-80">
      <Toast variant="success" onClose={() => {}}>
        <div className="flex items-start gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <ToastTitle>API 密钥已复制</ToastTitle>
            <ToastDescription>已成功保存至您的系统剪贴板。</ToastDescription>
          </div>
        </div>
      </Toast>
    </div>
  ),
};

// 2. 失败通知 (Destructive)
export const DestructiveToast: Story = {
  render: () => (
    <div className="w-80">
      <Toast variant="destructive" onClose={() => {}}>
        <div className="flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-white shrink-0 mt-0.5" />
          <div>
            <ToastTitle>调用请求失败</ToastTitle>
            <ToastDescription>服务网关连接超时 (504 Gateway Timeout)。</ToastDescription>
          </div>
        </div>
      </Toast>
    </div>
  ),
};
