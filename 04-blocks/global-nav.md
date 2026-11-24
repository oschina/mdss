# global-nav

全局导航栏（Global Navigation Bar）是 MoArk 整个站点的最顶部统一导航块，负责品牌标识展示、跨系统产品导航、当前组织上下文切换以及全局消息通知与账号入口。

> **基准来源**：Figma 官方业务原稿 Node `24312:13801` (`nav`)，100% 真实数据驱动。

---

## 用途

常驻于页面视口最顶层（`sticky top-0 z-40`），为用户提供：
1. **全局品牌定位**：MoArk 平台标识；
2. **组织上下文切换**：当前所属组织/团队（带机构类型微标签与快速切换菜单）；
3. **主航道产品导航**：产品矩阵、模型广场、算力市场、PocketClaw（带 HOT 营销微标签）、文档等（**绝对水平居中排布**）；
4. **全局辅助操作**：全局搜索快捷按钮（40×40px 正圆形）、通知中心铃铛（40×40px 正圆形）与用户个人头像（正圆形）。

---

## 依赖的组件 (Components)

- **[`button`](../03-components/button.md)**：导航项链接与 40×40px 正圆形图标按钮。
- **[`badge`](../03-components/badge.md)**：组织微标签与 HOT 营销角标。
- **[`avatar`](../03-components/avatar.md)**：右上角用户头像。
- **[`dropdown-menu`](../03-components/dropdown-menu.md)**：组织切换与用户设置菜单。

---

## 真实视觉规范与 Token 映射

| 区域 / 元素 | 规范值 / 变量 | Tailwind 对应 | 备注 |
|---|---|---|---|
| **导航栏总高** | **严格 60px** | `h-[60px]` | Figma 原稿明确为 60.0px（非 56px） |
| **背景与边框** | 浅色 `#ffffff`，底边框 `--slate-200` | `bg-white dark:bg-slate-900 border-b border-border` | 固定吸顶 |
| **横向内边距** | 16px / 24px (`--space-4` / `--space-6`) | `px-4 lg:px-6` | 左右两端对齐 |
| **品牌 Logo** | 高度约 40px，图文组合 | `h-10 flex items-center gap-2` | 品牌形象 |
| **组织切换器** | 宽 125px，高 36px，带边框与圆角 | `h-9 px-2.5 rounded-md border border-border` | 包含图标+名称+微标签+细分界线+箭头 |
| **组织类型微标签** | 32×17px，绿色细描边或蓝色细描边 | `h-[18px] px-1 text-[10px] rounded border border-lime-600/60 text-lime-600` | 区分教育/商业组织 |
| **主航道产品导航** | 高度 36px，内边距 `px-3 py-1.5`，间距 16px | `hidden md:flex items-center gap-1 lg:gap-2 absolute left-1/2 -translate-x-1/2` | **Figma Node items: 绝对水平居中** |
| **PocketClaw HOT 标签**| 宽 24px，高 14px，内边距 `1px 4px`，红底实心 | `bg-red-600 text-white text-[10px] font-semibold px-1 py-0.5 rounded leading-none` | 营销导流微角标 |
| **右侧图标按钮** | 尺寸严格 **40×40px 正圆形 (`rounded-full`)** | `h-10 w-10 rounded-full border border-border flex items-center justify-center` | 搜索与通知铃铛 (Node Group 42) |
| **用户头像** | 尺寸约 36~40px 正圆形 | `h-9 w-9 rounded-full border border-border` | 个人中心下拉入口 |

---

## 区域解构 (基于 Figma Node 24312:13801)

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ [MoArk Logo] [🏢 计科二班 | 教育 | ▼]      | 产品▼  模型广场  算力市场  PocketClaw [HOT]  文档▼ |       (🔍 40) (🔔 40) (Avatar) │
└────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
  ↑ 左侧贴靠: 品牌与组织切换器 (36px)             ↑ 中部绝对水平居中: 主航道导航 (Node items)                ↑ 右侧贴靠: 正圆形操作按钮与头像
```

---

## 代码示例 (TSX)

```tsx
import React from "react";
import { Search, Bell, ChevronDown, ChevronUp, Layers } from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface GlobalNavProps {
  currentOrgName?: string;
  orgTypeLabel?: string;
  locale?: "zh" | "en";
  onSearchClick?: () => void;
  onNotificationClick?: () => void;
}

export function GlobalNav({
  currentOrgName = "计科二班",
  orgTypeLabel = "教育",
  locale = "zh",
  onSearchClick,
  onNotificationClick,
}: GlobalNavProps) {
  return (
    <header className="relative h-[60px] border-b border-border bg-white dark:bg-slate-900 px-4 lg:px-6 flex items-center justify-between shrink-0 sticky top-0 z-40 transition-colors">
      {/* 1. 左侧：官方矢量品牌 Logo + 组织上下文切换器 (靠左排布) */}
      <div className="flex items-center gap-4 select-none">
        <a href="/" aria-label={locale === "en" ? "MoArk Home" : "模力方舟首页"} className="inline-flex items-center shrink-0 hover:opacity-90 transition-opacity">
          <BrandLogo variant={locale === "en" ? "full-en" : "full-cn"} size="md" />
        </a>

        {/* 组织切换选择器 (36px 高，带组织类型微标签与细分隔线) */}
        <button
          type="button"
          className="flex items-center gap-2 h-9 px-2.5 rounded-md border border-border bg-slate-50/50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 transition-colors text-xs"
        >
          <Layers className="h-4 w-4 text-slate-400 shrink-0" />
          <span className="font-medium max-w-[80px] truncate">{currentOrgName}</span>
          {orgTypeLabel && (
            <span className="h-[18px] px-1 inline-flex items-center text-[10px] rounded border border-lime-600/60 dark:border-lime-500/60 text-lime-600 dark:text-lime-400 font-normal leading-none">
              {orgTypeLabel}
            </span>
          )}
          <span className="h-4 w-[1px] bg-slate-200 dark:bg-slate-700" />
          <ChevronDown className="h-3 w-3 text-slate-400 shrink-0" />
        </button>
      </div>

      {/* 2. 中间：主航道产品导航 (严格绝对水平居中，Node items 对齐) */}
      <nav className="hidden md:flex items-center gap-1 lg:gap-2 text-sm font-medium text-slate-700 dark:text-slate-300 absolute left-1/2 -translate-x-1/2">
        <a href="#" className="h-9 px-3 flex items-center gap-1 hover:text-blue-600 transition-colors">
          <span>产品</span>
          <ChevronDown className="h-3 w-3 text-slate-400" />
        </a>
        <a href="#" className="h-9 px-3 flex items-center hover:text-blue-600 text-slate-900 dark:text-white font-semibold transition-colors">
          模型广场
        </a>
        <a href="#" className="h-9 px-3 flex items-center hover:text-blue-600 transition-colors">
          算力市场
        </a>
        <a href="#" className="h-9 px-3 flex items-center gap-1.5 hover:text-blue-600 transition-colors">
          <span>PocketClaw</span>
          {/* 营销角标: HOT */}
          <span className="bg-red-600 text-white text-[10px] font-semibold px-1 py-0.2 rounded leading-tight">
            HOT
          </span>
        </a>
        <a href="#" className="h-9 px-3 flex items-center gap-1 hover:text-blue-600 transition-colors">
          <span>文档</span>
          <ChevronDown className="h-3 w-3 text-slate-400" />
        </a>
      </nav>

      {/* 3. 右侧：功能按钮组 (40px 正圆形搜索 + 40px 正圆形通知 + 正圆形头像) */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onSearchClick}
          title="全局搜索 (Cmd+K)"
          className="h-10 w-10 flex items-center justify-center rounded-full border border-border bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <Search className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onNotificationClick}
          title="消息通知"
          className="h-10 w-10 flex items-center justify-center rounded-full border border-border bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <Bell className="h-4 w-4" />
        </button>

        {/* 用户头像 (正圆形) */}
        <div className="h-9 w-9 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300 text-xs font-semibold flex items-center justify-center border border-border ml-1 select-none">
          P
        </div>
      </div>
    </header>
  );
}
```

---

## 严禁的反模式 (Anti-patterns)

1. **❌ 严禁随意篡改顶栏高度为 56px 或 48px**：
   Figma 业务原稿 Node `24312:13801` 明确标定高度为 **60px (`h-[60px]`)**，它与侧边栏、工作区形成严格的网格视口基准。
2. **❌ 严禁主导航偏向左侧排布**：
   主导航必须在视口中绝对水平居中（`absolute left-1/2 -translate-x-1/2`），保持经典对称美感，不随左侧组织名称长短或右侧按钮多寡而发生偏斜。
3. **❌ 严禁右侧图标按钮使用方角或圆角矩形**：
   Figma 原稿中 `button` 圆角明确为 96px（即 `rounded-full` 正圆形），必须严格保持 40×40px 正圆形形态。
4. **❌ 严禁将顶栏逻辑强行耦合进侧栏 Layout**：
   顶栏具有跨子系统的全局穿透性，必须独立成 Block 维护。
