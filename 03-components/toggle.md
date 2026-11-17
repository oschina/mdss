# Toggle

shadcn/ui `toggle` 组件。两态压下式切换按钮，基于 Radix UI Toggle Primitive 与 MoArk 语义 Token 构建，用于独立控制单一属性的开启/关闭状态（如置顶、固定列、粗体等）。

---

## 何时用 / 何时不用

- **用于**：
  - 工具栏内单个操作属性的激活/未激活两态切换（如表格列固定、代码语法高亮开关、收藏/标记）。
  - 需要类似按钮触感但具备持久按压（pressed）状态的微控件。
- **不要用于**：
  - 多个互斥选项的视图切换（改用 [`toggle-group`](./toggle-group.md) 或 [`tabs`](./tabs.md)）。
  - 全局或表单级即刻生效的设置项（改用 [`switch`](./switch.md)）。
  - 触发表单提交或弹窗的主要动作（改用 [`button`](./button.md)）。

---

## 默认变体

`default`：透明背景、中性文本，高度严格统一为 36px (`h-9`) 或小尺寸 32px (`h-8`)，激活按下态（`data-[state=on]`）时切换为浅灰底高亮（`bg-accent text-accent-foreground`）。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **控件高度** | 标准 36px (`h-9`)，紧凑 32px (`h-8`) | `h-9 px-3` 或 `h-8 px-2.5` | 与 input/button 完全齐平 |
| **圆角** | 6px (`--radius-md`) | `rounded-md` | 标准控件圆角 |
| **未激活态 (Off)** | 透明底，中性灰文字 | `bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground` | 极简静置态 |
| **激活按下态 (On)** | 浅灰底高亮，深色文字 | `data-[state=on]:bg-accent data-[state=on]:text-accent-foreground font-medium` | 明确激活指示 |
| **描边变体 (Outline)**| 1px `--border` 细线框 | `border border-border bg-transparent hover:bg-muted` | 边界更鲜明 |
| **禁用态** | 透明度 50%，禁用光标 | `disabled:pointer-events-none disabled:opacity-50` | 不可交互 |

---

## 好例子

```tsx
// 规范的单项标记切换
import { Toggle } from "@/components/ui/toggle";
import { Pin } from "lucide-react";

export function PinItemToggle({ isPinned, onToggle }: { isPinned: boolean; onToggle: (val: boolean) => void }) {
  return (
    <Toggle
      aria-label="固定至顶部"
      pressed={isPinned}
      onPressedChange={onToggle}
      className="h-9 px-3 gap-1.5"
    >
      <Pin className="h-4 w-4" />
      <span className="text-xs">固定</span>
    </Toggle>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：用 Toggle 代替实心 Primary 按钮触发表单保存动作
<Toggle pressed={isSaved} onPressedChange={handleSave}>
  保存配置
</Toggle>
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **off (default)** | 透明底，灰色图标与文字 |
| **hover** | 浅灰悬浮底衬 (`bg-muted`) |
| **on (pressed)** | 浅灰加深底衬 (`bg-accent`)，文字与图标转高对比色 |
| **disabled** | 不透明度降至 50%，禁止鼠标事件 |
| **loading** | 内嵌旋转微加载图标，暂时锁定点击响应 |
| **empty** | 不适用 |
| **error** | 不适用于切换键本身；异常状态通过 toast 提示 |

---

## 对齐规范与已拍板规则

- **高度必须绝对齐平**：当 Toggle 放置在工具栏复合行内时，高度严格锁定为 36px (`h-9`)，严禁出现 40px 或 34px 等偏差（遵循 `AGENTS.md` 工具栏齐平铁律）。
