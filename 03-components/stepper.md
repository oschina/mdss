# Stepper (流程向导 / 步骤条)

shadcn/ui `stepper` 组件。用于模型微调新建任务、算力实例配置向导及企业认证审核流的多阶段流程导航指示，清晰传达已完成 (completed)、当前执行中 (active) 与未开始 (pending) 三元状态。

---

## 何时用 / 何时不用

- **用于**：
  - 强时序、分步式长任务新建流程（如：1.基础配置 -> 2.算力规格 -> 3.高级参数 -> 4.确认提交）。
  - 需要指示当前流程进度、提供上一步/下一步向导导航的弹窗或整页任务。
  - 需要清晰区分“已完成绿色勾选”、“当前激活主色高亮环”、“未完成灰色待办”状态的流程面板。
- **不要用于**：
  - 只有 1 步或步骤相互无依赖的表单（改用 `tabs` 或单页滚动锚点）。
  - 步骤极其庞杂（>7 步）的复杂向导（应拆分子任务或改为侧栏导航）。
  - 纯状态流结果展示且不需要用户操作分步的简单只读列表（改用 Timeline 或 Badge 流）。

---

## 默认变体

`default`：水平步骤条（Horizontal Stepper），自适应容器宽度。节点包含 32px (`h-8 w-8`) 圆形状态指示符、文本标题及副标题，节点间以水平连线贯通，连接线根据完成状态动态变色。

---

## 真实视觉规范与 Token 映射

- **步骤节点指示器 (Step Indicator)**：
  - 尺寸：统一 **32px (`h-8 w-8`)** 圆形胶囊。
  - **已完成 (Completed)**：绿色实色底白勾或主色底白勾（`bg-emerald-600 text-white` 或 `bg-primary text-primary-foreground`），内嵌 `Check` 16px 图标。
  - **当前激活 (Active)**：主色实色底白字序号（`bg-primary text-primary-foreground`），外嵌 **4px** 主色光晕环（`ring-4 ring-primary/20`），微阴影 `shadow-sm`。
  - **待办中 (Pending)**：浅灰底色中性灰字（`bg-muted/60 text-muted-foreground border border-border`）。
  - **异常失败 (Error)**：破坏色实心底白叹号（`bg-destructive text-destructive-foreground ring-4 ring-destructive/20`）。
- **步骤文字 (Title & Description)**：
  - 标题：激活态加粗高亮（`font-semibold text-primary`），已完成态深色（`font-medium text-foreground`），待办态浅灰（`text-muted-foreground`）。
  - 描述（可选）：小号弱化文案（`text-xs text-muted-foreground mt-0.5`）。
- **节点连接线 (Step Separator)**：
  - 粗细：严格 **2px (`h-[2px]`)**，水平对齐节点中心。
  - 状态：已完成连接线高亮（`bg-emerald-600` 或 `bg-primary`），待办连接线浅灰（`bg-border`）。

---

## 状态表现 (States)

| 状态 | 表现 | 规范与 Tailwind |
|---|---|---|
| **completed** | 绿色/主色实心底 + 白色对勾 Check 图标 | `bg-emerald-600 text-white ring-2 ring-emerald-600/20` |
| **active** | 主色高亮底 + 白色数字 + 4px 蓝色光晕环 | `bg-primary text-primary-foreground ring-4 ring-primary/20` |
| **pending** | 浅灰中性底 + 浅灰边框 + 中性灰数字 | `bg-muted/60 text-muted-foreground border border-border` |
| **error** | 红色破坏色底 + 白色叹号 AlertCircle 图标 | `bg-destructive text-destructive-foreground ring-4 ring-destructive/20` |
| **clickable** | 鼠标悬浮指针变手指，轻微透明度反馈 | `cursor-pointer hover:opacity-85` |

---

## 代码示例 (TSX)

```tsx
import React, { useState } from "react";
import { Stepper, type StepItem } from "@/components/ui/stepper";
import { Button } from "@/components/ui/button";

const steps: StepItem[] = [
  { title: "基础配置", description: "模型基座与微调模式" },
  { title: "算力规格", description: "GPU 集群选型" },
  { title: "高级参数", description: "学习率与 Batch Size" },
  { title: "启动训练", description: "配额与费用核对" },
];

export function FineTuningWizardExample() {
  const [currentStep, setCurrentStep] = useState(1);

  return (
    <div className="w-full max-w-2xl p-6 border border-border rounded-xl bg-card space-y-6">
      <Stepper
        steps={steps}
        currentStep={currentStep}
        clickable
        onStepClick={setCurrentStep}
      />
      <div className="flex justify-between pt-4">
        <Button
          variant="outline"
          size="sm"
          disabled={currentStep === 0}
          onClick={() => setCurrentStep((c) => c - 1)}
        >
          上一步
        </Button>
        <Button
          size="sm"
          onClick={() => setCurrentStep((c) => Math.min(steps.length - 1, c + 1))}
        >
          {currentStep === steps.length - 1 ? "立即提交" : "下一步"}
        </Button>
      </div>
    </div>
  );
}
```

---

## 好例子与坏例子

### 好例子
```tsx
// ✅ 步骤清晰控制在 3~5 步，支持点击已完成节点回退，指示清晰
<Stepper
  steps={[
    { title: "集群地域" },
    { title: "算力规格" },
    { title: "安全网络" },
    { title: "确认配置" }
  ]}
  currentStep={current}
  clickable
  onStepClick={setCurrent}
/>
```

### 坏例子
```tsx
// ❌ 错误在只读详情面板中放置无状态交互的静态序号伪装成向导
<div className="flex gap-4">
  <span>1. 已创建</span>
  <span>2. 运行中</span>
</div>
// 应改用：<Badge> 状态角标或专门的 Audit Log 时间线
```
