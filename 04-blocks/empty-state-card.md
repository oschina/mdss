# empty-state-card

标准空状态区块（Empty State Card）是 MoArk 控制台用于在无检索结果、零资产初建、网络错误隔离等场景下的统一容灾与提示 Block。

---

## 用途

承载无业务数据时的全局视觉呈现，为用户提供：
1. **情境化隐喻图标**：48×48px 浅灰圆形衬底下居中放置的清晰矢量图标；
2. **直截了当的标题**：告知当前状态（如「未检索到符合条件的模型」、「暂未创建任何 API 密钥」）；
3. **建设性的辅助解释**：说明为何为空以及如何快速恢复；
4. **铁律级引导按钮**：**严格遵守 `AGENTS.md` 铁律，空状态仅允许提供 Outline / Ghost 等次要操作按钮（如「清空筛选条件」、「查看接入文档」），严禁放置实心 Primary 按钮**。

---

## 依赖的组件 (Components)

- **[`card`](../03-components/card.md)**：支持虚线描边容器。
- **[`button`](../03-components/button.md)**：严格 Outline 次要按钮。

---

## 真实视觉规范与 Token 映射

| 区域 / 元素 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **外层容器** | 最小高度 280px ~ 360px，居中垂直排列 | `min-h-[300px] flex flex-col items-center justify-center p-8 text-center rounded-lg border border-dashed border-border bg-card/50` | 虚线弱化容器 |
| **图标外框** | 48×48px 正圆形浅灰底衬 | `flex h-12 w-12 items-center justify-center rounded-full bg-muted mb-4` | 视觉焦点中心 |
| **中心图标** | 24×24px 矢量图标，中性灰 `--slate-400` | `h-6 w-6 text-muted-foreground` | SearchX / Inbox / Key |
| **标题字号** | 16px (`--text-base`), 半粗 | `text-base font-semibold text-foreground` | 明确说明 |
| **描述文字** | 14px (`--text-sm`), 弱化灰，最大宽 400px | `text-sm text-muted-foreground max-w-sm mt-1.5 mb-6` | 避免超长单行横展 |
| **操作按钮** | **高度 36px (`h-9`), Outline 次要变体** | `variant="outline" className="h-9 gap-1.5"` | 绝不放 Primary 按钮 |

---

## 结构解构 (ASCII Diagram)

```
┌ - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -┐
:                                                                                              :
:                                       ( [🔍✕] 48px )                                         : ← 浅灰圆底图标
:                                                                                              :
:                                     未找到符合条件的模型                                     : ← 16px 标题
:                   请尝试调整搜索关键词，或清除当前选中的分类筛选标签。                       : ← 14px 弱化说明
:                                                                                              :
:                                   [ ↺ 清空全部筛选条件 ]                                     : ← Outline 次要按钮
:                                                                                              :
└ - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -┘
```

---

## 代码示例 (TSX)

```tsx
import React from "react";
import { Button } from "@/components/ui/button";
import { SearchX, RotateCcw } from "lucide-react";

export interface EmptyStateCardProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionText?: string;
  onAction?: () => void;
}

export function EmptyStateCard({
  icon,
  title,
  description,
  actionText,
  onAction,
}: EmptyStateCardProps) {
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card/40 p-8 text-center animate-in fade-in-50">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted mb-4">
        {icon || <SearchX className="h-6 w-6 text-muted-foreground" />}
      </div>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-1.5 mb-6 text-sm text-muted-foreground max-w-sm">
        {description}
      </p>
      {actionText && onAction && (
        <Button variant="outline" size="sm" onClick={onAction} className="h-9 gap-1.5">
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{actionText}</span>
        </Button>
      )}
    </div>
  );
}
```
