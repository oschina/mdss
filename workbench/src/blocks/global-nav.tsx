import { useState } from "react";
import { Search, Bell, ChevronDown, ChevronUp, Layers } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { BrandLogo } from "@/components/ui/brand-logo";

export interface GlobalNavProps {
  currentOrg?: string;
  orgType?: string;
  userName?: string;
  /** 产品语言：默认中文使用 logo-full-cn，英文产品使用 logo-full-en */
  locale?: "zh" | "en";
  onSearchClick?: () => void;
  onNotificationClick?: () => void;
}

export function GlobalNav({
  currentOrg = "计科二班",
  orgType = "教育",
  userName = "张",
  locale = "zh",
  onSearchClick,
  onNotificationClick,
}: GlobalNavProps) {
  const [productMenuOpen, setProductMenuOpen] = useState(false);
  const [docMenuOpen, setDocMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full h-[60px] bg-background border-b border-border px-4 lg:px-6 flex items-center justify-between select-none">
      {/* 左侧贴靠: 官方矢量品牌 Logo 与 组织切换器 */}
      <div className="flex items-center gap-3 shrink-0">
        <a
          href="#"
          aria-label={locale === "en" ? "MoArk Home" : "模力方舟首页"}
          className="inline-flex items-center shrink-0 hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
        >
          <BrandLogo variant={locale === "en" ? "full-en" : "full-cn"} size="md" />
        </a>

        {/* 组织切换器 (带组织类型微标签与箭头) */}
        <div className="flex items-center gap-1.5 h-9 px-2.5 rounded-md border border-border hover:bg-muted/50 cursor-pointer transition-colors text-xs text-foreground">
          <Layers className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          <span className="font-medium max-w-[90px] truncate">{currentOrg}</span>
          <span className="h-[18px] px-1 text-[10px] rounded border border-lime-600/60 text-lime-600 dark:border-lime-400/60 dark:text-lime-400 flex items-center font-mono">
            {orgType}
          </span>
          <ChevronDown className="w-3 h-3 text-muted-foreground shrink-0 ml-0.5 opacity-70" />
        </div>
      </div>

      {/* 中部绝对水平居中: 主航道产品导航 (Figma Node 24312:13801 绝对居中铁律) */}
      <nav className="hidden md:flex items-center gap-1 lg:gap-2 absolute left-1/2 -translate-x-1/2 text-sm text-muted-foreground font-medium">
        <button
          onClick={() => setProductMenuOpen(!productMenuOpen)}
          className="flex items-center gap-1 px-3 py-1.5 rounded-md hover:text-foreground hover:bg-muted/50 transition-colors"
        >
          产品
          {productMenuOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        <a href="#" className="px-3 py-1.5 rounded-md text-foreground font-semibold bg-muted/50 transition-colors">
          模型广场
        </a>

        <a href="#" className="px-3 py-1.5 rounded-md hover:text-foreground hover:bg-muted/50 transition-colors">
          算力市场
        </a>

        <a href="#" className="flex items-center gap-1.5 px-3 py-1.5 rounded-md hover:text-foreground hover:bg-muted/50 transition-colors">
          <span>PocketClaw</span>
          <span className="bg-red-600 text-white text-[10px] font-semibold px-1 py-0.5 rounded leading-none">
            HOT
          </span>
        </a>

        <button
          onClick={() => setDocMenuOpen(!docMenuOpen)}
          className="flex items-center gap-1 px-3 py-1.5 rounded-md hover:text-foreground hover:bg-muted/50 transition-colors"
        >
          文档
          {docMenuOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </nav>

      {/* 右侧贴靠: 正圆形操作按钮与个人头像 (40x40px 正圆形铁律) */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* 全局搜索快捷按钮 */}
        <button
          onClick={onSearchClick}
          className="h-10 w-10 rounded-full border border-border hover:bg-muted/60 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors shadow-2xs"
          title="全局快速搜索 (⌘K)"
        >
          <Search className="w-4 h-4" />
        </button>

        {/* 全局通知中心铃铛 */}
        <button
          onClick={onNotificationClick}
          className="h-10 w-10 rounded-full border border-border hover:bg-muted/60 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors relative shadow-2xs"
          title="通知消息"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-background" />
        </button>

        {/* 用户头像 */}
        <Avatar className="h-9 w-9 cursor-pointer hover:opacity-90 transition-opacity">
          <AvatarFallback className="bg-blue-50 text-primary dark:bg-blue-950/40 text-xs font-semibold">
            {userName}
          </AvatarFallback>
        </Avatar>
      </div>
    </header>
  );
}
