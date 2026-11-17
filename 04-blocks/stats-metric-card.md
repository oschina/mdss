# stats-metric-card

指标概览卡片（Stats Metric Card）是 MoArk 控制台工作台总览、Token 治理分析、算力负载监控与费用中心的关键数据呈现 Block，用于高密度展示单一业务指标的实时总值、趋势变动百分比与历史对比基准。

---

## 用途

成组（通常 3~4 列并排网格）陈列于仪表盘与报表顶部，为用户提供：
1. **核心数值速览**：如「本月 Token 消耗总额」、「当前运行实例数」、「账户可用余额」、「平均请求延迟」；
2. **波动趋势指示**：带状态色的趋势胶囊（绿色上涨/红色告警/灰色持平）；
3. **统计周期基准**：清晰告知对比对象（如「较上月同期」、「更新于 5 分钟前」）。

---

## 依赖的组件 (Components)

- **[`card`](../03-components/card.md)**：标准 8px 圆角卡片容器。
- **[`badge`](../03-components/badge.md)**：趋势角标。
- **[`skeleton`](../03-components/skeleton.md)**：初次异步加载骨架屏。

---

## 真实视觉规范与 Token 映射

| 区域 / 元素 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **卡片容器** | 8px 圆角，浅色白底，1px `--border` | `rounded-lg border border-border bg-card p-6 shadow-sm` | 规整卡片 |
| **顶部行** | 指标标题 + 右侧轻量图标 | `flex items-center justify-between pb-2` | 图文对照 |
| **指标标题** | 14px (`--text-sm`), 弱化灰 | `text-sm font-medium text-muted-foreground` | 业务名称 |
| **右侧图标** | 16×16px 矢量小图标，弱化灰 | `h-4 w-4 text-muted-foreground` | 辅助隐喻 |
| **主数值字号** | **24px ~ 30px (`--text-2xl` / `--text-3xl`), 加粗等宽数字** | `text-2xl font-bold font-mono tracking-tight text-foreground` | 数字主焦点 |
| **趋势微标 (上升)**| 绿色字 + 绿色微底衬 (`+12.5%`) | `text-green-600 bg-green-50 dark:bg-green-950/40 text-xs px-1.5 py-0.5 rounded font-medium inline-flex items-center gap-0.5` | 积极正向趋势 |
| **趋势微标 (下降)**| 红色字 + 红色微底衬 (`-3.2%`) | `text-red-600 bg-red-50 dark:bg-red-950/40 text-xs px-1.5 py-0.5 rounded font-medium inline-flex items-center gap-0.5` | 负向预警趋势 |
| **周期基准文字** | 12px (`--text-xs`), 弱化灰 | `text-xs text-muted-foreground mt-1` | 辅助对比基准 |

---

## 结构解构 (ASCII Diagram)

```
┌──────────────────────────────────────────────┐
│ 本月已消耗 Token              [ 📊 图标 ]    │ ← 标题行
│                                              │
│ 128.45 M                                     │ ← 主数值 (24px 粗体 font-mono)
│                                              │
│ [ ▲ +14.2% ]  较上月同期                      │ ← 趋势微标 + 周期解释
└──────────────────────────────────────────────┘
```

---

## 代码示例 (TSX)

```tsx
import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

export interface StatsMetricCardProps {
  title: string;
  value: string | number;
  icon?: React.ReactNode;
  trend?: {
    direction: "up" | "down" | "neutral";
    value: string;
    label?: string;
  };
  isLoading?: boolean;
}

export function StatsMetricCard({
  title,
  value,
  icon,
  trend,
  isLoading = false,
}: StatsMetricCardProps) {
  if (isLoading) {
    return (
      <Card className="p-6 space-y-3">
        <div className="flex justify-between items-center">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-4 rounded-full" />
        </div>
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-4 w-40" />
      </Card>
    );
  }

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-6">
        <div className="flex items-center justify-between space-y-0 pb-2">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          {icon && <div className="text-muted-foreground">{icon}</div>}
        </div>
        <div className="text-2xl font-bold font-mono tracking-tight text-foreground">
          {value}
        </div>
        {trend && (
          <div className="flex items-center gap-1.5 mt-2 text-xs">
            <span
              className={cn(
                "inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-medium",
                trend.direction === "up" && "text-green-600 bg-green-50 dark:bg-green-950/40",
                trend.direction === "down" && "text-red-600 bg-red-50 dark:bg-red-950/40",
                trend.direction === "neutral" && "text-slate-600 bg-slate-100 dark:bg-slate-800"
              )}
            >
              {trend.direction === "up" && <TrendingUp className="h-3 w-3" />}
              {trend.direction === "down" && <TrendingDown className="h-3 w-3" />}
              {trend.direction === "neutral" && <Minus className="h-3 w-3" />}
              {trend.value}
            </span>
            {trend.label && (
              <span className="text-muted-foreground">{trend.label}</span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
```
