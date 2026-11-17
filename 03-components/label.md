# Label

shadcn/ui `label` 标签组件。基于 Radix UI Label Primitive 构建，专门为表单输入项（`input`, `textarea`, `select`, `checkbox`, `switch`, `radio-group`）提供语义化、可被屏幕阅读器感知且支持点击聚焦的文本标签。

---

## 何时用 / 何时不用

- **用于**：
  - 所有表单控件上方的字段名称标定。
  - Checkbox / Switch / RadioGroup 右侧的可点击描述文本。
  - 必填项红色星号 `*` 的挂载容器。
- **不要用于**：
  - 页面主标题或副标题（改用 h1-h4 或 p 标签）。
  - 状态胶囊或分类徽标（改用 [`badge`](./badge.md)）。

---

## 默认变体

`default`：14px 中等字重（`font-medium`），深灰 `--foreground` 文字色，行高紧凑。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **字号** | 14px (`--text-sm`) | `text-sm` | 与控件文字比例协调 |
| **字重** | 500 (`font-medium`) | `font-medium` | 适度加粗突显标题性 |
| **行高** | 紧凑无额外边距 | `leading-none` | 避免多余的行高下撑 |
| **文字颜色** | `--foreground` (`--slate-900` / 深色 `--slate-50`) | `text-foreground` | 高对比度清晰文本 |
| **禁用联动** | 控件禁用时标签连带置灰 | `peer-disabled:cursor-not-allowed peer-disabled:opacity-70` | 原生 Peer 联动机制 |
| **必填星号** | 红粉色 `--red-500` | `text-destructive ml-0.5` | 视觉必填强调 |

---

## 好例子

```tsx
// 规范的表单字段组装
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

export function FormField() {
  return (
    <div className="grid w-full max-w-sm items-center gap-1.5">
      <Label htmlFor="api-key-name">
        密钥名称 <span className="text-destructive">*</span>
      </Label>
      <Input type="text" id="api-key-name" placeholder="例如：Production-Agent-V1" />
    </div>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：忘记写 htmlFor，导致用户点击标签时文本框无法自动获得焦点
<Label>模型名称</Label>
<Input />
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **default** | `text-foreground font-medium` |
| **disabled (peer)** | 当所绑定的控件进入 `disabled` 状态时，Label 自动透明度降低至 70% 并展示禁用光标 |
| **error (peer)** | 当控件进入 `aria-invalid` 状态时，文字可切换为 `--destructive` 红色 |
