import React from "react";
import { cn } from "@/lib/utils";
import { GlobalNav, GlobalNavProps } from "./global-nav";
import { Sidebar, SidebarProps } from "./sidebar";

export interface NavShellProps {
  children?: React.ReactNode;
  /**
   * 通栏页面标头插槽
   * 横向 100% 贯穿右侧主视口，浅灰底色与底边细线贴合两侧边框
   */
  header?: React.ReactNode;
  /** 兼容别名 */
  headerNode?: React.ReactNode;
  /**
   * 底部吸底操作栏插槽
   * 仅在右侧主视口内部吸底 (sticky bottom-0)，实色背景防透光，绝不越界遮挡左侧 Sidebar
   */
  footer?: React.ReactNode;
  navProps?: GlobalNavProps;
  sidebarProps?: SidebarProps;
  activePath?: string;
  /** 核心工作区最大宽度约束，默认 max-w-7xl */
  contentMaxWidth?: string;
  /** 自定义工作区类名 */
  contentClassName?: string;
  /** 是否移除主内容区默认的内边距 (p-6) */
  noPadding?: boolean;
}

export function NavShell({
  children,
  header,
  headerNode,
  footer,
  navProps,
  sidebarProps,
  activePath,
  contentMaxWidth = "max-w-7xl",
  contentClassName,
  noPadding = false,
}: NavShellProps) {
  const effectiveSidebarProps: SidebarProps = {
    ...sidebarProps,
    currentPath: activePath || sidebarProps?.currentPath,
  };

  const effectiveHeader = header || headerNode;

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground antialiased">
      {/* 顶栏主航道 (严格 60px 吸顶) */}
      <GlobalNav {...navProps} />

      {/* 下层主体: 侧栏 (严格 272px) + 右侧主视口 */}
      <div className="flex-1 flex overflow-hidden">
        <Sidebar {...effectiveSidebarProps} />

        {/* 右侧主视口: 纵向独立滚动容器，横向 100% 占满剩余宽度 */}
        <div className="flex-1 flex flex-col overflow-y-auto min-w-0 bg-background relative">
          {/* 1. 通栏页面标头插槽 (横向 100% 贯穿，紧贴左侧侧栏与右侧视口边框) */}
          {effectiveHeader && (
            <div className="w-full shrink-0 select-none">
              {effectiveHeader}
            </div>
          )}

          {/* 2. 主内容核心工作区 (居中 max-w-7xl 并受内边距保护) */}
          <main className={cn("flex-1 w-full", noPadding ? "" : "p-6", contentClassName)}>
            <div className={cn("mx-auto space-y-6", contentMaxWidth)}>
              {children}
            </div>
          </main>

          {/* 3. 底部吸底操作栏插槽 (仅位于右侧视口内部，sticky bottom-0，实色防文字穿透) */}
          {footer && (
            <div className="sticky bottom-0 z-30 shrink-0 w-full border-t border-border bg-white dark:bg-slate-900 shadow-md">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

