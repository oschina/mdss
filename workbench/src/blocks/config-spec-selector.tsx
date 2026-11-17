import { useState, useId } from "react";
import { Cpu, Server, HardDrive, Clock, Zap, Check } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface ConfigSpecItem {
  id: string;
  name: string;
  gpuModel?: string;
  gpuCount?: number;
  vramGb?: number;
  vCpu: number;
  ramGb: number;
  diskGb?: number;
  hourlyPrice: number;
  originalPrice?: number;
  isRecommended?: boolean;
  isSoldOut?: boolean;
  badgeText?: string;
  description?: string;
}

export interface ConfigSpecSelectorProps {
  specs?: ConfigSpecItem[];
  selectedId?: string;
  defaultSelectedId?: string;
  onSelect?: (spec: ConfigSpecItem) => void;
  durationHours?: number;
  onDurationChange?: (hours: number) => void;
  showCalculator?: boolean;
  isLoading?: boolean;
  className?: string;
}

/**
 * 生产原稿典型算力实例规格预设 (Node 17437:45854 / 1:63715)
 */
export const DEFAULT_CONFIG_SPECS: ConfigSpecItem[] = [
  {
    id: "spec-a100-80g",
    name: "GPU 旗舰训练型",
    gpuModel: "NVIDIA A100-SXM4-80GB",
    gpuCount: 1,
    vramGb: 80,
    vCpu: 16,
    ramGb: 128,
    diskGb: 200,
    hourlyPrice: 18.5,
    originalPrice: 22.0,
    isRecommended: true,
    badgeText: "推荐 · 大模型微调",
    description: "适用于 7B~70B 大模型 LoRA/全量参数微调与高并发批处理",
  },
  {
    id: "spec-4090-24g",
    name: "GPU 极速推理型",
    gpuModel: "NVIDIA GeForce RTX 4090",
    gpuCount: 1,
    vramGb: 24,
    vCpu: 8,
    ramGb: 64,
    diskGb: 100,
    hourlyPrice: 3.8,
    badgeText: "高性价比",
    description: "适用于轻量级模型推理、Agent 智能体测试与图像生成",
  },
  {
    id: "spec-h100-80g",
    name: "GPU 超算集群型",
    gpuModel: "NVIDIA H100 SXM5 80GB",
    gpuCount: 1,
    vramGb: 80,
    vCpu: 24,
    ramGb: 192,
    diskGb: 500,
    hourlyPrice: 32.0,
    isSoldOut: true,
    badgeText: "售罄",
    description: "超高 FP8 混合精度浮点算力，当前节点集群排期已满",
  },
  {
    id: "spec-cpu-32c",
    name: "CPU 高通量数据型",
    gpuModel: "Intel Xeon Platinum",
    gpuCount: 0,
    vCpu: 32,
    ramGb: 128,
    diskGb: 300,
    hourlyPrice: 2.2,
    description: "适用于数据清洗、特征工程、向量检索与自动化微调流水线",
  },
];

const PRESET_DURATIONS = [
  { label: "1 小时", hours: 1 },
  { label: "8 小时", hours: 8 },
  { label: "24 小时 (1天)", hours: 24 },
  { label: "7 天", hours: 168 },
  { label: "30 天", hours: 720 },
];

/**
 * 单个规格卡片
 */
export function ConfigSpecCard({
  spec,
  isSelected,
  onSelect,
}: {
  spec: ConfigSpecItem;
  isSelected: boolean;
  onSelect?: (spec: ConfigSpecItem) => void;
}) {
  const isSoldOut = !!spec.isSoldOut;

  return (
    <Card
      onClick={() => {
        if (!isSoldOut) onSelect?.(spec);
      }}
      className={cn(
        "relative p-5 rounded-lg border transition-all duration-200 select-none flex flex-col justify-between",
        // 售罄态
        isSoldOut &&
          "border-dashed border-border/80 bg-slate-50/70 dark:bg-slate-900/30 opacity-60 cursor-not-allowed",
        // 选中态：蓝边高亮
        isSelected &&
          !isSoldOut &&
          "border-2 border-primary bg-blue-50/25 dark:bg-blue-950/20 shadow-sm",
        // 正常未选中 Hover 态
        !isSelected &&
          !isSoldOut &&
          "border-border bg-card hover:border-slate-400 dark:hover:border-slate-600 hover:shadow-sm cursor-pointer"
      )}
    >
      <CardContent className="p-0">
        {/* 头部：规格标题 + 徽标 / 选中指示符 */}
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className={cn("text-base font-semibold truncate", isSelected ? "text-primary" : "text-foreground")}>
                {spec.name}
              </h4>
              {spec.isSoldOut ? (
                <Badge variant="outline" size="sm" className="text-muted-foreground border-dashed">
                  已售罄
                </Badge>
              ) : spec.isRecommended ? (
                <Badge variant="recommended" size="sm">
                  {spec.badgeText || "推荐"}
                </Badge>
              ) : spec.badgeText ? (
                <Badge variant="secondary" size="sm">
                  {spec.badgeText}
                </Badge>
              ) : null}
            </div>

            <p className="text-xs text-muted-foreground truncate" title={spec.gpuModel}>
              {spec.gpuModel || "通用 CPU 算力"}
            </p>
          </div>

          {/* 选中指示圆圈 */}
          {!isSoldOut && (
            <div
              className={cn(
                "w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors border",
                isSelected
                  ? "bg-primary border-primary text-primary-foreground"
                  : "border-slate-300 dark:border-slate-600 bg-background"
              )}
            >
              {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
            </div>
          )}
        </div>

        {/* 核心硬件参数栅格 */}
        <div className="grid grid-cols-2 gap-2 my-4 pt-3 border-t border-border/60 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">
              {spec.gpuCount && spec.gpuCount > 0
                ? `${spec.gpuCount} × ${spec.vramGb || 0}GB 显存`
                : "纯 CPU 无显存"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{spec.vCpu} vCPU · {spec.ramGb} GB</span>
          </div>

          <div className="flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>系统盘 {spec.diskGb || 50} GB</span>
          </div>

          <div className="flex items-center gap-1.5">
            <Server className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{spec.description ? "专属独享实例" : "多租户共享"}</span>
          </div>
        </div>

        {/* 单价与计费方式行 */}
        <div className="pt-3 border-t border-border flex items-baseline justify-between">
          <div className="flex items-baseline gap-1">
            <span className="text-xs text-muted-foreground">¥</span>
            <span className="font-mono text-xl font-bold tracking-tight text-foreground">
              {spec.hourlyPrice?.toFixed(2) ?? "0.00"}
            </span>
            <span className="text-xs text-muted-foreground">/ 小时</span>

            {spec.originalPrice && spec.originalPrice > spec.hourlyPrice && (
              <span className="font-mono text-xs text-muted-foreground line-through ml-1.5">
                ¥{spec.originalPrice.toFixed(2)}
              </span>
            )}
          </div>

          <span className="text-[11px] text-muted-foreground">
            {isSoldOut ? "等待补充算力" : "按秒计费 · 随时停机"}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * 规格选配骨架屏
 */
export function ConfigSpecSelectorSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Card key={idx} className="p-5 rounded-lg border border-border bg-card space-y-4">
            <div className="flex justify-between items-start">
              <div className="space-y-1.5">
                <Skeleton className="h-5 w-28" />
                <Skeleton className="h-3 w-36" />
              </div>
              <Skeleton className="w-5 h-5 rounded-full" />
            </div>
            <div className="grid grid-cols-2 gap-2 pt-3 border-t border-border/60">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-20" />
            </div>
            <div className="pt-3 border-t border-border flex justify-between items-center">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-3 w-16" />
            </div>
          </Card>
        ))}
      </div>
      <Skeleton className="h-16 w-full rounded-lg" />
    </div>
  );
}

/**
 * 算力与模型微调实例规格选配区块 (Config Spec Selector)
 * 基于生产设计稿 Node 17437:45854 / 1:63715
 * 卡片式单选网格、当前选中项蓝边高亮、售罄库存不足禁用态与即时费用换算
 */
export function ConfigSpecSelector({
  specs = DEFAULT_CONFIG_SPECS,
  selectedId: controlledSelectedId,
  defaultSelectedId = "spec-a100-80g",
  onSelect,
  durationHours: controlledHours,
  onDurationChange,
  showCalculator = true,
  isLoading = false,
  className,
}: ConfigSpecSelectorProps) {
  const inputId = useId();

  // 智能决策初次默认选中项：若 preferred 规格存在且未售罄则选之，否则退回第一个未售罄规格
  const getInitialSelectedId = () => {
    const preferred = specs.find((s) => s.id === defaultSelectedId);
    if (preferred && !preferred.isSoldOut) return preferred.id;
    const firstAvailable = specs.find((s) => !s.isSoldOut);
    return firstAvailable ? firstAvailable.id : (specs[0]?.id ?? defaultSelectedId);
  };

  const [internalSelectedId, setInternalSelectedId] = useState<string>(getInitialSelectedId);
  const [internalHours, setInternalHours] = useState(8);
  const [durationInputStr, setDurationInputStr] = useState<string | null>(null);

  const selectedId = controlledSelectedId !== undefined ? controlledSelectedId : internalSelectedId;
  const durationHours = controlledHours !== undefined ? controlledHours : internalHours;

  // 定位当前有效规格
  const currentSpec = specs.find((s) => s.id === selectedId) || specs.find((s) => !s.isSoldOut) || specs[0];

  const handleSelect = (spec: ConfigSpecItem) => {
    if (controlledSelectedId === undefined) {
      setInternalSelectedId(spec.id);
    }
    onSelect?.(spec);
  };

  const handleDurationChange = (hours: number) => {
    const safeHours = isNaN(hours) ? 1 : Math.min(8760, Math.max(1, Math.round(hours)));
    setDurationInputStr(null);
    if (controlledHours === undefined) {
      setInternalHours(safeHours);
    }
    onDurationChange?.(safeHours);
  };

  if (isLoading) {
    return <ConfigSpecSelectorSkeleton />;
  }

  // 计算预估总费用 (严格仅当规格有效且未售罄时计费)
  const effectiveHours = Math.max(1, durationHours);
  const estimatedCost = currentSpec && !currentSpec.isSoldOut && typeof currentSpec.hourlyPrice === "number"
    ? currentSpec.hourlyPrice * effectiveHours
    : 0;

  return (
    <div className={cn("space-y-5 select-none", className)}>
      {/* 卡片式单选规格网格 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {specs.length === 0 ? (
          <div className="col-span-full py-8 text-center text-sm text-muted-foreground border border-dashed rounded-lg bg-card/40">
            暂无可用规格配置
          </div>
        ) : (
          specs.map((spec) => (
            <ConfigSpecCard
              key={spec.id}
              spec={spec}
              isSelected={spec.id === selectedId}
              onSelect={handleSelect}
            />
          ))
        )}
      </div>

      {/* 底部即时费用换算条 (Real-time Cost Calculator) */}
      {showCalculator && (
        <div className="rounded-lg border border-slate-200/90 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          {/* 左侧：时长预设与自定义输入 */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
              <Clock className="w-4 h-4 text-muted-foreground" />
              <span>预估使用时长：</span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {PRESET_DURATIONS.map((preset) => (
                <button
                  key={preset.hours}
                  type="button"
                  onClick={() => handleDurationChange(preset.hours)}
                  className={cn(
                    "text-xs px-2.5 py-1.5 rounded-md border font-medium transition-colors",
                    durationHours === preset.hours
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-border bg-background text-muted-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                  )}
                >
                  {preset.label}
                </button>
              ))}

              {/* 自定义小时输入 */}
              <div className="flex items-center gap-1 ml-1 text-xs">
                <input
                  id={inputId}
                  type="number"
                  min={1}
                  max={8760}
                  value={durationInputStr !== null ? durationInputStr : durationHours}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setDurationInputStr(raw);
                    const val = parseInt(raw, 10);
                    if (!isNaN(val) && val >= 1) {
                      const safeVal = Math.min(8760, val);
                      if (controlledHours === undefined) setInternalHours(safeVal);
                      onDurationChange?.(safeVal);
                    }
                  }}
                  onBlur={() => {
                    if (durationInputStr !== null) {
                      const val = parseInt(durationInputStr, 10);
                      handleDurationChange(isNaN(val) ? 1 : val);
                    }
                  }}
                  aria-label="自定义预估时长小时数"
                  className="w-16 h-8 rounded border border-border bg-background px-2 text-center font-mono text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <span className="text-muted-foreground">小时</span>
              </div>
            </div>
          </div>

          {/* 右侧：即时费用总览大数字 */}
          <div className="flex items-center gap-4 self-end md:self-center">
            <div className="text-right">
              <div className="text-xs text-muted-foreground">
                当前选中：
                <span className="font-medium text-foreground">
                  {!currentSpec
                    ? "暂无可选规格"
                    : currentSpec.isSoldOut
                    ? "当前规格已售罄"
                    : currentSpec.name}
                </span>
                {currentSpec && !currentSpec.isSoldOut && (
                  <span className="font-mono ml-1 text-muted-foreground">
                    (¥{currentSpec.hourlyPrice?.toFixed(2) ?? "0.00"}/h)
                  </span>
                )}
              </div>

              <div className="flex items-baseline justify-end gap-1 mt-0.5">
                <span className="text-xs text-muted-foreground">预估费用：</span>
                <span className="font-mono text-base font-semibold text-primary">¥</span>
                <span className="font-mono text-2xl font-bold tracking-tight text-primary">
                  {estimatedCost.toLocaleString("zh-CN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                <span className="text-xs text-muted-foreground ml-0.5">元</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
