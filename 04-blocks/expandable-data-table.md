# expandable-data-table

主从折叠展开数据表格（Expandable Master-Detail Data Table）是 MoArk 控制台用于在同一视口内平滑串联「**核心业务资产主记录**」与其「**高频从属流水/关联明细**」的复合级 Block。

---

## 用途

出现在 Token 资源包资产页（`/dashboard/serverless`）、计费流水明细页、算力容器实例页与订单治理页。
它解决了传统表格“点击必须跳转新页面导致上下文丢失”或“弹窗遮挡背景数据无法横向比对”的问题：
1. **主行保持上下文**：主行展示资产编号、服务名称、状态、总额/余额等第一级核心指标；
2. **内嵌流水展开**：点击操作栏「调用详情」（或展开箭头），在当前行下方就地平滑插入通栏子面板；
3. **主从层级视觉区隔**：展开面板采用微弱浅灰底色（`bg-slate-50/70 dark:bg-slate-900/60`）与通栏包裹，内含子表格标头（如「最近调用」）与「查看更多 >」外部穿透跳转链接；
4. **子表轻量化与高密度**：内嵌从表专为高密度流水设计（状态码、性能 TTFT/TPS、Token 输入/输出明细与扣费）。

---

## 依赖的组件 (Components)

- **[`table`](../03-components/table.md)**：开放式主表格与内嵌子流水表格。
- **[`badge`](../03-components/badge.md)**：主表运行状态胶囊与从表 HTTP 状态码徽标（200 绿、400 灰）。
- **[`avatar`](../03-components/avatar.md)**：创建人与调用者 24px 圆形头像。
- **[`button`](../03-components/button.md)**：行内文本交互按钮与查看更多次级操作。
- **[`skeleton`](../03-components/skeleton.md)**：流水异步加载时的骨架屏。

---

## 真实视觉规范与 Token 映射

| 区域 / 元素 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **主表容器** | 开放式（无外圆角、无外框） | `w-full overflow-x-auto` | 契合控制台主视口通透感 |
| **主行激活/展开态** | 极浅灰底高亮提示展开关联 | `data-[expanded=true]:bg-muted/40` | 视线对齐增强 |
| **主表关键列防折行** | **金额/人员/操作强制单行** | `whitespace-nowrap` | 严禁汉字拆碎或“元”掉行 |
| **金额与数值列** | **严格右对齐 + 等宽字体 + 强制单行** | `text-right font-mono text-sm font-medium whitespace-nowrap` | 小数点与单位垂直对齐 |
| **展开通栏行** | `colSpan` 覆盖全量主表列数 | `p-0 border-b border-border` | 保证子容器横向贯穿 |
| **展开子面板外壳** | 弱对比凹陷底色，内边距 `p-5` | `bg-slate-50/80 dark:bg-slate-900/70 border-y border-border/80` | 形成清晰从属层级 |
| **子面板标题栏** | 14px 加粗标题 + 右侧查看更多外链 | `flex items-center justify-between pb-3` | 穿透至全量历史日志 |
| **从表表头** | 极简微型表头，字号 12px，强制单行 | `h-8 px-3 text-xs font-normal text-muted-foreground bg-muted/40 whitespace-nowrap` | 区分于主表 40px 表头 |
| **从表数据行** | 紧凑型行高，单行防折行 | `px-3 py-2.5 text-xs whitespace-nowrap` | 高信息密度日志呈现 |

---

## 结构解构 (ASCII Diagram)

```
┌──────────────────────────────────────────────────────────────────────────────────┐
│  主表表头:  编号      服务      状态    总额    余额    创建人    购买时间   操作   │
├──────────────────────────────────────────────────────────────────────────────────┤
│  D5EAGU5K   全模型 Token 包  已到期  1,000,000  978,203  红薯    08-09     [调用详情] │ ← 主行
├──────────────────────────────────────────────────────────────────────────────────┤
│  ┌────────────────────────────────────────────────────────────────────────────┐  │
│  │ ▼ 最近调用                                              查看更多 >         │  │ ← 子面板标题
│  ├────────────────────────────────────────────────────────────────────────────┤  │
│  │ 调用者   请求时间     Trace ID    模型/资源     状态码   性能 (TTFT/TPS)  Token  │  │ ← 从表表头
│  │ 彭文辉   08-11 15:57  7eee7d2e…  Claude Opus    [200]   35.38s / 70.3    136K   │  │ ← 流水数据行
│  │ 詹庆生   08-11 15:52  9a41c0bf…  DeepSeek-V4    [200]   12.10s / 112.5   24K    │  │
│  └────────────────────────────────────────────────────────────────────────────┘  │
├──────────────────────────────────────────────────────────────────────────────────┤
│  KUKYXDIG   全模型 Token 包  已用完     11,300        0  曾凯圳  08-07     [调用详情] │ ← 其它主行
└──────────────────────────────────────────────────────────────────────────────────┘
```

---

## 代码示例 (TSX)

```tsx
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
  callerDept: string;
  time: string;
  traceId: string;
  resource: string;
  api: string;
  statusCode: number;
  duration: string;
  tps: string;
  tokens: string;
  cost: string;
}

export interface PackageItem {
  id: string;
  name: string;
  status: "active" | "expired" | "depleted";
  total: string;
  balance: string;
  creator: string;
  creatorDept?: string;
  buyTime: string;
  logs: LogItem[];
}

export function ExpandableDataTable({ data }: { data: PackageItem[] }) {
  const [expandedId, setExpandedId] = React.useState<string | null>(data[0]?.id || null);

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="w-full">
      <Table variant="open">
        <TableHeader>
          <TableRow className="bg-muted/50 border-b border-border">
            <TableHead className="w-[140px]">编号</TableHead>
            <TableHead>服务</TableHead>
            <TableHead className="w-[100px]">状态</TableHead>
            <TableHead className="text-right w-[140px]">总额</TableHead>
            <TableHead className="text-right w-[140px]">余额</TableHead>
            <TableHead className="w-[200px]">创建人</TableHead>
            <TableHead className="w-[160px]">购买时间</TableHead>
            <TableHead className="w-[180px]">操作</TableHead>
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
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {item.id}
                  </TableCell>
                  <TableCell>
                    <a
                      href={`/serverless-api/packages/${item.id}`}
                      className="font-medium text-foreground hover:text-primary inline-flex items-center gap-1.5 transition-colors"
                    >
                      {item.name}
                      <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                    </a>
                  </TableCell>
                  <TableCell>
                    {item.status === "active" && (
                      <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 dark:bg-green-950/40 dark:text-green-400">
                        生效中
                      </Badge>
                    )}
                    {item.status === "depleted" && (
                      <Badge variant="outline" className="bg-red-50 text-red-600 border-red-200 dark:bg-red-950/40 dark:text-red-400">
                        已用完
                      </Badge>
                    )}
                    {item.status === "expired" && (
                      <Badge variant="secondary" className="bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                        已到期
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-mono font-medium">
                    {item.total}
                  </TableCell>
                  <TableCell className="text-right font-mono font-medium text-slate-900 dark:text-slate-100">
                    {item.balance}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Avatar className="h-6 w-6">
                        <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                          {item.creator.slice(0, 1)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-sm font-medium">{item.creator}</span>
                      {item.creatorDept && (
                        <span className="text-xs text-muted-foreground">{item.creatorDept}</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {item.buyTime}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3 text-sm">
                      <a href="#renew" className="text-primary hover:underline font-medium">续费</a>
                      <a href="#orders" className="text-primary hover:underline font-medium">订单</a>
                      <button
                        onClick={() => toggleExpand(item.id)}
                        className="text-primary hover:underline font-medium inline-flex items-center gap-0.5"
                      >
                        {isExpanded ? "收起详情" : "调用详情"}
                        {isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </TableCell>
                </TableRow>

                {/* 2. 嵌套调用流水从表 (折叠展开面板) */}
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

                        {/* 内嵌 13 列轻量流水表 */}
                        <div className="overflow-x-auto rounded-md border border-border/70 bg-card">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="border-b border-border/70 bg-muted/40 h-8 text-muted-foreground">
                                <th className="px-3 text-left font-medium">调用者</th>
                                <th className="px-3 text-left font-medium">请求时间</th>
                                <th className="px-3 text-left font-medium font-mono">Trace ID</th>
                                <th className="px-3 text-left font-medium">资源</th>
                                <th className="px-3 text-left font-medium">API</th>
                                <th className="px-3 text-center font-medium">状态码</th>
                                <th className="px-3 text-left font-medium">性能耗时</th>
                                <th className="px-3 text-right font-medium font-mono">Tokens</th>
                                <th className="px-3 text-right font-medium font-mono">扣费 (元)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/60">
                              {item.logs.map((log) => (
                                <tr key={log.id} className="hover:bg-muted/30 transition-colors">
                                  <td className="px-3 py-2 text-foreground font-medium">
                                    {log.caller}
                                    <span className="text-muted-foreground ml-1 text-[11px]">
                                      {log.callerDept}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2 text-muted-foreground">{log.time}</td>
                                  <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">
                                    {log.traceId}
                                  </td>
                                  <td className="px-3 py-2 font-medium text-foreground">
                                    {log.resource}
                                  </td>
                                  <td className="px-3 py-2 text-muted-foreground">{log.api}</td>
                                  <td className="px-3 py-2 text-center">
                                    <span
                                      className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-medium ${
                                        log.statusCode === 200
                                          ? "bg-green-50 text-green-700 dark:bg-green-950/50 dark:text-green-400"
                                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                      }`}
                                    >
                                      {log.statusCode}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2 font-mono text-muted-foreground">
                                    {log.duration} <span className="text-[10px]">({log.tps})</span>
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono font-medium">
                                    {log.tokens}
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono text-foreground font-medium">
                                    {log.cost}
                                  </td>
                                </tr>
                              ))}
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
```

---

## 反模式警示 (Anti-patterns)

1. ❌ **严禁使用浮层 Modal 弹窗或直接强行跳转路由来查看轻量最近流水**：
   - 理由：用户通常需要一边对照资源包的“剩余金额”，一边快速翻阅最近几次调用的扣费与模型名称。跳页或大弹窗会完全遮挡主表数据，打断连续比对思路。
2. ❌ **严禁展开子行不跨全列（遗漏 `colSpan`）导致子表格宽度错乱**：
   - 理由：子行必须设置 `colSpan={全量列数}`，撑满整行宽度，才能容纳 9~13 列高密度流水字段。
3. ❌ **严禁内嵌子面板使用高对比度亮色或与主行完全一样的纯白底**：
   - 理由：必须使用轻微弱对比浅灰底色（`bg-slate-50/70`），让用户在视觉上明确感知该面板是主行的“从属抽屉”，避免主次颠倒。
4. ❌ **严禁遗漏 whitespace-nowrap 导致金额单位、姓名及操作按钮被挤压换行**：
   - 理由：金额数字与“元”必须并排呈现；人员姓名被汉字折断或操作按钮（“续/费”、“订/单”）被挤压折成上下两行是严重的 UI 事故，宁可触发外层水平平滑滚动，绝不能破坏字符的完整连续性。
