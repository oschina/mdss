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
          "border-transparent bg-foreground text-background shadow hover:bg-foreground/90",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        outline:
          "border border-border bg-background text-foreground",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground shadow hover:bg-destructive/80",

        // 跨产品通用状态语义角标
        success:
          "border-transparent bg-status-success-bg text-status-success-fg font-medium",
        warning:
          "border-transparent bg-status-warning-bg text-status-warning-fg font-medium",
        info:
          "border-transparent bg-status-info-bg text-status-info-fg font-medium",
        danger:
          "border-transparent bg-status-danger-bg text-status-danger-fg font-medium",
        neutral:
          "border-transparent bg-status-neutral-bg text-status-neutral-fg font-medium",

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

        // 营销角标 (与运行状态严格隔离)
        recommended:
          "border border-promo-border bg-promo-bg text-promo-fg font-medium shadow-sm",
        hot:
          "border-transparent bg-promo-hot-bg text-promo-hot-fg font-medium shadow-sm",
        free:
          "border-transparent bg-status-success-bg text-promo-free-fg font-medium",
      },
      size: {
        default: "text-xs px-2 py-0.5",
        sm: "text-xs px-1.5 py-0.5",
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
