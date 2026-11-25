import * as React from "react";
import { Check, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type StepStatus = "completed" | "active" | "pending" | "error";

export interface StepItem {
  id?: string | number;
  title: string;
  description?: string;
  status?: StepStatus;
  disabled?: boolean;
}

export interface StepperProps extends React.HTMLAttributes<HTMLDivElement> {
  steps?: StepItem[];
  currentStep?: number; // 0-based index
  activeStep?: number; // 兼容 alias
  onStepClick?: (stepIndex: number) => void;
  orientation?: "horizontal" | "vertical";
  clickable?: boolean;
}

const Stepper = React.forwardRef<HTMLDivElement, StepperProps>(
  (
    {
      steps = [],
      currentStep: controlledStep,
      activeStep: aliasStep,
      onStepClick,
      orientation = "horizontal",
      clickable = false,
      className,
      ...props
    },
    ref
  ) => {
    const activeIndex = controlledStep !== undefined ? controlledStep : aliasStep !== undefined ? aliasStep : 0;

    return (
      <div
        ref={ref}
        role="navigation"
        aria-label="Progress Stepper"
        className={cn(
          "w-full",
          orientation === "horizontal"
            ? "flex items-center justify-between"
            : "flex flex-col space-y-4",
          className
        )}
        {...props}
      >
        {steps.map((step, idx) => {
          // 计算各步状态 (若 step.status 显式指定则优先，否则按当前激活索引推导)
          let status: StepStatus = "pending";
          if (step.status) {
            status = step.status;
          } else if (idx < activeIndex) {
            status = "completed";
          } else if (idx === activeIndex) {
            status = "active";
          } else {
            status = "pending";
          }

          const isLast = idx === steps.length - 1;
          const isClickable = clickable && !step.disabled && onStepClick;

          return (
            <React.Fragment key={step.id ?? idx}>
              <div
                className={cn(
                  "flex items-center",
                  orientation === "horizontal" ? "relative shrink-0" : "w-full",
                  isClickable && "cursor-pointer group"
                )}
                onClick={() => {
                  if (isClickable) {
                    onStepClick(idx);
                  }
                }}
              >
                {/* 序号/状态指示图符 */}
                <div
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-all duration-200",
                    status === "completed" &&
                      "bg-status-success-fg text-primary-foreground shadow-sm ring-2 ring-status-success-border group-hover:opacity-90",
                    status === "active" &&
                      "bg-primary text-primary-foreground shadow-sm ring-4 ring-primary/20",
                    status === "pending" &&
                      "border border-border bg-muted/60 text-muted-foreground group-hover:border-primary/40",
                    status === "error" &&
                      "bg-destructive text-destructive-foreground ring-4 ring-destructive/20"
                  )}
                >
                  {status === "completed" ? (
                    <Check className="h-4 w-4 stroke-[2.5]" />
                  ) : status === "error" ? (
                    <AlertCircle className="h-4 w-4 stroke-[2.5]" />
                  ) : (
                    <span>{idx + 1}</span>
                  )}
                </div>

                {/* 步骤文本标题与副标题 */}
                <div
                  className={cn(
                    "ml-3 flex flex-col text-left",
                    orientation === "vertical" && "min-w-0 flex-1"
                  )}
                >
                  <span
                    className={cn(
                      "text-sm transition-colors whitespace-nowrap",
                      status === "active" && "font-semibold text-primary",
                      status === "completed" && "font-medium text-foreground group-hover:text-primary",
                      status === "pending" && "text-muted-foreground",
                      status === "error" && "font-semibold text-destructive"
                    )}
                  >
                    {step.title}
                  </span>
                  {step.description && (
                    <span className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                      {step.description}
                    </span>
                  )}
                </div>
              </div>

              {/* 节点间的连接线 */}
              {!isLast && (
                <div
                  className={cn(
                    "transition-colors duration-200",
                    orientation === "horizontal"
                      ? "mx-4 h-[2px] flex-1 min-w-[24px]"
                      : "ml-4 my-1 w-[2px] h-6",
                    idx < activeIndex ? "bg-status-success-fg" : "bg-border"
                  )}
                  aria-hidden="true"
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    );
  }
);
Stepper.displayName = "Stepper";

export { Stepper };
