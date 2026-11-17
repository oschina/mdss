# 模板规范：工作台全局总览 (console-overview)

> **对应生产原稿**：Figma 官方原稿 `工作台 (0:1 / 923:11603)`  
> **核心定位**：登录 MoArk 云平台后的控制台第一站，聚合核心指标监控、时序趋势图表、配额消耗进度与最近部署实例流水。

---

## 1. 结构与区块编排 (Blocks Composition)

```text
NavShell (全局双壳布局: 顶栏 60px 居中 + 侧边栏 40px 锁定项)
  └── PageHeader (标题、面包屑、费用账单二级入口、唯一 Primary 部署按钮)
  └── OverviewMetricGrid (4 列响应式关键指标卡片网格: 趋势颜色语义 emerald/rose)
  └── Grid (2/3 + 1/3)
        ├── UsageTrendChart (时序调用吞吐监控: 原生 SVG 贴边 Tooltip)
        └── QuotaUsageCard (GPU/Token 配额消耗进度)
  └── DataTableShell (开放式无边框表格: 实例名称、规格、运行状态、等宽单价)
```

---

## 2. 必须遵守的 3 条核心铁律

1. **[单页唯一 Primary]**：整个工作台页面仅右上方“部署新实例”为实心 Primary 按钮，次要操作（费用账单、表格操作项）一律采用 `outline` 或 `ghost` 变体；
2. **[侧边栏锁定 40px]**：左侧一级导航项严格执行 `h-10 px-3 py-2`，激活态采用中性灰底深色字（`bg-slate-100 text-slate-900`），绝不全行染蓝；
3. **[金额等宽右对齐]**：表格中的单价（`¥ 68.00 / h`）与指标中的支出（`¥ 12,450.00`）必须带 `font-mono text-right`，单行防折行。

---

## 3. CLI 脚手架调用

```bash
# 复制脚手架至宿主项目
node MDSS/scripts/mdss-build.js template console-overview --scaffold src/pages/overview

# 输出极简空间骨架 (Prompt 注入模式)
node MDSS/scripts/mdss-build.js template console-overview --skeleton
```
