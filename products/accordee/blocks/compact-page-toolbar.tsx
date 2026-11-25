import * as React from "react";
import { Asterisk, ChevronDown } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import { AccordeeAvatar } from "../components/compact-primitives";

export interface CompactPageToolbarProps {
  icon?: React.ReactNode;
  title: string;
  countLabel?: string;
  collaborators?: { initials: string; name: string }[];
  onQuickChat?: () => void;
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Accordee 风格 44px 顶部单行极简工具栏（严格对齐 /contracts 原站结构）
 */
export function CompactPageToolbar({
  icon,
  title,
  countLabel,
  collaborators = [],
  onQuickChat,
  actions,
  className,
}: CompactPageToolbarProps) {
  return (
    <header
      className={cn(
        "flex h-[44px] w-full shrink-0 items-center justify-between gap-3 border-b border-border bg-background px-3",
        className
      )}
    >
      {/* 左侧面包屑标题 */}
      <div className="flex min-w-0 items-center gap-2">
        {icon && <span className="text-muted-foreground">{icon}</span>}
        <h1 className="truncate text-[13.5px] font-[440] text-foreground">{title}</h1>
        {countLabel && (
          <span className="rounded-[4px] bg-surface-panel px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
            {countLabel}
          </span>
        )}
      </div>

      {/* 右侧操作组：Quick Chat 分割按钮 + 在线头像 + 外部操作 */}
      <div className="flex shrink-0 items-center gap-2">
        {onQuickChat && (
          <div className="hidden h-[28px] items-center rounded-md border border-border bg-background sm:flex">
            <button
              type="button"
              onClick={onQuickChat}
              className="flex h-full items-center gap-1.5 rounded-l-md px-2 text-[12.5px] text-muted-foreground transition-colors hover:bg-surface-panel hover:text-foreground"
            >
              <Asterisk className="h-3.5 w-3.5" />
              <span>Quick Chat</span>
            </button>
            <button
              type="button"
              onClick={onQuickChat}
              aria-label="Quick Chat 选项"
              className="flex h-full items-center rounded-r-md border-l border-border px-1.5 text-muted-foreground transition-colors hover:bg-surface-panel hover:text-foreground"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {collaborators.length > 0 && (
          <div className="hidden items-center -space-x-1.5 sm:flex" aria-label="协作成员">
            {collaborators.map((c) => (
              <AccordeeAvatar key={c.name} initials={c.initials} title={c.name} size="xs" />
            ))}
          </div>
        )}

        {(onQuickChat || collaborators.length > 0) && actions && (
          <div className="hidden h-4 w-px bg-border sm:block" />
        )}

        {actions}
      </div>
    </header>
  );
}
