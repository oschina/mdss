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

export interface SidebarProps {
  currentPath?: string;
  onNavigate?: (path: string) => void;
  onNewResourceClick?: () => void;
}

export function Sidebar({
  currentPath = "/models",
  onNavigate,
  onNewResourceClick,
}: SidebarProps) {
  // 遵循 AGENTS.md 规则 46 & 49:
  // 控制台侧边栏导航单项高度严格锁定为 40px (`h-10`)，内边距 `px-3 py-2`。
  // 默认文字采用高对比正文黑 (`text-slate-900 dark:text-slate-100`)，字号 14px (`text-sm font-normal`)，图标采用中性灰 (`text-slate-400`)。
  // 激活项采用中性灰底搭配深色加粗字 (`bg-slate-100 text-slate-900 font-semibold dark:bg-slate-800 dark:text-white`)。
  const getItemClass = (path: string) =>
    cn(
      "w-full h-10 px-3 py-2 rounded-md flex items-center gap-3 text-sm transition-colors flex-nowrap whitespace-nowrap text-left",
      currentPath === path
        ? "bg-slate-100 text-slate-900 font-semibold dark:bg-slate-800 dark:text-white"
        : "text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 font-normal"
    );

  const getIconClass = (path: string) =>
    cn(
      "w-4 h-4 shrink-0 transition-colors",
      currentPath === path
        ? "text-slate-900 dark:text-slate-100"
        : "text-slate-400 dark:text-slate-500"
    );

  return (
    <aside className="w-[272px] shrink-0 h-full border-r border-border bg-background flex flex-col py-3.5 px-3 select-none">
      <ScrollArea className="h-full pr-1">
        {/* 顶部组织指示 */}
        <div className="flex items-center justify-between px-3 py-1 text-xs text-muted-foreground font-medium mb-3">
          <span className="truncate">模力方舟 (组织管理后台)</span>
          <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded text-foreground font-mono">
            PROD
          </span>
        </div>

        {/* 顶置独立工作台单项 (严格锁定 40px / h-10) */}
        <button
          onClick={() => onNavigate?.("/dashboard")}
          className={cn(getItemClass("/dashboard"), "mb-4")}
        >
          <LayoutDashboard className={getIconClass("/dashboard")} />
          <span className="truncate">组织工作台</span>
        </button>

        {/* 分组 1: 资源 */}
        <div className="space-y-1 mb-4">
          <div className="flex items-center justify-between px-3 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>资源</span>
            <button
              onClick={onNewResourceClick}
              className="h-5 w-5 rounded bg-blue-600 text-white flex items-center justify-center hover:bg-blue-700 transition-colors shrink-0"
              title="新建资源端点"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={() => onNavigate?.("/models")}
            className={getItemClass("/models")}
          >
            <Box className={getIconClass("/models")} />
            <span className="truncate flex-1 text-left">可用模型</span>
          </button>

          <button
            onClick={() => onNavigate?.("/tokens")}
            className={getItemClass("/tokens")}
          >
            <Coins className={getIconClass("/tokens")} />
            <span className="truncate flex-1 text-left">Token 资源包</span>
            <span className="h-5 px-1.5 flex items-center justify-center rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-normal shrink-0 font-mono">
              8
            </span>
          </button>

          <button
            onClick={() => onNavigate?.("/pods")}
            className={getItemClass("/pods")}
          >
            <Cpu className={getIconClass("/pods")} />
            <span className="truncate flex-1 text-left">算力容器</span>
            <span className="h-5 px-1.5 flex items-center justify-center rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-normal shrink-0 font-mono">
              8
            </span>
          </button>
        </div>

        {/* 分组 2: 治理 */}
        <div className="space-y-1 mb-4">
          <div className="px-3 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            治理
          </div>
          <button
            onClick={() => onNavigate?.("/limits")}
            className={getItemClass("/limits")}
          >
            <Sliders className={getIconClass("/limits")} />
            <span className="truncate flex-1 text-left">额度设置与审核</span>
          </button>

          <button
            onClick={() => onNavigate?.("/audit")}
            className={getItemClass("/audit")}
          >
            <FileText className={getIconClass("/audit")} />
            <span className="truncate flex-1 text-left">审计日志</span>
          </button>

          <button
            onClick={() => onNavigate?.("/risk")}
            className={getItemClass("/risk")}
          >
            <ShieldAlert className={getIconClass("/risk")} />
            <span className="truncate flex-1 text-left">内容风控拦截</span>
          </button>
        </div>

        {/* 分组 3: 费用 */}
        <div className="space-y-1 mb-4">
          <div className="px-3 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            费用
          </div>
          <button
            onClick={() => onNavigate?.("/statistics")}
            className={getItemClass("/statistics")}
          >
            <BarChart2 className={getIconClass("/statistics")} />
            <span className="truncate flex-1 text-left">用量统计与分析</span>
          </button>

          <button
            onClick={() => onNavigate?.("/billing")}
            className={getItemClass("/billing")}
          >
            <CreditCard className={getIconClass("/billing")} />
            <span className="truncate flex-1 text-left">账户流水与充值</span>
          </button>

          <button
            onClick={() => onNavigate?.("/invoices")}
            className={getItemClass("/invoices")}
          >
            <Receipt className={getIconClass("/invoices")} />
            <span className="truncate flex-1 text-left">发票管理</span>
          </button>
        </div>

        {/* 分组 4: 团队与安全 */}
        <div className="space-y-1">
          <div className="px-3 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            团队与安全
          </div>
          <button
            onClick={() => onNavigate?.("/members")}
            className={getItemClass("/members")}
          >
            <Users className={getIconClass("/members")} />
            <span className="truncate flex-1 text-left">成员角色分配</span>
          </button>

          <button
            onClick={() => onNavigate?.("/keys")}
            className={getItemClass("/keys")}
          >
            <Key className={getIconClass("/keys")} />
            <span className="truncate flex-1 text-left">API 访问凭证</span>
          </button>
        </div>
      </ScrollArea>
    </aside>
  );
}