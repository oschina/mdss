import type { Meta, StoryObj } from "@storybook/react";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { MoreHorizontal, ExternalLink } from "lucide-react";

/**
 * ## MDSS Agent 规范摘要 (Table)
 *
 * - **核心形态**：原生支持 `open`（默认开放式，仅行间横向分割线）与 `bordered`（四周包边带圆角）。
 * - **页面级主表铁律**：控制台全屏数据页优先使用开放式 `open` 表格，避免盒子套盒子。
 * - **金融数值规范**：金额与配额列必须严格右对齐（`text-right`）并使用等宽 Menlo 字体（`font-mono`）。
 * - **单元格范式**：支持带外链标题、带头像复合人员、轻量状态胶囊与行内文字操作流。
 */
const meta = {
  title: "Components/Table",
  component: Table,
  parameters: {
    layout: "padded",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则
1. **优先开放式 (variant="open")**：控制台全屏页面级主表格优先使用无四周外边框的开放式形态，仅保留行间水平细线分割，赋予页面通透的呼吸感。
2. **金额与数值严格右对齐与等宽**：所有金额、余额与数量列，表头与单元格必须同时设置 \`text-right font-mono\`，保证纵向严格对齐。
3. **行内操作严禁堆砌实心主按钮**：表格行内操作列（如续费、订单、详情）必须使用纯文本链接（\`text-primary hover:underline\`），严禁使用彩色实心 Primary 按钮争夺焦点。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Table>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 开放式主数据表格 (Open Variant - 默认推荐)
export const OpenVariant: Story = {
  name: "1. 开放式业务表格 (Open - 推荐)",
  render: () => (
    <div className="w-full max-w-4xl overflow-x-auto">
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
          <TableRow>
            <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
              D5EAGU5K3S1C
            </TableCell>
            <TableCell className="whitespace-nowrap">
              <a
                href="#pkg"
                className="font-medium text-foreground hover:text-primary inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                全模型 Token 资源包
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              </a>
            </TableCell>
            <TableCell className="whitespace-nowrap">
              <Badge variant="secondary" className="bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 whitespace-nowrap">
                已到期
              </Badge>
            </TableCell>
            <TableCell className="text-right font-mono font-medium whitespace-nowrap">
              1,000,000.00 元
            </TableCell>
            <TableCell className="text-right font-mono font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
              978,203.84 元
            </TableCell>
            <TableCell className="whitespace-nowrap">
              <div className="flex items-center gap-2 flex-nowrap whitespace-nowrap">
                <Avatar className="h-6 w-6 shrink-0">
                  <AvatarFallback className="text-[10px] bg-primary/10 text-primary">红</AvatarFallback>
                </Avatar>
                <span className="text-sm font-medium whitespace-nowrap">红薯</span>
              </div>
            </TableCell>
            <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
              2026-08-09 16:31
            </TableCell>
            <TableCell className="whitespace-nowrap">
              <div className="flex items-center gap-3 text-sm flex-nowrap whitespace-nowrap">
                <a href="#renew" className="text-primary hover:underline font-medium whitespace-nowrap shrink-0">续费</a>
                <a href="#orders" className="text-primary hover:underline font-medium whitespace-nowrap shrink-0">订单</a>
                <button type="button" className="text-primary hover:underline font-medium whitespace-nowrap shrink-0">调用详情</button>
              </div>
            </TableCell>
          </TableRow>

          <TableRow>
            <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
              KUKYXDIGSIQC
            </TableCell>
            <TableCell className="whitespace-nowrap">
              <a
                href="#pkg2"
                className="font-medium text-foreground hover:text-primary inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                全模型 Token 资源包
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              </a>
            </TableCell>
            <TableCell className="whitespace-nowrap">
              <Badge variant="outline" className="bg-red-50 text-red-600 border-red-200 dark:bg-red-950/40 dark:text-red-400 whitespace-nowrap">
                已用完
              </Badge>
            </TableCell>
            <TableCell className="text-right font-mono font-medium whitespace-nowrap">
              11,300.00 元
            </TableCell>
            <TableCell className="text-right font-mono font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
              0 元
            </TableCell>
            <TableCell className="whitespace-nowrap">
              <div className="flex items-center gap-2 flex-nowrap whitespace-nowrap">
                <Avatar className="h-6 w-6 shrink-0">
                  <AvatarFallback className="text-[10px] bg-slate-200 text-slate-700">曾</AvatarFallback>
                </Avatar>
                <span className="text-sm font-medium whitespace-nowrap">曾凯圳</span>
                <span className="text-xs text-muted-foreground whitespace-nowrap">(公有云/产品)</span>
              </div>
            </TableCell>
            <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
              2026-08-07 18:26
            </TableCell>
            <TableCell className="whitespace-nowrap">
              <div className="flex items-center gap-3 text-sm flex-nowrap whitespace-nowrap">
                <a href="#renew" className="text-primary hover:underline font-medium whitespace-nowrap shrink-0">续费</a>
                <a href="#orders" className="text-primary hover:underline font-medium whitespace-nowrap shrink-0">订单</a>
                <button type="button" className="text-primary hover:underline font-medium whitespace-nowrap shrink-0">调用详情</button>
              </div>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  ),
};

// 2. 四周包边带圆角表格 (Bordered Variant - 用于内嵌卡片场景)
export const BorderedVariant: Story = {
  name: "2. 四周包边式表格 (Bordered - 卡片内嵌场景)",
  render: () => (
    <div className="w-[680px]">
      <Table variant="bordered">
        <TableHeader>
          <TableRow>
            <TableHead className="w-[180px]">密钥别名</TableHead>
            <TableHead>前缀标识</TableHead>
            <TableHead className="text-center">运行状态</TableHead>
            <TableHead>创建时间</TableHead>
            <TableHead className="text-right">操作</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell className="font-medium">prod-agent-cluster</TableCell>
            <TableCell className="font-mono text-xs text-muted-foreground">sk-moark-928...4a</TableCell>
            <TableCell className="text-center">
              <Badge variant="running">活跃</Badge>
            </TableCell>
            <TableCell className="text-xs text-muted-foreground">2026-11-10</TableCell>
            <TableCell className="text-right">
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </TableCell>
          </TableRow>

          <TableRow>
            <TableCell className="font-medium">dev-staging-test</TableCell>
            <TableCell className="font-mono text-xs text-muted-foreground">sk-moark-102...8f</TableCell>
            <TableCell className="text-center">
              <Badge variant="paused">已冻结</Badge>
            </TableCell>
            <TableCell className="text-xs text-muted-foreground">2026-10-28</TableCell>
            <TableCell className="text-right">
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  ),
};
