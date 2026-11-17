# sidebar

侧边栏（Sidebar Navigation）是 MoArk 控制台核心的左侧垂直层级导航 Block，负责系统主要功能域的分组导航、组织工作台直达入口、快捷新建动作以及页面切换。

> **基准来源**：Figma 官方业务原稿 Node `25827:36854` (`组织管理员`) 结构解构与线上生产环境（`moark.com/{user}/dashboard/available-models`）。

---

## 用途

位于控制台工作区左侧，为用户提供：
1. **组织/平台顶置标识**：展示当前所在的平台模式与组织状态；
2. **全局工作台入口**：顶置独立的「组织工作台」核心概览入口；
3. **业务分组层级导航**：资源、治理、费用、账号 4 大核心域；
4. **行内快捷创建能力**：资源分组标题右侧内嵌快捷 `+` 新建按钮；
5. **资产数量指示**：导航项右侧附带计数小徽标（如 Token 资源包 `8`、算力容器 `8`、待审核 `12`）。

---

## 依赖的组件 (Components)

- **[`button`](../03-components/button.md)**：导航单项、工作台入口及快捷新建微按钮。
- **[`badge`](../03-components/badge.md)**：条目右侧数量微标。
- **[`scroll-area`](../03-components/scroll-area.md)**：侧栏纵向内容自适应滚动区。

---

## 真实视觉规范与 Token 映射

| 区域 / 元素 | 规范值 / 变量 | Tailwind 对应 | 备注 |
|---|---|---|---|
| **侧边栏总宽** | **严格 272px** | `w-[272px] shrink-0` | Figma 原稿明确为 272.0px |
| **外层内边距** | 上下 14px，左右 12px | `py-3.5 px-3` | 左右留 12px 外边距 |
| **右侧边框** | 浅色 `--slate-200` / 深色 `--border` | `border-r border-border` | 全高度贯穿 |
| **导航单项尺寸** | **宽度 248px，高度严格 40px (`h-10`)** | `w-full h-10 px-3 py-2 rounded-md` | **Figma Node 25827:36854 严格 40px** |
| **导航单项圆角** | 6px (`--radius-md`) | `rounded-md` | 悬浮与激活圆角 |
| **默认单项文字** | **高对比正文黑 `#0f172a` (`text-slate-900`)** | `text-sm font-normal text-slate-900 dark:text-slate-100` | **对齐生产环境高对比正文** |
| **默认单项图标** | 16×16px 矢量图标，中性灰 | `h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500` | |
| **激活单项高亮** | **中性灰底 `#f1f5f9` + 深黑字 `#0f172a`** | `bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white font-medium` | 克制的高级灰高亮，非蓝底 |
| **激活单项图标** | 深色加重高亮 | `h-4 w-4 shrink-0 text-slate-900 dark:text-slate-100` | 同步高亮 |
| **单行防折行约束** | 强制单行排布 | `flex-nowrap whitespace-nowrap`，图标与微标 `shrink-0` | 杜绝名称与图标折行 |
| **条目右侧数量微标**| 浅灰底深灰字胶囊，高 20px | `h-5 px-1.5 rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-normal shrink-0` | 如数量 `8`、`12` |
| **分组小标题** | 12px 灰字，字重 500 | `px-3 py-1 text-xs font-medium text-slate-500 dark:text-slate-400` | 如「资源」「治理」「费用」「账号」 |
| **资源组快捷微按钮**| **20×20px 蓝色实心微按钮** | `h-5 w-5 rounded bg-blue-600 text-white flex items-center justify-center` | 悬浮提示“新建模型” |

---

## 结构解构 (ASCII Diagram)

```
┌──────────────────────────────────────────────┐
│ 模力方舟 [组织]                              │ ← User Container (248x28px)
│                                              │
│ [⊞ 组织工作台]                               │ ← Dashboard Container (独立顶置 40px / h-10)
│                                              │
│ 资源                            [(+) 新建]   │ ← 分组标题栏 (带 20x20px 蓝色实心微按钮)
│  - [可用模型] (高亮: 中性灰底 + 深色正文黑)  │ ← 单项高度严格 40px (h-10)
│  - [Token 资源包]                       [8]  │ ← text-slate-900，右侧带数量小徽标 (h-5)
│  - [算力容器]                           [8]  │
│  - [∨ 展开更多]                              │
│                                              │
│ 治理                                         │
│  - [统计与日志]                              │
│                                              │
│ 费用                                         │
│  - [费用中心]                                │
│  - [订单与发票]                              │
│                                              │
│ 账号                                         │
│  - [访问令牌]                                │
│  - [额度设置与审核]                    [12]  │
│  - [设置                              >]     │
└──────────────────────────────────────────────┘
  ↑ 侧边栏总宽 272px (w-[272px])，内部单项宽 248px 高 40px (h-10)
```

---

## 代码示例 (TSX)

```tsx
import React from "react";
import {
  LayoutDashboard,
  Box,
  Coins,
  Server,
  ChevronDown,
  BarChart3,
  CreditCard,
  FileText,
  KeyRound,
  ShieldCheck,
  Settings,
  ChevronRight,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface SidebarProps {
  currentNavId: string;
  onNavigate?: (id: string) => void;
  onCreateModelClick?: () => void;
}

export function Sidebar({
  currentNavId = "available-models",
  onNavigate,
  onCreateModelClick,
}: SidebarProps) {
  return (
    <aside className="w-[272px] border-r border-border bg-white dark:bg-slate-900 shrink-0 hidden md:flex flex-col py-3.5 px-3 overflow-y-auto transition-colors select-none">
      
      {/* 1. 顶部组织状态区 (248x28px) */}
      <div className="flex items-center justify-between px-3 py-1 mb-2">
        <div className="flex items-center gap-2">
          <span className="font-bold text-base text-slate-900 dark:text-white tracking-tight">
            模力方舟
          </span>
          <span className="px-1.5 py-0.2 rounded text-[10px] border border-blue-600/70 text-blue-600 dark:border-blue-400 dark:text-blue-400 font-medium leading-tight">
            组织
          </span>
        </div>
      </div>

      <!-- 2. 独立顶置工作台入口 (严格 40px / h-10，高对比正文黑 text-slate-900) -->
      <button
        type="button"
        onClick={() => onNavigate?.("dashboard")}
        className={cn(
          "w-full h-10 flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors text-left font-normal flex-nowrap",
          currentNavId === "dashboard"
            ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white font-medium"
            : "text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
        )}
      >
        <LayoutDashboard className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
        <span className="whitespace-nowrap truncate">组织工作台</span>
      </button>

      {/* 3. 核心业务分组列表 (间距 16px / space-y-4) */}
      <div className="space-y-4 mt-3">

        {/* 分组 1：资源 */}
        <div className="space-y-1">
          <div className="flex items-center justify-between px-3 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>资源</span>
            {/* 快捷新建微按钮 (20x20px) */}
            <button
              type="button"
              onClick={onCreateModelClick}
              title="新建模型"
              className="h-5 w-5 rounded bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center transition-colors shadow-2xs"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* 可用模型 (当前激活项，严格 40px / h-10，中性灰高亮) */}
          <button
            type="button"
            onClick={() => onNavigate?.("available-models")}
            className={cn(
              "w-full h-10 flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors text-left flex-nowrap",
              currentNavId === "available-models"
                ? "bg-slate-100 text-slate-900 font-medium dark:bg-slate-800 dark:text-white"
                : "text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 font-normal"
            )}
          >
            <div className="flex items-center gap-3 min-w-0 flex-1 flex-nowrap">
              <Box className="h-4 w-4 shrink-0 text-slate-900 dark:text-slate-100" />
              <span className="truncate whitespace-nowrap">可用模型</span>
            </div>
          </button>

          {/* Token 资源包 (带数量徽标 8，严格 40px / h-10) */}
          <button
            type="button"
            onClick={() => onNavigate?.("token-packages")}
            className="w-full h-10 flex items-center justify-between px-3 py-2 rounded-md text-sm text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left font-normal flex-nowrap"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1 flex-nowrap">
              <Coins className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
              <span className="truncate whitespace-nowrap">Token 资源包</span>
            </div>
            <span className="h-5 px-1.5 flex items-center justify-center rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-normal shrink-0">
              8
            </span>
          </button>

          {/* 算力容器 (严格 40px / h-10) */}
          <button
            type="button"
            onClick={() => onNavigate?.("compute-containers")}
            className="w-full h-10 flex items-center justify-between px-3 py-2 rounded-md text-sm text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left font-normal flex-nowrap"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1 flex-nowrap">
              <Server className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
              <span className="truncate whitespace-nowrap">算力容器</span>
            </div>
            <span className="h-5 px-1.5 flex items-center justify-center rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-normal shrink-0">
              8
            </span>
          </button>

          {/* 展开更多 */}
          <button
            type="button"
            className="w-full h-10 flex items-center gap-2 px-3 py-2 text-sm text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 transition-colors flex-nowrap"
          >
            <ChevronDown className="h-3.5 w-3.5 shrink-0" />
            <span className="whitespace-nowrap">展开更多</span>
          </button>
        </div>

        {/* 分组 2：治理 */}
        <div className="space-y-1">
          <div className="px-3 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            治理
          </div>
          <button
            type="button"
            onClick={() => onNavigate?.("stats-logs")}
            className="w-full h-10 flex items-center gap-3 px-3 py-2 rounded-md text-sm text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left font-normal flex-nowrap"
          >
            <BarChart3 className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
            <span className="truncate whitespace-nowrap">统计与日志</span>
          </button>
        </div>

        {/* 分组 3：费用 */}
        <div className="space-y-1">
          <div className="px-3 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            费用
          </div>
          <button
            type="button"
            onClick={() => onNavigate?.("billing-center")}
            className="w-full h-10 flex items-center gap-3 px-3 py-2 rounded-md text-sm text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left font-normal flex-nowrap"
          >
            <CreditCard className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
            <span className="truncate whitespace-nowrap">费用中心</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate?.("orders-invoices")}
            className="w-full h-10 flex items-center gap-3 px-3 py-2 rounded-md text-sm text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left font-normal flex-nowrap"
          >
            <FileText className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
            <span className="truncate whitespace-nowrap">订单与发票</span>
          </button>
        </div>

        {/* 分组 4：账号 */}
        <div className="space-y-1">
          <div className="px-3 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            账号
          </div>
          <button
            type="button"
            onClick={() => onNavigate?.("access-tokens")}
            className="w-full h-10 flex items-center gap-3 px-3 py-2 rounded-md text-sm text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left font-normal flex-nowrap"
          >
            <KeyRound className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
            <span className="truncate whitespace-nowrap">访问令牌</span>
          </button>
          
          {/* 额度设置与审核 (单行防折行 + 徽标 12) */}
          <button
            type="button"
            onClick={() => onNavigate?.("quota-audit")}
            className="w-full h-10 flex items-center justify-between px-3 py-2 rounded-md text-sm text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left font-normal flex-nowrap"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1 flex-nowrap">
              <ShieldCheck className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
              <span className="truncate whitespace-nowrap">额度设置与审核</span>
            </div>
            <span className="h-5 px-1.5 flex items-center justify-center rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-normal shrink-0">
              12
            </span>
          </button>

          {/* 设置 (带右箭头) */}
          <button
            type="button"
            onClick={() => onNavigate?.("settings")}
            className="w-full h-10 flex items-center justify-between px-3 py-2 rounded-md text-sm text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left font-normal flex-nowrap"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1 flex-nowrap">
              <Settings className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
              <span className="truncate whitespace-nowrap">设置</span>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400 dark:text-slate-500 shrink-0" />
          </button>
        </div>

      </div>
    </aside>
  );
}
```

---

## 严禁的反模式 (Anti-patterns)

1. **❌ 严禁使用蓝底蓝字高亮侧栏激活项**：
   侧栏激活项必须使用克制的中性浅灰底（`bg-slate-100` / `#f1f5f9`）搭配高对比深色正文（`text-slate-900`），避免高饱和度彩色喧宾夺主。
2. **❌ 严禁让长菜单项文字与图标折行**：
   必须挂载 `flex-nowrap`、`whitespace-nowrap`，图标与微标挂载 `shrink-0`，确保单行排布。
3. **❌ 严禁将单项高度压缩为 32px 或拉伸过大**：
   必须严格遵循 Figma 原稿 Node `25827:36854` 与生产环境的 **40px (`h-10`)** 标准高度与 `px-3 py-2` 内边距。
4. **❌ 严禁使用弱对比灰字（如 slate-700/600）作为默认菜单项文字**：
   默认菜单项文字必须保持高对比正文黑 **`text-slate-900 dark:text-slate-100`**。
