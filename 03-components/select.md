# Select (下拉选择)

shadcn/ui `select` 组件。基于 Radix UI Select 原生封装，适用于从离散选项列表中挑选单项。

## 何时用 / 何时不用

- **用于**：
  - 固定数量的预设选项（通常在 3 到 10 项之间），例如排序方式（最新上线/最受欢迎/价格升降序）、时间跨度（近7天/近30天）、每页行数等。
- **不要用于**：
  - 选项只有 2 项且非此即彼（改用 `switch` 或 `toggle-group`）。
  - 选项极多（>15 项）或需要即时打字检索过滤（改用带搜索过滤的 `combobox` / `command`）。
  - 多选场景（改用带有 `checkbox` 的 popover 或多选 `combobox`）。

---

## 默认变体

`default`：标准 36px (`h-9`) 下拉菜单触发框，浅灰细边框，右侧内嵌 ChevronDown 箭头，展开为 popover 悬浮浮层。

---

## 真实视觉规范与 Token 映射

- **触发器 (Trigger)**：
  - 标准高度 **36px (`h-9`)**，水平对齐 `input`。
  - 边框 `border-border`，圆角 `rounded-md`，背景 `bg-background`。
  - 右侧固定呈现小型下箭头图标（`ChevronDown` 16px）。
- **浮层内容 (Content)**：
  - 背景 `bg-popover text-popover-foreground`，圆角 `rounded-md`，投影 `--shadow-lg` (`shadow-md`)。
  - 选项项（Item）：字号 `14px (`text-sm`)`，内边距 `py-1.5 pl-8 pr-2`，高亮底色 `focus:bg-accent focus:text-accent-foreground`。

---

## 状态表现 (States)

| 状态 | 表现 | 规范与 Tailwind |
|---|---|---|
| **default** | 与 Input 一致的浅灰中性细框 | `h-9 border border-border bg-background text-sm` |
| **hover** | 边框微加深 | `hover:border-slate-300 dark:hover:border-slate-700` |
| **focus / open** | 蓝色光晕环 + 箭头平滑或高亮 | `focus:ring-2 focus:ring-ring/50 focus:border-ring` |
| **disabled** | 不可点击，低透明度 | `disabled:cursor-not-allowed disabled:opacity-50` |
| **item selected** | 选中项左侧展示小对勾图标 | `SelectPrimitive.ItemIndicator` |

---

## 代码示例 (TSX)

```tsx
import React from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface SortSelectProps {
  value: string;
  onChange: (val: string) => void;
  className?: string;
}

export function SortSelect({ value, onChange, className }: SortSelectProps) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={`w-[140px] h-9 text-sm ${className ?? ""}`}>
        <SelectValue placeholder="排序规则" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="latest">最新上线</SelectItem>
        <SelectItem value="popular">最受欢迎</SelectItem>
        <SelectItem value="price-asc">价格由低到高</SelectItem>
        <SelectItem value="price-desc">价格由高到低</SelectItem>
      </SelectContent>
    </Select>
  );
}
```

---

## 好例子与坏例子

### 好例子
```tsx
// ✅ 保持触发器高度严格为 h-9，在有限选项下提供极佳的键盘导航
<Select value={sortBy} onValueChange={setSortBy}>
  <SelectTrigger className="w-[150px] h-9">
    <SelectValue placeholder="选择模型分类" />
  </SelectTrigger>
  <SelectContent>
    <SelectItem value="all">全部分类</SelectItem>
    <SelectItem value="text">文本生成</SelectItem>
    <SelectItem value="vision">视觉理解</SelectItem>
  </SelectContent>
</Select>
```

### 坏例子
```tsx
// ❌ 坏例子 1：把拥有上百个选项的列表直接硬塞进 Select（无搜索无虚拟滚动，严重影响可用性）
{/* 错误：上百个模型应使用带搜索过滤的 Combobox，而非裸 Select */}
<Select>
  {hundredsOfModels.map(m => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
</Select>

// ❌ 坏例子 2：重写原生 HTML select 且未做双主题适配
<select className="bg-white text-black">...</select>
```
