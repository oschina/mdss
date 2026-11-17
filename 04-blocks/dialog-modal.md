# dialog-modal

通用表单对话框区块（Dialog Modal）是 MoArk 控制台用于快速录入数据、轻量级弹窗配置（如创建 API 密钥、充值确认、环境配置、端口映射）的高内聚 Block。

---

## 用途

以居中半透明遮罩方式呈现，为用户提供：
1. **专注子任务操作**：将页面主流程临时挂起，避免跳转丢失未保存状态；
2. **规范化头部**：大标题、副标题与右上角快捷关闭叉号 (X)；
3. **标准化表单体**：支持 Label + Input / Select / Textarea 等字段垂直排布；
4. **规范化底部**：取消按钮（Outline）与确认提交按钮（Primary），严禁多主按钮。

---

## 依赖的组件 (Components)

- **[`dialog`](../03-components/dialog.md)**：对话框基础浮层与遮罩。
- **[`label`](../03-components/label.md)**：表单项标签。
- **[`input`](../03-components/input.md)**：表单单行输入。
- **[`button`](../03-components/button.md)**：底部操作按钮。

---

## 真实视觉规范与 Token 映射

| 区域 / 元素 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **遮罩层 (Overlay)** | 50% 黑色遮罩 + 轻微模糊 | `bg-black/50 backdrop-blur-sm fixed inset-0 z-50` | 阻断底层点击 |
| **弹窗卡片宽度** | 桌面端最大 480px ~ 512px (`max-w-lg`) | `w-full max-w-lg rounded-lg border border-border bg-card p-6 shadow-xl` | 适度宽度 |
| **标题区** | 18px (`--text-lg`), font-semibold | `text-lg font-semibold leading-none tracking-tight text-foreground` | 业务意图明确 |
| **表单间距** | 16px (`--space-4`) | `space-y-4 py-4` | 规整输入节奏 |
| **底部按钮栏** | 两端对齐或居右排列 | `flex items-center justify-end gap-3 pt-4 border-t border-border` | 取消 + 提交 |

---

## 结构解构 (ASCII Diagram)

```
┌────────────────────────────────────────────────────────┐
│ 创建 API 密钥                                   [ ✕ ]  │ ← 标题 + 关闭
│ 请为新凭据指定易于识别的名称，以便于后续权限审计。     │ ← 弱化说明
├────────────────────────────────────────────────────────┤
│ 密钥名称 *                                             │ ← Label
│ [ sk-prod-agent-01                                   ] │ ← 36px Input
│                                                        │
│ 调用权限范围                                           │
│ [ 仅推理 API (Inference Only)                    ▼ ] │ ← 36px Select
├────────────────────────────────────────────────────────┤
│                              [ 取消 ]  [ 立即创建 (主) ]│ ← 单一主按钮
└────────────────────────────────────────────────────────┘
```

---

## 代码示例 (TSX)

```tsx
import React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export interface DialogModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  cancelText?: string;
  confirmText?: string;
  isSubmitting?: boolean;
  onConfirm?: () => void;
}

export function DialogModal({
  open,
  onOpenChange,
  title,
  description,
  children,
  cancelText = "取消",
  confirmText = "确定",
  isSubmitting = false,
  onConfirm,
}: DialogModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && (
            <DialogDescription className="text-xs text-muted-foreground mt-1">
              {description}
            </DialogDescription>
          )}
        </DialogHeader>

        <div className="py-2">{children}</div>

        <DialogFooter className="flex sm:justify-end gap-2 pt-3 border-t border-border">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            {cancelText}
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className="gap-1.5"
          >
            {isSubmitting ? "提交中..." : confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```
