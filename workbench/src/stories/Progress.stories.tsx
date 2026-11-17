import type { Meta, StoryObj } from "@storybook/react";
import { Progress } from "@/components/ui/progress";

/**
 * ## MDSS Agent 规范摘要 (Progress)
 *
 * - **核心铁律**：用于展示已明确百分比的任务进度、Token 资源包消耗或 GPU 显存负载。
 * - **视觉风格**：高度 8px (`h-2`) 胶囊槽，默认主色蓝色 `--primary`，支持高危阈值变色。
 * - **反模式**：循环未知时长的异步等待严禁使用 Progress（改用 Skeleton 或 Spinner）。
 */
const meta = {
  title: "Components/Progress",
  component: Progress,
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
1. **进度确定性**：仅在能够计算百分比时使用 Progress，严禁将其作为旋转加载指示器。
2. **高危警示色**：用量超过 90% 时建议通过指示器变色（如红色）提醒用户扩容。
        `,
      },
    },
  },
  tags: ["autodocs"],
  argTypes: {
    value: {
      control: { type: "range", min: 0, max: 100, step: 1 },
      description: "当前完成百分比",
    },
  },
} satisfies Meta<typeof Progress>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 默认常规进度 (50%)
export const Default: Story = {
  args: {
    value: 50,
    className: "w-80",
  },
};

// 2. Token 资源用量监控卡片
export const QuotaUsageMonitor: Story = {
  render: () => (
    <div className="w-80 p-4 rounded-lg border border-border bg-card space-y-3">
      <div className="flex justify-between text-xs">
        <span className="font-medium text-foreground">企业共享 Token 额度池</span>
        <span className="font-mono text-muted-foreground">7.4M / 10M (74%)</span>
      </div>
      <Progress value={74} />
      <p className="text-xs text-muted-foreground">预计在当前峰值并发下还可维持使用 6 天。</p>
    </div>
  ),
};

// 3. 超过 90% 高危告警状态
export const CriticalUsage: Story = {
  render: () => (
    <div className="w-80 p-4 rounded-lg border border-red-200 dark:border-red-900 bg-card space-y-3">
      <div className="flex justify-between text-xs">
        <span className="font-medium text-destructive">算力显存耗尽告警</span>
        <span className="font-mono text-destructive font-semibold">94%</span>
      </div>
      <Progress value={94} indicatorClassName="bg-destructive" />
      <p className="text-xs text-destructive">当前显存余量低于 2GB，可能引发 OOM 异常阻断。</p>
    </div>
  ),
};
