# Pagination

shadcn/ui `pagination` 分页组件。基于 MoArk 语义 Token 构建，用于在长列表、数据表格或模型卡片瀑布流中进行分批浏览，并提供翻页与跳转控制。

---

## 何时用 / 何时不用

- **用于**：
  - 数据条目众多（> 20 条）的表格、订单流、调用日志、模型库。
  - 需要告知用户总页数、当前处于第几页，并支持精确跳转。
- **不要用于**：
  - 数据量极少（< 10 条）且一次性展示无性能压力的场景。
  - 聊天对话记录（改用纵向滚动加载更多）。

---

## 默认变体

`default`：上一页/下一页文字按钮 + 数字页码按钮（当前选中页为实心白底带描边或深色高亮），高度统一 36px (`h-9`)。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **按钮高度** | **严格 36px (`h-9`)** | `h-9 min-w-9 px-3` | 与工具条整体 36px 绝对齐平 |
| **圆角** | 6px (`--radius-md`) | `rounded-md` | 控件标准圆角 |
| **默认页码** | 透明底，悬浮浅灰底 | `hover:bg-accent hover:text-accent-foreground` | 极简按钮 |
| **当前激活页码**| 1px `--border` 边框，实心白底或中性加深 | `border border-input bg-background shadow-sm font-semibold` | 明确位置 |
| **省略符** | 居中三点横排 (`...`) | `flex h-9 w-9 items-center justify-center` | 优雅截断超长页码 |
| **翻页按钮** | 带向左/向右微箭头 Chevron | `gap-1 pl-2.5` / `gap-1 pr-2.5` | 明确方向感 |

---

## 好例子

```tsx
// 规范的分页控制条
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

export function TablePagination() {
  return (
    <Pagination className="justify-end">
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious href="#" />
        </PaginationItem>
        <PaginationItem>
          <PaginationLink href="#" isActive>1</PaginationLink>
        </PaginationItem>
        <PaginationItem>
          <PaginationLink href="#">2</PaginationLink>
        </PaginationItem>
        <PaginationItem>
          <PaginationEllipsis />
        </PaginationItem>
        <PaginationItem>
          <PaginationNext href="#" />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：将当前页码做成高对比度 Primary 实心按钮，抢夺页面唯一主要操作的视觉重心
<PaginationLink isActive className="bg-primary text-white">1</PaginationLink>
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **hover** | 浅灰悬浮底色 `--slate-100` (`dark:bg-slate-800`) |
| **active page**| 描边加固并呈白底高亮 |
| **disabled (prev/next)** | 处于第一页时「上一页」按钮置灰并禁止点击 (`pointer-events-none opacity-50`) |
