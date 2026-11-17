# Tooltip

shadcn/ui `tooltip` 文字提示组件。基于 Radix UI Primitive 与 MoArk 语义 Token 构建，用于在鼠标悬停（hover）或键盘聚焦时为图标、截断文本或缩写提供简短的辅助文字解释。

---

## 何时用 / 何时不用

- **用于**：
  - 图标纯按钮（如复制按钮、刷新按钮、侧栏折叠按钮）。
  - 因空间不足截断省略号（`truncate`）的模型全名或长哈希。
  - 专有名词或计量单位解释（如 `¥0.8 / M` 这里的 `/M` 代表每百万 Token）。
- **不要用于**：
  - 包含链接、按钮或可交互内容的富文本（改用 [`popover`](./popover.md)）。
  - 核心且关键的业务操作指引（应该直接平铺在正文而非藏在悬停提示里）。

---

## 默认变体

`default`：反色深黑底（浅色下为 `--slate-900` 黑底白字，深色下为浅灰底黑字），小圆角，微投影。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **背景色** | 深色反色 `--slate-900` (`dark:bg-slate-50`) | `bg-primary text-primary-foreground` 或 `bg-slate-900 text-white` | 强对比反色浮层 |
| **字号** | 12px (`--text-xs`) | `text-xs` | 紧凑小字 |
| **内边距** | 4px 8px (`py-1 px-2.5`) | `px-2.5 py-1` | 贴合文字 |
| **圆角** | 4px (`--radius-sm`) | `rounded-md` | 微小圆角 |
| **延迟** | 默认 200ms 触发延时 | `delayDuration={200}` | 避免鼠标划过时无故晃眼 |
| **动效** | 渐入淡出 100ms | `animate-in fade-in-0 zoom-in-95` | 迅捷轻盈 |

---

## 好例子

```tsx
// 为纯图标按钮添加 Tooltip 说明
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Copy } from "lucide-react";

export function CopyKeyButton() {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <Copy className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">
          <p>复制 API Key 到剪贴板</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：在 Tooltip 里面放置可点击的链接或按钮
<TooltipContent>
  <button onClick={...}>点击这里查看详情</button>
</TooltipContent>
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **visible** | 浮出居中展示，距离锚点元素严格保持 4px 间隙 |
| **hidden** | 鼠标移出后立即淡出销毁 |
