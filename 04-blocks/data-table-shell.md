# data-table-shell

通用数据表格区块（Data Table Shell）是 MoArk 控制台用于批量展示、筛选、排序与维护结构化实体的核心高内聚 Block，广泛应用于 API 密钥列表、算力容器实例、订单账单记录与审计日志。

---

## 用途

承载多行业务资产的综合操作面板，为用户提供：
1. **行内批量操作条**：支持复选框全选、批量停用/导出；
2. **多列结构化排版**：固定表头、列排序、等宽代码字体展示；
3. **行末综合动作菜单**：`...` 复合操作下拉（包含编辑、复制、下线与红色危险删除）；
4. **内置空状态与加载状态**：无数据时优雅兜底，加载时行内骨架屏占位；
5. **底部标准化分页栏**：统一高度 36px (`h-9`) 的前后翻页与总条目统计。

---

## 依赖的组件 (Components)

- **[`table`](../03-components/table.md)**：数据表骨架。
- **[`checkbox`](../03-components/checkbox.md)**：行选择。
- **[`badge`](../03-components/badge.md)**：状态呈现。
- **[`dropdown-menu`](../03-components/dropdown-menu.md)**：行末操作下拉。
- **[`pagination`](../03-components/pagination.md)**：翻页条。
- **[`skeleton`](../03-components/skeleton.md)**：加载占位。
- **[`empty`](../03-components/empty.md)**：空状态。

---

## 真实视觉规范与 Token 映射

| 区域 / 元素 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **表格外壳** | 8px 圆角，浅灰边框，溢出隐藏 | `rounded-lg border border-border overflow-hidden bg-card` | 标准卡片级外壳 |
| **表头规范** | **严格 40px 高度 (`h-10`)，极浅灰底** | `h-10 bg-muted/50 text-xs font-medium text-muted-foreground` | 规整表头 |
| **数据行规范** | 48px ~ 52px 行高，悬浮微加深 | `h-12 border-b border-border hover:bg-muted/40 transition-colors` | 适度触控与阅读 |
| **代码/哈希列** | 12px 等宽字体 (`--font-mono`) | `font-mono text-xs text-slate-600 dark:text-slate-300` | 密钥/ID 专用 |
| **状态列** | 标准 20px 高度反色/微底胶囊 | 严格对齐 `badge.md` 规范 | 隔离运行态与营销态 |
| **底部分页栏** | 上下内边距 12px，两端对齐 | `p-4 flex items-center justify-between border-t border-border` | 数据统计与翻页 |

---

## 结构解构 (ASCII Diagram)

```
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│ [ ]  名称与别名        ID / Key 标识        状态          创建时间         吞吐用量     [操作]   │ ← 40px 表头
├──────────────────────────────────────────────────────────────────────────────────────────────┤
│ [✓]  Agent-Production  sk-moark-92a1...    [ 生效中 ]    2026-11-10 14:00  12.4M        [ ... ]  │ ← 数据行 (48px)
│ [ ]  Dev-Worker-Test   sk-moark-41b2...    [ 暂停中 ]    2026-11-09 09:30  0.8M         [ ... ]  │
├──────────────────────────────────────────────────────────────────────────────────────────────┤
│ 已选择 1 项 / 共 24 条记录                                             [ < 上一页 ] [ 1 ] [ 下一页 > ] │ ← 底部分页条
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 代码示例 (TSX)

```tsx
import React from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, Edit, Trash2, Copy } from "lucide-react";

export interface DataRow {
  id: string;
  name: string;
  identifier: string;
  status: "running" | "paused" | "error";
  statusText: string;
  createdAt: string;
}

export function DataTableShell({
  rows,
  isLoading = false,
}: {
  rows: DataRow[];
  isLoading?: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50 h-10">
              <TableHead className="w-12 px-4">
                <Checkbox aria-label="全选" />
              </TableHead>
              <TableHead>名称</TableHead>
              <TableHead>标识凭据</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>创建时间</TableHead>
              <TableHead className="text-right px-4">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id} className="h-12 hover:bg-muted/40 transition-colors">
                <TableCell className="px-4">
                  <Checkbox aria-label={`选择 ${row.name}`} />
                </TableCell>
                <TableCell className="font-medium text-foreground">{row.name}</TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {row.identifier}
                </TableCell>
                <TableCell>
                  <Badge
                    variant="outline"
                    className={
                      row.status === "running"
                        ? "bg-green-50 text-green-600 border-green-200 dark:bg-green-950/40 dark:text-green-400"
                        : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800"
                    }
                  >
                    {row.statusText}
                  </Badge>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">{row.createdAt}</TableCell>
                <TableCell className="text-right px-4">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 p-0">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem className="gap-2 cursor-pointer">
                        <Edit className="h-4 w-4" /> 编辑别名
                      </DropdownMenuItem>
                      <DropdownMenuItem className="gap-2 cursor-pointer">
                        <Copy className="h-4 w-4" /> 复制密钥
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="gap-2 cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive">
                        <Trash2 className="h-4 w-4" /> 撤销删除
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between px-2 text-xs text-muted-foreground">
        <span>共 {rows.length} 条记录</span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="h-8 px-3" disabled>
            上一页
          </Button>
          <Button variant="outline" size="sm" className="h-8 px-3">
            下一页
          </Button>
        </div>
      </div>
    </div>
  );
}
```
