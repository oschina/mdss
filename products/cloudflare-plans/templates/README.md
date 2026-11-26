# Cloudflare Plans — 产品级页面模板层 (templates/)

> 覆盖同源多页实测的核心代表路由（`/`、`/plans/`、`/products/`、`/solutions/` & `/sase`、`/resource-hub/`），全部复用 `ProductAppShell`（含实测 Header + Footer）与阶段 2 全站真实业务区块。

| 模板 ID | 源码文件 | 对应源站路由 | 拼装区块 |
|---|---|---|---|
| `home-overview` | `templates/home-overview.tsx` | `/` | `ProductAppShell` + Home Hero + `RegionEarthPillars` + `CustomerProofSection` + `PrimitivesCatalogGrid` + `BuildCtaBanner` |
| `pricing-plans` | `templates/pricing-plans.tsx` | `/plans/` | `ProductAppShell` + `PricingHeroTabs` + `PricingTierGrid` + `FeatureComparisonMatrix` + `AddonsGrid` + `CustomerProofSection` + `PrimitivesCatalogGrid` + `BuildCtaBanner` |
| `platform-overview` | `templates/platform-overview.tsx` | `/products/` | `ProductAppShell` + Platform Hero + `PrimitivesCatalogGrid` + `BuildCtaBanner` |
| `solutions-sase` | `templates/solutions-sase.tsx` | `/solutions/`, `/sase` | `ProductAppShell` + SASE Hero + `SolutionsResourceGrid` + `FaqAccordionSection` + `CustomerProofSection` + `BuildCtaBanner` |
| `resources-hub` | `templates/resources-hub.tsx` | `/resource-hub/` | `ProductAppShell` + Resource Hub Hero + `SolutionsResourceGrid` + `BuildCtaBanner` |
