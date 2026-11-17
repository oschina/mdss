# quota-usage-card

配额用量监控卡（Quota Usage Card）是 MoArk 控制台用于清晰展示特定资源（如 Token 资源包、专属算力时数、并发 QPS 上限）的使用比例与有效期预警的专门 Block。

---

## 用途

位于费用中心、工作台侧栏概览或资源包管理页，为用户提供：
1. **资产身份与状态**：资源包别名、生效状态胶囊；
2. **多维用量比例**：以纯数字（`45.2M / 100M`）与百分比直观反馈；
3. **动态预警进度条**：使用量 < 80% 呈蓝色正常，> 90% 自动切换为红色告警；
4. **有效期与补充引导**：标明到期日期，并提供「立即充值」或「升级配额」快捷入口。

---

## 依赖的组件 (Components)

- **[`card`](../03-components/card.md)**：卡片容器。
- **[`progress`](../03-components/progress.md)**：动态百分比进度条。
- **[`badge`](../03-components/badge.md)**：状态徽标。
- **[`button`](../03-components/button.md)**：次要操作或购买动作。

---

## 真实视觉规范与 Token 映射

| 区域 / 元素 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **卡片容器** | 8px 圆角，浅色白底，1px `--border` | `rounded-lg border border-border bg-card p-5 space-y-4` | 紧凑信息块 |
| **标题行** | 资源名 + 状态角标 | `flex items-center justify-between` | 左右两端对齐 |
| **资源名称** | 15px (`--text-sm`), font-semibold | `text-sm font-semibold text-foreground` | 资源包名 |
| **数值比例** | 等宽字体 (`font-mono`), 14px 加粗 | `font-mono text-sm font-bold text-foreground` | 已用 / 总量 |
| **进度条高度** | 严格 8px (`h-2`) | `h-2 w-full rounded-full` | 清晰可见槽 |
| **进度填充色** | **<80% 蓝色 `--primary`，>90% 红色 `--red-500`** | `bg-primary` 或 `bg-destructive` | 阈值预警变色 |
| **底部说明行** | 有效期文字 + 右侧小按钮 | `flex items-center justify-between pt-1 text-xs text-muted-foreground` | 充值/升级 |

---

## 结构解构 (ASCII Diagram)

```
┌──────────────────────────────────────────────┐
│ 通用 Token 基础资源包             [ 生效中 ] │ ← 标题 + 运行状态
│                                              │
│ 45.20 M / 100.00 M Tokens             45.2%  │ ← 用量数字 + 百分比
│ ━━━━━━━━━━━━━━━━━░░░░░░░░░░░░░░░░░░░░░░░░░░  │ ← 8px 进度条 (蓝色填充)
│                                              │
│ 有效期至：2026-12-31           [ 立即充值 > ]│ ← 辅助说明 + 操作链接
└──────────────────────────────────────────────┘
```

---

## 代码示例 (TSX)

```tsx
import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Zap } from "lucide-react";
import { cn } from "@/lib/utils";

export interface QuotaUsageCardProps {
  packageName: string;
  statusLabel?: string;
  usedAmount: string;
  totalAmount: string;
  unit?: string;
  percent: number;
  expireDate?: string;
  onRecharge?: () => void;
}

export function QuotaUsageCard({
  packageName,
  statusLabel = "生效中",
  usedAmount,
  totalAmount,
  unit = "Tokens",
  percent,
  expireDate,
  onRecharge,
}: QuotaUsageCardProps) {
  const isCritical = percent >= 90;

  return (
    <Card className="hover:shadow-sm transition-shadow">
      <CardContent className="p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-50 text-blue-600 dark:bg-blue-950/40">
              <Zap className="h-4 w-4" />
            </div>
            <h4 className="text-sm font-semibold text-foreground">{packageName}</h4>
          </div>
          <Badge
            variant="outline"
            className="bg-green-50 text-green-600 border-green-200 dark:bg-green-950/40 dark:text-green-400 text-xs font-normal"
          >
            {statusLabel}
          </Badge>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between items-baseline text-xs">
            <span className="font-mono text-sm font-bold text-foreground">
              {usedAmount} <span className="text-xs font-normal text-muted-foreground">/ {totalAmount} {unit}</span>
            </span>
            <span className={cn("font-mono font-medium", isCritical ? "text-destructive" : "text-primary")}>
              {percent.toFixed(1)}%
            </span>
          </div>
          <Progress
            value={percent}
            className={cn("h-2", isCritical && "[&>div]:bg-destructive")}
          />
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-border text-xs text-muted-foreground">
          <span>{expireDate ? `有效期至 ${expireDate}` : "长期有效"}</span>
          {onRecharge && (
            <Button variant="link" size="sm" onClick={onRecharge} className="h-auto p-0 text-xs text-primary font-medium hover:underline">
              立即补充额度 &rarr;
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
```
