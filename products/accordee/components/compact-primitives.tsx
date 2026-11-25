import * as React from "react";
import { Search } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";

export interface AccordeeButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "default";
}

/**
 * Accordee 紧凑按钮：默认高度 30px (--button-height)，克制字重 440，6px 圆角
 */
export const AccordeeButton = React.forwardRef<HTMLButtonElement, AccordeeButtonProps>(
  ({ className, variant = "secondary", size = "default", type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md text-[13px] leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
          size === "sm" ? "h-[28px] px-2" : "h-[var(--button-height,30px)] px-2.5",
          variant === "primary" &&
            "bg-primary text-primary-foreground hover:opacity-90 font-[440]",
          variant === "secondary" &&
            "border border-border bg-background text-foreground hover:bg-surface-panel font-[440]",
          variant === "ghost" &&
            "bg-transparent text-muted-foreground hover:bg-surface-panel hover:text-foreground font-normal",
          className
        )}
        {...props}
      />
    );
  }
);
AccordeeButton.displayName = "AccordeeButton";

export type AccordeeStatusTone = "success" | "warning" | "info" | "danger" | "neutral";

export interface AccordeeBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: AccordeeStatusTone;
  withDot?: boolean;
}

/**
 * Accordee 微圆角状态标签（4px 圆角、12px 紧凑字号、语义状态隔离）
 */
export function AccordeeBadge({
  tone = "neutral",
  withDot = true,
  className,
  children,
  ...props
}: AccordeeBadgeProps) {
  const toneClass: Record<AccordeeStatusTone, string> = {
    success: "bg-status-success-bg text-status-success-fg border-status-success-border",
    warning: "bg-status-warning-bg text-status-warning-fg border-status-warning-border",
    info: "bg-status-info-bg text-status-info-fg border-status-info-border",
    danger: "bg-status-danger-bg text-status-danger-fg border-status-danger-border",
    neutral: "bg-status-neutral-bg text-status-neutral-fg border-status-neutral-border",
  };
  const dotClass: Record<AccordeeStatusTone, string> = {
    success: "bg-status-success-fg",
    warning: "bg-status-warning-fg",
    info: "bg-status-info-fg",
    danger: "bg-status-danger-fg",
    neutral: "bg-status-neutral-fg",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-[4px] border px-1.5 py-0.5 text-[11.5px] leading-4 font-[440]",
        toneClass[tone],
        className
      )}
      {...props}
    >
      {withDot && <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dotClass[tone])} />}
      {children}
    </span>
  );
}

/**
 * Accordee 键盘快捷键微标（如 ⌘ K）
 */
export function AccordeeKbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-4 min-w-4 items-center justify-center rounded-[4px] bg-surface-panel px-1 font-mono text-[10px] leading-none text-muted-foreground",
        className
      )}
    >
      {children}
    </kbd>
  );
}

/**
 * Accordee 侧栏置顶 Search ⌘K 触发条（高度 28px）
 */
export function AccordeeCommandTrigger({
  placeholder = "Search",
  onClick,
  className,
}: {
  placeholder?: string;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-[var(--control-height,28px)] w-full items-center gap-2 rounded-md border border-border bg-background px-2 text-[13px] text-muted-foreground transition-colors hover:bg-sidebar-active",
        className
      )}
    >
      <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      <span className="flex-1 truncate text-left">{placeholder}</span>
      <span className="flex shrink-0 items-center gap-0.5">
        <AccordeeKbd>⌘</AccordeeKbd>
        <AccordeeKbd>K</AccordeeKbd>
      </span>
    </button>
  );
}

/**
 * Accordee 轻量圆形头像
 */
export function AccordeeAvatar({
  initials,
  title,
  size = "sm",
  className,
}: {
  initials: string;
  title?: string;
  size?: "xs" | "sm";
  className?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border border-border bg-surface-panel font-mono text-foreground",
        size === "xs" ? "h-5 w-5 text-[10px]" : "h-6 w-6 text-[11px]",
        className
      )}
    >
      {initials}
    </span>
  );
}
