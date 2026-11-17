# Popover

shadcn/ui `popover` 气泡弹出卡片组件。基于 Radix UI Primitive 与 MoArk 语义 Token 构建，用于在触发元素（如按钮、图标）旁弹出轻量级的交互浮层（如日期时间选择、微型筛选器、列可见性配置）。

---

## 何时用 / 何时不用

- **用于**：
  - 点击后在锚点元素附近展开轻量复合控件（如时间范围选择器、多选过滤浮层）。
  - 需要在浮层内包含可交互操作项（输入框、按钮）。
- **不要用于**：
  - 仅展示纯文本解释（鼠标悬停触发）（改用 [`tooltip`](./tooltip.md)）。
  - 纯点击跳转或执行单一命令的常规下拉列表（改用 [`dropdown-menu`](./dropdown-menu.md)）。
  - 强阻断性的重要流程（改用 [`dialog`](./dialog.md)）。

---

## 默认变体

`default`：浅色白底、深色深灰底，带 1px 细边框与柔和投影，点击外部（click-outside）自动关闭。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **宽度** | 默认 288px ~ 320px (`w-72` / `w-80`) | `w-72 sm:w-80` | 适度宽度 |
| **圆角** | 8px (`--radius-lg`) | `rounded-md` | 精致浮层圆角 |
| **边框与阴影** | 1px `--border`，中等阴影 | `border border-border shadow-md bg-popover text-popover-foreground` | 语义浮层背景 |
| **内边距** | 16px (`--space-4`) | `p-4` | 规整内部间距 |
| **箭头** | 可选（通常省略以保持扁平精简感） | `Radix PopoverArrow` | 默认关闭箭头 |

---

## 好例子

```tsx
// 工具条自定义列展示配置气泡
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { SlidersHorizontal } from "lucide-react";

export function ColumnVisibilityPopover() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-9 gap-1.5">
          <SlidersHorizontal className="h-4 w-4" />
          <span>自定义显示列</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-3" align="end">
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase">展示字段</h4>
          <div className="space-y-2 text-sm">
            <label className="flex items-center gap-2 cursor-pointer">
              <Checkbox defaultChecked /> <span>输入价格</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <Checkbox defaultChecked /> <span>输出价格</span>
            </label>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：把大段不可交互的解释说明塞进 Popover（应该用 Tooltip 悬浮即看）
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **open** | 动画微淡入并伴随 2px 纵向平移 (`fade-in-0 zoom-in-95`) |
| **click-outside**| 自动平滑关闭 |
