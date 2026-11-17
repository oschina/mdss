# Alert Dialog

shadcn/ui `alert-dialog` 危险警告与不可逆破坏性操作确认弹窗。基于 Radix UI Primitive 构建，专用于删除实例、销毁密钥、清空数据等无法撤回的高危二次确认。

---

## 何时用 / 何时不用

- **用于**：
  - 高风险或不可逆破坏性动作的强制确认（如「彻底删除该算力容器」、「撤销此 API Key 并立刻阻断流量」）。
  - 会产生重大账单变动或数据清空的不可逆操作。
- **不要用于**：
  - 普通的信息收集表单或常规编辑（改用 [`dialog`](./dialog.md)）。
  - 轻量的信息提示（改用 [`toast`](./toast.md) 或 [`alert`](./alert.md)）。

---

## 默认变体

`destructive`：弹窗标题与确认动作突出红色危险警告色彩，确认按钮为红色 `destructive` 变体，取消按钮为 `outline` 变体。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **遮罩层 (Overlay)** | 严格 50% 黑色遮罩，强制模态 | `fixed inset-0 z-50 bg-black/50 backdrop-blur-sm` | 禁止点击遮罩直接退出（防误触） |
| **浮层宽度** | 最大宽度 512px (`max-w-lg`) | `w-full max-w-lg` | 居中警示 |
| **圆角** | 8px (`--radius-lg`) | `rounded-lg` | 规范容器圆角 |
| **确认按钮** | **Destructive 红色 (`--red-500` / `#ef4444`)** | `bg-destructive text-destructive-foreground hover:bg-destructive/90` | 显式警告动作 |
| **取消按钮** | Outline 中性灰描边 | `variant="outline"` | 安全退路 |
| **警示文案** | 必须写清“后果且不可恢复” | `text-sm text-muted-foreground` | 责任厘清 |

---

## 好例子

```tsx
// 撤销 API 密钥的危险确认
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export function RevokeKeyAlert() {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" className="text-destructive hover:bg-destructive/10">
          撤销密钥
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>确认撤销该 API 密钥？</AlertDialogTitle>
          <AlertDialogDescription>
            该操作无法撤销。撤销后，所有正在使用该密钥进行生产调用的客户端与 Agent 将立即返回 401 鉴权失败，导致请求中断。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>暂不撤销</AlertDialogCancel>
          <AlertDialogAction className="bg-destructive hover:bg-destructive/90">
            确认永久撤销
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：在破坏性确认弹窗里将删除按钮做成普通的蓝色 Primary 按钮
<AlertDialogAction className="bg-primary">删除</AlertDialogAction>
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **open** | 动画放大浮出，键盘焦点自动锁定在「取消」按钮上（优先保护用户不误触回车） |
| **destructive action hover** | 红色变深为 `--red-600` (`#dc2626`) |
