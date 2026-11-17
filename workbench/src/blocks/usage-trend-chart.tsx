import { useState, useId } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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
  isLoading?: boolean;
  className?: string;
}

/**
 * 格式化大数值 (带单位 K / M / B)
 */
function formatNumberCompact(num: number): string {
  if (num >= 1_000_000_000) {
    return `${(num / 1_000_000_000).toFixed(1)}B`;
  }
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1)}M`;
  }
  if (num >= 1_000) {
    return `${(num / 1_000).toFixed(1)}K`;
  }
  return num.toLocaleString();
}

/**
 * 格式化金额 (保留两位小数)
 */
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
  isLoading = false,
  className,
}: UsageTrendChartProps) {
  const chartId = useId();
  const [internalMetric, setInternalMetric] = useState<TrendMetricType>("tokens");
  const [internalGranularity, setInternalGranularity] = useState<TrendGranularity>("daily");
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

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

  if (isLoading) {
    return <UsageTrendChartSkeleton className={className} />;
  }

  // 计算最大值与 Y 轴刻度
  const values = data.map((d) => {
    if (activeMetric === "tokens") return d.totalTokens;
    if (activeMetric === "requests") return d.requests;
    return d.cost;
  });

  const maxDataVal = values.length > 0 ? Math.max(...values) : 0;
  const minFloor = activeMetric === "cost" ? 1 : 10;
  const rawMax = maxDataVal > 0 ? maxDataVal : minFloor;
  // 向上取整至美观数字刻度
  const maxVal = Math.ceil(rawMax * 1.15);
  const yTicks = [
    maxVal,
    Math.round(maxVal * 0.75),
    Math.round(maxVal * 0.5),
    Math.round(maxVal * 0.25),
    0,
  ];

  // SVG 视口坐标定义
  const viewBoxWidth = 840;
  const viewBoxHeight = 220;
  const paddingLeft = 60;
  const paddingRight = 30;
  const paddingTop = 20;
  const paddingBottom = 35;

  const plotWidth = viewBoxWidth - paddingLeft - paddingRight;
  const plotHeight = viewBoxHeight - paddingTop - paddingBottom;

  // 坐标计算映射 (平滑支持单点与极值)
  const getX = (idx: number) => {
    if (data.length <= 1) return paddingLeft + plotWidth / 2;
    return paddingLeft + (idx / (data.length - 1)) * plotWidth;
  };

  const getY = (val: number) => {
    const ratio = Math.min(1, Math.max(0, val / maxVal));
    return paddingTop + (1 - ratio) * plotHeight;
  };

  // 生成路径
  const makeLinePath = (getValue: (d: TrendDataPoint) => number) => {
    if (data.length === 0) return "";
    if (data.length === 1) {
      const x = getX(0);
      const y = getY(getValue(data[0]));
      return `M ${(x - 14).toFixed(1)} ${y.toFixed(1)} L ${(x + 14).toFixed(1)} ${y.toFixed(1)}`;
    }
    return data
      .map((d, idx) => {
        const x = getX(idx);
        const y = getY(getValue(d));
        return `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ");
  };

  const makeAreaPath = (getValue: (d: TrendDataPoint) => number) => {
    if (data.length === 0) return "";
    const bottomY = paddingTop + plotHeight;
    if (data.length === 1) {
      const x = getX(0);
      const y = getY(getValue(data[0]));
      return `M ${(x - 14).toFixed(1)} ${y.toFixed(1)} L ${(x + 14).toFixed(1)} ${y.toFixed(1)} L ${(x + 14).toFixed(1)} ${bottomY} L ${(x - 14).toFixed(1)} ${bottomY} Z`;
    }
    const linePath = makeLinePath(getValue);
    const lastX = getX(data.length - 1);
    const firstX = getX(0);
    return `${linePath} L ${lastX.toFixed(1)} ${bottomY} L ${firstX.toFixed(1)} ${bottomY} Z`;
  };

  // 汇总总计
  const totalTokensSum = data.reduce((acc, cur) => acc + cur.totalTokens, 0);
  const promptTokensSum = data.reduce((acc, cur) => acc + cur.promptTokens, 0);
  const completionTokensSum = data.reduce((acc, cur) => acc + cur.completionTokens, 0);
  const totalRequestsSum = data.reduce((acc, cur) => acc + cur.requests, 0);
  const totalCostSum = data.reduce((acc, cur) => acc + cur.cost, 0);

  const defaultDescription =
    description ||
    (activeMetric === "tokens"
      ? `统计区间内共消耗 ${formatNumberCompact(totalTokensSum)} Tokens（输入 ${formatNumberCompact(promptTokensSum)} / 输出 ${formatNumberCompact(completionTokensSum)}）`
      : activeMetric === "requests"
        ? `统计区间内累计发起 ${totalRequestsSum.toLocaleString()} 次 API 调用，服务可用性 99.85%`
        : `统计区间内产生调用费用 ${formatCurrency(totalCostSum)}`);

  const activePoint = hoveredIndex !== null ? data[hoveredIndex] : null;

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

        <div className="flex items-center gap-3 shrink-0">
          {/* 指标维度切换互斥按钮组 */}
          <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5">
            <button
              type="button"
              onClick={() => handleMetricChange("tokens")}
              className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap",
                activeMetric === "tokens"
                  ? "bg-background text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Layers className="w-3.5 h-3.5" />
              Token 消耗
            </button>
            <button
              type="button"
              onClick={() => handleMetricChange("requests")}
              className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap",
                activeMetric === "requests"
                  ? "bg-background text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Activity className="w-3.5 h-3.5" />
              调用次数
            </button>
            <button
              type="button"
              onClick={() => handleMetricChange("cost")}
              className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap",
                activeMetric === "cost"
                  ? "bg-background text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <CreditCard className="w-3.5 h-3.5" />
              费用金额
            </button>
          </div>

          {/* 粒度切换 (日/小时) */}
          <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5">
            <button
              type="button"
              onClick={() => handleGranularityChange("daily")}
              className={cn(
                "px-2 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap",
                activeGranularity === "daily"
                  ? "bg-background text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              按日
            </button>
            <button
              type="button"
              onClick={() => handleGranularityChange("hourly")}
              className={cn(
                "px-2 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap",
                activeGranularity === "hourly"
                  ? "bg-background text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              按小时
            </button>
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
          <div className="relative">
            {/* 2. SVG 图表主体 */}
            <div className="w-full overflow-hidden">
              <svg
                viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
                className="w-full h-56 sm:h-64 overflow-visible text-slate-500"
              >
                <defs>
                  {/* Token 输入渐变 (Blue-600) */}
                  <linearGradient id={`${chartId}-promptGrad`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563eb" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#2563eb" stopOpacity="0.0" />
                  </linearGradient>

                  {/* Token 输出渐变 (Indigo-500) */}
                  <linearGradient id={`${chartId}-compGrad`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.0" />
                  </linearGradient>

                  {/* 请求数渐变 (Emerald-500) */}
                  <linearGradient id={`${chartId}-reqGrad`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.30" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                  </linearGradient>

                  {/* 费用渐变 (Amber-500) */}
                  <linearGradient id={`${chartId}-costGrad`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.30" />
                    <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Y 轴网格辅助线与数值标签 */}
                {yTicks.map((val, idx) => {
                  const y = getY(val);
                  const formattedY =
                    activeMetric === "tokens"
                      ? formatNumberCompact(val)
                      : activeMetric === "requests"
                        ? val.toLocaleString()
                        : `¥${val}`;

                  return (
                    <g key={idx} className="select-none">
                      <line
                        x1={paddingLeft}
                        y1={y}
                        x2={viewBoxWidth - paddingRight}
                        y2={y}
                        stroke="currentColor"
                        strokeDasharray={idx === yTicks.length - 1 ? undefined : "3 3"}
                        className="opacity-15 stroke-border"
                      />
                      <text
                        x={paddingLeft - 10}
                        y={y + 4}
                        textAnchor="end"
                        className="text-[10px] font-mono fill-muted-foreground"
                      >
                        {formattedY}
                      </text>
                    </g>
                  );
                })}

                {/* 数据曲线与填充区域 */}
                {activeMetric === "tokens" && (
                  <>
                    {/* Prompt Tokens 填充与曲线 */}
                    <path
                      d={makeAreaPath((d) => d.promptTokens)}
                      fill={`url(#${chartId}-promptGrad)`}
                    />
                    <path
                      d={makeLinePath((d) => d.promptTokens)}
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* Total Tokens 填充与曲线 */}
                    <path
                      d={makeAreaPath((d) => d.totalTokens)}
                      fill={`url(#${chartId}-compGrad)`}
                    />
                    <path
                      d={makeLinePath((d) => d.totalTokens)}
                      fill="none"
                      stroke="#8b5cf6"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </>
                )}

                {activeMetric === "requests" && (
                  <>
                    <path
                      d={makeAreaPath((d) => d.requests)}
                      fill={`url(#${chartId}-reqGrad)`}
                    />
                    <path
                      d={makeLinePath((d) => d.requests)}
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </>
                )}

                {activeMetric === "cost" && (
                  <>
                    <path
                      d={makeAreaPath((d) => d.cost)}
                      fill={`url(#${chartId}-costGrad)`}
                    />
                    <path
                      d={makeLinePath((d) => d.cost)}
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </>
                )}

                {/* 单点静态指示锚点 (当仅有 1 个数据点时确保视觉清晰可见) */}
                {data.length === 1 && (
                  <g>
                    {activeMetric === "tokens" && (
                      <>
                        <circle
                          cx={getX(0)}
                          cy={getY(data[0].totalTokens)}
                          r="4.5"
                          fill="#8b5cf6"
                          stroke="#ffffff"
                          strokeWidth="2"
                        />
                        <circle
                          cx={getX(0)}
                          cy={getY(data[0].promptTokens)}
                          r="3.5"
                          fill="#2563eb"
                          stroke="#ffffff"
                          strokeWidth="2"
                        />
                      </>
                    )}
                    {activeMetric === "requests" && (
                      <circle
                        cx={getX(0)}
                        cy={getY(data[0].requests)}
                        r="4.5"
                        fill="#10b981"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                    )}
                    {activeMetric === "cost" && (
                      <circle
                        cx={getX(0)}
                        cy={getY(data[0].cost)}
                        r="4.5"
                        fill="#f59e0b"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                    )}
                  </g>
                )}

                {/* X 轴日期刻度 (支持大跨度自适应抽样，避免超窄视口粘连) */}
                {data.map((d, idx) => {
                  const x = getX(idx);
                  const y = paddingTop + plotHeight + 18;
                  const isHovered = hoveredIndex === idx;

                  const step = Math.ceil(data.length / 8);
                  const shouldRender =
                    data.length <= 8 ||
                    idx === 0 ||
                    idx === data.length - 1 ||
                    idx % step === 0 ||
                    isHovered;

                  if (!shouldRender) return null;

                  return (
                    <g key={idx}>
                      <text
                        x={x}
                        y={y}
                        textAnchor="middle"
                        className={cn(
                          "text-[10px] font-mono transition-colors",
                          isHovered
                            ? "fill-primary font-semibold"
                            : "fill-muted-foreground"
                        )}
                      >
                        {d.date}
                      </text>
                    </g>
                  );
                })}

                {/* Hover 交互标尺与光标锚点 */}
                {hoveredIndex !== null && activePoint && (
                  <g>
                    {/* 垂直指示准星 */}
                    <line
                      x1={getX(hoveredIndex)}
                      y1={paddingTop}
                      x2={getX(hoveredIndex)}
                      y2={paddingTop + plotHeight}
                      stroke="#64748b"
                      strokeWidth="1.5"
                      strokeDasharray="4 4"
                      className="opacity-70 dark:opacity-85"
                    />

                    {/* 锚点光斑 */}
                    {activeMetric === "tokens" && (
                      <>
                        <circle
                          cx={getX(hoveredIndex)}
                          cy={getY(activePoint.totalTokens)}
                          r="4"
                          fill="#8b5cf6"
                          stroke="#ffffff"
                          strokeWidth="2"
                        />
                        <circle
                          cx={getX(hoveredIndex)}
                          cy={getY(activePoint.promptTokens)}
                          r="3.5"
                          fill="#2563eb"
                          stroke="#ffffff"
                          strokeWidth="2"
                        />
                      </>
                    )}

                    {activeMetric === "requests" && (
                      <circle
                        cx={getX(hoveredIndex)}
                        cy={getY(activePoint.requests)}
                        r="4"
                        fill="#10b981"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                    )}

                    {activeMetric === "cost" && (
                      <circle
                        cx={getX(hoveredIndex)}
                        cy={getY(activePoint.cost)}
                        r="4"
                        fill="#f59e0b"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                    )}
                  </g>
                )}

                {/* 透明鼠标热区 (用于精准捕获各柱状区间) */}
                {data.map((_, idx) => {
                  const colWidth = plotWidth / Math.max(1, data.length);
                  const x = getX(idx) - colWidth / 2;

                  return (
                    <rect
                      key={idx}
                      x={Math.max(0, x)}
                      y={paddingTop}
                      width={colWidth}
                      height={plotHeight + 25}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIndex(idx)}
                      onMouseLeave={() => setHoveredIndex(null)}
                    />
                  );
                })}
              </svg>
            </div>

            {/* 3. 悬浮 Tooltip 气泡 (自适应左右视口贴边保护，严防移动端截断) */}
            {hoveredIndex !== null && activePoint && (() => {
              const pointPercentX = (getX(hoveredIndex) / viewBoxWidth) * 100;
              let tooltipLeft = `${pointPercentX}%`;
              let tooltipTransform = "translateX(-50%)";
              if (pointPercentX < 24) {
                tooltipLeft = `${Math.max(2, pointPercentX - 2)}%`;
                tooltipTransform = "none";
              } else if (pointPercentX > 76) {
                tooltipLeft = `${Math.min(98, pointPercentX + 2)}%`;
                tooltipTransform = "translateX(-100%)";
              }

              return (
                <div
                  className="absolute z-20 top-2 pointer-events-none transition-all duration-75 shadow-lg rounded-lg border border-border bg-popover/95 backdrop-blur-sm p-3 text-xs min-w-[210px]"
                  style={{
                    left: tooltipLeft,
                    transform: tooltipTransform,
                  }}
                >
                  <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-border font-medium text-foreground">
                    <span>{activePoint.fullDate || activePoint.date}</span>
                    <span className="text-[10px] text-muted-foreground font-mono">
                      {activeGranularity === "hourly" ? "实时按小时" : "按日汇总"}
                    </span>
                  </div>

                  <div className="space-y-1.5 font-mono">
                    {activeMetric === "tokens" && (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-muted-foreground">
                            <span className="w-2 h-2 rounded-full bg-[#8b5cf6]" />
                            总消耗 Tokens:
                          </span>
                          <span className="font-semibold text-foreground">
                            {activePoint.totalTokens.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="flex items-center gap-1.5 text-muted-foreground">
                            <span className="w-2 h-2 rounded-full bg-[#2563eb]" />
                            输入 (Prompt):
                          </span>
                          <span className="text-foreground">
                            {activePoint.promptTokens.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="flex items-center gap-1.5 text-muted-foreground">
                            <span className="w-2 h-2 rounded-full bg-indigo-300 dark:bg-indigo-600" />
                            输出 (Completion):
                          </span>
                          <span className="text-foreground">
                            {activePoint.completionTokens.toLocaleString()}
                          </span>
                        </div>
                      </>
                    )}

                    {activeMetric === "requests" && (
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-muted-foreground">
                          <span className="w-2 h-2 rounded-full bg-[#10b981]" />
                          API 调用量:
                        </span>
                        <span className="font-semibold text-foreground">
                          {activePoint.requests.toLocaleString()} 次
                        </span>
                      </div>
                    )}

                    {activeMetric === "cost" && (
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-muted-foreground">
                          <span className="w-2 h-2 rounded-full bg-[#f59e0b]" />
                          计费扣款:
                        </span>
                        <span className="font-semibold text-foreground">
                          {formatCurrency(activePoint.cost)}
                        </span>
                      </div>
                    )}

                    {/* 附加指标 */}
                    <div className="pt-1.5 mt-1 border-t border-border flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>当日消费:</span>
                      <span>{formatCurrency(activePoint.cost)}</span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* 4. 图例 (Legend) */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 mt-2 border-t border-border/60 text-xs">
              <div className="flex items-center gap-4">
                {activeMetric === "tokens" && (
                  <>
                    <div className="flex items-center gap-1.5">
                      <span className="w-3 h-1.5 rounded-full bg-[#8b5cf6]" />
                      <span className="text-muted-foreground">总计 Token (Total)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-3 h-1.5 rounded-full bg-[#2563eb]" />
                      <span className="text-muted-foreground">输入 Token (Prompt)</span>
                    </div>
                  </>
                )}
                {activeMetric === "requests" && (
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-1.5 rounded-full bg-[#10b981]" />
                    <span className="text-muted-foreground">API 请求次数 (Requests)</span>
                  </div>
                )}
                {activeMetric === "cost" && (
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-1.5 rounded-full bg-[#f59e0b]" />
                    <span className="text-muted-foreground">消费总额 (RMB ¥)</span>
                  </div>
                )}
              </div>

              <div className="text-muted-foreground font-mono text-[11px]">
                峰值:{" "}
                <span className="text-foreground font-semibold">
                  {activeMetric === "tokens"
                    ? formatNumberCompact(maxVal)
                    : activeMetric === "requests"
                      ? maxVal.toLocaleString()
                      : `¥${maxVal}`}
                </span>
              </div>
            </div>

            {/* 5. 模型消耗分布占比进度条 (若提供 distributions) */}
            {distributions && distributions.length > 0 && (
              <div className="pt-4 mt-4 border-t border-border/60 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">Top 模型用量占比</span>
                  <span className="text-muted-foreground">按 Token 累计消耗排序</span>
                </div>

                {/* 多段组合比例条 */}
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

                {/* 模型项图例序列 */}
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
