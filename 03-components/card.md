# Card (卡片容器)

shadcn/ui `card` 基础容器组件。MoArk 控制台用于组织区块、承载独立数据单元的最核心基石。

## 何时用 / 何时不用

- **用于**：
  - 承载具有独立语义的一组数据与关联操作（如单个 AI 模型的概览卡片、一个集群实例的状态卡、一块指标统计看板）。
- **不要用于**：
  - 高度密集的同构表格数据（改用 `table`）。
  - 极简单的单行平铺列表（直接用分隔线或无底色的列表项即可，不要给每个简单列表项都套一张 Card）。
  - 嵌套 Card（不要在 Card 内部再套 Card，会造成无意义的视觉层级堆叠与内外边距混乱）。

---

## 默认变体

`default`：标准 8px 圆角卡片外壳，浅色白底、1px 中性细边框，提供统一内边距与自适应悬停微投影。

---

## 真实视觉规范与 Token 映射

- **圆角**：`8px`（`--radius-card` / `--radius-md`），Tailwind `rounded-lg`。
- **边框**：`1px` 细边框，浅色 `--border` (`--slate-200`)，深色 `var(--border)`。
- **背景**：`bg-card text-card-foreground`。
- **内边距规范**：
  - 紧凑/网格卡片（如 `model-card`）：四边 `16px` (`p-4` / `--space-4`)。
  - 标准内容看板/表单卡：四边 `24px` (`p-6` / `--space-6`)。
- **阴影 (Elevation)**：
  - 默认态通常无投影或微投影 `shadow-xs` / `shadow-sm`。
  - Hover 态：`hover:shadow-sm hover:border-slate-300 dark:hover:border-slate-700`。

---

## 组成部件 (Sub-components)

shadcn/ui Card 提供了清晰的语义切分：
- `Card`：最外层边框容器。
- `CardHeader`：顶部容器，通常内含标题与描述（默认间距 `space-y-1.5`）。
- `CardTitle`：标题（默认字号 16px/18px，`font-semibold`）。
- `CardDescription`：副标题/简介（次要文字色 `text-muted-foreground text-sm`）。
- `CardContent`：主体内容区。
- `CardFooter`：底部操作栏或标签区（通常 `flex items-center pt-0`）。

---

## 代码示例 (TSX)

```tsx
import React from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function SimpleMetricCard({
  title,
  value,
  change,
}: {
  title: string;
  value: string;
  change: string;
}) {
  return (
    <Card className="rounded-lg border border-border bg-card text-card-foreground p-6 shadow-xs">
      <CardHeader className="p-0 pb-2">
        <CardDescription className="text-sm text-muted-foreground">{title}</CardDescription>
        <CardTitle className="text-2xl font-bold tracking-tight">{value}</CardTitle>
      </CardHeader>
      <CardContent className="p-0 pt-1">
        <p className="text-xs text-muted-foreground">{change}</p>
      </CardContent>
    </Card>
  );
}
```

---

## 好例子与坏例子

### 好例子
```tsx
// ✅ 语义清晰，使用预设的语义变量，统一圆角 (rounded-lg) 与内边距
<Card className="p-4 rounded-lg border border-border bg-card text-card-foreground">
  <div className="flex items-center justify-between">
    <h4 className="text-base font-semibold">Qwen-72B</h4>
    <span className="text-xs text-muted-foreground">¥0.012/k</span>
  </div>
</Card>
```

### 坏例子
```tsx
// ❌ 坏例子 1：卡片嵌套卡片（Card in Card），造成边框重叠与边距混乱
<Card className="p-6">
  <CardTitle>模型列表</CardTitle>
  {/* 错误：外层卡片内不应再套边框卡片，改用纯行列表或直接网格平铺 */}
  <Card className="p-4 border">
    <div>DeepSeek-V3</div>
  </Card>
</Card>

// ❌ 坏例子 2：硬编码私有圆角（如 20px）和死黑底色
<div style={{ borderRadius: "20px", background: "#000" }}>...</div>
```
