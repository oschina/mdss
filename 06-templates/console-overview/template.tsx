import { NavShell } from "@/blocks/nav-shell";
import { PageHeader } from "@/blocks/page-header";
import {
  OverviewMetricGrid,
  DEFAULT_OVERVIEW_METRICS,
} from "@/blocks/overview-metric-grid";
import { UsageTrendChart } from "@/blocks/usage-trend-chart";
import { QuotaUsageCard } from "@/blocks/quota-usage-card";
import { DataTableShell } from "@/blocks/data-table-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, ArrowUpRight, Cpu } from "lucide-react";

export interface ConsoleOverviewProps {
  userName?: string;
  onDeployInstance?: () => void;
  onViewBilling?: () => void;
}

export function ConsoleOverview({
  userName = "DevOps Engineer",
  onDeployInstance,
  onViewBilling,
}: ConsoleOverviewProps) {
  const chartData = [
    { date: "00:00", promptTokens: 6000, completionTokens: 6400, totalTokens: 12400, requests: 120, cost: 0.12 },
    { date: "04:00", promptTokens: 4000, completionTokens: 4900, totalTokens: 8900, requests: 95, cost: 0.09 },
    { date: "08:00", promptTokens: 15000, completionTokens: 19200, totalTokens: 34200, requests: 350, cost: 0.34 },
    { date: "12:00", promptTokens: 25000, completionTokens: 33200, totalTokens: 58200, requests: 580, cost: 0.58 },
    { date: "16:00", promptTokens: 31000, completionTokens: 41100, totalTokens: 72100, requests: 720, cost: 0.72 },
    { date: "20:00", promptTokens: 20000, completionTokens: 25600, totalTokens: 45600, requests: 460, cost: 0.46 },
    { date: "23:59", promptTokens: 13000, completionTokens: 16800, totalTokens: 29800, requests: 300, cost: 0.30 },
  ];

  const recentInstances = [
    {
      id: "inst-001",
      name: "qwen-2.5-72b-instruct-endpoint",
      type: "NVIDIA H800 × 8",
      region: "华东 1 (杭州)",
      status: "running",
      costPerHour: "¥ 68.00 / h",
      uptime: "14 天 6 小时",
    },
    {
      id: "inst-002",
      name: "deepseek-r1-distill-worker",
      type: "NVIDIA A100 × 4",
      region: "华北 2 (北京)",
      status: "running",
      costPerHour: "¥ 32.50 / h",
      uptime: "3 天 18 小时",
    },
    {
      id: "inst-003",
      name: "sd-flux-lora-finetuning",
      type: "NVIDIA RTX 4090 × 2",
      region: "华南 1 (广州)",
      status: "completed",
      costPerHour: "¥ 9.80 / h",
      uptime: "已结束",
    },
    {
      id: "inst-004",
      name: "llama-3.3-70b-eval-staging",
      type: "NVIDIA A800 × 4",
      region: "华东 1 (上海)",
      status: "pending",
      costPerHour: "¥ 28.00 / h",
      uptime: "创建中...",
    },
  ];

  return (
    <NavShell
      activePath="/dashboard"
      header={
        <PageHeader
          title="工作台总览"
          description={`欢迎回来，${userName}。以下是您当前组织下的核心算力与模型运行状态概览。`}
          actions={
            <div className="flex items-center gap-3">
              <Button variant="outline" size="sm" onClick={onViewBilling}>
                费用账单
                <ArrowUpRight className="ml-1.5 h-3.5 w-3.5 text-slate-400" />
              </Button>
              <Button variant="default" size="sm" onClick={onDeployInstance}>
                <Plus className="mr-1.5 h-4 w-4" />
                部署新实例
              </Button>
            </div>
          }
        />
      }
    >
      <div className="space-y-6 pb-12">
        {/* 1. 核心业务指标网格 */}
        <section>
          <OverviewMetricGrid items={DEFAULT_OVERVIEW_METRICS} />
        </section>

        {/* 2. 主看板：时序趋势图 (2/3) + 配额卡片 (1/3) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <UsageTrendChart
              title="API 调用与吞吐趋势"
              description="过去 24 小时集群实时 QPS 与 Token 生成时序监控"
              data={chartData}
            />
          </div>
          <div className="lg:col-span-1">
            <QuotaUsageCard
              packageName="NVIDIA H800 / A100 高算力 GPU 配额"
              usedAmount="18 卡"
              totalAmount="24 卡"
              percentage={75}
              statusText="运行正常"
              expireDate="2026-12-31"
            />
          </div>
        </div>

        {/* 3. 底部动态：开放式数据表格 */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                最近运行的算力实例
              </h3>
              <p className="text-xs text-slate-500">
                展示最近 24 小时活跃或部署的高性能推理与微调端点
              </p>
            </div>
            <Button variant="ghost" size="sm" className="text-xs text-slate-500">
              查看全量 18 台实例
            </Button>
          </div>
          <DataTableShell>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">实例标识 / 服务名称</th>
                    <th className="py-3 px-4">算力硬件规格</th>
                    <th className="py-3 px-4">部署可用区</th>
                    <th className="py-3 px-4">运行状态</th>
                    <th className="py-3 px-4 text-right">单价费率</th>
                    <th className="py-3 px-4 text-right">运行时长</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {recentInstances.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Cpu className="h-4 w-4 text-blue-600 flex-shrink-0" />
                          <span>{item.name}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {item.type}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {item.region}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {item.status === "running" && (
                          <Badge variant="running">运行中</Badge>
                        )}
                        {item.status === "pending" && (
                          <Badge variant="pending">创建中</Badge>
                        )}
                        {item.status === "completed" && (
                          <Badge variant="error">已停止</Badge>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {item.costPerHour}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {item.uptime}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DataTableShell>
        </section>
      </div>
    </NavShell>
  );
}

export default ConsoleOverview;
