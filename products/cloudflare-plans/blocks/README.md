# Cloudflare Plans — 产品级业务区块层 (blocks/)

> 壳层范式：`top-only` | 顶栏高度：`72px` | 导航对齐：`center` | 按钮圆角：`9999px` (pill)
> 阶段 2 已基于 6 个同源代表页面（`/plans/`、`/`、`/products/`、`/solutions/`、`/resource-hub/`、`/sase`）的实测区块与截图，按全站覆盖率抽象出 11 项 Cloudflare 专属真实业务区块（含实测 Header + Footer）。

| 积木 ID | 源码文件 | 用途与来源 | 更新日期 |
|---|---|---|---|
| `app-shell` | `blocks/app-shell.tsx` | 源站实测纯顶栏壳层 + 全站真实 `ProductFooter`（72px 顶栏、居中导航、橙色云朵 Logo、多列页脚） | 2026-11-26 |
| `pricing-hero-tabs` | `blocks/pricing-hero-tabs.tsx` | 定价页居中 Hero 与 3 类平台胶囊切换 Tab（Network & CDN / SASE / Compute） | 2026-11-26 |
| `pricing-tier-grid` | `blocks/pricing-tier-grid.tsx` | 4 列 / 3 列套餐定价卡片网格（Free / Pro / Business / Contract） | 2026-11-26 |
| `feature-comparison-matrix` | `blocks/feature-comparison-matrix.tsx` | 可折叠套餐特性对比矩阵（Compare all features + Expand/Collapse all） | 2026-11-26 |
| `addons-grid` | `blocks/addons-grid.tsx` | 增值服务 3 列卡片网格（Get more from Cloudflare: Argo / Load Balancing / Stream / APO / Cache Reserve / Log Explorer） | 2026-11-26 |
| `customer-proof-section` | `blocks/customer-proof-section.tsx` | 跨页信任指标与客户证言区块（1 in 5 sites / 45% Fortune 500 + Shopify 证言卡） | 2026-11-26 |
| `region-earth-pillars` | `blocks/region-earth-pillars.tsx` | 首页全球网络三支柱（Region: Earth — Run everywhere / anywhere / at massive scale） | 2026-11-26 |
| `primitives-catalog-grid` | `blocks/primitives-catalog-grid.tsx` | 开发者平台 3 列原子能力网格（Workers / Durable Objects / Containers / Browser Rendering / Sandboxes / R2） | 2026-11-26 |
| `solutions-resource-grid` | `blocks/solutions-resource-grid.tsx` | 带分类筛选的解决方案与技术资源 3 列卡片网格（覆盖 `/solutions/`、`/resource-hub/`、`/sase`） | 2026-11-26 |
| `faq-accordion-section` | `blocks/faq-accordion-section.tsx` | 可折叠常见问答区块（Cloudflare SASE & Platform FAQs） | 2026-11-26 |
| `build-cta-banner` | `blocks/build-cta-banner.tsx` | 全站共享底部开发者转化 CTA 横幅（Build without boundaries） | 2026-11-26 |
