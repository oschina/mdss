# Toast

shadcn/ui `toast` / `sonner` 浮层通知组件。基于 MoArk 语义 Token 构建，用于在视口角落（通常是右上角或右下角）弹出轻量级的异步操作状态反馈，并在 3~4 秒后自动隐退消亡。

---

## 何时用 / 何时不用

- **用于**：
  - 一键复制成功（「已复制端点地址到剪贴板」）。
  - 表单提交成功的异步反馈（「配置已更新」、「API Key 已生成」）。
  - 网络非致命错误（「请求超时，请稍后重试」）。
- **不要用于**：
  - 需要用户仔细阅读并长期留存的通知（改用 [`alert`](./alert.md)）。
  - 会阻断流程、必须确认后才能继续的高危操作（改用 [`alert-dialog`](./alert-dialog.md)）。

---

## 默认变体

`default`：浅色白底、深色深黑底，带微阴影与 6px 圆角，右上角或右下角滑动浮现。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **宽度** | 默认 320px ~ 360px | `w-full max-w-sm` | 紧凑小卡片 |
| **浮层定位** | 视口右下角或右上角 | `fixed bottom-4 right-4 z-50` | 远离视线焦点干扰 |
| **圆角** | 8px (`--radius-lg`) | `rounded-lg` | 容器圆角 |
| **阴影** | `--shadow-lg` 浮层投影 | `shadow-lg` | 脱离背景层 |
| **持续时间** | 3000ms ~ 4000ms 自动关闭 | `duration={3000}` | 停留适中 |
| **自动复位铁律** | 临时反馈借用成功绿标必须限时复位 | 遵循 `AGENTS.md` | 严防被误认为常驻状态 |

---

## 好例子

```tsx
// 操作完成通知
import { toast } from "sonner";
import { CheckCircle2, AlertCircle } from "lucide-react";

export function handleCopyKey(apiKey: string) {
  navigator.clipboard.writeText(apiKey);
  toast.success("复制成功", {
    description: "API Key 已安全复制到剪贴板，请妥善保存。",
    icon: <CheckCircle2 className="h-4 w-4 text-green-500" />,
  });
}

export function handleError(message: string) {
  toast.error("操作失败", {
    description: message,
    icon: <AlertCircle className="h-4 w-4 text-destructive" />,
  });
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：Toast 弹窗包含复杂的输入框和多项按钮，强制用户在几秒内填写表单
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **enter** | 伴随右侧轻微位移平滑滑入 |
| **exit** | 超时或用户点击叉号后淡出右移消失 |
| **swipe** | 支持触摸或鼠标向右拖拽快速划除 |
