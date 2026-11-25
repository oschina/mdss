# Table

shadcn/ui `table` 数据表格组件。基于 MoArk 语义 Token 构建，用于展示结构化的多行多列二维数据集合（如 Token 资源包资产、API 密钥列表、计费流水账单、算力容器实例明细）。

---

## 何时用 / 何时不用

- **用于**：
  - 属性多于 3 项、需要跨列对齐比较的大量数据集合。
  - 需要单列排序、批量选择（Checkbox）、列宽对齐、分页或主从折叠展开的数据密集型场景。
- **不要用于**：
  - 核心属性较少但需要极强卡片化视觉吸引力的展示（如可用模型推荐，改用 [`card`](./card.md) 或 [`model-card`](../04-blocks/model-card.md)）。
  - 单维度的简单垂直列表（改用带分割线的简单 List）。

---

## 默认变体与边框形态 (Variants)

默认变体为 **`open`（开放式）**。MoArk 表格原生支持两种外围边框形态：

1. **`open`（开放式，默认推荐）**：
   - **视觉特征**：**无外围边框与圆角外壳**，仅保留表头底线及数据行之间的横向分割线（`border-b border-border`）。
   - **适用场景**：控制台主工作区、页面级全宽数据列表（如 Token 资源包页、账单流水页、密钥管理页）。使页面呈现通透、轻盈的工业级呼吸感，避免“盒子套盒子”。
2. **`bordered`（四周包边式）**：
   - **视觉特征**：外层带有 1px 细边框与 8px 圆角外壳（`rounded-md border border-border`）。
   - **适用场景**：独立卡片内部内嵌的小型摘要表格、弹窗模态框内部的数据对比表。

---

## 真实业务数据单元格范式 (Cell Paradigms)

在真实业务（如 Token 资源包管理）中，单元格不只是纯文本，需遵循以下 6 类标准排版范式，且**关键数据列与操作列强制锁定单行防折行（`whitespace-nowrap`）**：

| 数据类型 | 视觉规范与排版要求 | 真实类名示范 | 业务示例 |
|---|---|---|---|
| **1. 编号 / 标识符** | 等宽字体、微小字号、中性浅灰，强制单行 | `font-mono text-xs text-muted-foreground whitespace-nowrap` | 资源包编号 `D5EAGU5K3S1C`、Trace ID |
| **2. 实体 / 服务主列** | 中等字重正文黑，可带次要外链跳转图标，单行防折 | `font-medium text-foreground inline-flex items-center gap-1.5 whitespace-nowrap` | `全模型 Token 资源包` + `ExternalLink` |
| **3. 金额 / 配额数值** | **严格右对齐 + 等宽字体 + 强制单行**，防数字与单位拆断 | `text-right font-mono text-sm font-medium whitespace-nowrap` | `1,000,000.00 元`、`978,203.84 元` |
| **4. 复合人员 / 归属** | 24px 圆形头像(shrink-0) + 姓名 + 弱化灰色部门，强制单行 | `flex items-center gap-2 text-sm flex-nowrap whitespace-nowrap` | 头像 + `曾凯圳 (公有云/产品)` |
| **5. 状态胶囊** | 浅底无边框轻量胶囊，**状态色严格隔离**，禁止折行 | `inline-block rounded px-2 text-xs leading-6 whitespace-nowrap` | 生效中(绿)、已用完(红)、已到期(中性灰) |
| **6. 操作列** | 固定列宽，纯文字链接水平排列，**强制单行防堆叠** | `flex items-center gap-3 text-sm flex-nowrap whitespace-nowrap` | `续费`、`订单`、`调用详情` |

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **表头高度** | **严格 40px (`h-10`)** | `h-10 px-4 text-left align-middle` | 表头统一高度 |
| **表头底色** | `--slate-50` / `--muted` (`dark:bg-slate-900/50`) | `bg-muted/50` | 极浅灰底增强区分度 |
| **表头文字** | 12px (`--text-xs`), 中等字重，浅中性灰 | `text-xs font-medium text-muted-foreground` | 规整说明文字 |
| **数据行高** | 48px ~ 56px | `px-4 py-3.5 align-middle` | 保证数据行充盈适度 |
| **横向分割线** | 1px 实线 `--border` | `border-b border-border` | 仅保留水平分割线，严禁垂直线 |
| **行悬浮态** | 浅灰 `--slate-50` (`dark:bg-slate-800/50`) | `hover:bg-muted/50 transition-colors` | 视线对齐增强 |
| **文字对齐** | 文本居左，金额/数值居右，操作依场景定 | `text-left` / `text-right` | **金额列表头与单元格必须同时 `text-right`** |

---

## 好例子

### 好例子 1：开放式业务资产表格（推荐）

```tsx
// 规范的开放式 Token 资源包表格（variant="open"）
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ExternalLink } from "lucide-react";

export function TokenPackagesTable() {
  return (
    <Table variant="open">
      <TableHeader>
        <TableRow className="bg-muted/50 border-b border-border">
          <TableHead className="w-[140px]">编号</TableHead>
          <TableHead>服务</TableHead>
          <TableHead className="w-[100px]">状态</TableHead>
          <TableHead className="text-right w-[140px]">总额</TableHead>
          <TableHead className="text-right w-[140px]">余额</TableHead>
          <TableHead className="w-[180px]">创建人</TableHead>
          <TableHead className="w-[160px]">购买时间</TableHead>
          <TableHead className="w-[180px]">操作</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell className="font-mono text-xs text-muted-foreground">
            D5EAGU5K3S1C
          </TableCell>
          <TableCell>
            <a
              href="/packages/1910"
              className="font-medium text-foreground hover:text-primary inline-flex items-center gap-1.5"
            >
              全模型 Token 资源包
              <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
            </a>
          </TableCell>
          <TableCell>
            <Badge variant="secondary" className="bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
              已到期
            </Badge>
          </TableCell>
          <TableCell className="text-right font-mono font-medium">
            1,000,000.00 元
          </TableCell>
          <TableCell className="text-right font-mono font-medium text-slate-900 dark:text-slate-100">
            978,203.84 元
          </TableCell>
          <TableCell>
            <div className="flex items-center gap-2">
              <Avatar className="h-6 w-6">
                <AvatarFallback className="text-[10px] bg-primary/10 text-primary">红</AvatarFallback>
              </Avatar>
              <span className="text-sm">红薯</span>
            </div>
          </TableCell>
          <TableCell className="text-xs text-muted-foreground">
            2026-08-09 16:31
          </TableCell>
          <TableCell>
            <div className="flex items-center gap-3 text-sm">
              <a href="#renew" className="text-primary hover:underline font-medium">续费</a>
              <a href="#orders" className="text-primary hover:underline font-medium">订单</a>
              <button className="text-primary hover:underline font-medium">调用详情</button>
            </div>
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误 1：强制给全宽页面级大表格套上死板的卡片厚边框与大圆角，造成“盒子套盒子”
<div className="rounded-xl border-2 border-slate-300 p-4">
  <Table>...</Table>
</div>

// ❌ 错误 2：金额数值左对齐、使用变宽普通字体，且操作列使用彩色实心主按钮
<TableHead>总额</TableHead>
<TableCell className="text-left font-sans">1000000 元</TableCell>
<TableCell>
  <Button variant="default">续费</Button> {/* 违反页面唯一主按钮铁律，表格行内严禁堆砌实心 Primary 按钮 */}
</TableCell>

// ❌ 错误 3：遗漏 whitespace-nowrap 导致宽度不足时文字被挤压折行（如金额“元”字掉行、名字汉字被拆断、操作列折成两行）
<TableCell className="text-right">1,000,000.00 元</TableCell>
<TableCell>
  <div className="flex gap-3">
    <a>续费</a><a>订单</a><button>调用详情</button>
  </div>
</TableCell>

// ❌ 错误 4：引入纵向粗边框分隔列
<Table className="divide-x border">...</Table>
```
