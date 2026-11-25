import * as React from "react";
import { useState } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { GlobalNav, GlobalNavProps } from "./global-nav";
import { Sidebar, SidebarProps } from "./sidebar";

export interface NavShellProps {
  children?: React.ReactNode;
  /**
   * 通栏页面标头插槽
   * 横向 100% 贯穿右侧主视口，柔和浅底色与底边细线贴合两侧边框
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
  /** 是否隐藏侧边栏（适用于纯顶栏型页面） */
  hideSidebar?: boolean;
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
  hideSidebar = false,
  activePath,
  contentMaxWidth = "max-w-7xl",
  contentClassName,
  noPadding = false,
}: NavShellProps) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const effectiveSidebarProps: SidebarProps = {
    ...sidebarProps,
    currentPath: activePath || sidebarProps?.currentPath,
    onNavigate: (path) => {
      sidebarProps?.onNavigate?.(path);
      setMobileSidebarOpen(false);
    },
  };

  const effectiveHeader = header || headerNode;

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground antialiased">
      {/* 顶栏主航道 (严格 60px 吸顶，窄屏自动提供侧栏抽屉开关) */}
      <GlobalNav
        {...navProps}
        onMobileMenuClick={
          hideSidebar ? undefined : navProps?.onMobileMenuClick ?? (() => setMobileSidebarOpen(true))
        }
      />

      {/* 下层主体: 桌面端固定侧栏 (272px) + 窄屏响应式抽屉 + 右侧主视口 */}
      <div className="flex-1 flex overflow-hidden relative">
        {!hideSidebar && (
          <div className="hidden lg:block shrink-0">
            <Sidebar {...effectiveSidebarProps} />
          </div>
        )}

        {/* 移动端 / 窄屏侧边栏抽屉 */}
        {!hideSidebar && mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-foreground/40 backdrop-blur-[1px]"
              onClick={() => setMobileSidebarOpen(false)}
              aria-hidden="true"
            />
            <div className="relative z-10 flex h-full max-w-[85vw] shadow-xl">
              <Sidebar {...effectiveSidebarProps} />
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(false)}
                className="absolute top-3 right-3 h-8 w-8 rounded-md bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center"
                aria-label="关闭导航菜单"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* 右侧主视口: 纵向独立滚动容器，横向 100% 占满剩余宽度 */}
        <div className="flex-1 flex flex-col overflow-y-auto min-w-0 bg-background relative">
          {/* 1. 通栏页面标头插槽 (横向 100% 贯穿，紧贴左侧侧栏与右侧视口边框) */}
          {effectiveHeader && (
            <div className="w-full shrink-0 select-none">
              {effectiveHeader}
            </div>
          )}

          {/* 2. 主内容核心工作区 (居中 max-w-7xl 并受内边距保护) */}
          <main className={cn("flex-1 w-full", noPadding ? "" : "p-4 sm:p-6", contentClassName)}>
            <div className={cn("mx-auto space-y-6", contentMaxWidth)}>
              {children}
            </div>
          </main>

          {/* 3. 底部吸底操作栏插槽 (仅位于右侧视口内部，sticky bottom-0，实色防文字穿透) */}
          {footer && (
            <div className="sticky bottom-0 z-30 shrink-0 w-full border-t border-border bg-background shadow-md">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
