import type { Meta, StoryObj } from "@storybook/react";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Info, AlertCircle, AlertTriangle } from "lucide-react";

/**
 * ## MDSS Agent 规范摘要 (Alert)
 *
 * - **核心铁律**：用于页面内提供常驻、静态的系统通知、服务降级公告或配置警示。
 * - **变体映射**：Default (中性通知)、Info (系统说明)、Warning (潜在风险)、Destructive (严重错误)。
 * - **反模式**：瞬时操作反馈严禁使用 Alert（改用 Toast）。
 */
const meta = {
  title: "Components/Alert",
  component: Alert,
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
1. **常驻性**：Alert 为内联流式容器，严禁做成浮层弹窗阻断操作。
2. **状态语义**：红/黄仅用于表达警告与错误，严禁用于普通装饰。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Alert>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 系统维护公告 (Info)
export const SystemInfo: Story = {
  render: () => (
    <Alert variant="info" className="w-[480px]">
      <Info className="h-4 w-4" />
      <AlertTitle>平台底层算力节点例行维护预告</AlertTitle>
      <AlertDescription>
        本周日凌晨 02:00~04:00 将针对华北可用区部分 GPU 物理宿主机进行内核补丁升级，期间可能存在 1~2 次瞬时连接重连。
      </AlertDescription>
    </Alert>
  ),
};

// 2. 算力欠费严重告警 (Destructive)
export const BillingCritical: Story = {
  render: () => (
    <Alert variant="destructive" className="w-[480px]">
      <AlertCircle className="h-4 w-4" />
      <AlertTitle>账户可用余额不足</AlertTitle>
      <AlertDescription>
        当前企业账户已透支 ¥124.50，系统将于 24 小时后暂停全部 Serverless API 外部请求调用。
      </AlertDescription>
    </Alert>
  ),
};

// 3. 风险预警 (Warning)
export const HighConcurrencyWarning: Story = {
  render: () => (
    <Alert variant="warning" className="w-[480px]">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>高并发限流保护已触发</AlertTitle>
      <AlertDescription>
        当前模型端点已连续 5 分钟触及每分钟 QPS 上限，部分长上下文请求已自动加入等待队列。
      </AlertDescription>
    </Alert>
  ),
};
