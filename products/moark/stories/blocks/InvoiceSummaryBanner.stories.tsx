import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import {
  InvoiceSummaryBanner,
  InvoiceSummaryBannerSkeleton,
} from "@/blocks/invoice-summary-banner";

/**
 * ## MDSS Agent 规范摘要 (InvoiceSummaryBanner)
 *
 * - **生产溯源**：基于生产原稿 `Node 1:44758 / 1:44368` (6AExmD4DmJ0I8gHjfvQDri)。
 * - **高度锁定**：严格 70px (`h-[70px]`) 浅灰底边线横梁 (`bg-slate-50 border border-slate-200/90`)。
 * - **核心铁律**：右侧承载**单页唯一实心 Primary 按钮**（「申请开票」），不得出现并列实心彩色按钮争夺焦点。
 * - **等宽大字**：左侧等宽大数字展示「待开票金额：¥ X.XX 元」，采用 `font-mono text-2xl font-bold`。
 * - **动态计算**：结合下方明细表格多选时，动态联动展示「已选开票金额」与「已选 N 笔」，未勾选或金额为 0 时禁用主按钮。
 */
const meta = {
  title: "Blocks/InvoiceSummaryBanner",
  component: InvoiceSummaryBanner,
  parameters: {
    layout: "padded",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/6AExmD4DmJ0I8gHjfvQDri/MoArk?node-id=1-44758",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则
1. **70px 通栏高度**：待开票横梁高度在桌面端严格锁定为 70px (\`h-[70px]\`)，采用 \`bg-slate-50\` 与底边线。
2. **唯一 Primary**：横梁右侧的主动作「申请开票」是财务开票页面的核心推进动作，必须且仅能使用一个实心 Primary 按钮。
3. **等宽靠右/等宽大字**：金额数值必须使用 \`font-mono font-bold\`，保证数字清晰可读。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof InvoiceSummaryBanner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    amount: 12450.0,
    totalCount: 8,
    primaryActionText: "申请开票",
    tipText: "支持增值税电子普通发票与专用发票，开具后 1-3 个工作日送达",
  },
  render: (args) => (
    <div className="w-full max-w-6xl mx-auto">
      <InvoiceSummaryBanner {...args} />
    </div>
  ),
};

export const WithSelection: Story = {
  render: () => {
    return (
      <div className="w-full max-w-6xl mx-auto">
        <InvoiceSummaryBanner
          amount={12450.0}
          totalCount={8}
          selectedCount={3}
          selectedAmount={4800.0}
          secondaryActionText="取消全选"
          primaryActionText="申请开票 (3)"
          onSecondaryAction={() => alert("取消已勾选项")}
          onPrimaryAction={() => alert("申请开票已提交，金额：¥ 4,800.00")}
        />
      </div>
    );
  },
};

export const DualActionsWithHistory: Story = {
  args: {
    amount: 32800.5,
    totalCount: 15,
    secondaryActionText: "开票历史",
    primaryActionText: "申请开票",
  },
  render: (args) => (
    <div className="w-full max-w-6xl mx-auto">
      <InvoiceSummaryBanner {...args} />
    </div>
  ),
};

export const FormattedStringAmount: Story = {
  args: {
    amount: "¥ 128,500.50",
    totalCount: 42,
    primaryActionText: "申请开票",
    tipText: "验证带货币符与千分位逗号的字符串金额清洗解析与单页唯一 Primary 按钮启用状态",
  },
  render: (args) => (
    <div className="w-full max-w-6xl mx-auto">
      <InvoiceSummaryBanner {...args} />
    </div>
  ),
};

export const ZeroAmountDisabled: Story = {
  args: {
    amount: 0,
    totalCount: 0,
    primaryActionText: "申请开票",
    tipText: "当前暂无可开票消费流水",
  },
  render: (args) => (
    <div className="w-full max-w-6xl mx-auto">
      <InvoiceSummaryBanner {...args} />
    </div>
  ),
};

export const SubmittingState: Story = {
  args: {
    amount: 12450.0,
    totalCount: 8,
    isSubmitting: true,
    primaryActionText: "提交开票申请中...",
  },
  render: (args) => (
    <div className="w-full max-w-6xl mx-auto">
      <InvoiceSummaryBanner {...args} />
    </div>
  ),
};

export const LoadingSkeleton: Story = {
  args: {
    isLoading: true,
  },
  render: () => (
    <div className="w-full max-w-6xl mx-auto">
      <InvoiceSummaryBannerSkeleton />
    </div>
  ),
};

/**
 * 模拟开票管理页面的完整业务切片联动
 */
export const InteractiveTableIntegration: Story = {
  render: () => {
    // 模拟简易账单流水
    const initialRows = [
      { id: "INV-2026-001", date: "2026-11-10", type: "算力实例租用", amount: 3200.0, checked: true },
      { id: "INV-2026-002", date: "2026-11-08", type: "Token 资源包充值", amount: 1600.0, checked: true },
      { id: "INV-2026-003", date: "2026-11-05", type: "模型微调任务", amount: 4850.0, checked: false },
      { id: "INV-2026-004", date: "2026-11-01", type: "专属知识库向量存储", amount: 2800.0, checked: false },
    ];

    const [rows, setRows] = useState(initialRows);
    const selectedRows = rows.filter((r) => r.checked);
    const totalAmount = rows.reduce((acc, cur) => acc + cur.amount, 0);
    const selectedAmount = selectedRows.reduce((acc, cur) => acc + cur.amount, 0);

    const toggleRow = (id: string) => {
      setRows((prev) =>
        prev.map((r) => (r.id === id ? { ...r, checked: !r.checked } : r))
      );
    };

    return (
      <div className="w-full max-w-6xl mx-auto space-y-4">
        {/* 通栏开票横梁 */}
        <InvoiceSummaryBanner
          amount={totalAmount}
          totalCount={rows.length}
          selectedCount={selectedRows.length}
          selectedAmount={selectedAmount}
          secondaryActionText={selectedRows.length > 0 ? "清空已选" : undefined}
          onSecondaryAction={() => setRows((prev) => prev.map((r) => ({ ...r, checked: false })))}
          onPrimaryAction={() =>
            alert(`已提交申请！开票金额：¥ ${selectedAmount.toFixed(2)} (${selectedRows.length} 笔)`)
          }
        />

        {/* 简单数据表格 */}
        <div className="rounded-lg border border-border overflow-hidden bg-card">
          <table className="w-full text-sm">
            <thead className="h-10 bg-muted/50 text-xs font-medium text-muted-foreground border-b border-border">
              <tr>
                <th className="w-12 px-4 text-center">选择</th>
                <th className="px-4 text-left">账单编号</th>
                <th className="px-4 text-left">消费项目</th>
                <th className="px-4 text-left">产生时间</th>
                <th className="px-4 text-right font-mono">金额 (元)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => toggleRow(row.id)}
                  className={`h-12 cursor-pointer transition-colors ${
                    row.checked ? "bg-blue-50/40 dark:bg-blue-950/20" : "hover:bg-muted/40"
                  }`}
                >
                  <td className="px-4 text-center" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={row.checked}
                      onChange={() => toggleRow(row.id)}
                      className="rounded border-input text-primary focus:ring-primary h-4 w-4"
                    />
                  </td>
                  <td className="px-4 font-mono text-xs">{row.id}</td>
                  <td className="px-4 font-medium text-foreground">{row.type}</td>
                  <td className="px-4 text-xs text-muted-foreground">{row.date}</td>
                  <td className="px-4 text-right font-mono font-semibold">
                    ¥ {row.amount.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  },
};
