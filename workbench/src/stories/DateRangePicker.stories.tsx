import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { DateRangePicker, type DateRange } from "@/components/ui/date-range-picker";

/**
 * ## MDSS Agent 规范摘要 (DateRangePicker)
 *
 * - **核心铁律**：发票管理与流水分析必备组件。以胶囊按钮呈现当前日期跨度，Popover 弹出双月日历或日期区间选择。
 * - **视觉风格**：统一 36px (`h-9`) 触发高度，内嵌 Calendar 图标与等宽字体日期区间显示。
 * - **反模式**：严禁在一个页面内并排两个孤立的 DatePicker 输入框来拼接时间范围（必须统一使用 DateRangePicker 胶囊）。
 */
const meta = {
  title: "Components/DateRangePicker",
  component: DateRangePicker,
  parameters: {
    layout: "centered",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/6AExmD4DmJ0I8gHjfvQDri/MoArk",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则
1. **统一双月展现**：弹窗内部展开左/右双月联动日历，用户依次点击选定起始与截止日期。
2. **快捷预设齐备**：左侧提供“今日”、“近7天”、“近30天”、“本月”、“上月”快速锁定。
3. **等宽防跳动**：触发器内日期字符统一采用等宽排版（\`font-mono\`），切换日期时绝不发生布局横向跳动。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof DateRangePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 发票管理与流水分析默认场景
export const BillingAnalysis: Story = {
  render: () => {
    const today = new Date();
    const [range, setRange] = React.useState<DateRange | undefined>({
      from: new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29),
      to: today,
    });

    return (
      <div className="space-y-3 p-4 border border-border rounded-lg bg-card max-w-lg">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-sm font-semibold text-foreground">发票账单流水查询</h4>
            <p className="text-xs text-muted-foreground">筛选指定统计周期内的 Token 资源消耗与扣费明细</p>
          </div>
        </div>
        <DateRangePicker
          value={range}
          onValueChange={setRange}
          placeholder="选择账期时间范围"
        />
        <div className="text-xs text-muted-foreground font-mono">
          当前 API 查询参数:{" "}
          <span className="text-primary font-medium">
            {range?.from ? range.from.toISOString().slice(0, 10) : "null"} ~{" "}
            {range?.to ? range.to.toISOString().slice(0, 10) : "null"}
          </span>
        </div>
      </div>
    );
  },
};

// 2. 尺寸变体
export const SizeVariants: Story = {
  render: () => {
    const today = new Date();
    const defaultRange: DateRange = {
      from: new Date(today.getFullYear(), today.getMonth(), 1),
      to: today,
    };

    return (
      <div className="space-y-4 w-80">
        <div className="space-y-1">
          <span className="text-xs text-muted-foreground font-mono">size="sm" (h-8) 紧凑表格筛选</span>
          <DateRangePicker size="sm" defaultValue={defaultRange} />
        </div>
        <div className="space-y-1">
          <span className="text-xs text-muted-foreground font-mono">size="default" (h-9) 标准控制台工具栏</span>
          <DateRangePicker size="default" defaultValue={defaultRange} />
        </div>
        <div className="space-y-1">
          <span className="text-xs text-muted-foreground font-mono">size="lg" (h-10) 门户首屏大按钮</span>
          <DateRangePicker size="lg" defaultValue={defaultRange} />
        </div>
      </div>
    );
  },
};

// 3. 禁用状态
export const Disabled: Story = {
  render: () => (
    <div className="w-80">
      <DateRangePicker
        disabled
        defaultValue={{
          from: new Date(2026, 10, 1),
          to: new Date(2026, 10, 12),
        }}
      />
    </div>
  ),
};
