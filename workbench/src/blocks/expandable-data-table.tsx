import * as React from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ExternalLink, ChevronDown, ChevronRight, ArrowUpRight } from "lucide-react";

export interface LogItem {
  id: string;
  caller: string;
  callerDept?: string;
  time: string;
  traceId: string;
  tokenName?: string;
  resource: string;
  api: string;
  ip?: string;
  statusCode: number;
  ttft?: string;
  duration: string;
  tps: string;
  kb?: string;
  tokens: string;
  cost: string;
}

export interface PackageItem {
  id: string;
  name: string;
  serviceUrl?: string;
  status: "active" | "expired" | "depleted";
  total: string;
  balance: string;
  creator: string;
  creatorDept?: string;
  buyTime: string;
  logs: LogItem[];
}

export interface ExpandableDataTableProps {
  data: PackageItem[];
  defaultExpandedId?: string | null;
  onRenew?: (item: PackageItem) => void;
  onViewOrders?: (item: PackageItem) => void;
}

export function ExpandableDataTable({
  data,
  defaultExpandedId,
  onRenew,
  onViewOrders,
}: ExpandableDataTableProps) {
  const [expandedId, setExpandedId] = React.useState<string | null>(
    defaultExpandedId !== undefined ? defaultExpandedId : data[0]?.id || null
  );

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="w-full overflow-x-auto">
      <Table variant="open">
        <TableHeader>
          <TableRow className="bg-muted/50 border-b border-border whitespace-nowrap">
            <TableHead className="w-[140px] whitespace-nowrap">编号</TableHead>
            <TableHead className="whitespace-nowrap">服务</TableHead>
            <TableHead className="w-[100px] whitespace-nowrap">状态</TableHead>
            <TableHead className="text-right w-[160px] whitespace-nowrap font-mono">总额</TableHead>
            <TableHead className="text-right w-[160px] whitespace-nowrap font-mono">余额</TableHead>
            <TableHead className="w-[200px] whitespace-nowrap">创建人</TableHead>
            <TableHead className="w-[160px] whitespace-nowrap">购买时间</TableHead>
            <TableHead className="w-[180px] whitespace-nowrap">操作</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((item) => {
            const isExpanded = expandedId === item.id;
            return (
              <React.Fragment key={item.id}>
                {/* 1. 主行记录 */}
                <TableRow
                  data-expanded={isExpanded}
                  className={isExpanded ? "bg-muted/30" : undefined}
                >
                  <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                    {item.id}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <a
                      href={item.serviceUrl || `/serverless-api/packages/${item.id}`}
                      className="font-medium text-foreground hover:text-primary inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      {item.name}
                      <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    </a>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {item.status === "active" && (
                      <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 dark:bg-green-950/40 dark:text-green-400 whitespace-nowrap">
                        生效中
                      </Badge>
                    )}
                    {item.status === "depleted" && (
                      <Badge variant="outline" className="bg-red-50 text-red-600 border-red-200 dark:bg-red-950/40 dark:text-red-400 whitespace-nowrap">
                        已用完
                      </Badge>
                    )}
                    {item.status === "expired" && (
                      <Badge variant="secondary" className="bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 whitespace-nowrap">
                        已到期
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-mono font-medium whitespace-nowrap">
                    {item.total}
                  </TableCell>
                  <TableCell className="text-right font-mono font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {item.balance}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div className="flex items-center gap-2 flex-nowrap whitespace-nowrap">
                      <Avatar className="h-6 w-6 shrink-0">
                        <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                          {item.creator.slice(0, 1)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-sm font-medium whitespace-nowrap">{item.creator}</span>
                      {item.creatorDept && (
                        <span className="text-xs text-muted-foreground whitespace-nowrap">{item.creatorDept}</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                    {item.buyTime}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div className="flex items-center gap-3 text-sm flex-nowrap whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onRenew?.(item)}
                        className="text-primary hover:underline font-medium whitespace-nowrap shrink-0"
                      >
                        续费
                      </button>
                      <button
                        type="button"
                        onClick={() => onViewOrders?.(item)}
                        className="text-primary hover:underline font-medium whitespace-nowrap shrink-0"
                      >
                        订单
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleExpand(item.id)}
                        className="text-primary hover:underline font-medium inline-flex items-center gap-0.5 whitespace-nowrap shrink-0"
                      >
                        {isExpanded ? "收起详情" : "调用详情"}
                        {isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                        )}
                      </button>
                    </div>
                  </TableCell>
                </TableRow>

                {/* 2. 嵌套从属流水子行 */}
                {isExpanded && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={8} className="p-0 border-b border-border">
                      <div className="bg-slate-50/70 dark:bg-slate-900/60 p-5 space-y-3.5 border-y border-border/80">
                        {/* 子面板头部 */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-foreground">最近调用</span>
                            <span className="text-xs text-muted-foreground font-mono">
                              (关联资源: {item.id})
                            </span>
                          </div>
                          <a
                            href={`/statistics/usage-logs?resources=${item.id}`}
                            className="text-xs text-primary hover:underline inline-flex items-center gap-1 font-medium"
                          >
                            查看更多历史记录
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </a>
                        </div>

                        {/* 内嵌高密度流水表格 */}
                        <div className="overflow-x-auto rounded-md border border-border/70 bg-card">
                          <table className="w-full text-xs whitespace-nowrap">
                            <thead>
                              <tr className="border-b border-border/70 bg-muted/40 h-8 text-muted-foreground whitespace-nowrap">
                                <th className="px-3 text-left font-medium whitespace-nowrap">调用者</th>
                                <th className="px-3 text-left font-medium whitespace-nowrap">请求时间</th>
                                <th className="px-3 text-left font-medium font-mono whitespace-nowrap">Trace ID</th>
                                <th className="px-3 text-left font-medium whitespace-nowrap">资源</th>
                                <th className="px-3 text-left font-medium whitespace-nowrap">API</th>
                                <th className="px-3 text-center font-medium whitespace-nowrap">状态码</th>
                                <th className="px-3 text-left font-medium whitespace-nowrap">性能耗时</th>
                                <th className="px-3 text-right font-medium font-mono whitespace-nowrap">Tokens</th>
                                <th className="px-3 text-right font-medium font-mono whitespace-nowrap">扣费 (元)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/60 whitespace-nowrap">
                              {item.logs && item.logs.length > 0 ? (
                                item.logs.map((log) => (
                                  <tr key={log.id} className="hover:bg-muted/30 transition-colors whitespace-nowrap">
                                    <td className="px-3 py-2 text-foreground font-medium whitespace-nowrap">
                                      {log.caller}
                                      {log.callerDept && (
                                        <span className="text-muted-foreground ml-1 text-[11px] whitespace-nowrap">
                                          {log.callerDept}
                                        </span>
                                      )}
                                    </td>
                                    <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">{log.time}</td>
                                    <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                                      {log.traceId}
                                    </td>
                                    <td className="px-3 py-2 font-medium text-foreground whitespace-nowrap">
                                      {log.resource}
                                    </td>
                                    <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">{log.api}</td>
                                    <td className="px-3 py-2 text-center whitespace-nowrap">
                                      <span
                                        className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-medium whitespace-nowrap ${
                                          log.statusCode === 200
                                            ? "bg-green-50 text-green-700 dark:bg-green-950/50 dark:text-green-400"
                                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                        }`}
                                      >
                                        {log.statusCode}
                                      </span>
                                    </td>
                                    <td className="px-3 py-2 font-mono text-muted-foreground whitespace-nowrap">
                                      {log.duration}{" "}
                                      <span className="text-[10px]">({log.tps})</span>
                                    </td>
                                    <td className="px-3 py-2 text-right font-mono font-medium whitespace-nowrap">
                                      {log.tokens}
                                    </td>
                                    <td className="px-3 py-2 text-right font-mono text-foreground font-medium whitespace-nowrap">
                                      {log.cost}
                                    </td>
                                  </tr>
                                ))
                              ) : (
                                <tr>
                                  <td colSpan={9} className="py-6 text-center text-muted-foreground whitespace-nowrap">
                                    暂无近期调用日志记录
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </React.Fragment>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
