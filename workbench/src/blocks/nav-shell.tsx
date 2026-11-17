import { GlobalNav, GlobalNavProps } from "./global-nav";
import { Sidebar, SidebarProps } from "./sidebar";

export interface NavShellProps {
  children?: React.ReactNode;
  navProps?: GlobalNavProps;
  sidebarProps?: SidebarProps;
  activePath?: string;
}

export function NavShell({ children, navProps, sidebarProps, activePath }: NavShellProps) {
  const effectiveSidebarProps: SidebarProps = {
    ...sidebarProps,
    currentPath: activePath || sidebarProps?.currentPath,
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground antialiased">
      {/* 顶栏主航道 */}
      <GlobalNav {...navProps} />

      {/* 下层主体: 侧栏 + 主视口 */}
      <div className="flex-1 flex overflow-hidden">
        <Sidebar {...effectiveSidebarProps} />
        <main className="flex-1 overflow-y-auto bg-background p-6">
          <div className="max-w-7xl mx-auto space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
