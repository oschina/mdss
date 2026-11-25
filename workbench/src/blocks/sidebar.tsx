import * as React from "react";
import {
  LayoutDashboard,
  Box,
  Cpu,
  Coins,
  ShieldAlert,
  Sliders,
  FileText,
  CreditCard,
  Receipt,
  Users,
  Key,
  Plus,
  BarChart2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";

export interface SidebarNavItem {
  path: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
}

export interface SidebarNavGroup {
  id: string;
  title: string;
  actionTitle?: string;
  onActionClick?: () => void;
  items: SidebarNavItem[];
}

export interface SidebarProps {
  currentPath?: string;
  onNavigate?: (path: string) => void;
  onNewResourceClick?: () => void;
  /** 顶部工作区名称（不传默认 MoArk 组织后台） */
  workspaceTitle?: string;
  /** 顶部环境徽标，如 PROD / STAGING */
  workspaceBadge?: string;
  /** 顶置独立入口（传 null 可隐藏，不传默认“组织工作台”） */
  primaryEntry?: SidebarNavItem | null;
  /** 自定义分组导航（不传默认使用 MoArk 4 组菜单） */
  groups?: SidebarNavGroup[];
  className?: string;
}

export const DEFAULT_SIDEBAR_PRIMARY_ENTRY: SidebarNavItem = {
  path: "/dashboard",
  label: "组织工作台",
  icon: LayoutDashboard,
};

export const DEFAULT_SIDEBAR_GROUPS: SidebarNavGroup[] = [
  {
    id: "resources",
    title: "资源",
    actionTitle: "新建资源端点",
    items: [
      { path: "/models", label: "可用模型", icon: Box },
      { path: "/tokens", label: "Token 资源包", icon: Coins, badge: 8 },
      { path: "/pods", label: "算力容器", icon: Cpu, badge: 8 },
    ],
  },
  {
    id: "governance",
    title: "治理",
    items: [
      { path: "/limits", label: "额度设置与审核", icon: Sliders },
      { path: "/audit", label: "审计日志", icon: FileText },
      { path: "/risk", label: "内容风控拦截", icon: ShieldAlert },
    ],
  },
  {
    id: "billing",
    title: "费用",
    items: [
      { path: "/statistics", label: "用量统计与分析", icon: BarChart2 },
      { path: "/billing", label: "账户流水与充值", icon: CreditCard },
      { path: "/invoices", label: "发票管理", icon: Receipt },
    ],
  },
  {
    id: "team",
    title: "团队与安全",
    items: [
      { path: "/members", label: "成员角色分配", icon: Users },
      { path: "/keys", label: "API 访问凭证", icon: Key },
    ],
  },
];

export function Sidebar({
  currentPath = "/models",
  onNavigate,
  onNewResourceClick,
  workspaceTitle = "模力方舟 (组织管理后台)",
  workspaceBadge = "PROD",
  primaryEntry = DEFAULT_SIDEBAR_PRIMARY_ENTRY,
  groups = DEFAULT_SIDEBAR_GROUPS,
  className,
}: SidebarProps) {
  // 遵循 AGENTS.md 现行铁律：单项高度 40px (h-10)、单行防折行、高对比正文色、激活项中性浅底加粗
  const getItemClass = (path: string) =>
    cn(
      "w-full h-10 px-3 py-2 rounded-md flex items-center gap-3 text-sm transition-colors flex-nowrap whitespace-nowrap text-left",
      currentPath === path
        ? "bg-muted text-foreground font-semibold"
        : "text-foreground hover:bg-muted font-normal"
    );

  const getIconClass = (path: string) =>
    cn(
      "w-4 h-4 shrink-0 transition-colors",
      currentPath === path ? "text-foreground" : "text-muted-foreground"
    );

  return (
    <aside
      className={cn(
        "w-[272px] shrink-0 h-full border-r border-border bg-background flex flex-col py-3.5 px-3 select-none",
        className
      )}
    >
      <ScrollArea className="h-full pr-1">
        {/* 顶部组织/工作区指示 */}
        {(workspaceTitle || workspaceBadge) && (
          <div className="flex items-center justify-between px-3 py-1 text-xs text-muted-foreground font-medium mb-3">
            <span className="truncate">{workspaceTitle}</span>
            {workspaceBadge && (
              <span className="text-xs bg-muted px-1.5 py-0.5 rounded text-foreground font-mono leading-none shrink-0">
                {workspaceBadge}
              </span>
            )}
          </div>
        )}

        {/* 顶置独立工作台单项 (严格锁定 40px / h-10) */}
        {primaryEntry && (
          <button
            type="button"
            onClick={() => onNavigate?.(primaryEntry.path)}
            className={cn(getItemClass(primaryEntry.path), "mb-4")}
          >
            <primaryEntry.icon className={getIconClass(primaryEntry.path)} />
            <span className="truncate">{primaryEntry.label}</span>
          </button>
        )}

        {/* 分组导航列表 */}
        {groups.map((group, groupIdx) => {
          const handleGroupAction =
            group.onActionClick || (group.id === "resources" ? onNewResourceClick : undefined);
          const showActionBtn = Boolean(group.actionTitle && (handleGroupAction || group.id === "resources"));

          return (
            <div
              key={group.id}
              className={cn("space-y-1", groupIdx < groups.length - 1 && "mb-4")}
            >
              <div className="flex items-center justify-between px-3 py-1 text-xs font-medium text-muted-foreground">
                <span>{group.title}</span>
                {showActionBtn && (
                  <button
                    type="button"
                    onClick={handleGroupAction}
                    className="h-5 w-5 rounded bg-primary text-primary-foreground flex items-center justify-center hover:bg-primary/90 transition-colors shrink-0"
                    title={group.actionTitle}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => onNavigate?.(item.path)}
                    className={getItemClass(item.path)}
                  >
                    <Icon className={getIconClass(item.path)} />
                    <span className="truncate flex-1 text-left">{item.label}</span>
                    {item.badge !== undefined && (
                      <span className="h-5 px-1.5 flex items-center justify-center rounded text-xs bg-muted text-muted-foreground font-normal shrink-0 font-mono">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </ScrollArea>
    </aside>
  );
}
