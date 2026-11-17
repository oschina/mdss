# 模板规范：财务开票与计费中心 (billing-invoices)

> **对应生产原稿**：Figma 官方业务原稿 `费用中心 / 开票申请`  
> **核心定位**：企业级财务结算与发票管理页面。聚合可开票金额大字号横幅、时间区间快速筛选与开放式开票流水列表。

---

## 1. 结构与区块编排 (Blocks Composition)

```text
NavShell (全局双壳布局: 顶栏 60px 居中 + 侧边栏 40px 锁定项)
  └── PageHeader (标题、三级面包屑)
  └── InvoiceSummaryBanner (开票横幅: 32px 金额展示、可开票与未结算对比、全页唯一 Primary 开票按钮)
  └── DataTableShell (开放式无边框表格)
        ├── Toolbar (DateRangePicker 快速区间筛选 + 导出记录按钮)
        └── Table Body (申请单号、抬头、等宽金额 text-right font-mono、状态、电子发票下载)
```

---

## 2. 必须遵守的 3 条核心铁律

1. **[金额严格等宽靠右对齐]**：开票金额列必须使用 `text-right font-mono font-medium`，单行防折行；
2. **[千分位与货币清洗防崩溃]**：开票计算与金额展示严格使用 `parseCurrencyNumber` 规范清洗，避免逗号或符号导致解析错误；
3. **[0 元与不可开票自动禁用]**：可开票额度为 0 时，主开票按钮强制禁用并提示原因，杜绝空单提交。

---

## 3. CLI 脚手架调用

```bash
# 复制脚手架至宿主项目
node MDSS/scripts/mdss-build.js template billing-invoices --scaffold src/pages/billing

# 输出极简空间骨架 (Prompt 注入模式)
node MDSS/scripts/mdss-build.js template billing-invoices --skeleton
```
