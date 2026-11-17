# invoice-summary-banner

待开票汇总通栏横梁区块（Invoice Summary Banner）是 MoArk 控制台「财务中心 / 开票管理」页面的核心业务操作 Block。它基于生产设计原稿（Node `1:44758` / `1:44368`）抽取，以严格 70px 高度、浅灰底边线通栏横梁（`bg-slate-50`）贯通页面，左侧以加粗等宽大数字呈现待开票/已选开票总金额，右侧承载页面唯一实心 Primary 按钮（「申请开票」）或双动作控制，实现财务流水的清晰归纳与高效开票转化。

---

## 用途

常驻于开票流水列表顶部或底部操作条，为开发者与企业财务人员提供：
1. **待开票金额总览**：一目了然呈现可开票总额与可开票订单笔数；
2. **多选即时联动**：当用户在下方数据表格勾选不同账单条目时，横梁即时刷新为「已选开票金额：X 元 (已选 N 笔)」，杜绝金额错漏；
3. **单页唯一 Primary**：右侧坚决落实 MoArk 核心铁律，承载页面唯一实心 Primary 蓝底主按钮「申请开票」；
4. **双动作与防呆控制**：支持辅助次要动作（如「开票历史」或「清空选择」）；金额为 0 或未选择时自动禁用主动作，防止无效请求；
5. **骨架屏容灾**：初次异步拉取财务数据时呈现高度严格对齐的 70px 骨架横梁。

---

## 依赖的组件 (Components)

- **[`button`](../03-components/button.md)**：右侧唯一 Primary 主按钮（「申请开票」）与次要 Outline 动作。
- **[`badge`](../03-components/badge.md)**：笔数与选中项状态徽标。
- **[`skeleton`](../03-components/skeleton.md)**：70px 骨架屏加载态。
- **[`tooltip`](../03-components/tooltip.md)**：开票规则与说明提示。

---

## 真实视觉规范与 Token 映射

| 区域 / 元素 | 规范值 / Token | Tailwind 对应 | 业务含义 |
|---|---|---|---|
| **通栏横梁外壳** | **严格 70px 高度 (`h-[70px]`)，8px 圆角，浅灰底** | `h-[70px] w-full rounded-lg border border-slate-200/90 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-6 flex items-center justify-between shadow-sm` | 规整工业级横梁 |
| **发票正方图符** | 40×40px，浅蓝底 + 蓝色图标 | `w-10 h-10 rounded-lg bg-blue-100/70 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 flex items-center justify-center shrink-0` | 财务开票属性 |
| **金额前缀文案** | 14px (`--text-sm`), 中性灰，防折行 | `text-sm font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap` | 标签文案 |
| **开票金额大字** | **24px ~ 26px (`--text-2xl`), 加粗等宽数字 (`font-mono font-bold`)** | `font-mono text-2xl sm:text-[26px] font-bold tracking-tight text-foreground` | 核心金额主焦点 |
| **关联笔数角标** | 次级中性灰胶囊 / 激活蓝底白字 | `Badge variant="secondary"` / `Badge variant="default"` | 笔数统计 |
| **次要动作按钮** | 36px 高度 (`h-9`), Outline 边框 | `variant="outline" size="default" className="h-9 px-3.5"` | 次级操作 (开票历史/取消) |
| **唯一主按钮** | **36px 高度 (`h-9`), 单页唯一实心 Primary 蓝** | `variant="default" size="default" className="h-9 px-5 bg-primary text-primary-foreground font-medium"` | 申请开票核心动作 |

---

## 结构解构 (ASCII Diagram)

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ [🧾] 待开票金额： ¥ 12,450.00 元   [ 共 8 笔可开票 ] (ℹ️)         [ 开票历史 ]  [ 📄 申请开票 ] │ ← 严格 70px 通栏
└────────────────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ (勾选下方表格条目后动态联动)
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ [🧾] 已选开票金额： ¥ 4,800.00 元   [ 已选 3 笔 ] (ℹ️)           [ 清空选择 ]  [ 📄 申请开票(3) ] │
└────────────────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ (明细数据表格 data-table-shell)
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ [✓] INV-2026-001    算力实例租用        2026-11-10                    ¥ 3,200.00       │
│ [✓] INV-2026-002    Token 资源包充值    2026-11-08                    ¥ 1,600.00       │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 代码示例 (TSX)

```tsx
import React from "react";
import { Receipt, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function parseCurrencyNumber(val: number | string | undefined | null): number {
  if (val === undefined || val === null) return 0;
  if (typeof val === "number") return isNaN(val) ? 0 : val;
  const cleanStr = String(val).replace(/^[¥$￥€\s]+/, "").replace(/,/g, "").trim();
  const num = parseFloat(cleanStr);
  return isNaN(num) ? 0 : num;
}

export function formatCurrencyValue(val: number | string | undefined | null): string {
  const num = parseCurrencyNumber(val);
  return num.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function InvoiceSummaryBanner({
  amount = 0,
  currency = "¥",
  currencyUnit = "元",
  totalCount,
  selectedCount,
  selectedAmount,
  onPrimaryAction,
  secondaryActionText,
  onSecondaryAction,
  isLoading = false,
}: {
  amount?: number | string;
  currency?: string;
  currencyUnit?: string;
  totalCount?: number;
  selectedCount?: number;
  selectedAmount?: number | string;
  onPrimaryAction?: () => void;
  secondaryActionText?: string;
  onSecondaryAction?: () => void;
  isLoading?: boolean;
}) {
  const isSelected = selectedCount !== undefined && selectedCount > 0;
  const displayAmount = isSelected && selectedAmount !== undefined ? selectedAmount : amount;
  const numVal = parseCurrencyNumber(displayAmount);

  return (
    <div className="h-[70px] w-full rounded-lg border border-slate-200/90 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-6 flex items-center justify-between shadow-sm select-none">
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 rounded-lg bg-blue-100/70 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 flex items-center justify-center shrink-0">
          <Receipt className="w-5 h-5" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
            {isSelected ? "已选开票金额：" : "待开票金额："}
          </span>
          <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
            {currency} {formatCurrencyValue(displayAmount)} {currencyUnit}
          </span>
          {totalCount !== undefined && (
            <Badge variant="secondary" size="sm" className="ml-1 font-mono">
              共 {totalCount} 笔
            </Badge>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        {secondaryActionText && (
          <Button variant="outline" size="default" onClick={onSecondaryAction} className="h-9 px-3.5">
            {secondaryActionText}
          </Button>
        )}
        <Button
          variant="default"
          size="default"
          disabled={numVal <= 0}
          onClick={onPrimaryAction}
          className="h-9 px-5 bg-primary text-primary-foreground font-medium"
        >
          <FileText className="w-4 h-4 mr-1.5" />
          申请开票
        </Button>
      </div>
    </div>
  );
}
```
