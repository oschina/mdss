import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Stepper, type StepItem } from "@/components/ui/stepper";
import { Button } from "@/components/ui/button";

/**
 * ## MDSS Agent 规范摘要 (Stepper)
 *
 * - **核心铁律**：模型微调新建任务与算力实例创建流程向导。标定从左到右的时序引导。
 * - **三态清晰**：completed (绿/蓝勾选), active (当前蓝色高亮序号), pending (灰色待办序号)。
 * - **反模式**：严禁在少于 2 步或多于 7 步的表单中使用横向步骤条；严禁在普通展示页无状态变化时滥用。
 */
const meta = {
  title: "Components/Stepper",
  component: Stepper,
  parameters: {
    layout: "centered",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/6AExmD4DmJ0I8gHjfvQDri/MoArk",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则
1. **状态明确**：当前步必须以主色实心高亮（\`bg-primary text-primary-foreground\`）并带有光晕环（\`ring-4 ring-primary/20\`）。
2. **连接线状态联动**：已完成步骤间的连接线呈现成功色或主色，待办步骤呈现中性浅灰色。
3. **支持回溯**：配置 \`clickable\` 时，用户可点击已完成的步骤直接回退修改前序参数。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Stepper>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 模型微调新建任务向导 (生产设计稿真实业务流)
const fineTuningSteps: StepItem[] = [
  {
    title: "基础配置",
    description: "模型基座与微调方法 (LoRA/Full)",
  },
  {
    title: "算力规格",
    description: "选择 8×A100 或 4×H100 集群",
  },
  {
    title: "高级超参",
    description: "Epochs, Learning Rate, Batch Size",
  },
  {
    title: "确认启动",
    description: "核对预算与资源配额",
  },
];

export const FineTuningWizard: Story = {
  render: () => {
    const [current, setCurrent] = React.useState(1);

    return (
      <div className="w-[720px] p-6 border border-border rounded-xl bg-card space-y-8">
        <div>
          <h3 className="text-base font-semibold text-foreground">新建大模型微调任务</h3>
          <p className="text-xs text-muted-foreground">根据业务需求依次配置基模、算力与超参数</p>
        </div>

        <Stepper
          steps={fineTuningSteps}
          currentStep={current}
          clickable
          onStepClick={(step) => setCurrent(step)}
        />

        <div className="rounded-lg border border-border p-6 bg-muted/20 min-h-[140px] flex items-center justify-center text-sm text-muted-foreground">
          {current === 0 && "第一步内容：选择基座大模型（如 Qwen-72B, DeepSeek-V3）与数据集"}
          {current === 1 && "第二步内容：配置 GPU 算力节点类型、节点数量与分布式训练加速卡规格"}
          {current === 2 && "第三步内容：配置训练学习率（1e-5）、梯度累积步数与 Weight Decay"}
          {current === 3 && "第四步内容：费用估算为 ￥142.50 / 小时，点击下方按钮立即提交"}
        </div>

        <div className="flex justify-between items-center pt-2">
          <Button
            variant="outline"
            size="sm"
            disabled={current === 0}
            onClick={() => setCurrent((c) => Math.max(0, c - 1))}
          >
            上一步
          </Button>
          <div className="space-x-2">
            {current < fineTuningSteps.length - 1 ? (
              <Button
                size="sm"
                onClick={() => setCurrent((c) => Math.min(fineTuningSteps.length - 1, c + 1))}
              >
                下一步
              </Button>
            ) : (
              <Button size="sm">
                立即启动训练
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  },
};

// 2. 算力实例创建精简步骤 (无副标题)
export const InstanceCreationMinimal: Story = {
  render: () => (
    <div className="w-[580px] p-6 border border-border rounded-lg bg-card">
      <Stepper
        steps={[
          { title: "选择数据中心" },
          { title: "选择 GPU 算力" },
          { title: "配置系统镜像" },
          { title: "网络与安全组" },
        ]}
        currentStep={2}
      />
    </div>
  ),
};

// 3. 垂直步骤条 (Vertical)
export const VerticalOrientation: Story = {
  render: () => (
    <div className="w-80 p-6 border border-border rounded-lg bg-card">
      <Stepper
        orientation="vertical"
        steps={[
          {
            title: "企业实名认证申请",
            description: "2026-11-10 14:20 提交成功",
          },
          {
            title: "营业执照与法人校验",
            description: "工商信息核验通过",
          },
          {
            title: "专有网络打通中",
            description: "正在分配专属 VPC 算力网关",
          },
          {
            title: "正式开通",
            description: "预计耗时 5 分钟",
          },
        ]}
        currentStep={2}
      />
    </div>
  ),
};
