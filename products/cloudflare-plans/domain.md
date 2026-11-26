# Cloudflare Plans — 业务词典与领域语境

> 产品简介：Transparent pricing for Cloudflare compute, storage, AI, and more — pay for what you use.
> 默认语言：`en` | 默认主题：`light`
> 来源：`source/dom-skeletons/plans_.txt` 与 `source/evidence.md` 中对 `/plans/` 的实测；价格为本次扫描时页面展示值，使用前应重新核对线上页面。

## 核心实体与字段

| 术语 / 字段 | 业务含义与实测样例 |
|---|---|
| Platform category | 价格目录的一级分类：`Network & CDN`、`SASE / Zero Trust`、`Compute & Storage`。 |
| Plan | 某类产品下的套餐选择。入口页展示 `Free`、`Pro`、`Business`、`Contract` 四档；其中 Contract 的价格为自定义报价。 |
| Billing cadence | 账单周期与报价说明。页面在 Pro、Business 档显示按年付与按月付价格，例如 Pro 显示 `$20/mo billed annually` 或 `$25/mo billed monthly`。 |
| Feature | 用于对比套餐覆盖能力的条目，示例：`Fast, Easy-to-use DNS`、`Unmetered DDoS Protection`、`CDN`、`Universal SSL Certificate`。 |
| Feature group | 可折叠的功能分类，实测示例为 `Core Features`。 |
| Plan price | 套餐价格金额或报价类型。展示样例：Free `$0`、Pro `$20` / `$25` 每月、Business `$200` / `$250` 每月、Contract `Custom`；币种为页面展示的美元。 |
| Signup action | 套餐卡片中的 `Get started`，引导至 Cloudflare Dashboard 注册，并可附带套餐代码参数。Contract 显示 `See plans`，链接至 Enterprise plans。 |

## 页面交互与状态

- 分类标签通过 tab 切换当前产品类别；窄屏提供 `Platform categories` 下拉选择。
- 对比表支持 `Expand all`，功能分组也可独立展开或收起。
- 套餐价格会随账单周期说明变化；建档页面可见年付与月付报价，但未发现独立的周期切换控件。
- 该公开营销页未暴露账号内订阅生命周期或订单状态流转；后续页面不要臆造 `Active`、`Past due` 等客户账单状态。

## 运营与文案约束

- UI 文案保持英文并沿用源站术语；套餐、币种、计费周期与功能覆盖范围需明确对应。
- 价格属于时效信息，复用前重新核对 Cloudflare 当前价格页；不得把本次抓取值当作长期固定配置。
- 不编造套餐特性、性能指标、折扣或客户订阅状态；源站没有证据的字段须明确标记待确认。
