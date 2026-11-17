# Dropdown Menu

shadcn/ui `dropdown-menu` 下拉菜单组件。基于 Radix UI Primitive 与 MoArk 语义 Token 构建，用于展示一组可执行的动作列表（如用户头像菜单、表格行末尾操作菜单 `...`、更多操作下拉）。

---

## 何时用 / 何时不用

- **用于**：
  - 用户个人头像点击后的快捷导航（个人设置、组织切换、深浅主题切换、退出登录）。
  - 数据表格行右侧的复合操作集合（编辑、复制 ID、重启实例、危险删除）。
- **不要用于**：
  - 表单中的数据项选择（改用 [`select`](./select.md)）。
  - 导航条主航道层级导航（改用 Navigation Menu 或普通超链接组）。

---

## 默认变体

`default`：浅色白底、深色深灰底，带 1px 细边框与柔和投影，菜单项支持图标前缀、快捷键后缀与红字危险操作项。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **宽度** | 默认 160px ~ 220px (`min-w-[8rem]`) | `min-w-[12rem] p-1` | 保持操作项文字完整 |
| **单项高度** | 32px (`h-8`) | `h-8 px-2 py-1.5` | 与控制台紧凑度一致 |
| **单项圆角** | 4px (`--radius-sm`) | `rounded-sm` | 悬浮高亮圆角 |
| **悬浮底色** | `--slate-100` (`dark:bg-slate-800`) | `focus:bg-accent focus:text-accent-foreground` | 键盘或鼠标高亮 |
| **危险项** | **红色 `--red-600` 文字** | `text-destructive focus:bg-destructive/10 focus:text-destructive` | 醒目警告色 |
| **分割线** | 1px `--border` 水平线 | `h-px my-1 bg-muted` | 区分操作分组 |

---

## 好例子

```tsx
// 表格行末尾操作下拉菜单
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { MoreHorizontal, Edit, Copy, Trash2 } from "lucide-react";

export function RowActionsDropdown() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8 p-0">
          <MoreHorizontal className="h-4 w-4" />
          <span className="sr-only">打开菜单</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>实例操作</DropdownMenuLabel>
        <DropdownMenuItem className="gap-2 cursor-pointer">
          <Edit className="h-4 w-4" /> 编辑配置
        </DropdownMenuItem>
        <DropdownMenuItem className="gap-2 cursor-pointer">
          <Copy className="h-4 w-4" /> 复制端点 URL
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="gap-2 cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive">
          <Trash2 className="h-4 w-4" /> 删除端点
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：将表单单选逻辑（如选语言、选货币）强行塞进 DropdownMenu（请改用 Select 组件）
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **item hover** | 背景切换为 `--slate-100` / `--accent`，文字高亮 |
| **destructive item hover** | 背景切换为浅红 `--red-50` (`dark:bg-red-950/30`)，文字保持深红 |
| **disabled item** | 变淡，透明度 50%，禁止光标点击 |
