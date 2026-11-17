import { Receipt, AlertCircle, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export interface InvoiceSummaryBannerProps {
  /**
   * 待开票总金额 (数字或已格式化字符串)
   */
  amount?: number | string;
  /**
   * 货币符号，默认 "¥"
   */
  currency?: string;
  /**
   * 货币单位后缀，默认 "元"
   */
  currencyUnit?: string;
  /**
   * 可开票订单/账单总笔数
   */
  totalCount?: number;
  /**
   * 当前表格中用户已选中的笔数 (如不传则默认代表对全部待开票金额操作)
   */
  selectedCount?: number;
  /**
   * 当前用户已选中的开票金额
   */
  selectedAmount?: number | string;
  /**
   * 主动作按钮文案，默认 "申请开票"
   */
  primaryActionText?: string;
  /**
   * 主动作点击回调
   */
  onPrimaryAction?: () => void;
  /**
   * 次要动作按钮文案 (如 "开票历史" 或 "取消全选")
   */
  secondaryActionText?: string;
  /**
   * 次要动作点击回调
   */
  onSecondaryAction?: () => void;
  /**
   * 主按钮提交加载态
   */
  isSubmitting?: boolean;
  /**
   * 整体区块数据初次加载骨架态
   */
  isLoading?: boolean;
  /**
   * 强制禁用主按钮
   */
  disabled?: boolean;
  /**
   * 附加自定义说明
   */
  tipText?: string;
  className?: string;
}

/**
 * 清洗并解析货币数值 (支持数字、带货币符号字符串、千分位逗号等)
 */
export function parseCurrencyNumber(val: number | string | undefined | null): number {
  if (val === undefined || val === null) return 0;
  if (typeof val === "number") return isNaN(val) ? 0 : val;
  // 移除开头的货币符号 (¥, $, ￥, €等)、千分位逗号以及多余空白
  const cleanStr = String(val).replace(/^[¥$￥€\s]+/, "").replace(/,/g, "").trim();
  const num = parseFloat(cleanStr);
  return isNaN(num) ? 0 : num;
}

/**
 * 格式化千分位货币数值 (严格保留两位小数)
 */
export function formatCurrencyValue(val: number | string | undefined | null): string {
  const num = parseCurrencyNumber(val);
  return num.toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * 高 70px 骨架屏加载态
 */
export function InvoiceSummaryBannerSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "h-[70px] w-full rounded-lg border border-border bg-slate-50 dark:bg-slate-900/50 px-6 flex items-center justify-between shadow-sm",
        className
      )}
    >
      <div className="flex items-center gap-4">
        <Skeleton className="w-10 h-10 rounded-lg" />
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-6 w-44" />
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-24 rounded-md" />
        <Skeleton className="h-9 w-28 rounded-md" />
      </div>
    </div>
  );
}

/**
 * 待开票汇总通栏横梁区块 (Invoice Summary Banner)
 * 基于生产设计稿 Node 1:44758 / 1:44368
 * 严格 70px 高度、浅灰底边线横梁 (bg-slate-50)、等宽大数字展示「待开票金额：X 元」、承载单页唯一 Primary 按钮「申请开票」
 */
export function InvoiceSummaryBanner({
  amount = 0,
  currency = "¥",
  currencyUnit = "元",
  totalCount,
  selectedCount,
  selectedAmount,
  primaryActionText = "申请开票",
  onPrimaryAction,
  secondaryActionText,
  onSecondaryAction,
  isSubmitting = false,
  isLoading = false,
  disabled = false,
  tipText = "支持增值税电子普通发票与专用发票，开票后 1-3 个工作日内寄送/发送至邮箱",
  className,
}: InvoiceSummaryBannerProps) {
  if (isLoading) {
    return <InvoiceSummaryBannerSkeleton className={className} />;
  }

  // 计算当前有效金额
  const hasSelection = typeof selectedCount === "number" && selectedCount > 0;
  const displayAmount = hasSelection && selectedAmount !== undefined
    ? selectedAmount
    : amount;

  const numVal = parseCurrencyNumber(displayAmount);
  const isZero = numVal <= 0;
  const isPrimaryDisabled = disabled || isZero;

  return (
    <div
      className={cn(
        "min-h-[70px] h-auto sm:h-[70px] w-full rounded-lg border border-slate-200/90 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-5 sm:px-6 py-3 sm:py-0",
        "flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm select-none transition-colors",
        className
      )}
    >
      {/* 左侧：发票图符 + 待开票金额 + 笔数徽标 */}
      <div className="flex items-center gap-3.5 sm:gap-4 flex-wrap sm:flex-nowrap">
        <div className="w-10 h-10 rounded-lg bg-blue-100/70 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-200/60 dark:border-blue-900/40">
          <Receipt className="w-5 h-5" />
        </div>

        <div className="flex items-baseline gap-2 flex-wrap sm:flex-nowrap">
          <span className="text-sm font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
            {hasSelection ? "已选开票金额：" : "待开票金额："}
          </span>

          {/* 等宽大数字展示 */}
          <div className="flex items-baseline gap-1">
            {currency && (
              <span className="font-mono text-base font-semibold text-foreground">
                {currency}
              </span>
            )}
            <span className="font-mono text-2xl sm:text-[26px] font-bold tracking-tight text-foreground">
              {formatCurrencyValue(displayAmount)}
            </span>
            {currencyUnit && (
              <span className="text-xs text-muted-foreground ml-0.5">{currencyUnit}</span>
            )}
          </div>

          {/* 关联笔数角标 */}
          <div className="flex items-center gap-1.5 ml-1">
            {hasSelection ? (
              <Badge variant="default" size="sm" className="bg-primary/90 text-primary-foreground font-mono">
                已选 {selectedCount} 笔
              </Badge>
            ) : totalCount !== undefined ? (
              <Badge variant="secondary" size="sm" className="font-mono">
                共 {totalCount} 笔可开票
              </Badge>
            ) : null}

            {/* 说明提示 */}
            {tipText && (
              <TooltipProvider delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className="text-muted-foreground hover:text-foreground inline-flex items-center p-0.5"
                      aria-label="发票说明"
                    >
                      <AlertCircle className="w-3.5 h-3.5" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-xs text-xs">
                    {tipText}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>
        </div>
      </div>

      {/* 右侧：承载单页唯一实心 Primary 按钮或双动作 */}
      <div className="flex items-center gap-3 w-full sm:w-auto justify-end shrink-0">
        {/* 次要动作 (如取消全选、开票历史) */}
        {secondaryActionText && (
          <Button
            variant="outline"
            size="default"
            onClick={onSecondaryAction}
            className="h-9 px-3.5 text-xs sm:text-sm font-medium"
          >
            {secondaryActionText}
          </Button>
        )}

        {/* 核心主动作 (单页唯一 Primary 实心按钮) */}
        <Button
          variant="default"
          size="default"
          isLoading={isSubmitting}
          disabled={isPrimaryDisabled}
          onClick={onPrimaryAction}
          className="h-9 px-5 text-sm font-medium shadow-sm transition-all whitespace-nowrap"
        >
          <FileText className="w-4 h-4 mr-1.5" />
          {primaryActionText}
        </Button>
      </div>
    </div>
  );
}
