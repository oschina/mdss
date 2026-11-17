import type { Meta, StoryObj } from "@storybook/react";
import { DataTableShell } from "@/blocks/data-table-shell";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Plus } from "lucide-react";

/**
 * ## MDSS Agent 规范摘要 (DataTableShell)
 *
 * - **核心铁律**：用于规范包装数据表格、顶部过滤行与底部标准分页条。
 */
const meta = {
  title: "Blocks/DataTableShell",
  component: DataTableShell,
  parameters: {
    layout: "padded",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System",
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof DataTableShell>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    children: null,
  },
  render: () => (
    <div className="w-[800px] p-6 border rounded-lg bg-card">
      <DataTableShell
        toolbar={
          <div className="flex justify-between items-center pb-2">
            <div className="relative w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input placeholder="搜索凭证别名..." className="pl-9 h-9 text-xs" />
            </div>
            <Button size="sm">
              <Plus className="w-4 h-4 mr-1.5" /> 生成新密钥
            </Button>
          </div>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>名称</TableHead>
              <TableHead>前缀标识</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>用量配额</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell className="font-semibold">production-gateway</TableCell>
              <TableCell className="font-mono text-xs">sk-moark-992...11</TableCell>
              <TableCell><Badge variant="running">活跃</Badge></TableCell>
              <TableCell className="font-mono text-xs">12.4M / 50M</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="font-semibold">staging-cluster</TableCell>
              <TableCell className="font-mono text-xs">sk-moark-314...89</TableCell>
              <TableCell><Badge variant="running">活跃</Badge></TableCell>
              <TableCell className="font-mono text-xs">1.8M / 10M</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </DataTableShell>
    </div>
  ),
};
