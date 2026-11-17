import type { ReactNode, MouseEvent, KeyboardEvent } from "react";
import { Plus, Box, Database, AppWindow, Building2, TrendingUp, TrendingDown, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export type MetricAssetType = "model" | "dataset" | "app" | "org" | "custom";

export interface OverviewMetricItem {
  id: string;
  type?: MetricAssetType;
  title: string;
  count: number;
  unit?: string;
  icon?: ReactNode;
  iconBgColor?: string; // Tailwind background & text classes
  description?: string;
  subText?: string;
  trend?: {
    value: string;
    isUp?: boolean;
  };
  addTooltip?: string;
  emptyHint?: string;
}

export interface OverviewMetricCardProps {
  item: OverviewMetricItem;
  onCardClick?: (item: OverviewMetricItem) => void;
  onAddClick?: (item: OverviewMetricItem, e: MouseEvent) => void;
  className?: string;
}

export interface OverviewMetricGridProps {
  items?: OverviewMetricItem[];
  isLoading?: boolean;
  onItemClick?: (item: OverviewMetricItem) => void;
  onAdd?: (item: OverviewMetricItem, e: MouseEvent) => void;
  className?: string;
}

/**
 * 默认 4 大核心资产预设 (我的模型、我的数据集、我的应用、我的组织)
 * 基于生产原稿 Node 923:11603 / 1:80800
 */
export const DEFAULT_OVERVIEW_METRICS: OverviewMetricItem[] = [
  {
    id: "models",
    type: "model",
    title: "我的模型",
    count: 12,
    unit: "个",
    icon: <Box className="w-6 h-6" />,
    iconBgColor: "bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400 border-blue-200/60 dark:border-blue-900/40",
    description: "已部署与微调的专属模型资产",
    subText: "2 个推理端点运行中",
    addTooltip: "快速创建/接入模型",
    emptyHint: "暂无模型资产，点击立即接入",
  },
  {
    id: "datasets",
    type: "dataset",
    title: "我的数据集",
    count: 36,
    unit: "个",
    icon: <Database className="w-6 h-6" />,
    iconBgColor: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400 border-indigo-200/60 dark:border-indigo-900/40",
    description: "私有训练集与评估测试集",
    subText: "总存储占用 1.8 TB",
    addTooltip: "上传/导入数据集",
    emptyHint: "暂无数据集，点击上传数据",
  },
  {
    id: "apps",
    type: "app",
    title: "我的应用",
    count: 8,
    unit: "个",
    icon: <AppWindow className="w-6 h-6" />,
    iconBgColor: "bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-400 border-violet-200/60 dark:border-violet-900/40",
    description: "基于 Agent 与 RAG 的 AI 智能体应用",
    subText: "近 7 天调用 84.5K 次",
    addTooltip: "新建 AI Agent 应用",
    emptyHint: "暂无构建应用，点击创建智能体",
  },
  {
    id: "orgs",
    type: "org",
    title: "我的组织",
    count: 3,
    unit: "个",
    icon: <Building2 className="w-6 h-6" />,
    iconBgColor: "bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400 border-amber-200/60 dark:border-amber-900/40",
    description: "多租户与协同开发企业空间",
    subText: "含 28 位研发协作成员",
    addTooltip: "创建企业组织空间",
    emptyHint: "暂无关联组织，点击创建空间",
  },
];

/**
 * 单个核心概览资产卡片
 */
export function OverviewMetricCard({
  item,
  onCardClick,
  onAddClick,
  className,
}: OverviewMetricCardProps) {
  const isEmpty = typeof item.count !== "number" || item.count <= 0;
  const isUp = item.trend ? item.trend.isUp !== false : true;

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (onCardClick && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      onCardClick(item);
    }
  };

  return (
    <Card
      role={onCardClick ? "button" : undefined}
      tabIndex={onCardClick ? 0 : undefined}
      onClick={() => onCardClick?.(item)}
      onKeyDown={handleKeyDown}
      className={cn(
        "relative p-5 rounded-lg border border-border bg-card shadow-sm select-none transition-all duration-200",
        "hover:-translate-y-0.5 hover:shadow-md cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        className
      )}
    >
      <CardContent className="p-0">
        {/* 顶部行：48px 正方形图符 + 右上角快捷新建(+) */}
        <div className="flex items-start justify-between">
          <div
            className={cn(
              "w-12 h-12 rounded-lg flex items-center justify-center border shrink-0 transition-transform group-hover:scale-105",
              item.iconBgColor || "bg-muted text-foreground border-border"
            )}
          >
            {item.icon || <Sparkles className="w-6 h-6" />}
          </div>

          {/* 右上角新建快捷按钮 */}
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddClick?.(item, e);
                  }}
                  aria-label={item.addTooltip || `新建${item.title}`}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">
                {item.addTooltip || `新建 ${item.title}`}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        {/* 中间指标计数：加粗等宽大数字 */}
        <div className="mt-4">
          <div className="flex items-baseline gap-1.5">
            <span
              className={cn(
                "text-2xl font-bold font-mono tracking-tight",
                isEmpty ? "text-muted-foreground" : "text-foreground"
              )}
            >
              {typeof item.count === "number" ? item.count : 0}
            </span>
            {item.unit && (
              <span className="text-xs text-muted-foreground font-normal">
                {item.unit}
              </span>
            )}

            {/* 趋势微标 (可选，支持上升与下降语义色) */}
            {item.trend && !isEmpty && (
              <span
                className={cn(
                  "ml-auto inline-flex items-center gap-0.5 text-xs font-medium px-1.5 py-0.5 rounded",
                  isUp
                    ? "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40"
                    : "text-rose-600 bg-rose-50 dark:bg-rose-950/40"
                )}
              >
                {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {item.trend.value}
              </span>
            )}
          </div>

          {/* 资产标题 */}
          <h4 className="text-sm font-semibold text-foreground mt-1 group-hover:text-primary transition-colors">
            {item.title}
          </h4>
        </div>

        {/* 底部辅助信息 / 空态引导 */}
        <div className="mt-3 pt-2.5 border-t border-border/60 text-xs">
          {isEmpty ? (
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="truncate">{item.emptyHint || "暂无数据，点击快速新建"}</span>
              <button
                type="button"
                className="text-primary font-medium shrink-0 hover:underline focus:outline-none"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddClick?.(item, e);
                }}
              >
                去创建
              </button>
            </div>
          ) : (
            <p className="text-muted-foreground truncate" title={item.subText || item.description}>
              {item.subText || item.description}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * 4 联排骨架屏加载态
 */
export function OverviewMetricGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <Card key={idx} className="p-5 rounded-lg border border-border bg-card shadow-sm space-y-4">
          <div className="flex items-start justify-between">
            <Skeleton className="w-12 h-12 rounded-lg" />
            <Skeleton className="w-8 h-8 rounded-md" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-4 w-28" />
          </div>
          <div className="pt-2.5 border-t border-border/60">
            <Skeleton className="h-3 w-36" />
          </div>
        </Card>
      ))}
    </div>
  );
}

/**
 * 工作台总览核心指标卡片群 (Overview Metric Grid)
 * 承载 4 联排核心资产（我的模型、我的数据集、我的应用、我的组织）
 */
export function OverviewMetricGrid({
  items = DEFAULT_OVERVIEW_METRICS,
  isLoading = false,
  onItemClick,
  onAdd,
  className,
}: OverviewMetricGridProps) {
  if (isLoading) {
    return <OverviewMetricGridSkeleton count={items.length || 4} />;
  }

  return (
    <div className={cn("grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4", className)}>
      {items.map((item) => (
        <OverviewMetricCard
          key={item.id}
          item={item}
          onCardClick={onItemClick}
          onAddClick={onAdd}
        />
      ))}
    </div>
  );
}
