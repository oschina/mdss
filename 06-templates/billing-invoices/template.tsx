import * as React from "react";
import { NavShell } from "@/blocks/nav-shell";
import { PageHeader } from "@/blocks/page-header";
import { InvoiceSummaryBanner } from "@/blocks/invoice-summary-banner";
import { DataTableShell } from "@/blocks/data-table-shell";
import { DateRangePicker, DateRange } from "@/components/ui/date-range-picker";
import { Button } from "@/components/ui/button";
import { Download, FileText, CheckCircle2, Clock } from "lucide-react";

export interface InvoiceItem {
  id: string;
  orderNo: string;
  title: string;
  amount: string;
  type: string;
  status: "issued" | "processing" | "rejected";
  createdAt: string;
}

export function BillingInvoices() {
  const [dateRange, setDateRange] = React.useState<DateRange | undefined>({
    from: new Date(2026, 10, 1),
    to: new Date(2026, 10, 17),
  });

  const invoiceHistory: InvoiceItem[] = [
    {
      id: "inv-202611-001",
      orderNo: "MOARK-INV-8921048",
      title: "北京智算互联科技有限公司",
      amount: "¥ 12,450.00",
      type: "企业增值税专用发票",
      status: "issued",
      createdAt: "2026-11-10 14:32",
    },
    {
      id: "inv-202610-002",
      orderNo: "MOARK-INV-8742911",
      title: "北京智算互联科技有限公司",
      amount: "¥ 8,920.50",
      type: "企业增值税专用发票",
      status: "issued",
      createdAt: "2026-10-15 09:18",
    },
    {
      id: "inv-202609-003",
      orderNo: "MOARK-INV-8419203",
      title: "北京智算互联科技有限公司",
      amount: "¥ 15,300.00",
      type: "企业增值税专用发票",
      status: "issued",
      createdAt: "2026-09-12 16:45",
    },
    {
      id: "inv-202608-004",
      orderNo: "MOARK-INV-8102938",
      title: "北京智算互联科技有限公司",
      amount: "¥ 6,480.00",
      type: "企业增值税普通发票",
      status: "processing",
      createdAt: "2026-08-11 11:20",
    },
  ];

  return (
    <NavShell
      activePath="/billing"
      header={
        <PageHeader
          title="发票管理与财务结算"
          description="查看可开票金额、提交开票申请并下载历史电子发票明细。"
        />
      }
    >
      <div className="space-y-6 pb-12">
        {/* 1. 核心业务区块：开票申请汇总横幅 */}
        <InvoiceSummaryBanner
          amount={12450.0}
          currency="¥"
          totalCount={4}
          onPrimaryAction={() => alert("打开申请开票弹窗向导")}
          onSecondaryAction={() => {}}
        />

        {/* 2. 流水过滤与开放式数据表格 */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                开票申请历史流水
              </h3>
              <p className="text-xs text-slate-500">
                展示近 12 个月内所有已提交开票申请状态与发票下载入口
              </p>
            </div>
            <div className="flex items-center gap-3">
              <DateRangePicker value={dateRange} onValueChange={setDateRange} />
              <Button variant="outline" size="sm">
                <Download className="mr-1.5 h-3.5 w-3.5" />
                导出记录
              </Button>
            </div>
          </div>

          <DataTableShell>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">申请单号</th>
                    <th className="py-3 px-4">发票抬头</th>
                    <th className="py-3 px-4">发票类型</th>
                    <th className="py-3 px-4 text-right">开票金额</th>
                    <th className="py-3 px-4">申请状态</th>
                    <th className="py-3 px-4">申请时间</th>
                    <th className="py-3 px-4 text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {invoiceHistory.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {item.orderNo}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {item.title}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {item.type}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {item.amount}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {item.status === "issued" && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            已开具
                          </span>
                        )}
                        {item.status === "processing" && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                            <Clock className="h-3.5 w-3.5" />
                            开具中
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {item.createdAt}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {item.status === "issued" ? (
                          <Button variant="ghost" size="sm" className="h-8 text-xs text-blue-600">
                            <FileText className="mr-1 h-3.5 w-3.5" />
                            下载发票
                          </Button>
                        ) : (
                          <span className="text-xs text-slate-400">处理中</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DataTableShell>
        </div>
      </div>
    </NavShell>
  );
}

export default BillingInvoices;
