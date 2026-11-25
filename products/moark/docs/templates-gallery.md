# MoArk 5 大生产级模板画廊 (Templates Gallery)

> **归属说明**：以下 5 套全页面模板直接取材于 **MoArk** 线上真实业务原稿（Figma FileKey: `6AExmD4DmJ0I8gHjfvQDri`），源码位于 `06-templates/`，已实现单源维护与 Storybook 实时预览。

---

## 5 大模板速查

| 模板 ID | 业务定位 | 核心区块 | 一键打包带走命令（含依赖组件与 MoArk 配色） |
|---|---|---|---|
| `console-overview` | 工作台全局总览 | `NavShell`、`OverviewMetricGrid`、`UsageTrendChart`、`QuotaUsageCard`、`DataTableShell` | `node scripts/mdss-build.js template console-overview --scaffold src/pages/dashboard --bundle --product moark` |
| `resource-market` | 算力与模型资源市场 | `HeroBanner`、`FilterChipGroup`、`ToolbarRow`、`ModelCard`、`FloatingActionButtons` | `node scripts/mdss-build.js template resource-market --scaffold src/pages/market --bundle --product moark` |
| `credential-management` | API 密钥与凭据治理 | `DataTableShell`、`ApiKeyDialogModal`、`CodeSnippetBox` | `node scripts/mdss-build.js template credential-management --scaffold src/pages/credentials --bundle --product moark` |
| `billing-invoices` | 财务开票与计费中心 | `InvoiceSummaryBanner`、`DateRangePicker`、`DataTableShell` | `node scripts/mdss-build.js template billing-invoices --scaffold src/pages/billing --bundle --product moark` |
| `provisioning-wizard` | 算力选配与部署向导 | `Stepper`、`ConfigSpecSelector`、`Upload`、底部吸底操作栏 | `node scripts/mdss-build.js template provisioning-wizard --scaffold src/pages/wizard --bundle --product moark` |

---

## 提取纯净空间骨架 (`--skeleton`)

如果只需让 AI 复用页面空间布局与插槽结构（避免受几百行示例假数据干扰），可提取纯净骨架：

```bash
node scripts/mdss-build.js template console-overview --skeleton
```

```tsx
<NavShell activePath="/dashboard">
  <PageHeader title="工作台总览" actions={<Button variant="default">部署新实例</Button>} />
  <OverviewMetricGrid items={/* Slot: 核心业务指标 */} />
  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
    <div className="lg:col-span-2"><UsageTrendChart data={/* Slot: 趋势图 */} /></div>
    <div className="lg:col-span-1"><QuotaUsageCard /></div>
  </div>
  <DataTableShell>{/* Slot: 近期动态主表 */}</DataTableShell>
</NavShell>
```
