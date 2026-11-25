import * as React from "react";
import { ChevronsUpDown, PanelLeft } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import { AccordeeCommandTrigger } from "../components/compact-primitives";

export interface CompactNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: string | number;
  active?: boolean;
  onClick?: () => void;
}

export interface CompactNavGroup {
  title?: string;
  items: CompactNavItem[];
}

export interface CompactSidebarShellProps {
  workspaceName: string;
  workspaceInitial?: string;
  navGroups: CompactNavGroup[];
  footerItems?: CompactNavItem[];
  onCommandSearch?: () => void;
  children: React.ReactNode;
  className?: string;
}

/**
 * Accordee 原生壳层：无顶部全局通栏，纯左侧 196px 可折叠浅灰侧边栏 + 右侧细线主画布
 */
export function CompactSidebarShell({
  workspaceName,
  workspaceInitial = "A",
  navGroups,
  footerItems = [],
  onCommandSearch,
  children,
  className,
}: CompactSidebarShellProps) {
  const [collapsed, setCollapsed] = React.useState(false);

  return (
    <div
      className={cn(
        "flex h-screen min-h-[680px] w-full overflow-hidden bg-background text-foreground font-sans text-[13px]",
        className
      )}
    >
      <aside
        style={{ width: collapsed ? "52px" : "var(--sidebar-width, 196px)" }}
        className="flex h-full shrink-0 flex-col border-r border-border bg-sidebar-bg transition-[width] duration-150"
      >
        {/* 顶部工作区切换器 + 折叠按钮（44px 与右侧工具栏严格齐平） */}
        <div className="flex h-[44px] shrink-0 items-center justify-between gap-1 px-2">
          {!collapsed && (
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-sidebar-active"
            >
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] bg-primary text-[10px] font-mono text-primary-foreground">
                {workspaceInitial}
              </span>
              <span className="truncate text-[13px] font-[440] text-foreground">
                {workspaceName}
              </span>
              <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "展开侧边栏" : "折叠侧边栏"}
            title={collapsed ? "展开侧边栏" : "折叠侧边栏"}
            className={cn(
              "flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-active hover:text-foreground",
              collapsed && "mx-auto"
            )}
          >
            <PanelLeft className="h-4 w-4" />
          </button>
        </div>

        {/* 快捷搜索 ⌘K */}
        {!collapsed && (
          <div className="px-2 pb-2 pt-0.5">
            <AccordeeCommandTrigger onClick={onCommandSearch} />
          </div>
        )}

        {/* 紧凑导航列表（28px 单行高度） */}
        <div className="flex-1 space-y-3 overflow-y-auto px-2 py-1">
          {navGroups.map((group, gIdx) => (
            <div key={group.title || gIdx} className="space-y-0.5">
              {!collapsed && group.title && (
                <div className="px-2 pb-0.5 pt-1 text-[11px] font-normal text-muted-foreground">
                  {group.title}
                </div>
              )}
              {group.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    "flex h-[var(--control-height,28px)] w-full items-center gap-2 rounded-md px-2 text-[13px] transition-colors",
                    item.active
                      ? "bg-sidebar-active text-foreground font-[440]"
                      : "text-muted-foreground hover:bg-sidebar-active hover:text-foreground font-normal",
                    collapsed && "justify-center px-0"
                  )}
                >
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                    {item.icon}
                  </span>
                  {!collapsed && (
                    <>
                      <span className="flex-1 truncate text-left">{item.label}</span>
                      {item.badge !== undefined && (
                        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </button>
              ))}
            </div>
          ))}
        </div>

        {/* 底部固定入口 */}
        {footerItems.length > 0 && (
          <div className="border-t border-border p-2 space-y-0.5">
            {footerItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "flex h-[var(--control-height,28px)] w-full items-center gap-2 rounded-md px-2 text-[13px] text-muted-foreground transition-colors hover:bg-sidebar-active hover:text-foreground",
                  collapsed && "justify-center px-0"
                )}
              >
                <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                  {item.icon}
                </span>
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            ))}
          </div>
        )}
      </aside>

      {/* 右侧主画布 */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-background">
        {children}
      </main>
    </div>
  );
}
