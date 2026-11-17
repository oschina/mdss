# Dialog

shadcn/ui `dialog` 模态对话框组件。基于 Radix UI Primitive 与 MoArk 语义 Token 构建，用于中断当前主流程以展示关键信息或要求用户完成明确的表单输入（如「新建 API Key」、「充值账户余额」、「申请新模型接入」）。

---

## 何时用 / 何时不用

- **用于**：
  - 需要用户专注于当前子任务的表单输入或配置弹窗。
  - 重要信息的全量展示（如完整的 API 密钥只展示一次）。
- **不要用于**：
  - 危险的破坏性确认（如「删除该容器/撤销密钥」，改用 [`alert-dialog`](./alert-dialog.md)）。
  - 轻量的上下文快捷菜单（改用 [`dropdown-menu`](./dropdown-menu.md) 或 [`popover`](./popover.md)）。
  - 复杂的全高度长流程抽屉（改用 [`sheet`](./sheet.md)）。

---

## 默认变体

`default`：居中弹窗，浅色白底、深色深灰底，半透明黑色遮罩层（`bg-black/50` 或 `backdrop-blur-sm`），带 8px 圆角与浮层投影。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **遮罩层 (Overlay)** | 50% 黑色遮罩 + 轻微模糊 | `fixed inset-0 z-50 bg-black/50 backdrop-blur-sm` | 遮蔽底衬主视口 |
| **浮层宽度** | 默认最大宽 512px (`max-w-lg`) | `w-full max-w-lg` | 适度宽度避免两端拉扯 |
| **圆角** | 8px (`--radius-lg`) | `rounded-lg` | 与 Card 容器标准一致 |
| **背景与边框** | 白底/深色卡片底，1px `--border` | `bg-background border border-border shadow-lg` | 高对比度悬浮感 |
| **内边距** | 24px (`--space-6`) | `p-6` | 上下左右留白宽松呼吸 |
| **标题字号** | 18px (`--text-lg`), 加粗 | `text-lg font-semibold leading-none tracking-tight` | 弹窗主题 |
| **描述文字** | 14px (`--text-sm`), 弱化灰 | `text-sm text-muted-foreground` | 辅助解释 |
| **右上角关闭按钮** | 16px 关闭叉号 (X)，带微悬浮底 | `absolute right-4 top-4 rounded-sm opacity-70 hover:opacity-100` | 显式快捷退出 |

---

## 好例子

```tsx
// 规范的创建 API 密钥对话框
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CreateKeyDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>创建新密钥</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>创建 API 密钥</DialogTitle>
          <DialogDescription>
            为您的 Agent 或应用程序分配专用调用凭据，密钥创建后请立即妥善保存。
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="key-name">密钥别名</Label>
            <Input id="key-name" placeholder="例如：Claude-Worker-Prod" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline">取消</Button>
          <Button type="submit">生成密钥</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：Footer 里堆砌了两个 Primary 按钮
<DialogFooter>
  <Button variant="default">生成并立即复制</Button>
  <Button variant="default">直接生成</Button>
</DialogFooter>
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **open** | 遮罩层淡入 (`fade-in-0`)，弹窗缩放进入 (`zoom-in-95`) |
| **close** | 遮罩层淡出，弹窗缩小退出 (`zoom-out-95`) |
| **loading** | 表单提交中时，主要按钮呈 Loading 旋转态，对话框禁止点击遮罩关闭 |
