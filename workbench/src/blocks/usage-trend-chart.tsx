import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ProductChart, type EChartsCoreOption } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Layers, Activity, CreditCard, BarChart2 } from "lucide-react";

export interface TrendDataPoint {
  date: string; // e.g. "11-06", "11-07"
  fullDate?: string; // e.g. "2026-11-06"
  promptTokens: number; // 输入 Token
  completionTokens: number; // 输出 Token
  totalTokens: number; // 总计 Token
  requests: number; // 调用请求数
  cost: number; // 消费金额 (元)
}

export type TrendMetricType = "tokens" | "requests" | "cost";
export type TrendGranularity = "hourly" | "daily";

export interface ModelDistributionItem {
  modelName: string;
  tokens: number;
  percentage: number;
  colorClass: string;
}

export interface UsageTrendChartProps {
  title?: string;
  description?: string;
  data: TrendDataPoint[];
  distributions?: ModelDistributionItem[];
  metric?: TrendMetricType;
  onMetricChange?: (metric: TrendMetricType) => void;
  granularity?: TrendGranularity;
  onGranularityChange?: (granularity: TrendGranularity) => void;
  /** 源站图表写死固定色号时可传入沿用；默认空则自动套用产品 Color Tokens (--chart-1..5) */
  fixedPalette?: string[];
  isLoading?: boolean;
  className?: string;
}

function formatNumberCompact(num: number): string {
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toLocaleString();
}

function formatCurrency(num: number): string {
  return `¥ ${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function UsageTrendChart({
  title = "用量与负载趋势",
  description,
  data,
  distributions,
  metric: controlledMetric,
  onMetricChange,
  granularity: controlledGranularity,
  onGranularityChange,
  fixedPalette,
  isLoading = false,
  className,
}: UsageTrendChartProps) {
  const [internalMetric, setInternalMetric] = useState<TrendMetricType>("tokens");
  const [internalGranularity, setInternalGranularity] = useState<TrendGranularity>("daily");

  const activeMetric = controlledMetric ?? internalMetric;
  const activeGranularity = controlledGranularity ?? internalGranularity;

  const handleMetricChange = (m: TrendMetricType) => {
    setInternalMetric(m);
    onMetricChange?.(m);
  };

  const handleGranularityChange = (g: TrendGranularity) => {
    setInternalGranularity(g);
    onGranularityChange?.(g);
  };

  const summary = useMemo(() => {
    let totalTokens = 0;
    let promptTokens = 0;
    let completionTokens = 0;
    let requests = 0;
    let cost = 0;
    let peak = 0;
    for (const d of data) {
      totalTokens += d.totalTokens;
      promptTokens += d.promptTokens;
      completionTokens += d.completionTokens;
      requests += d.requests;
      cost += d.cost;
      const v = activeMetric === "tokens" ? d.totalTokens : activeMetric === "requests" ? d.requests : d.cost;
      if (v > peak) peak = v;
    }
    return { totalTokens, promptTokens, completionTokens, requests, cost, peak };
  }, [data, activeMetric]);

  const option = useMemo<EChartsCoreOption>(() => {
    const dates = data.map((d) => d.date);
    const yAxisFormatter = (val: number) =>
      activeMetric === "tokens"
        ? formatNumberCompact(val)
        : activeMetric === "requests"
          ? val.toLocaleString()
          : `¥${val}`;

    const series: Record<string, unknown>[] =
      activeMetric === "tokens"
        ? [
            {
              name: "总计 Token",
              type: "line",
              smooth: 0.25,
              showSymbol: data.length <= 1,
              symbolSize: 6,
              lineStyle: { width: 2.5 },
              areaStyle: { opacity: 0.16 },
              data: data.map((d) => d.totalTokens),
            },
            {
              name: "输入 Token (Prompt)",
              type: "line",
              smooth: 0.25,
              showSymbol: data.length <= 1,
              symbolSize: 5,
              lineStyle: { width: 2 },
              areaStyle: { opacity: 0.12 },
              data: data.map((d) => d.promptTokens),
            },
          ]
        : activeMetric === "requests"
          ? [
              {
                name: "API 调用次数",
                type: "line",
                smooth: 0.25,
                showSymbol: data.length <= 1,
                symbolSize: 6,
                lineStyle: { width: 2.5 },
                areaStyle: { opacity: 0.16 },
                data: data.map((d) => d.requests),
              },
            ]
          : [
              {
                name: "消费总额 (RMB ¥)",
                type: "line",
                smooth: 0.25,
                showSymbol: data.length <= 1,
                symbolSize: 6,
                lineStyle: { width: 2.5 },
                areaStyle: { opacity: 0.16 },
                data: data.map((d) => d.cost),
              },
            ];

    return {
      grid: { top: 16, right: 16, bottom: 52, left: 56 },
      tooltip: {
        trigger: "axis",
        confine: true,
        axisPointer: { type: "line", lineStyle: { type: "dashed" } },
        valueFormatter: (v: unknown) => {
          const num = Number(v || 0);
          if (activeMetric === "cost") return formatCurrency(num);
          return num.toLocaleString();
        },
      },
      legend: {
        bottom: 0,
        left: 0,
        icon: "roundRect",
        itemWidth: 12,
        itemHeight: 4,
        textStyle: { fontSize: 12 },
      },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: dates,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { fontSize: 11, fontFamily: "var(--font-mono, monospace)" },
      },
      yAxis: {
        type: "value",
        splitNumber: 4,
        splitLine: { lineStyle: { type: "dashed", opacity: 0.25 } },
        axisLabel: {
          fontSize: 11,
          fontFamily: "var(--font-mono, monospace)",
          formatter: yAxisFormatter,
        },
      },
      series,
    };
  }, [data, activeMetric]);

  if (isLoading) {
    return <UsageTrendChartSkeleton className={className} />;
  }

  const defaultDescription =
    description ||
    (activeMetric === "tokens"
      ? `统计区间内共消耗 ${formatNumberCompact(summary.totalTokens)} Tokens（输入 ${formatNumberCompact(summary.promptTokens)} / 输出 ${formatNumberCompact(summary.completionTokens)}）`
      : activeMetric === "requests"
        ? `统计区间内累计发起 ${summary.requests.toLocaleString()} 次 API 调用`
        : `统计区间内产生调用费用 ${formatCurrency(summary.cost)}`);

  return (
    <Card className={cn("p-6 shadow-sm select-none border-border bg-card", className)}>
      {/* 1. 图表头部与维度切换器 */}
      <CardHeader className="p-0 pb-4 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60">
        <div>
          <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-primary" />
            {title}
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground mt-1">
            {defaultDescription}
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* 指标维度切换互斥按钮组 */}
          <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5">
            {(
              [
                { id: "tokens", label: "Token 消耗", Icon: Layers },
                { id: "requests", label: "调用次数", Icon: Activity },
                { id: "cost", label: "费用金额", Icon: CreditCard },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => handleMetricChange(id)}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap",
                  activeMetric === id
                    ? "bg-background text-foreground shadow-sm font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          {/* 粒度切换 (日/小时) */}
          <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5">
            {(
              [
                { id: "daily", label: "按日" },
                { id: "hourly", label: "按小时" },
              ] as const
            ).map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => handleGranularityChange(id)}
                className={cn(
                  "px-2 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap",
                  activeGranularity === id
                    ? "bg-background text-foreground shadow-sm font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0 pt-4">
        {data.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-muted-foreground">
            <BarChart2 className="w-8 h-8 stroke-1 text-muted-foreground/60 mb-2" />
            <p className="text-sm">选定时间区间内暂无数据</p>
          </div>
        ) : (
          <div>
            {/* 2. 基于 ECharts 轻量外壳的统计趋势图 */}
            <ProductChart option={option} height={240} fixedPalette={fixedPalette} />

            {/* 3. 峰值汇总 */}
            <div className="flex justify-end pt-2 text-muted-foreground font-mono text-[11px]">
              峰值:{" "}
              <span className="ml-1 text-foreground font-semibold">
                {activeMetric === "tokens"
                  ? formatNumberCompact(summary.peak)
                  : activeMetric === "requests"
                    ? summary.peak.toLocaleString()
                    : formatCurrency(summary.peak)}
              </span>
            </div>

            {/* 4. Top 模型消耗占比（5% 极简横向比例条，保留纯 HTML/CSS） */}
            {distributions && distributions.length > 0 && (
              <div className="pt-4 mt-3 border-t border-border/60 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">Top 模型用量占比</span>
                  <span className="text-muted-foreground">按 Token 累计消耗排序</span>
                </div>

                <div className="w-full h-2 rounded-full bg-muted overflow-hidden flex">
                  {distributions.map((item, idx) => (
                    <div
                      key={idx}
                      className={cn("h-full transition-all", item.colorClass)}
                      style={{ width: `${item.percentage}%` }}
                      title={`${item.modelName}: ${item.percentage}% (${formatNumberCompact(item.tokens)} Tokens)`}
                    />
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  {distributions.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 truncate">
                        <span className={cn("w-2 h-2 rounded-full shrink-0", item.colorClass)} />
                        <span className="truncate text-muted-foreground">{item.modelName}</span>
                      </div>
                      <span className="font-mono text-foreground font-medium shrink-0 ml-1">
                        {item.percentage}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function UsageTrendChartSkeleton({ className }: { className?: string }) {
  return (
    <Card className={cn("p-6 space-y-4 border-border", className)}>
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div className="space-y-1.5">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-3 w-56" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-8 w-44 rounded-lg" />
          <Skeleton className="h-8 w-24 rounded-lg" />
        </div>
      </div>
      <div className="h-56 sm:h-64 flex items-end gap-3 pt-6 pb-2">
        <Skeleton className="h-full w-full rounded-md" />
      </div>
      <div className="flex justify-between pt-2">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-3 w-20" />
      </div>
    </Card>
  );
}
