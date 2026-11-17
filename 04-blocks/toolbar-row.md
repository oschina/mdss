# toolbar-row

工具行是数据列表或网格上方的复合操作栏，集合了排序、搜索检索及视图呈现模式切换。

## 用途

放置在模型卡片网格或数据列表正上方，为用户提供即时过滤检索（搜索输入）、排序维度切换（下拉选择）以及视图模式切换（网格 / 列表视图切换）。

---

## 依赖的组件 (Components)

- **[`input`](../03-components/input.md)**：带搜索放大镜图标的单行输入框。
- **[`select`](../03-components/select.md)**：排序规则选择下拉菜单。
- **[`toggle-group`](../03-components/toggle-group.md)**：网格 Grid 与列表 List 互斥视图切换组。

---

## 真实视觉规范与 Token 映射

| 元素 | 规范值 / 变量 | Tailwind 对应 | 备注 |
|---|---|---|---|
| **工具行高度** | 标准控件高度 36px (`h-9`) | `h-9` | 保持行内各控件高度严格等齐 |
| **控件间距** | 8px / 12px (`--space-2` / `--space-3`) | `gap-3` | 统一的控件水平间隙 |
| **搜索框宽度** | 默认 240px~320px | `w-64 sm:w-80` | 响应式自适应宽度 |
| **控件圆角** | 4px (`--radius-sm`) 或 8px (`--radius-md`) | `rounded-md` | 控件使用标准系统圆角 |
| **搜索框前缀图标** | 16px / `--muted-foreground` | `h-4 w-4 text-muted-foreground` | 居中内嵌放大镜图标 |
| **视图切换器** | 边框包围的小型图标组 | `border border-border rounded-md p-0.5` | 浅灰底或边框容器 |
| **激活视图图标** | 浅灰底高亮或主色微调 | `bg-slate-100 dark:bg-slate-800 text-foreground` | 选中状态 |

---

## 区域解构

```
┌─────────────────────────────────────────────────────────────┐
│ [最新上线 ▼]   [🔍 搜索模型名称...               ]     [▦ | ≡] │
└─────────────────────────────────────────────────────────────┘
  ↑ Select 排序     ↑ Input 搜索框                     ↑ View Toggle
```

1. **左侧检索操作区**：
   - 排序选择器：默认显示当前激活排序规则（如“最新上线”），点击展开下拉浮层。
   - 搜索框：内嵌放大镜 Icon，占位符文字 `text-muted-foreground`，支持清除按钮或实时防抖过滤。
2. **右侧呈现操作区**：
   - 视图切换组：包含网格图标（Grid）与列表图标（List），互斥选中。

---

## 代码示例 (TSX)

```tsx
import React from "react";
import { Search, LayoutGrid, List } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ViewMode = "grid" | "list";

interface ToolbarRowProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  sortValue: string;
  onSortChange: (value: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  className?: string;
}

export function ToolbarRow({
  searchValue,
  onSearchChange,
  sortValue,
  onSortChange,
  viewMode,
  onViewModeChange,
  className,
}: ToolbarRowProps) {
  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 py-2",
        className
      )}
    >
      {/* 左侧：排序 + 搜索 */}
      <div className="flex items-center gap-3 flex-1 max-w-xl">
        <Select value={sortValue} onValueChange={onSortChange}>
          <SelectTrigger className="w-[140px] h-9 text-sm shrink-0">
            <SelectValue placeholder="选择排序" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="latest">最新上线</SelectItem>
            <SelectItem value="popular">最受欢迎</SelectItem>
            <SelectItem value="price-asc">价格由低到高</SelectItem>
            <SelectItem value="price-desc">价格由高到低</SelectItem>
          </SelectContent>
        </Select>

        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            placeholder="搜索模型名称..."
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 h-9 text-sm w-full"
          />
        </div>
      </div>

      {/* 右侧：网格/列表视图切换 */}
      <div className="flex items-center self-end sm:self-auto border border-border rounded-md p-0.5 bg-muted/40">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => onViewModeChange("grid")}
          className={cn(
            "h-7 w-7 rounded-sm transition-colors",
            viewMode === "grid"
              ? "bg-background text-foreground shadow-xs font-medium"
              : "text-muted-foreground hover:text-foreground"
          )}
          title="网格视图"
        >
          <LayoutGrid className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => onViewModeChange("list")}
          className={cn(
            "h-7 w-7 rounded-sm transition-colors",
            viewMode === "list"
              ? "bg-background text-foreground shadow-xs font-medium"
              : "text-muted-foreground hover:text-foreground"
          )}
          title="列表视图"
        >
          <List className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
```

---

## 好例子与坏例子

### 好例子
```tsx
// ✅ 高度齐平 (h-9)，层次清爽，右侧视图切换使用受控模式
<ToolbarRow
  searchValue={searchTerm}
  onSearchChange={setSearchTerm}
  sortValue={sortBy}
  onSortChange={setSortBy}
  viewMode={view}
  onViewModeChange={setView}
/>
```

### 坏例子
```tsx
// ❌ 坏例子 1：搜索框和下拉框高度不一（一个 h-10 一个 h-8），显得参差不齐
<div className="flex gap-2">
  <select className="h-10 text-base" />
  <input className="h-8 text-xs" />
</div>

// ❌ 坏例子 2：把搜索按钮做成实心的全局 Primary 按钮
{/* 错误：即时搜索无需 Primary 按钮，否则会破坏“每个页面只用一个主按钮”规则 */}
<Button variant="default">立即搜索</Button>
```
