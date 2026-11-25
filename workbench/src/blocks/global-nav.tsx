import * as React from "react";
import { useState } from "react";
import { Search, Bell, ChevronDown, ChevronUp, Layers, Menu } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { BrandLogo } from "@/components/ui/brand-logo";
import { cn } from "@/lib/utils";

export interface GlobalNavItem {
  id: string;
  label: string;
  href?: string;
  active?: boolean;
  badge?: string;
  hasDropdown?: boolean;
  onClick?: () => void;
}

export interface GlobalNavProps {
  /** 自定义品牌 Logo 插槽（不传默认使用 MoArk BrandLogo） */
  logo?: React.ReactNode;
  homeHref?: string;
  homeAriaLabel?: string;
  /** 是否显示组织切换器，默认 true */
  showOrgSwitcher?: boolean;
  currentOrg?: string;
  orgType?: string;
  /** 自定义主航道导航项（不传默认 MoArk 导航配置） */
  navItems?: GlobalNavItem[];
  userName?: string;
  /** 产品语言：默认中文使用 logo-full-cn，英文产品使用 logo-full-en */
  locale?: "zh" | "en";
  /** 是否显示通知红点，默认 true */
  hasUnreadNotifications?: boolean;
  onSearchClick?: () => void;
  onNotificationClick?: () => void;
  /** 窄屏(<lg)下打开侧边栏抽屉的回调（由 NavShell 自动注入） */
  onMobileMenuClick?: () => void;
  /** 额外右侧自定义操作插槽 */
  rightExtra?: React.ReactNode;
}

const DEFAULT_NAV_ITEMS: GlobalNavItem[] = [
  { id: "products", label: "产品", hasDropdown: true },
  { id: "models", label: "模型广场", href: "#", active: true },
  { id: "compute", label: "算力市场", href: "#" },
  { id: "pocketclaw", label: "PocketClaw", href: "#", badge: "HOT" },
  { id: "docs", label: "文档", hasDropdown: true },
];

export function GlobalNav({
  logo,
  homeHref = "#",
  homeAriaLabel,
  showOrgSwitcher = true,
  currentOrg = "计科二班",
  orgType = "教育",
  navItems = DEFAULT_NAV_ITEMS,
  userName = "张",
  locale = "zh",
  hasUnreadNotifications = true,
  onSearchClick,
  onNotificationClick,
  onMobileMenuClick,
  rightExtra,
}: GlobalNavProps) {
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  return (
    <header className="sticky top-0 z-40 w-full h-[60px] bg-background border-b border-border px-4 lg:px-6 flex items-center justify-between select-none">
      {/* 左侧贴靠: 移动端菜单触发器 + 品牌 Logo + 组织切换器 */}
      <div className="flex items-center gap-3 shrink-0">
        {onMobileMenuClick && (
          <button
            type="button"
            onClick={onMobileMenuClick}
            className="lg:hidden h-9 w-9 rounded-md border border-border hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
            aria-label="打开导航菜单"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}

        <a
          href={homeHref}
          aria-label={homeAriaLabel || (locale === "en" ? "MoArk Home" : "模力方舟首页")}
          className="inline-flex items-center shrink-0 hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
        >
          {logo ?? <BrandLogo variant={locale === "en" ? "full-en" : "full-cn"} size="md" />}
        </a>

        {/* 组织切换器 (带组织类型微标签与箭头) */}
        {showOrgSwitcher && (
          <div className="hidden sm:flex items-center gap-1.5 h-9 px-2.5 rounded-md border border-border hover:bg-muted/50 cursor-pointer transition-colors text-xs text-foreground">
            <Layers className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <span className="font-medium max-w-[90px] truncate">{currentOrg}</span>
            {orgType && (
              <span className="h-[18px] px-1 text-xs rounded border border-status-success-border bg-status-success-bg text-status-success-fg flex items-center font-mono leading-none">
                {orgType}
              </span>
            )}
            <ChevronDown className="w-3 h-3 text-muted-foreground shrink-0 ml-0.5 opacity-70" />
          </div>
        )}
      </div>

      {/* 中部绝对水平居中: 主航道产品导航 */}
      {navItems.length > 0 && (
        <nav className="hidden md:flex items-center gap-1 lg:gap-2 absolute left-1/2 -translate-x-1/2 text-sm text-muted-foreground font-medium">
          {navItems.map((item) => {
            if (item.hasDropdown) {
              const isOpen = openDropdownId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setOpenDropdownId(isOpen ? null : item.id);
                    item.onClick?.();
                  }}
                  className={cn(
                    "flex items-center gap-1 px-3 py-1.5 rounded-md hover:text-foreground hover:bg-muted/50 transition-colors whitespace-nowrap",
                    item.active && "text-foreground font-semibold bg-muted/50"
                  )}
                >
                  {item.label}
                  {isOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  )}
                </button>
              );
            }

            return (
              <a
                key={item.id}
                href={item.href || "#"}
                onClick={item.onClick}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-md hover:text-foreground hover:bg-muted/50 transition-colors whitespace-nowrap",
                  item.active && "text-foreground font-semibold bg-muted/50"
                )}
              >
                <span>{item.label}</span>
                {item.badge && (
                  <span className="bg-promo-hot-bg text-promo-hot-fg text-xs font-semibold px-1 py-0.5 rounded leading-none">
                    {item.badge}
                  </span>
                )}
              </a>
            );
          })}
        </nav>
      )}

      {/* 右侧贴靠: 40x40 正圆形快捷工具按钮与个人头像 */}
      <div className="flex items-center gap-2.5 shrink-0">
        {rightExtra}

        <button
          type="button"
          onClick={onSearchClick}
          className="h-10 w-10 rounded-full border border-border hover:bg-muted/60 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors shadow-sm"
          title="全局快速搜索 (⌘K)"
        >
          <Search className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onNotificationClick}
          className="h-10 w-10 rounded-full border border-border hover:bg-muted/60 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors relative shadow-sm"
          title="通知消息"
        >
          <Bell className="w-4 h-4" />
          {hasUnreadNotifications && (
            <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-destructive ring-2 ring-background" />
          )}
        </button>

        <Avatar className="h-9 w-9 cursor-pointer hover:opacity-90 transition-opacity">
          <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
            {userName}
          </AvatarFallback>
        </Avatar>
      </div>
    </header>
  );
}
