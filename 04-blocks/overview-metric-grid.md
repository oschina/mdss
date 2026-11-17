# overview-metric-grid

工作台总览核心指标卡片群（Overview Metric Grid）是 MoArk 控制台工作台首页（Dashboard / Overview）的核心数据与资产入口 Block。它基于生产设计原稿（Node `923:11603` / `1:80800`）抽取，以 4 联排标准网格陈列开发者的核心资产状态，集“图文隐喻识别、实时指标度量、快捷新建入口、空态引导与趋势承接”于一体。

---

## 用途

常驻于工作台总览页面顶部，作为开发者进入控制台的第一视觉焦点：
1. **4 大核心资产汇聚**：横向并列展示「我的模型」、「我的数据集」、「我的应用」与「我的组织」；
2. **48px 正方形图符隐喻**：左上方 48×48px 彩色底衬正方图符，建立极高辨识度的资产心智；
3. **等宽大字指标计数**：使用 24px 加粗等宽字体呈现资产总数，数字平稳防跳动；
4. **右上角快捷新建 `+`**：卡片右上角常驻轻量幽灵新建按钮，减少层级跳转，点击直达创建向导；
5. **空态与骨架容灾**：资产计数为 0 时提供“去创建”引导；初次加载配套 4 联排骨架屏；
6. **无缝图表承接**：与下方「用量与负载趋势图表（`usage-trend-chart`）」自然垂直衔接。

---

## 依赖的组件 (Components)

- **[`card`](../03-components/card.md)**：标准 8px 圆角卡片容器。
- **[`button`](../03-components/button.md)**：右上角快捷新建 `+` 幽灵按钮。
- **[`badge`](../03-components/badge.md)**：趋势变动角标。
- **[`skeleton`](../03-components/skeleton.md)**：4 联排初次加载骨架屏。
- **[`tooltip`](../03-components/tooltip.md)**：右上角快捷操作悬浮说明。

---

## 真实视觉规范与 Token 映射

| 区域 / 元素 | 规范值 / Token | Tailwind 对应 | 业务含义 |
|---|---|---|---|
| **网格布局** | 响应式 4 联排网格，间距 16px | `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4` | 桌面端 4 列黄金排布 |
| **卡片容器** | 8px 圆角，浅色白底，1px `--border`，Hover 微抬升 | `rounded-lg border border-border bg-card p-5 shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all` | 专业可交互实体感 |
| **正方形图符** | **严格 48×48px (`w-12 h-12`)，8px 圆角，浅彩色微底** | `w-12 h-12 rounded-lg flex items-center justify-center border shrink-0` | 核心资产视觉隐喻 |
| **模型图符底色** | 浅天蓝微底 + 蓝色图符 | `bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400 border-blue-200/60` | 模型专属色彩 |
| **数据集底色** | 浅靛蓝微底 + 靛蓝图符 | `bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400 border-indigo-200/60` | 数据集专属色彩 |
| **应用底色** | 浅紫微底 + 紫色图符 | `bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-400 border-violet-200/60` | 智能体应用色彩 |
| **组织底色** | 浅琥珀微底 + 琥珀图符 | `bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400 border-amber-200/60` | 团队与空间色彩 |
| **新建快捷按钮** | 32×32px 幽灵正圆/微圆角，中性灰文字 | `h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-slate-100 rounded-md` | 次级便捷新建动作 |
| **指标数值字号** | **24px (`--text-2xl`), 加粗等宽数字 (`font-mono`)** | `text-2xl font-bold font-mono tracking-tight text-foreground` | 核心度量主焦点 |
| **资产标题** | 14px (`--text-sm`), 粗体正文黑，Hover 变蓝 | `text-sm font-semibold text-foreground mt-1 group-hover:text-primary transition-colors` | 资产类型标题 |
| **底部辅助行** | 12px (`--text-xs`), 上边细分割线，中性弱化灰 | `mt-3 pt-2.5 border-t border-border/60 text-xs text-muted-foreground truncate` | 状态或空态提示 |

---

## 结构解构 (ASCII Diagram)

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ [ 4 联排概览网格: grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 ]                 │
│                                                                                        │
│ ┌──────────────────────┐ ┌──────────────────────┐ ┌──────────────────┐ ┌─────────────┐ │
│ │ [📦 48px]        [+] │ │ [🗄️ 48px]        [+] │ │ [📱 48px]    [+] │ │ [🏢 48px] [+] │ │
│ │                      │ │                      │ │                  │ │             │ │
│ │ 12 个     [▲ +16.8%] │ │ 36 个      [▲ +5.2%] │ │ 8 个    [▲ +28%] │ │ 3 个        │ │
│ │ 我的模型             │ │ 我的数据集           │ │ 我的应用         │ │ 我的组织    │ │
│ │ ──────────────────── │ │ ──────────────────── │ │ ──────────────── │ │ ─────────── │ │
│ │ 2 个推理端点运行中    │ │ 总存储占用 1.8 TB     │ │ 昨日调用 14.2K 次│ │ 共 28 位成员│ │
│ └──────────────────────┘ └──────────────────────┘ └──────────────────┘ └─────────────┘ │
└────────────────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ (无缝承接下方图表 space-y-6)
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ [ 📊 用量与负载趋势图表 usage-trend-chart ]                                             │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 代码示例 (TSX)

```tsx
import React from "react";
import { Plus, Box, TrendingUp, TrendingDown } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export interface OverviewMetricItem {
  id: string;
  title: string;
  count: number;
  unit?: string;
  icon?: React.ReactNode;
  iconBgColor?: string;
  subText?: string;
  trend?: {
    value: string;
    isUp?: boolean;
  };
  addTooltip?: string;
  emptyHint?: string;
}

export function OverviewMetricCard({
  item,
  onCardClick,
  onAddClick,
}: {
  item: OverviewMetricItem;
  onCardClick?: (item: OverviewMetricItem) => void;
  onAddClick?: (item: OverviewMetricItem, e: React.MouseEvent) => void;
}) {
  const isEmpty = typeof item.count !== "number" || item.count <= 0;
  const isUp = item.trend ? item.trend.isUp !== false : true;

  return (
    <Card
      onClick={() => onCardClick?.(item)}
      className="relative p-5 rounded-lg border border-border bg-card shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all group cursor-pointer"
    >
      <CardContent className="p-0">
        <div className="flex items-start justify-between">
          <div className={cn("w-12 h-12 rounded-lg flex items-center justify-center border shrink-0", item.iconBgColor)}>
            {item.icon}
          </div>
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddClick?.(item, e);
                  }}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{item.addTooltip || `新建${item.title}`}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        <div className="mt-4">
          <div className="flex items-baseline gap-1.5 font-mono text-2xl font-bold tracking-tight text-foreground">
            {typeof item.count === "number" ? item.count : 0}
            {item.unit && <span className="text-xs font-normal text-muted-foreground">{item.unit}</span>}
            {item.trend && !isEmpty && (
              <span
                className={cn(
                  "ml-auto inline-flex items-center gap-0.5 text-xs font-medium px-1.5 py-0.5 rounded",
                  isUp ? "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40" : "text-rose-600 bg-rose-50 dark:bg-rose-950/40"
                )}
              >
                {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {item.trend.value}
              </span>
            )}
          </div>
          <h4 className="text-sm font-semibold text-foreground mt-1 group-hover:text-primary transition-colors">
            {item.title}
          </h4>
        </div>

        <div className="mt-3 pt-2.5 border-t border-border/60 text-xs text-muted-foreground truncate">
          {isEmpty ? (
            <div className="flex items-center justify-between">
              <span>{item.emptyHint || "暂无数据，点击快速新建"}</span>
              <button
                type="button"
                className="text-primary font-medium hover:underline"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddClick?.(item, e);
                }}
              >
                去创建
              </button>
            </div>
          ) : (
            item.subText
          )}
        </div>
      </CardContent>
    </Card>
  );
}
```
