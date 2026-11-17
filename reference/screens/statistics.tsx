import { useState } from "react";
import { NavShell } from "@/blocks/nav-shell";
import { PageHeader } from "@/blocks/page-header";
import { FloatingActionButtons } from "@/blocks/floating-action-buttons";
import { EmptyStateCard } from "@/blocks/empty-state-card";
import {
  StatsMetricCard,
  StatsMetricCardSkeleton,
} from "@/blocks/stats-metric-card";
import {
  UsageTrendChart,
  TrendDataPoint,
  ModelDistributionItem,
  TrendMetricType,
  TrendGranularity,
} from "@/blocks/usage-trend-chart";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Download,
  RefreshCw,
  Calendar,
  Search,
  BarChart2,
  Coins,
  Activity,
  CreditCard,
  Clock,
  Layers,
  Check,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * 多时间维度时序趋势 Mock 数据字典
 */
interface TimeRangeDataConfig {
  label: string;
  dateRange: string;
  stats: {
    tokens: { value: string; trend: string; isUp: boolean; comp: string };
    requests: { value: string; trend: string; isUp: boolean; comp: string };
    cost: { value: string; trend: string; isUp: boolean; comp: string };
    latency: { value: string; trend: string; isUp: boolean; comp: string };
  };
  dailySeries: TrendDataPoint[];
  hourlySeries: TrendDataPoint[];
  distributions: ModelDistributionItem[];
}

const TIME_RANGE_DATA: Record<string, TimeRangeDataConfig> = {
  today: {
    label: "今日",
    dateRange: "2026-11-12 ~ 2026-11-12",
    stats: {
      tokens: { value: "24,900,000", trend: "+8.2%", isUp: true, comp: "较昨日同时段" },
      requests: { value: "52,400 次", trend: "+6.5%", isUp: true, comp: "服务可用性 99.92%" },
      cost: { value: "¥ 200.80", trend: "+4.1%", isUp: true, comp: "实时计费扣减" },
      latency: { value: "462 ms", trend: "-5.4%", isUp: false, comp: "平均吞吐 81.4 tok/s" },
    },
    dailySeries: [
      {
        date: "11-12",
        fullDate: "2026-11-12 (今日)",
        promptTokens: 18800000,
        completionTokens: 6100000,
        totalTokens: 24900000,
        requests: 52400,
        cost: 200.8,
      },
    ],
    hourlySeries: [
      { date: "02:00", fullDate: "今日 00:00~04:00", promptTokens: 1800000, completionTokens: 520000, totalTokens: 2320000, requests: 4600, cost: 18.2 },
      { date: "06:00", fullDate: "今日 04:00~08:00", promptTokens: 2200000, completionTokens: 680000, totalTokens: 2880000, requests: 5800, cost: 23.5 },
      { date: "10:00", fullDate: "今日 08:00~12:00", promptTokens: 4900000, completionTokens: 1580000, totalTokens: 6480000, requests: 14200, cost: 52.4 },
      { date: "14:00", fullDate: "今日 12:00~16:00", promptTokens: 5400000, completionTokens: 1820000, totalTokens: 7220000, requests: 15600, cost: 58.1 },
      { date: "18:00", fullDate: "今日 16:00~20:00", promptTokens: 3200000, completionTokens: 1040000, totalTokens: 4240000, requests: 8900, cost: 34.6 },
      { date: "22:00", fullDate: "今日 20:00~24:00 (预测)", promptTokens: 1300000, completionTokens: 460000, totalTokens: 1760000, requests: 3300, cost: 14.0 },
    ],
    distributions: [
      { modelName: "DeepSeek-V3", tokens: 13500000, percentage: 54.2, colorClass: "bg-blue-600 dark:bg-blue-500" },
      { modelName: "Claude 3.5 Sonnet", tokens: 6680000, percentage: 26.8, colorClass: "bg-purple-600 dark:bg-purple-500" },
      { modelName: "Qwen 2.5 72B", tokens: 3080000, percentage: 12.4, colorClass: "bg-emerald-600 dark:bg-emerald-500" },
      { modelName: "GLM-4-Plus", tokens: 1640000, percentage: 6.6, colorClass: "bg-amber-500 dark:bg-amber-400" },
    ],
  },
  "7d": {
    label: "近 7 天",
    dateRange: "2026-11-06 ~ 2026-11-12",
    stats: {
      tokens: { value: "186,420,530", trend: "+18.4%", isUp: true, comp: "较上周期" },
      requests: { value: "452,180 次", trend: "+12.6%", isUp: true, comp: "服务可用性 99.85%" },
      cost: { value: "¥ 1,428.60", trend: "+9.2%", isUp: true, comp: "日均 ¥204.08" },
      latency: { value: "485 ms", trend: "-14.5%", isUp: false, comp: "平均吞吐 78.2 tok/s" },
    },
    dailySeries: [
      { date: "11-06", fullDate: "2026-11-06 (周五)", promptTokens: 14200000, completionTokens: 4100000, totalTokens: 18300000, requests: 38200, cost: 142.5 },
      { date: "11-07", fullDate: "2026-11-07 (周六)", promptTokens: 12500000, completionTokens: 3800000, totalTokens: 16300000, requests: 31000, cost: 124.0 },
      { date: "11-08", fullDate: "2026-11-08 (周日)", promptTokens: 16800000, completionTokens: 5200000, totalTokens: 22000000, requests: 45600, cost: 188.2 },
      { date: "11-09", fullDate: "2026-11-09 (周一)", promptTokens: 24500000, completionTokens: 7800000, totalTokens: 32300000, requests: 68900, cost: 268.4 },
      { date: "11-10", fullDate: "2026-11-10 (周二)", promptTokens: 28900000, completionTokens: 9100000, totalTokens: 38000000, requests: 84200, cost: 315.6 },
      { date: "11-11", fullDate: "2026-11-11 (周三)", promptTokens: 26400000, completionTokens: 8200000, totalTokens: 34600000, requests: 76500, cost: 289.0 },
      { date: "11-12", fullDate: "2026-11-12 (今日)", promptTokens: 18800000, completionTokens: 6100000, totalTokens: 24900000, requests: 52400, cost: 200.8 },
    ],
    hourlySeries: [
      { date: "02:00", fullDate: "今日 00:00~04:00", promptTokens: 1800000, completionTokens: 520000, totalTokens: 2320000, requests: 4600, cost: 18.2 },
      { date: "06:00", fullDate: "今日 04:00~08:00", promptTokens: 2200000, completionTokens: 680000, totalTokens: 2880000, requests: 5800, cost: 23.5 },
      { date: "10:00", fullDate: "今日 08:00~12:00", promptTokens: 4900000, completionTokens: 1580000, totalTokens: 6480000, requests: 14200, cost: 52.4 },
      { date: "14:00", fullDate: "今日 12:00~16:00", promptTokens: 5400000, completionTokens: 1820000, totalTokens: 7220000, requests: 15600, cost: 58.1 },
      { date: "18:00", fullDate: "今日 16:00~20:00", promptTokens: 3200000, completionTokens: 1040000, totalTokens: 4240000, requests: 8900, cost: 34.6 },
      { date: "22:00", fullDate: "今日 20:00~24:00", promptTokens: 1300000, completionTokens: 460000, totalTokens: 1760000, requests: 3300, cost: 14.0 },
    ],
    distributions: [
      { modelName: "DeepSeek-V3", tokens: 101000000, percentage: 54.2, colorClass: "bg-blue-600 dark:bg-blue-500" },
      { modelName: "Claude 3.5 Sonnet", tokens: 50000000, percentage: 26.8, colorClass: "bg-purple-600 dark:bg-purple-500" },
      { modelName: "Qwen 2.5 72B", tokens: 23100000, percentage: 12.4, colorClass: "bg-emerald-600 dark:bg-emerald-500" },
      { modelName: "GLM-4-Plus", tokens: 12300000, percentage: 6.6, colorClass: "bg-amber-500 dark:bg-amber-400" },
    ],
  },
  "30d": {
    label: "近 30 天",
    dateRange: "2026-10-14 ~ 2026-11-12",
    stats: {
      tokens: { value: "786,230,000", trend: "+24.8%", isUp: true, comp: "较上月同期" },
      requests: { value: "1,842,500 次", trend: "+19.1%", isUp: true, comp: "服务可用性 99.89%" },
      cost: { value: "¥ 5,984.50", trend: "+15.3%", isUp: true, comp: "日均 ¥199.48" },
      latency: { value: "498 ms", trend: "-8.7%", isUp: false, comp: "平均吞吐 76.5 tok/s" },
    },
    dailySeries: [
      { date: "10-14", fullDate: "2026-10-14", promptTokens: 18200000, completionTokens: 5300000, totalTokens: 23500000, requests: 49000, cost: 185.0 },
      { date: "10-18", fullDate: "2026-10-18", promptTokens: 21400000, completionTokens: 6400000, totalTokens: 27800000, requests: 58000, cost: 219.0 },
      { date: "10-22", fullDate: "2026-10-22", promptTokens: 24800000, completionTokens: 7600000, totalTokens: 32400000, requests: 71000, cost: 254.0 },
      { date: "10-26", fullDate: "2026-10-26", promptTokens: 23100000, completionTokens: 7100000, totalTokens: 30200000, requests: 66000, cost: 238.0 },
      { date: "10-30", fullDate: "2026-10-30", promptTokens: 27500000, completionTokens: 8400000, totalTokens: 35900000, requests: 82000, cost: 285.0 },
      { date: "11-03", fullDate: "2026-11-03", promptTokens: 29800000, completionTokens: 9200000, totalTokens: 39000000, requests: 89000, cost: 312.0 },
      { date: "11-07", fullDate: "2026-11-07", promptTokens: 12500000, completionTokens: 3800000, totalTokens: 16300000, requests: 31000, cost: 124.0 },
      { date: "11-12", fullDate: "2026-11-12", promptTokens: 18800000, completionTokens: 6100000, totalTokens: 24900000, requests: 52400, cost: 200.8 },
    ],
    hourlySeries: [
      { date: "04:00", fullDate: "凌晨时段均值", promptTokens: 2800000, completionTokens: 820000, totalTokens: 3620000, requests: 7200, cost: 28.5 },
      { date: "10:00", fullDate: "早高峰均值", promptTokens: 7100000, completionTokens: 2150000, totalTokens: 9250000, requests: 19800, cost: 72.0 },
      { date: "16:00", fullDate: "午高峰均值", promptTokens: 8200000, completionTokens: 2560000, totalTokens: 10760000, requests: 23400, cost: 84.5 },
      { date: "22:00", fullDate: "晚间均值", promptTokens: 4100000, completionTokens: 1280000, totalTokens: 5380000, requests: 10200, cost: 41.0 },
    ],
    distributions: [
      { modelName: "DeepSeek-V3", tokens: 440200000, percentage: 56.0, colorClass: "bg-blue-600 dark:bg-blue-500" },
      { modelName: "Claude 3.5 Sonnet", tokens: 196500000, percentage: 25.0, colorClass: "bg-purple-600 dark:bg-purple-500" },
      { modelName: "Qwen 2.5 72B", tokens: 94300000, percentage: 12.0, colorClass: "bg-emerald-600 dark:bg-emerald-500" },
      { modelName: "GLM-4-Plus", tokens: 55230000, percentage: 7.0, colorClass: "bg-amber-500 dark:bg-amber-400" },
    ],
  },
  month: {
    label: "本月",
    dateRange: "2026-11-01 ~ 2026-11-12",
    stats: {
      tokens: { value: "312,850,000", trend: "+16.2%", isUp: true, comp: "较上月同期" },
      requests: { value: "760,500 次", trend: "+11.8%", isUp: true, comp: "服务可用性 99.87%" },
      cost: { value: "¥ 2,410.20", trend: "+7.8%", isUp: true, comp: "日均 ¥200.85" },
      latency: { value: "479 ms", trend: "-11.2%", isUp: false, comp: "平均吞吐 79.8 tok/s" },
    },
    dailySeries: [
      { date: "11-01", fullDate: "2026-11-01", promptTokens: 19200000, completionTokens: 5800000, totalTokens: 25000000, requests: 54000, cost: 195.0 },
      { date: "11-03", fullDate: "2026-11-03", promptTokens: 22400000, completionTokens: 6900000, totalTokens: 29300000, requests: 62000, cost: 231.0 },
      { date: "11-05", fullDate: "2026-11-05", promptTokens: 25100000, completionTokens: 7800000, totalTokens: 32900000, requests: 71000, cost: 258.0 },
      { date: "11-07", fullDate: "2026-11-07", promptTokens: 12500000, completionTokens: 3800000, totalTokens: 16300000, requests: 31000, cost: 124.0 },
      { date: "11-09", fullDate: "2026-11-09", promptTokens: 24500000, completionTokens: 7800000, totalTokens: 32300000, requests: 68900, cost: 268.4 },
      { date: "11-12", fullDate: "2026-11-12", promptTokens: 18800000, completionTokens: 6100000, totalTokens: 24900000, requests: 52400, cost: 200.8 },
    ],
    hourlySeries: [
      { date: "02:00", fullDate: "今日 00:00~04:00", promptTokens: 1800000, completionTokens: 520000, totalTokens: 2320000, requests: 4600, cost: 18.2 },
      { date: "08:00", fullDate: "今日 04:00~10:00", promptTokens: 4200000, completionTokens: 1320000, totalTokens: 5520000, requests: 12100, cost: 43.8 },
      { date: "14:00", fullDate: "今日 10:00~16:00", promptTokens: 6800000, completionTokens: 2240000, totalTokens: 9040000, requests: 19400, cost: 71.5 },
      { date: "20:00", fullDate: "今日 16:00~22:00", promptTokens: 5100000, completionTokens: 1680000, totalTokens: 6780000, requests: 14800, cost: 53.6 },
    ],
    distributions: [
      { modelName: "DeepSeek-V3", tokens: 168900000, percentage: 54.0, colorClass: "bg-blue-600 dark:bg-blue-500" },
      { modelName: "Claude 3.5 Sonnet", tokens: 84400000, percentage: 27.0, colorClass: "bg-purple-600 dark:bg-purple-500" },
      { modelName: "Qwen 2.5 72B", tokens: 37500000, percentage: 12.0, colorClass: "bg-emerald-600 dark:bg-emerald-500" },
      { modelName: "GLM-4-Plus", tokens: 22050000, percentage: 7.0, colorClass: "bg-amber-500 dark:bg-amber-400" },
    ],
  },
};

/**
 * 调用计量明细流水数据
 */
interface MeteringDetailItem {
  id: string;
  time: string;
  model: string;
  modelBadgeColor?: string;
  keyName: string;
  callerDept: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  requests: number;
  cost: number;
  statusCode: number;
}

const MOCK_METERING_DETAILS: MeteringDetailItem[] = [
  {
    id: "MET-09121",
    time: "2026-11-12 16:45",
    model: "DeepSeek-V3",
    modelBadgeColor: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
    keyName: "prod-backend-key",
    callerDept: "(公有云/网关)",
    promptTokens: 14200,
    completionTokens: 2450,
    totalTokens: 16650,
    requests: 182,
    cost: 0.0832,
    statusCode: 200,
  },
  {
    id: "MET-09120",
    time: "2026-11-12 16:30",
    model: "Claude 3.5 Sonnet",
    modelBadgeColor: "bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300",
    keyName: "analytics-worker",
    callerDept: "(数据平台/分析组)",
    promptTokens: 68400,
    completionTokens: 15200,
    totalTokens: 83600,
    requests: 48,
    cost: 2.145,
    statusCode: 200,
  },
  {
    id: "MET-09119",
    time: "2026-11-12 16:15",
    model: "Qwen 2.5 72B",
    modelBadgeColor: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
    keyName: "prod-backend-key",
    callerDept: "(社区智能客服)",
    promptTokens: 32100,
    completionTokens: 6800,
    totalTokens: 38900,
    requests: 260,
    cost: 0.3112,
    statusCode: 200,
  },
  {
    id: "MET-09118",
    time: "2026-11-12 15:50",
    model: "DeepSeek-V3",
    modelBadgeColor: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
    keyName: "analytics-worker",
    callerDept: "(数据平台/爬虫清洗)",
    promptTokens: 125000,
    completionTokens: 8900,
    totalTokens: 133900,
    requests: 312,
    cost: 0.6695,
    statusCode: 200,
  },
  {
    id: "MET-09117",
    time: "2026-11-12 15:20",
    model: "GLM-4-Plus",
    modelBadgeColor: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
    keyName: "dev-debug-key",
    callerDept: "(OSC/架构部)",
    promptTokens: 8400,
    completionTokens: 1200,
    totalTokens: 9600,
    requests: 15,
    cost: 0.048,
    statusCode: 200,
  },
];

export function StatisticsPage() {
  // 筛选与控制状态
  const [timeRange, setTimeRange] = useState<string>("7d");
  const [customRangeText, setCustomRangeText] = useState<string | null>(null);
  const [popoverOpen, setPopoverOpen] = useState<boolean>(false);
  const [customStart, setCustomStart] = useState<string>("2026-11-06");
  const [customEnd, setCustomEnd] = useState<string>("2026-11-12");

  const [selectedModel, setSelectedModel] = useState<string>("all");
  const [selectedKey, setSelectedKey] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // 图表状态
  const [chartMetric, setChartMetric] = useState<TrendMetricType>("tokens");
  const [chartGranularity, setChartGranularity] = useState<TrendGranularity>("daily");

  // 交互反馈与状态
  const [isEmptyState, setIsEmptyState] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportSuccess, setExportSuccess] = useState<boolean>(false);
  const [copiedTraceId, setCopiedTraceId] = useState<string | null>(null);

  // 动态数据源
  const currentConfig = TIME_RANGE_DATA[timeRange] || TIME_RANGE_DATA["7d"];
  const activeDateDisplay = customRangeText || currentConfig.dateRange;
  const currentChartData =
    chartGranularity === "hourly"
      ? currentConfig.hourlySeries
      : currentConfig.dailySeries;

  // 模拟刷新操作 (严格遵守 AGENTS.md 1.8 秒自动复位铁律)
  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
    }, 1800);
  };

  // 报表导出操作 (1.8 秒优雅复位状态)
  const handleExport = () => {
    if (isExporting) return;
    setIsExporting(true);
    setTimeout(() => {
      setIsExporting(false);
      setExportSuccess(true);
      setTimeout(() => {
        setExportSuccess(false);
      }, 1800);
    }, 1200);
  };

  // Trace 复制操作 (1.8 秒自动复位)
  const handleCopyTrace = (id: string) => {
    navigator.clipboard?.writeText(id);
    setCopiedTraceId(id);
    setTimeout(() => {
      setCopiedTraceId(null);
    }, 1800);
  };

  // 自定义区间应用
  const handleApplyCustomRange = () => {
    if (customStart && customEnd) {
      setCustomRangeText(`${customStart} ~ ${customEnd}`);
      setPopoverOpen(false);
    }
  };

  // 48×48px 彩色图表渐变矢量图标
  const statisticsIcon = (
    <div className="w-12 h-12 rounded-lg bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 flex items-center justify-center shadow-sm shrink-0">
      <BarChart2 className="w-6 h-6 text-white stroke-[2.2]" />
    </div>
  );

  // 过滤后的明细表格数据
  const filteredDetails = MOCK_METERING_DETAILS.filter((item) => {
    if (selectedModel !== "all" && item.model !== selectedModel) return false;
    if (selectedKey !== "all" && item.keyName !== selectedKey) return false;
    if (
      searchQuery &&
      !item.model.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !item.keyName.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !item.callerDept.toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <NavShell activePath="/statistics">
      <div className="flex flex-col min-h-full bg-background">
        {/* 1. 通栏页面标头 (横向 100% 贯穿 Main Area，内部限宽 1440px) */}
        <PageHeader
          title="用量统计与分析"
          description="实时监控组织全域大模型 Token 吞吐、API 调用频次与扣费走势，支持按模型与凭据精细化对账"
          customIcon={statisticsIcon}
          maxWidthClass="max-w-[1440px]"
          action={
            <div className="flex items-center gap-3">
              {/* 调试辅助切换器 (模拟空状态与骨架屏) */}
              <div className="hidden lg:flex items-center gap-1.5 border border-border rounded-md p-0.5 bg-muted/40">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsEmptyState(!isEmptyState)}
                  className="h-7 text-xs text-muted-foreground px-2"
                >
                  {isEmptyState ? "恢复数据" : "模拟空状态"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsLoading(!isLoading)}
                  className="h-7 text-xs text-muted-foreground px-2"
                >
                  {isLoading ? "正常模式" : "模拟加载态"}
                </Button>
              </div>

              {/* 次级刷新按钮 (outline, 1.8s 复位) */}
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="h-9 px-3 text-xs gap-1.5 border-input bg-background hover:bg-accent text-foreground shadow-sm"
              >
                <RefreshCw
                  className={cn("h-3.5 w-3.5 text-muted-foreground", isRefreshing && "animate-spin text-primary")}
                />
                {isRefreshing ? "已同步最新数据" : "刷新数据"}
              </Button>

              {/* 页面唯一实心 Primary 按钮 (严格遵守 AGENTS.md 铁律) */}
              <Button
                variant="default"
                size="default"
                disabled={isExporting}
                className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm h-9 px-4 gap-2 font-medium"
                onClick={handleExport}
              >
                {isExporting ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    正在生成报表...
                  </>
                ) : exportSuccess ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                    已成功导出 CSV
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    导出用量报表
                  </>
                )}
              </Button>
            </div>
          }
        />

        {/* 2. 主内容工作区 */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6">
          {/* A. 多维筛选与时间跨度控制栏 (统一 36px / h-9 齐平) */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg border border-border bg-card shadow-sm">
            {/* 左侧：时间区间快捷组 + DateRangePicker */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground mr-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                时间范围:
              </span>

              {/* 快捷时间切片互斥胶囊 (统一 36px / h-9 容器内 h-7 胶囊) */}
              <div className="inline-flex items-center rounded-md border border-border bg-muted/40 p-0.5">
                {[
                  { label: "今日", value: "today" },
                  { label: "近 7 天", value: "7d" },
                  { label: "近 30 天", value: "30d" },
                  { label: "本月", value: "month" },
                ].map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => {
                      setTimeRange(item.value);
                      setCustomRangeText(null);
                    }}
                    className={cn(
                      "h-7 px-3 text-xs font-medium rounded transition-all whitespace-nowrap",
                      timeRange === item.value && !customRangeText
                        ? "bg-background text-foreground shadow-sm font-semibold"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* 自定义 DateRangePicker 触发器 (动态绑定显示) */}
              <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "h-9 px-3 text-xs border-input bg-background font-mono gap-2 hover:bg-accent text-foreground",
                      customRangeText && "border-primary text-primary"
                    )}
                  >
                    <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                    {activeDateDisplay}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-80 p-4 space-y-3" align="start">
                  <div className="text-xs font-semibold text-foreground pb-2 border-b border-border">
                    自定义统计日期区间
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-muted-foreground block mb-1">起始日期</span>
                      <Input
                        value={customStart}
                        onChange={(e) => setCustomStart(e.target.value)}
                        className="h-8 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <span className="text-muted-foreground block mb-1">截止日期</span>
                      <Input
                        value={customEnd}
                        onChange={(e) => setCustomEnd(e.target.value)}
                        className="h-8 font-mono text-xs"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end pt-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={handleApplyCustomRange}
                    >
                      应用区间
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>
            </div>

            {/* 右侧：模型筛选 + API Key 筛选 + 搜索框 (全部齐平 h-9) */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* 模型下拉 */}
              <Select value={selectedModel} onValueChange={setSelectedModel}>
                <SelectTrigger className="h-9 w-44 text-xs bg-background">
                  <SelectValue placeholder="筛选模型" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部模型 (All Models)</SelectItem>
                  <SelectItem value="DeepSeek-V3">DeepSeek-V3</SelectItem>
                  <SelectItem value="Claude 3.5 Sonnet">Claude 3.5 Sonnet</SelectItem>
                  <SelectItem value="Qwen 2.5 72B">Qwen 2.5 72B</SelectItem>
                  <SelectItem value="GLM-4-Plus">GLM-4-Plus</SelectItem>
                </SelectContent>
              </Select>

              {/* API 凭据下拉 */}
              <Select value={selectedKey} onValueChange={setSelectedKey}>
                <SelectTrigger className="h-9 w-48 text-xs bg-background">
                  <SelectValue placeholder="筛选凭据 Key" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部凭据 (All Keys)</SelectItem>
                  <SelectItem value="prod-backend-key">prod-backend-key (公有云)</SelectItem>
                  <SelectItem value="analytics-worker">analytics-worker (大数据)</SelectItem>
                  <SelectItem value="dev-debug-key">dev-debug-key (架构调试)</SelectItem>
                </SelectContent>
              </Select>

              {/* 即时搜索框 (严禁配 Primary 按钮) */}
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="搜索模型或调用者..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 w-44 pl-8 text-xs bg-background"
                />
              </div>
            </div>
          </div>

          {/* B. 核心指标看板矩阵 (4 列等高网格，动态跟随时间跨度) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {isLoading ? (
              <>
                <StatsMetricCardSkeleton />
                <StatsMetricCardSkeleton />
                <StatsMetricCardSkeleton />
                <StatsMetricCardSkeleton />
              </>
            ) : isEmptyState ? (
              <>
                <StatsMetricCard title="累计消耗 Token" value="0" icon={<Coins className="w-4 h-4" />} comparisonLabel="无数据" />
                <StatsMetricCard title="API 调用总次数" value="0 次" icon={<Activity className="w-4 h-4" />} comparisonLabel="无数据" />
                <StatsMetricCard title="累计消费金额" value="¥ 0.00" icon={<CreditCard className="w-4 h-4" />} comparisonLabel="无数据" />
                <StatsMetricCard title="平均推理响应时延" value="-- ms" icon={<Clock className="w-4 h-4" />} comparisonLabel="无数据" />
              </>
            ) : (
              <>
                {/* 指标卡 1: Token 总量 */}
                <StatsMetricCard
                  title="累计消耗 Token"
                  value={currentConfig.stats.tokens.value}
                  icon={<Coins className="w-4 h-4" />}
                  trend={{
                    value: currentConfig.stats.tokens.trend,
                    direction: currentConfig.stats.tokens.isUp ? "up" : "down",
                    isPositiveGood: true,
                  }}
                  comparisonLabel={currentConfig.stats.tokens.comp}
                />

                {/* 指标卡 2: API 调用量 */}
                <StatsMetricCard
                  title="API 调用总次数"
                  value={currentConfig.stats.requests.value}
                  icon={<Activity className="w-4 h-4" />}
                  trend={{
                    value: currentConfig.stats.requests.trend,
                    direction: currentConfig.stats.requests.isUp ? "up" : "down",
                    isPositiveGood: true,
                  }}
                  comparisonLabel={currentConfig.stats.requests.comp}
                />

                {/* 指标卡 3: 累计扣费 (成本上升为红色警告, isPositiveGood: false) */}
                <StatsMetricCard
                  title="累计消费金额"
                  value={currentConfig.stats.cost.value}
                  icon={<CreditCard className="w-4 h-4" />}
                  trend={{
                    value: currentConfig.stats.cost.trend,
                    direction: currentConfig.stats.cost.isUp ? "up" : "down",
                    isPositiveGood: false,
                  }}
                  comparisonLabel={currentConfig.stats.cost.comp}
                />

                {/* 指标卡 4: 平均时延 (时延下降为正向优化, isPositiveGood: true) */}
                <StatsMetricCard
                  title="平均推理响应时延"
                  value={currentConfig.stats.latency.value}
                  icon={<Clock className="w-4 h-4" />}
                  trend={{
                    value: currentConfig.stats.latency.trend,
                    direction: currentConfig.stats.latency.isUp ? "up" : "down",
                    isPositiveGood: !currentConfig.stats.latency.isUp,
                  }}
                  comparisonLabel={currentConfig.stats.latency.comp}
                />
              </>
            )}
          </div>

          {/* C. 核心用量趋势图表区块 (UsageTrendChart Block，动态联动时间与粒度) */}
          <UsageTrendChart
            title="Token 与调用用量趋势"
            data={isEmptyState ? [] : currentChartData}
            distributions={isEmptyState ? [] : currentConfig.distributions}
            metric={chartMetric}
            onMetricChange={setChartMetric}
            granularity={chartGranularity}
            onGranularityChange={setChartGranularity}
            isLoading={isLoading}
          />

          {/* D. 细分调用计量明细数据表格 (遵守 AGENTS.md 规则 79 开放式形态，严禁外层强加卡片封闭框) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-1">
              <div>
                <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
                  <Layers className="w-4 h-4 text-primary" />
                  调用与计量明细
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  显示选定区间内各模型调用的聚合 Token 吞吐、请求量与计费支出流水
                </p>
              </div>

              <span className="text-xs font-mono text-muted-foreground">
                共 {isEmptyState ? 0 : filteredDetails.length} 条记录
              </span>
            </div>

            {isEmptyState || filteredDetails.length === 0 ? (
              <EmptyStateCard
                title="未检索到任何调用明细"
                description="在选定的时间跨度或筛选条件下，暂无任何模型调用流水。你可以尝试放宽时间范围或重置筛选条件。"
                actionLabel="重置筛选条件"
                onAction={() => {
                  setTimeRange("7d");
                  setCustomRangeText(null);
                  setSelectedModel("all");
                  setSelectedKey("all");
                  setSearchQuery("");
                  setIsEmptyState(false);
                }}
              />
            ) : (
              /* 开放式表格容器：严格遵循规则 79，仅使用 w-full overflow-x-auto 承载滚动，杜绝封闭厚包边与圆角 */
              <div className="w-full overflow-x-auto">
                <Table variant="open">
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40 text-xs">
                      <TableHead className="w-[150px] font-medium whitespace-nowrap">时间</TableHead>
                      <TableHead className="w-[180px] font-medium whitespace-nowrap">模型名称</TableHead>
                      <TableHead className="font-medium whitespace-nowrap">API 凭据 / 来源</TableHead>
                      <TableHead className="text-right font-medium whitespace-nowrap">输入 Tokens</TableHead>
                      <TableHead className="text-right font-medium whitespace-nowrap">输出 Tokens</TableHead>
                      <TableHead className="text-right font-medium whitespace-nowrap">总计 Tokens</TableHead>
                      <TableHead className="text-right font-medium whitespace-nowrap">调用频次</TableHead>
                      <TableHead className="text-right font-medium whitespace-nowrap">计费金额</TableHead>
                      <TableHead className="text-center font-medium whitespace-nowrap">状态</TableHead>
                      <TableHead className="text-right font-medium whitespace-nowrap">操作</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredDetails.map((row) => (
                      <TableRow key={row.id} className="text-xs hover:bg-muted/30">
                        {/* 时间 */}
                        <TableCell className="font-mono text-muted-foreground whitespace-nowrap">
                          {row.time}
                        </TableCell>

                        {/* 模型名称 */}
                        <TableCell className="font-medium text-foreground whitespace-nowrap">
                          <span
                            className={cn(
                              "inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium",
                              row.modelBadgeColor
                            )}
                          >
                            {row.model}
                          </span>
                        </TableCell>

                        {/* 凭据与部门 */}
                        <TableCell className="whitespace-nowrap">
                          <span className="font-mono text-foreground font-medium">{row.keyName}</span>
                          <span className="text-muted-foreground ml-1.5">{row.callerDept}</span>
                        </TableCell>

                        {/* 输入 Tokens (等宽右对齐) */}
                        <TableCell className="text-right font-mono text-muted-foreground whitespace-nowrap">
                          {row.promptTokens.toLocaleString()}
                        </TableCell>

                        {/* 输出 Tokens (等宽右对齐) */}
                        <TableCell className="text-right font-mono text-muted-foreground whitespace-nowrap">
                          {row.completionTokens.toLocaleString()}
                        </TableCell>

                        {/* 总计 Tokens (等宽加粗右对齐) */}
                        <TableCell className="text-right font-mono font-semibold text-foreground whitespace-nowrap">
                          {row.totalTokens.toLocaleString()}
                        </TableCell>

                        {/* 调用频次 (等宽右对齐) */}
                        <TableCell className="text-right font-mono text-foreground whitespace-nowrap">
                          {row.requests.toLocaleString()} 次
                        </TableCell>

                        {/* 计费金额 (等宽粗体右对齐) */}
                        <TableCell className="text-right font-mono font-semibold text-foreground whitespace-nowrap">
                          ¥ {row.cost.toFixed(4)}
                        </TableCell>

                        {/* 状态徽标 (200 成功绿色反色) */}
                        <TableCell className="text-center whitespace-nowrap">
                          <Badge variant="running" size="sm" className="font-mono text-[10px]">
                            {row.statusCode} OK
                          </Badge>
                        </TableCell>

                        {/* 操作链接 */}
                        <TableCell className="text-right whitespace-nowrap space-x-2">
                          <button
                            onClick={() => handleCopyTrace(row.id)}
                            className="text-primary hover:underline font-medium text-xs transition-colors"
                          >
                            {copiedTraceId === row.id ? (
                              <span className="text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-0.5">
                                <Check className="w-3 h-3" /> 已复制
                              </span>
                            ) : (
                              "复制 Trace"
                            )}
                          </button>
                          <a
                            href={`/logs?traceId=${row.id}`}
                            className="text-muted-foreground hover:text-foreground hover:underline text-xs"
                          >
                            日志明细
                          </a>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </main>

        {/* 3. 悬浮辅助操作组 */}
        <FloatingActionButtons />
      </div>
    </NavShell>
  );
}
