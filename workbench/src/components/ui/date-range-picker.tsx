import * as React from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";

export interface DateRange {
  from: Date | undefined;
  to?: Date | undefined;
}

export interface DateRangePickerPreset {
  label: string;
  getValue: () => DateRange;
}

export interface DateRangePickerProps {
  value?: DateRange;
  defaultValue?: DateRange;
  onValueChange?: (range: DateRange | undefined) => void;
  presets?: DateRangePickerPreset[];
  placeholder?: string;
  disabled?: boolean;
  clearable?: boolean;
  size?: "default" | "sm" | "lg";
  align?: "start" | "center" | "end";
  className?: string;
  popoverClassName?: string;
}

// 纯原生零外部依赖的日期辅助工具函数
function formatDate(d: Date | undefined): string {
  if (!d) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isSameDay(a: Date | undefined, b: Date | undefined): boolean {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function isBeforeDay(a: Date, b: Date): boolean {
  const d1 = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  const d2 = new Date(b.getFullYear(), b.getMonth(), b.getDate());
  return d1.getTime() < d2.getTime();
}

function isAfterDay(a: Date, b: Date): boolean {
  const d1 = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  const d2 = new Date(b.getFullYear(), b.getMonth(), b.getDate());
  return d1.getTime() > d2.getTime();
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

// 星期几偏移 (以周一为第一天: 0=周一, 6=周日)
function getFirstDayOfWeek(year: number, month: number): number {
  const day = new Date(year, month, 1).getDay();
  return day === 0 ? 6 : day - 1;
}

export const DEFAULT_DATE_PRESETS: DateRangePickerPreset[] = [
  {
    label: "今日",
    getValue: () => {
      const today = new Date();
      return { from: today, to: today };
    },
  },
  {
    label: "近 7 天",
    getValue: () => {
      const today = new Date();
      const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
      return { from, to: today };
    },
  },
  {
    label: "近 30 天",
    getValue: () => {
      const today = new Date();
      const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29);
      return { from, to: today };
    },
  },
  {
    label: "本月",
    getValue: () => {
      const today = new Date();
      const from = new Date(today.getFullYear(), today.getMonth(), 1);
      return { from, to: today };
    },
  },
  {
    label: "上月",
    getValue: () => {
      const today = new Date();
      const from = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const to = new Date(today.getFullYear(), today.getMonth(), 0);
      return { from, to };
    },
  },
];

const WEEK_DAYS = ["一", "二", "三", "四", "五", "六", "日"];

const DateRangePicker = React.forwardRef<HTMLButtonElement, DateRangePickerProps>(
  (
    {
      value: controlledValue,
      defaultValue,
      onValueChange,
      presets = DEFAULT_DATE_PRESETS,
      placeholder = "选择日期范围",
      disabled = false,
      clearable = true,
      size = "default",
      align = "start",
      className,
      popoverClassName,
    },
    ref
  ) => {
    const [open, setOpen] = React.useState(false);
    const [internalRange, setInternalRange] = React.useState<DateRange | undefined>(defaultValue);

    const isControlled = controlledValue !== undefined;
    const currentRange = isControlled ? controlledValue : internalRange;

    // 弹窗内部暂存的选定状态 (直到确认或点击预设)
    const [draftRange, setDraftRange] = React.useState<DateRange | undefined>(currentRange);
    const [hoverDate, setHoverDate] = React.useState<Date | undefined>(undefined);

    // 视图起始月份 (展示双月: viewDate 与 viewDate+1月)
    const initialView = currentRange?.from || new Date();
    const [viewDate, setViewDate] = React.useState<Date>(
      new Date(initialView.getFullYear(), initialView.getMonth(), 1)
    );

    // 当外层受控值变化时同步暂存
    React.useEffect(() => {
      if (open) {
        setDraftRange(currentRange);
        if (currentRange?.from) {
          setViewDate(new Date(currentRange.from.getFullYear(), currentRange.from.getMonth(), 1));
        }
      }
    }, [open, currentRange]);

    const prevMonth = () => {
      setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    };

    const nextMonth = () => {
      setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    };

    const handleDateClick = (clickedDate: Date) => {
      if (!draftRange?.from || (draftRange.from && draftRange.to)) {
        // 第一次点击：设置起始日
        setDraftRange({ from: clickedDate, to: undefined });
      } else {
        // 第二次点击：设置结束日
        if (isBeforeDay(clickedDate, draftRange.from)) {
          setDraftRange({ from: clickedDate, to: draftRange.from });
        } else {
          setDraftRange({ from: draftRange.from, to: clickedDate });
        }
      }
    };

    const handleApply = () => {
      if (!isControlled) {
        setInternalRange(draftRange);
      }
      onValueChange?.(draftRange);
      setOpen(false);
    };

    const handlePresetClick = (preset: DateRangePickerPreset) => {
      const range = preset.getValue();
      setDraftRange(range);
      if (!isControlled) {
        setInternalRange(range);
      }
      onValueChange?.(range);
      if (range.from) {
        setViewDate(new Date(range.from.getFullYear(), range.from.getMonth(), 1));
      }
      setOpen(false);
    };

    const handleClear = (e?: React.MouseEvent) => {
      e?.stopPropagation();
      setDraftRange(undefined);
      if (!isControlled) {
        setInternalRange(undefined);
      }
      onValueChange?.(undefined);
    };

    // 双月数据
    const month1Year = viewDate.getFullYear();
    const month1Month = viewDate.getMonth();
    const month2Date = new Date(month1Year, month1Month + 1, 1);
    const month2Year = month2Date.getFullYear();
    const month2Month = month2Date.getMonth();

    const renderMonthGrid = (year: number, month: number) => {
      const daysCount = getDaysInMonth(year, month);
      const firstDayOffset = getFirstDayOfWeek(year, month);
      const prevMonthDaysCount = getDaysInMonth(year, month - 1);

      const days: { date: Date; isCurrentMonth: boolean }[] = [];

      // 上月尾巴补充
      for (let i = firstDayOffset - 1; i >= 0; i--) {
        days.push({
          date: new Date(year, month - 1, prevMonthDaysCount - i),
          isCurrentMonth: false,
        });
      }

      // 本月所有天
      for (let d = 1; d <= daysCount; d++) {
        days.push({
          date: new Date(year, month, d),
          isCurrentMonth: true,
        });
      }

      // 下月前缀补充整齐 (以 35 或 42 格为准)
      const remaining = (7 - (days.length % 7)) % 7;
      for (let n = 1; n <= remaining; n++) {
        days.push({
          date: new Date(year, month + 1, n),
          isCurrentMonth: false,
        });
      }

      const today = new Date();

      return (
        <div className="w-[250px]">
          <div className="text-center font-medium text-sm py-1.5 text-foreground">
            {year} 年 {month + 1} 月
          </div>
          <div className="grid grid-cols-7 gap-y-1 text-center text-xs text-muted-foreground py-1">
            {WEEK_DAYS.map((wd) => (
              <div key={wd} className="h-7 flex items-center justify-center font-medium">
                {wd}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-1 text-xs">
            {days.map(({ date, isCurrentMonth }, idx) => {
              const isToday = isSameDay(date, today);
              const isStart = draftRange?.from && isSameDay(date, draftRange.from);
              const isEnd = draftRange?.to && isSameDay(date, draftRange.to);
              const isBoth = isStart && isEnd;

              let inRange = false;
              if (draftRange?.from && draftRange?.to) {
                inRange =
                  isAfterDay(date, draftRange.from) &&
                  isBeforeDay(date, draftRange.to);
              } else if (draftRange?.from && !draftRange?.to && hoverDate) {
                const start = draftRange.from;
                if (isBeforeDay(start, hoverDate)) {
                  inRange = isAfterDay(date, start) && isBeforeDay(date, hoverDate);
                }
              }

              return (
                <div
                  key={idx}
                  onMouseEnter={() => {
                    if (draftRange?.from && !draftRange?.to) {
                      setHoverDate(date);
                    }
                  }}
                  className={cn(
                    "h-8 relative flex items-center justify-center transition-colors",
                    inRange && "bg-primary/10 text-primary",
                    isStart && !isBoth && "bg-primary/10 rounded-l-md",
                    isEnd && !isBoth && "bg-primary/10 rounded-r-md"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => handleDateClick(date)}
                    className={cn(
                      "h-7 w-7 rounded-md flex items-center justify-center font-normal transition-all",
                      !isCurrentMonth && "text-muted-foreground/40",
                      isCurrentMonth && "text-foreground hover:bg-accent",
                      isToday && !isStart && !isEnd && "border border-primary font-semibold text-primary",
                      (isStart || isEnd) &&
                        "bg-primary text-primary-foreground font-semibold hover:bg-primary shadow-sm"
                    )}
                  >
                    {date.getDate()}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      );
    };

    const sizeStyles = {
      sm: "h-8 px-2.5 text-xs",
      default: "h-9 px-3 text-sm",
      lg: "h-10 px-3.5 text-sm",
    };

    const displayText = React.useMemo(() => {
      if (!currentRange?.from) return placeholder;
      if (!currentRange.to) return `${formatDate(currentRange.from)} 至 ...`;
      return `${formatDate(currentRange.from)} ~ ${formatDate(currentRange.to)}`;
    }, [currentRange, placeholder]);

    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            ref={ref}
            type="button"
            disabled={disabled}
            className={cn(
              "inline-flex items-center justify-between rounded-md border border-input bg-background font-medium shadow-sm transition-colors",
              "hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              "disabled:cursor-not-allowed disabled:opacity-50",
              sizeStyles[size],
              !currentRange?.from && "text-muted-foreground",
              className
            )}
          >
            <div className="flex items-center gap-2 font-mono truncate">
              <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="truncate">{displayText}</span>
            </div>

            <div className="ml-2 flex items-center gap-1 shrink-0 text-muted-foreground">
              {clearable && currentRange?.from && !disabled && (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={handleClear}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      handleClear(e as any);
                    }
                  }}
                  className="rounded-sm p-0.5 hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                  title="清空区间"
                >
                  <X className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
          </button>
        </PopoverTrigger>

        <PopoverContent
          className={cn("w-auto p-0 shadow-lg border border-border bg-popover", popoverClassName)}
          align={align}
        >
          <div className="flex flex-col md:flex-row">
            {/* 左侧：快捷预设列表 */}
            {presets && presets.length > 0 && (
              <div className="flex md:flex-col gap-1 p-3 border-b md:border-b-0 md:border-r border-border shrink-0 bg-muted/20">
                <span className="text-xs font-semibold text-muted-foreground px-2 py-1 hidden md:block">
                  快捷选择
                </span>
                {presets.map((p, idx) => (
                  <Button
                    key={idx}
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handlePresetClick(p)}
                    className="justify-start text-xs h-7 px-2 font-normal hover:bg-accent"
                  >
                    {p.label}
                  </Button>
                ))}
              </div>
            )}

            {/* 右侧：双月日历区域 */}
            <div className="p-4 space-y-3">
              {/* 月份切换导航 */}
              <div className="flex items-center justify-between pb-1 border-b border-border/60">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  onClick={prevMonth}
                  title="上一月"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-xs font-medium text-muted-foreground">
                  点击选择起始日与截止日
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  onClick={nextMonth}
                  title="下一月"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>

              {/* 双月并排日历 */}
              <div className="flex flex-col sm:flex-row gap-6">
                {renderMonthGrid(month1Year, month1Month)}
                {renderMonthGrid(month2Year, month2Month)}
              </div>

              {/* 底部已选展示与操作栏 */}
              <div className="flex items-center justify-between pt-3 border-t border-border">
                <div className="text-xs text-muted-foreground font-mono">
                  {draftRange?.from ? (
                    <span>
                      已选: <span className="text-foreground font-medium">{formatDate(draftRange.from)}</span>
                      {draftRange.to ? (
                        <> 至 <span className="text-foreground font-medium">{formatDate(draftRange.to)}</span></>
                      ) : (
                        " (请选择截止日)"
                      )}
                    </span>
                  ) : (
                    "未选定任何日期"
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => handleClear()}
                  >
                    重置
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 px-3 text-xs"
                    disabled={!draftRange?.from}
                    onClick={handleApply}
                  >
                    确定
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    );
  }
);
DateRangePicker.displayName = "DateRangePicker";

export { DateRangePicker };
