# Kbd (键盘快捷键指示器)

shadcn/ui `kbd` 组件。用于向开发者与高级用户直观呈现快捷操作键位（如 `⌘K`、`ESC`、`↵`、`Ctrl+C`），常见于全局搜索框、命令面板、下拉菜单项右侧。

---

## 何时用 / 何时不用

- **用于**：
  - 输入框（如全局搜索）右侧的唤醒快捷键提示（`⌘K`）。
  - 下拉菜单（[`dropdown-menu`](./dropdown-menu.md)）或命令条目（[`command`](./command.md)）右侧的快捷触发指示。
  - 文档或教程中需要用户敲击特定键位的按键图符。
- **不要用于**：
  - 纯展示性的状态分类标签（改用 [`badge`](./badge.md)）。
  - 允许点击交互的按钮（改用 [`button`](./button.md) 或 [`toggle`](./toggle.md)）。

---

## 默认变体

`default`：浅灰底衬（`bg-muted`），1px 细边框，4px 圆角，等宽代码字体（`--font-mono`），小字号（10px~12px）。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **外框尺寸** | 最小高度 20px (`h-5 min-w-[20px]`) | `inline-flex h-5 items-center justify-center rounded px-1.5` | 紧凑胶囊 |
| **圆角** | 4px (`--radius-sm`) | `rounded` | 微小圆角 |
| **底色与边框** | 浅灰底衬，1px `--border` 边框，底部微阴影 | `border border-border bg-muted font-mono text-[10px] font-medium text-muted-foreground shadow-2xs` | 键盘按键实体感 |
| **字体** | **Menlo 等宽字体 (`--font-mono`)** | `font-mono tracking-widest` | 字符规整对齐 |

---

## 好例子

```tsx
// 规范的输入框伴随快捷键指示
import { Kbd } from "@/components/ui/kbd";
import { Search } from "lucide-react";

export function GlobalSearchInput() {
  return (
    <div className="relative flex items-center w-64 h-9">
      <Search className="absolute left-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
      <input
        type="text"
        placeholder="搜索模型与文档..."
        className="w-full h-full pl-9 pr-12 rounded-md border border-input bg-background text-xs focus:ring-1 focus:ring-primary"
      />
      <div className="absolute right-2 flex items-center gap-1 pointer-events-none">
        <kbd className="inline-flex h-5 items-center justify-center rounded border border-border bg-muted px-1.5 font-mono text-[10px] text-muted-foreground">
          ⌘K
        </kbd>
      </div>
    </div>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：将 kbd 当作可交互的 Primary 按钮绑定点击事件
<kbd onClick={handleSubmit} className="bg-primary text-white cursor-pointer">
  提交
</kbd>
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **default** | 浅灰底衬，灰色微文字，等宽字符 |
| **hover** | 不适用（无主动悬停效果） |
| **active / pressed** | 在交互式父容器悬停时，文字颜色轻微加深 |
| **disabled** | 不适用 |
| **loading** | 不适用 |
| **empty** | 不适用 |
| **error** | 不适用 |

---

## 对齐规范与已拍板规则

- **等宽字体严格统一**：字符必须声明 `--font-mono` (`font-mono`)，确保 `⌘`、`Ctrl`、`Alt`、字母键的字宽协调规整。
