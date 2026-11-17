# DateRangePicker (日期区间选择器)

shadcn/ui `date-range-picker` 组件。专为发票账单流水查询、用量时序分析与审计日志范围筛选设计，以标准胶囊按钮作为触发器，Popover 弹出双月日历与快捷预设面板。

---

## 何时用 / 何时不用

- **用于**：
  - 发票管理、消费对账、Token 充值流水等金融/用量表格的时间段过滤。
  - 监控仪表盘、调用趋势折线图、QPS 指标的时间窗口切换。
  - 需要一键快速锁定快捷时间跨度（“今日”、“近7天”、“近30天”、“本月”、“上月”）并支持双月日历精细点选的场景。
- **不要用于**：
  - 仅需选择单一天数（如生日、截至日期，改用单日期选择器）。
  - 选择精确到分秒的执行定时任务时间点（改用 DateTimePicker）。
  - 在同一表单横向平铺两个孤立的 DatePicker 拼接范围（严重破坏 MDSS 控制台视觉一致性铁律）。

---

## 默认变体

`default`：标准 36px (`h-9`) 触发胶囊按钮，浅灰中性边框，左侧内嵌 `Calendar` 图标，文本显示等宽格式化的起始与截止日期（如 `2026-11-01 ~ 2026-11-12`）。点击弹出双月联动日历与快捷选择侧栏。

---

## 真实视觉规范与 Token 映射

- **触发器 (Trigger)**：
  - 高度：标准 **36px (`h-9`)**，小号 **32px (`h-8`)**，大号 **40px (`h-10`)**。
  - 边框与字体：`border border-input bg-background font-mono text-foreground`，圆角 `rounded-md` (`--radius-control`)。
  - 清空按钮：右侧轻量淡灰微交叉图标（`X` 14px），hover 变深。
- **浮层内容 (PopoverContent)**：
  - 背景与边框：`bg-popover text-popover-foreground border border-border`，投影 `--elevation-popover` (`shadow-md`)。
  - 快捷预设区：左侧浅灰底色底栏 `bg-muted/20 border-r border-border`，按钮高 `h-7 text-xs font-normal`。
  - 双月日历主体：双月横向并排，月份切换控制在顶部左右两侧；星期与日期单元格居中对齐。
  - 日期范围高亮：
    - 起始与结束日：`bg-primary text-primary-foreground font-semibold rounded-md shadow-sm`。
    - 区间内部天数：浅主色半透明底色 `bg-primary/10 text-primary`。
    - 当天标记：微边框 `border border-primary font-semibold text-primary`。

---

## 状态表现 (States)

| 状态 | 表现 | 规范与 Tailwind |
|---|---|---|
| **default** | 浅灰中性边框 + 等宽日期文本 | `h-9 border border-input bg-background font-mono text-sm` |
| **hover** | 触发按钮微灰底色高亮 | `hover:bg-accent/40` |
| **focus / open** | 主色蓝色光晕环 + 展开双月浮层 | `focus:ring-2 focus:ring-ring ring-offset-2` |
| **in-range** | 区间内选中日期浅蓝底色连贯贯通 | `bg-primary/10 text-primary` |
| **range-endpoint** | 起止日期主色高亮实心块 | `bg-primary text-primary-foreground font-semibold` |
| **disabled** | 不可交互，透明度降为 50% | `disabled:cursor-not-allowed disabled:opacity-50` |

---

## 代码示例 (TSX)

```tsx
import React, { useState } from "react";
import { DateRangePicker, type DateRange } from "@/components/ui/date-range-picker";

export function BillingFilterToolbar() {
  const today = new Date();
  const [range, setRange] = useState<DateRange | undefined>({
    from: new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29),
    to: today,
  });

  return (
    <div className="flex items-center gap-3">
      <span className="text-xs text-muted-foreground">账期范围:</span>
      <DateRangePicker
        value={range}
        onValueChange={setRange}
        placeholder="选择发票流水周期"
        className="w-64"
      />
    </div>
  );
}
```

---

## 好例子与坏例子

### 好例子
```tsx
// ✅ 使用统一胶囊并提供快捷预设，日期字符采用等宽字体防抖
<DateRangePicker
  value={selectedRange}
  onValueChange={setSelectedRange}
  placeholder="选择统计周期"
  className="h-9 w-64"
/>
```

### 坏例子
```tsx
// ❌ 错误拆解为两个孤立的输入框拼凑范围，导致换行断裂且无双月区间连贯高亮
<div className="flex gap-2">
  <input type="date" value={startDate} />
  <span>至</span>
  <input type="date" value={endDate} />
</div>
// 应改用：<DateRangePicker> 胶囊与双月浮层
```
