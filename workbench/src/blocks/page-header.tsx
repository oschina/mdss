import React from "react";
import { cn } from "@/lib/utils";

export interface PageHeaderProps {
  title: string;
  description?: string;
  badgeText?: string;
  icon?: React.ReactNode;
  customIcon?: React.ReactNode;
  action?: React.ReactNode;
  actions?: React.ReactNode;
  maxWidthClass?: string;
  className?: string;
}

export function PageHeader({
  title,
  description,
  badgeText,
  icon,
  customIcon,
  action,
  actions,
  maxWidthClass = "max-w-7xl",
  className,
}: PageHeaderProps) {
  const effectiveIcon = customIcon || icon;
  const effectiveActions = action || actions;

  return (
    <header
      className={cn(
        "w-full shrink-0 border-b border-border bg-slate-50/90 dark:bg-slate-900/60 py-5 sm:py-6 px-4 sm:px-6 lg:px-8 transition-colors select-none",
        className
      )}
    >
      <div className={cn("mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4", maxWidthClass)}>
        <div className="flex items-center gap-3.5">
          {effectiveIcon && <div className="shrink-0">{effectiveIcon}</div>}
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                {title}
              </h1>
              {badgeText && (
                <span className="px-2 py-0.5 rounded text-xs bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800/70 text-blue-600 dark:text-blue-400 font-medium">
                  {badgeText}
                </span>
              )}
            </div>
            {description && (
              <p className="text-sm text-muted-foreground leading-relaxed">
                {description}
              </p>
            )}
          </div>
        </div>
        {effectiveActions && (
          <div className="flex items-center gap-3 shrink-0">{effectiveActions}</div>
        )}
      </div>
    </header>
  );
}
