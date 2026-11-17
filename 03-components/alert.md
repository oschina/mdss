# Alert

shadcn/ui `alert` 静态警告提示框组件。基于 MoArk 语义 Token 构建，用于在页面内提供常驻或重要的大段系统通知、服务降级公告或配置警示。

---

## 何时用 / 何时不用

- **用于**：
  - 常驻在页面顶部或卡片上方的系统维护通知、停服预告。
  - 表单顶部的全局错误或权限不足提示。
  - 重要操作前置说明（如「您当前为免费测试版，并发限制为 3 QPS」）。
- **不要用于**：
  - 瞬时操作的成功反馈（如「复制成功」，改用 [`toast`](./toast.md)）。
  - 需要用户强制响应并点击确定才关闭的高阻断流程（改用 [`dialog`](./dialog.md) 或 [`alert-dialog`](./alert-dialog.md)）。

---

## 默认变体

有两种核心变体：
1. **`default` / `info`**：浅灰/淡蓝底，深色字，中性温和。
2. **`destructive`**：淡红底 `--red-50`，深红边框与文字，用于错误或高危警告。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **内边距** | 16px (`--space-4`) | `p-4` | 保证四周呼吸感 |
| **圆角** | 8px (`--radius-lg`) | `rounded-lg` | 与 Card 标准一致 |
| **边框** | 1px 实线 | `border` | 清晰轮廓 |
| **默认态 (Default)**| 白底/浅灰底，`border-border` | `bg-background text-foreground` | 中性信息提示 |
| **危险态 (Destructive)**| 淡红底，`border-destructive/50`，`text-destructive` | `border-red-200 bg-red-50 text-red-700 dark:bg-red-950/30 dark:border-red-900 dark:text-red-400` | 严格错误语义 |
| **左侧图标** | 16×16px 矢量图标 | `h-4 w-4` | Info / AlertCircle / AlertTriangle |

---

## 好例子

```tsx
// 额度与并发限制静态告警框
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Info } from "lucide-react";

export function QuotaNoticeAlert() {
  return (
    <Alert className="bg-blue-50/50 border-blue-200 text-slate-800 dark:bg-blue-950/30 dark:border-blue-900 dark:text-slate-200">
      <Info className="h-4 w-4 text-primary" />
      <AlertTitle className="text-sm font-semibold">企业级并发说明</AlertTitle>
      <AlertDescription className="text-xs text-muted-foreground mt-1">
        当前团队处于公测体验模式，每分钟最多允许 60 次 API 调用。如需更高吞吐量支持，请联系商务支持升级企业专享配额。
      </AlertDescription>
    </Alert>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：为了吸睛随意把 Alert 涂成橙黄渐变或绿油油的背景（破坏语义且刺眼）
<Alert className="bg-gradient-to-r from-orange-400 to-red-500 text-white">...</Alert>
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **default / info** | 极淡蓝底/白底，蓝色小图标，中性黑字 |
| **warning** | 淡黄底 `--amber-50`，黄色小图标，棕黑字 |
| **destructive** | 淡红底 `--red-50`，红色小图标，深红字 |
