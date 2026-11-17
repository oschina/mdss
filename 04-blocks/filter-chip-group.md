# filter-chip-group

分类筛选胶囊组是 MoArk 控制台核心的横向维度过滤 Block，广泛出现在可用模型、应用列表及多维度资产检索页面中。

> **基准来源**：线上生产环境（`moark.com/{user}/dashboard/available-models`）与 Figma 业务原稿。

---

## 用途

以多行平铺（Wrap）的胶囊按钮形式展示全量分类标签（如“全部”、“决策模型”、“文本生成”、“视觉模型”等），支持单选高亮当前分类，并实时展示每个分类下的资产总数（数量徽标）。

---

## 依赖的组件 (Components)

- **[`button`](../03-components/button.md)**：胶囊按钮项（Pill Button）。
- **[`badge`](../03-components/badge.md)**：行内数量指示微标。

---

## 真实视觉规范与 Token 映射

| 状态 / 元素 | 规范值 / 变量 | Tailwind 对应 | 备注 |
|---|---|---|---|
| **排布方式** | **多行自适应平铺 (Wrap)** | `flex flex-wrap items-center gap-2` | **⚠️ 严禁单行横向滚动截断，必须全平铺** |
| **胶囊圆角** | 9999px (`--radius-full`) | `rounded-full` | 全圆角胶囊形态 |
| **胶囊高度** | **严格 28px (`h-7`)** | `h-7 px-3 py-1 text-xs font-normal` | **紧凑精致的 28px 规范，非 32px** |
| **未选中态背景** | 浅灰微透底 (`--slate-50`) | `bg-slate-50/80 dark:bg-slate-900/60` | 次级对比 |
| **未选中态边框** | 浅灰边框 `--slate-200` | `border border-slate-200 dark:border-slate-800` | |
| **未选中态文字** | 中性灰 `--slate-600` | `text-slate-600 dark:text-slate-400` | 克制中性，不抢焦点 |
| **未选中 Hover** | 浅灰悬浮底 `--slate-100`，字色变深 | `hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white` | |
| **选中态背景** | 浅蓝底 `--blue-50` | `bg-blue-50 dark:bg-blue-950/50` | [confirmed] 生产环境真实渲染 |
| **选中态边框** | 蓝色 `--blue-600` (`--primary`) | `border-blue-600 dark:border-blue-500` | [已拍板] 主色为蓝 |
| **选中态文字** | 蓝色 `--blue-600` (`--primary`) | `text-blue-600 dark:text-blue-400 font-medium` | 中等字重 |
| **数量角标 (未选)** | 浅灰底 `--slate-100`，字色 `--slate-500` | `bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[11px]` | 胶囊形，紧凑小字 |
| **数量角标 (选中)** | 浅蓝高亮底，字色 `--blue-600` | `bg-blue-100/80 text-blue-600 dark:bg-blue-900/80 dark:text-blue-300 text-[11px]` | 高亮同步 |

---

## 交互与状态 (States)

1. **Default（未选中态）**：灰色细边框、中性灰文字（`text-slate-600`），低对比度，不抢主体焦点。
2. **Hover（悬浮态）**：底色加深至 `slate-100`，文字加深至 `slate-900`，提供清晰交互反馈。
3. **Active / Selected（选中态）**：**蓝色边框 + 蓝色文字 + 浅蓝底色 (`bg-blue-50 border-blue-600 text-blue-600`)**。同一时刻仅单项处于选中状态。
4. **多行平铺防隐藏**：分类项达到 15~20 个时，强制多行自然折行排布（`flex-wrap`），杜绝单行横向滚动将重要选项隐藏在视口之外。

---

## 结构解构 (ASCII Diagram)

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ ( 全部 86 )  ( 决策模型 8 )  [ 文本生成 32 (选中: 蓝边蓝字浅蓝底) ]  ( 视觉模型 14 ) ... │
│ ( 语音多模态 8 )  ( 图像生成与处理 14 )  ( AI for Science 6 )  ( 3D生成 4 ) ...         │
└────────────────────────────────────────────────────────────────────────────────────────┘
  ↑ 严格 28px 高度全圆角胶囊 (h-7 rounded-full)，多行平铺 (flex-wrap gap-2)，无滚动截断
```

---

## 代码示例 (TSX)

```tsx
import React from "react";
import { cn } from "@/lib/utils";

export interface FilterChipItem {
  id: string;
  label: string;
  count?: number;
}

interface FilterChipGroupProps {
  items: FilterChipItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  className?: string;
}

export function FilterChipGroup({
  items,
  selectedId,
  onSelect,
  className,
}: FilterChipGroupProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-2",
        className
      )}
    >
      {items.map((item) => {
        const isSelected = item.id === selectedId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            className={cn(
              "h-7 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-normal whitespace-nowrap transition-colors border outline-none cursor-pointer select-none",
              isSelected
                ? "bg-blue-50 border-blue-600 text-blue-600 dark:bg-blue-950/50 dark:border-blue-500 dark:text-blue-400 font-medium shadow-2xs"
                : "bg-slate-50/80 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
            )}
          >
            <span>{item.label}</span>
            {typeof item.count === "number" && (
              <span
                className={cn(
                  "px-1.5 py-0.2 rounded-full text-[11px] leading-tight",
                  isSelected
                    ? "bg-blue-100/80 text-blue-600 dark:bg-blue-900/80 dark:text-blue-300 font-medium"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-normal"
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
```

---

## 严禁的反模式 (Anti-patterns)

1. **❌ 严禁做单行横向滚动隐藏（`overflow-x-auto whitespace-nowrap`）**：
   业务分类是用户查找高频模型的关键导航路径，单行滚动隐藏后用户极难感知右侧分类的存在；必须使用 `flex-wrap` 完整多行展示。
2. **❌ 严禁胶囊膨胀至 32px 或更高**：
   分类较多时，胶囊膨胀会导致多行占用屏幕过大面积；必须锁定在精致小巧的 28px (`h-7`)。
