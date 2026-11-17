# Textarea

shadcn/ui `textarea` 多行文本输入组件。基于 Tailwind 与 MoArk 语义 Token 构建，用于接收大段文本输入（如 System Prompt、模型微调数据集描述、问题反馈等）。

---

## 何时用 / 何时不用

- **用于**：
  - 预期输入超过单行（> 40 字符）的多行纯文本场景。
  - 模型调试 Prompt、系统预设（System Instruction）、用户反馈、API 描述。
- **不要用于**：
  - 单行搜索框、账号/密码、短名称输入（改用 [`input`](./input.md)）。
  - 富文本编辑或 Markdown 实时渲染预览（改用专门的富文本编辑器区块）。

---

## 默认变体

`default`：浅灰边框、透明/白底，支持竖向拖拽调节（`resize-y`）或固定高度。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **最小高度** | 80px (`min-h-[80px]`) | `min-h-[80px]` | 保证初始能容纳 3~4 行文本 |
| **内边距** | 8px 12px (`--space-2` / `--space-3`) | `px-3 py-2` | 保持与 Input 一致的文字对齐线 |
| **边框** | 1px 实线 `--border` (`--slate-200`) | `border border-border` | 浅色下中性灰 |
| **圆角** | 6px (`--radius-md`) | `rounded-md` | 与控制台通用控件一致 |
| **字号 / 行高** | 14px (`--text-sm`), 行高 1.5 | `text-sm leading-relaxed` | Inter / PingFang SC |
| **占位符** | `--muted-foreground` (`--slate-400`) | `placeholder:text-muted-foreground` | 弱化提示 |
| **聚焦环** | 1px 蓝色高亮环 + 蓝色边框 | `focus-visible:ring-1 focus-visible:ring-primary focus-visible:border-primary` | 严密聚焦视觉反馈 |
| **禁用态** | 半透明 50% + 禁止光标 | `disabled:cursor-not-allowed disabled:opacity-50 bg-slate-50 dark:bg-slate-900` | 锁定输入 |

---

## 好例子

```tsx
// System Prompt 多行配置，带字符计数与行内 Label
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function PromptConfig() {
  return (
    <div className="grid w-full gap-1.5">
      <Label htmlFor="system-prompt">系统提示词 (System Prompt)</Label>
      <Textarea
        id="system-prompt"
        placeholder="输入用于设定模型人设与行为边界的系统指令..."
        className="min-h-[120px] resize-y"
      />
      <p className="text-xs text-muted-foreground text-right">0 / 2000 字符</p>
    </div>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范 1：单行场景滥用 textarea
<Textarea rows={1} placeholder="请输入模型名称" />

// ❌ 错误示范 2：任意给边框加非规范颜色，破坏整体设计系统
<Textarea className="border-purple-500 ring-purple-300" />
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **hover** | 边框微加深至 `--slate-300` (`dark:border-slate-700`) |
| **focus** | 边框变为主色 `--primary` (`#2563eb`)，并带 `ring-1 ring-primary` |
| **loading** | 通常配合 Skeleton 骨架屏占位；若异步禁用则进入 `disabled` |
| **disabled** | `cursor-not-allowed opacity-50 bg-slate-50 dark:bg-slate-900` |
| **error** | 边框变为 `--red-500`，外圈带 `ring-1 ring-destructive`，下方附带红字错误提示 |
