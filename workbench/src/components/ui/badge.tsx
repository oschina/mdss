import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded px-2 py-0.5 text-xs font-normal transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        // 通用展示标签
        default:
          "border-transparent bg-slate-900 text-white shadow hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900",
        secondary:
          "border-transparent bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200",
        outline:
          "border border-slate-200 bg-background text-slate-700 dark:border-slate-800 dark:text-slate-300",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground shadow hover:bg-destructive/80",

        // 运行状态语义角标 (按 Figma 与 MDSS 规范, 浅色浅底深字, 深色深底浅字)
        running:
          "border-transparent bg-[var(--status-running-bg)] text-[var(--status-running-fg)] font-medium",
        pending:
          "border-transparent bg-[var(--status-pending-bg)] text-[var(--status-pending-fg)] font-medium",
        processing:
          "border-transparent bg-[var(--status-processing-bg)] text-[var(--status-processing-fg)] font-medium",
        error:
          "border-transparent bg-[var(--status-error-bg)] text-[var(--status-error-fg)] font-medium",
        paused:
          "border-transparent bg-[var(--status-paused-bg)] text-[var(--status-paused-fg)] font-medium",
        scaled:
          "border-transparent bg-[var(--status-scaled-to-zero-bg)] text-[var(--status-scaled-to-zero-fg)] font-medium",

        // 营销角标 (AGENTS.md 规则: 推荐=橙, HOT=红, 免费=纯绿)
        recommended:
          "border-transparent bg-amber-500 text-white font-medium shadow-sm",
        hot:
          "border-transparent bg-rose-500 text-white font-medium shadow-sm",
        free:
          "border-transparent bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 font-medium",
      },
      size: {
        default: "text-xs px-2 py-0.5",
        sm: "text-[11px] px-1.5 py-0.2",
        lg: "text-sm px-2.5 py-1",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, size, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant, size }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
