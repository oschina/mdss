# Cloudflare — 阶段 2 语义抽象任务简报 (source/synthesis-brief.md)

> 生成时间：2026-11-27 | 产品 ID：`cloudflare` | 默认语言：`en` | 默认主题：`light`
> **强制要求**：阶段 1 脚本仅完成了 Foundations Token、真实 BrandLogo、真实 AppShell（含 Footer）与多页源站实测证据抓取。**请不要直接向用户汇报“建档完成”**，请立即基于下方多页实测素材完成阶段 2，按**全站覆盖率**抽象所有真实可复用的产品专属 Blocks、Templates、对应 Stories 并填实 `domain.md`。

## 1. 阶段 1 已实测的 7 维 Foundations 设计基线
- **Color（浅色主色 / 背景 / 文字）**：`17 100% 56%` / `0 0% 100%` / `0 0% 15%`
- **Color（暗色主色 / 背景 / 文字）**：`17 100% 61%` / `0 2% 8%` / `17 37% 91%`
- **Typography（Display / Heading / Title / Body / Label / Caption）**：`56px` / `56px` / `19px` / `16px` / `16px` / `14px`（强调字重 `500`）
- **Spacing & Size（容器最大宽 / 卡片内边距 / 区块留白 / 按钮与控件高度）**：`1480px` / `默认` / `96px` / `42px` / `默认`
- **Shape（控件圆角 / 卡片圆角 / 浮层圆角 / 边框线宽）**：`9999px` / `8px` / `6px` / `1px`
- **Elevation（Low / Med / High）**：`默认` / `measured` / `默认`
- **Icons（默认尺寸 / 描边粗细）**：`16px` / `1.5`
- **Motion & Interaction（Fast / Normal / Panel / Easing / Active Scale / Focus Ring）**：`200ms` / `200ms` / `300ms` / `cubic-bezier(0.19, 1, 0.22, 1)` / `0.986` / `1px`
- **壳层与顶栏**：`top-only` | 顶栏高度 `72px` | 导航对齐 `center` | 顶栏搜索 `无` | 实测页脚 `有 (8 组链接)`
- **入口页首屏截图**：`products/cloudflare/source/reference-desktop.png`
- **入口页整页长截图**：`products/cloudflare/source/reference-fullpage.png`
- **多页区块结构数据**：`products/cloudflare/source/page-sections.json`（已实测 **6** 个代表页面）
- **交互状态与动效数据**：`products/cloudflare/source/interactions.json`（顶栏子菜单 3 组 | 动效 `200ms / cubic-bezier(0.19, 1, 0.22, 1)`）
- **多页截图目录**：`products/cloudflare/source/screenshots/`
- **页面 DOM 骨架**：`products/cloudflare/source/dom-skeletons/`

## 2. 源站多页实测真实业务区块（跨页归并去重，完整抽象为 `blocks/*.tsx`）

### 路由 `/plans/` — Pricing（截图：`products/cloudflare/source/reference-fullpage.png`）
| # | 推断类型 | 真实标题 | 布局形态 | 交互特征 | 关键 CTA / 子项 |
|---:|---|---|---|---|---|
| 1 | `hero` | Scale predictably | `single-column` (0项) | Tabs | Network & CDN · SASE / Zero Trust |
| 2 | `comparison-table` | Basin | `table` (3项) | Table | Basin Pipelines · Basin Catalog · Basin SQL |
| 3 | `pricing-grid` | Get more from Cloudflare | `grid-3col` (8项) | - | Smart Shield + Argo Smart Routing · Load Balancing · Stream |
| 4 | `content-section` | Cloudflare powers1 in 5 sites on the Internet | `grid-2col` (1项) | - | “For Shopify, the real challenge is not about how many different |
| 5 | `content-section` | “For Shopify, the real challenge is not about how many different pieces of complex technology we can use but the opposit | `grid-2col` (0项) | - | - |
| 6 | `content-section` | Powerful primitives, seamlessly integrated. | `single-column` (0项) | - | - |
| 7 | `content-section` | - | `grid-3col` (0项) | - | Browser Run Automated browsers · Containers Any language, anywhere |
| 8 | `content-section` | Build without boundaries | `single-column` (0项) | - | Start building for free · View docs |

### 路由 `/products/` — Products | Cloudflare（截图：`products/cloudflare/source/screenshots/products.png`）
| # | 推断类型 | 真实标题 | 布局形态 | 交互特征 | 关键 CTA / 子项 |
|---:|---|---|---|---|---|
| 1 | `hero` | Cloudflare Products | `single-column` (0项) | Tabs | All Products · Compute |
| 2 | `pricing-grid` | - | `grid-4col` (0项) | - | - |
| 3 | `content-section` | Build without boundaries | `single-column` (0项) | - | Start building for free · View docs |

### 路由 `/solutions/` — Solutions | Cloudflare（截图：`products/cloudflare/source/screenshots/solutions.png`）
| # | 推断类型 | 真实标题 | 布局形态 | 交互特征 | 关键 CTA / 子项 |
|---:|---|---|---|---|---|
| 1 | `hero` | Cloudflare Solutions | `single-column` (0项) | - | - |
| 2 | `content-section` | - | `grid-3col` (0项) | - | - |
| 3 | `content-section` | Build without boundaries | `single-column` (0项) | - | Start building for free · View docs |

### 路由 `/resource-hub/` — Resources | Cloudflare（截图：`products/cloudflare/source/screenshots/resource-hub.png`）
| # | 推断类型 | 真实标题 | 布局形态 | 交互特征 | 关键 CTA / 子项 |
|---:|---|---|---|---|---|
| 1 | `hero` | Cloudflare Resources | `single-column` (0项) | - | - |
| 2 | `content-section` | - | `grid-3col` (0项) | - | - |
| 3 | `content-section` | Build without boundaries | `single-column` (0项) | - | Start building for free · View docs |

### 路由 `/` — Cloudflare: Build for the agent era（截图：`products/cloudflare/source/screenshots/index.png`）
| # | 推断类型 | 真实标题 | 布局形态 | 交互特征 | 关键 CTA / 子项 |
|---:|---|---|---|---|---|
| 1 | `hero` | Everything we learned from powering 20% of the Internet—yours by default | `single-column` (0项) | - | Start building for free |
| 2 | `content-section` | Region: Earth | `single-column` (3项) | - | Run everywhere · Run anywhere · Run at massive scale |
| 3 | `content-section` | Cloudflare powers 45% of the Fortune 500 | `grid-2col` (1项) | - | “For Shopify, the real challenge is not about how many different |
| 4 | `content-section` | “For Shopify, the real challenge is not about how many different pieces of complex technology we can use but the opposit | `grid-2col` (0项) | - | - |
| 5 | `content-section` | Why choose Cloudflare | `single-column` (0项) | - | - |
| 6 | `content-section` | Fighting infra with “cloud” | `grid-2col` (1项) | - | Shipping withCloudflare |
| 7 | `content-section` | Pay onlywhen your code runs | `single-column` (0项) | - | - |
| 8 | `pricing-grid` | Pay for clean traffic | `grid-2col` (7项) | Tabs | Network & CDN · SASE / Zero Trust · $0 · $20 · $200 |
| 9 | `content-section` | Tailored to your team | `single-column` (0项) | - | - |
| 10 | `content-section` | Fits into your existing workflows | `single-column` (3项) | - | Enter · One network for users, apps, and data · Secure by default · Fast path to AI adoption |
| 11 | `content-section` | Build without boundaries | `single-column` (0项) | - | Start building for free · View docs |

### 路由 `/sase` — Cloudflare One | The agile SASE platform | Cloudflare（截图：`products/cloudflare/source/screenshots/sase.png`）
| # | 推断类型 | 真实标题 | 布局形态 | 交互特征 | 关键 CTA / 子项 |
|---:|---|---|---|---|---|
| 1 | `hero` | The agile SASE platform | `single-column` (0项) | - | Talk to an expert · Try Cloudflare One |
| 2 | `content-section` | - | `single-column` (0项) | - | - |
| 3 | `content-section` | Recognized by leading analysts | `single-column` (0项) | - | - |
| 4 | `content-section` | - | `grid-3col` (0项) | - | - |
| 5 | `content-section` | Organizations securing the future of work | `single-column` (0项) | - | - |
| 6 | `pricing-grid` | - | `grid-3col` (0项) | - | Read case study |
| 7 | `content-section` | Why a new approach to SASE | `single-column` (0项) | - | - |
| 8 | `content-section` | Complexity is the enemy of security | `grid-2col` (1项) | - | Read reference architecture · See SASE in action · Truly unified SASE |
| 9 | `content-section` | Deploy faster. Adapt instantly. | `single-column` (0项) | - | - |
| 10 | `content-section` | - | `grid-3col` (0项) | - | - |
| 11 | `content-section` | Architectures, unified by design | `single-column` (0项) | - | - |
| 12 | `content-section` | - | `single-column` (0项) | - | Safe AI Adoption · Remote Access |
| 13 | `content-section` | Proven outcomes at scale | `single-column` (0项) | - | - |
| 14 | `pricing-grid` | 35% | `grid-3col` (5项) | - | 90% · ~$5.2M · ~20% |
| 15 | `content-section` | Explore Cloudflare One | `single-column` (0项) | - | - |
| 16 | `content-section` | - | `grid-3col` (0项) | - | - |
| 17 | `content-section` | SASE solution packages | `single-column` (0项) | - | - |
| 18 | `content-section` | - | `grid-3col` (0项) | - | - |
| 19 | `faq` | Cloudflare SASE FAQs | `single-column` (0项) | - | - |
| 20 | `content-section` | - | `single-column` (0项) | - | What is Cloudflare One? |
| 21 | `content-section` | Cloudflare powers1 in 5 sites on the Internet | `grid-2col` (1项) | - | “For Shopify, the real challenge is not about how many different |
| 22 | `content-section` | “For Shopify, the real challenge is not about how many different pieces of complex technology we can use but the opposit | `grid-2col` (0项) | - | - |
| 23 | `content-section` | Build without boundaries | `single-column` (0项) | - | Start building for free · View docs |

## 3. 源站已发现代表路由清单
- `/plans/` (list) — Pricing
- `/` (dashboard) — Cloudflare: Build for the agent era
- `/products` (workspace) — Products | Cloudflare
- `/solutions` (workspace) — Solutions | Cloudflare
- `/resource-hub` (workspace) — Resources | Cloudflare
- `/sase` (workspace) — Cloudflare One | The agile SASE platform | Cloudflare
- `/partners` (workspace) — Partners | Cloudflare
- `/startups` (list) — Startup Program | Cloudflare
- `/under-attack-hotline` (workspace) — Website Under Attack? | 24/7 Emergency Support
- `/domains` (workspace) — Cloudflare Registrar - Search and Buy Domains at Cost
- `/about` (workspace) — About us | Cloudflare
- `/careers` (workspace) — Cloudflare Careers | Cloudflare

## 4. 7 类交互事件与状态强制契约（所有 Blocks / Templates 必须落地）
1. **指针态（Pointer）**：`hover` 含父子 `group-hover` 联动、`active:scale-[0.98]` 按压物理反馈、顶栏下拉移出防抖收起，所有交互元素必须绑定 `transition-*` + `duration-fast/normal` + `ease-smooth`。
2. **键盘与焦点无障碍态（Keyboard & Focus）**：所有可聚焦控件配备 `focus-visible:ring-2 focus-visible:ring-ring`，浮层支持 `Escape` 关闭，`Enter`/`Space` 激活，Tab 列表支持 `ArrowLeft`/`ArrowRight` 方向键切换。
3. **选择与展开态（Selection & Expand）**：Tab 必须真实绑定 `onClick` + `role="tab"` + `aria-selected`，筛选按钮绑定 `aria-pressed`，当前导航绑定 `aria-current="page"`，折叠面板绑定 `aria-expanded`（严禁静态死按钮）。
4. **表单输入与校验态（Form）**：补齐 `focus` 高亮、`aria-invalid` 校验错态、`disabled` / `readOnly` 态。
5. **滚动与视口响应态（Scroll & Responsive）**：滚动吸顶 Header 平滑过渡、窄屏汉堡抽屉可用、宽表具备 `overflow-x-auto`。
6. **浮层与定位态（Overlay）**：所有 `role="menu"` 下拉菜单与浮层**必须**使用 `absolute` 或 `fixed` 脱离文档流悬浮覆盖，绝不挤动下方内容，并具备 `opacity`/`translate-y` 平滑入场与退场过渡。
7. **异步与反馈态（Async & Feedback）**：数据区块具备 1:1 骨架屏 `loading`、带一键重置动作的空态 `empty`、操作后临时状态反馈与复位。

## 5. 阶段 2 必须交付的清单（按全站覆盖率驱动，不设人为数量上限）
1. **全站真实业务区块 (`products/cloudflare/blocks/`)**：通读上述所有代表页面的实测区块与截图，跨页去重并归并同类区块——源站有多少种真实可复用的业务区块（Hero、定价卡、特性对比矩阵、客户证言/Logo 墙、解决方案/产品能力网格、资源卡片、FAQ 折叠、CTA 横幅等），就完整抽象出多少个高复用 TSX 区块，100% 消费本产品 `components/` 与 `semantic.css` 语义 Token，并配套创建 `stories/blocks/<BlockName>.stories.tsx` 与更新 `blocks/README.md`。
2. **覆盖核心路由的真实页面模板 (`products/cloudflare/templates/`)**：用 `ProductAppShell`（含实测 Header 与 Footer）+ 上述真实 Blocks，为每个实测代表页面拼装对应的完整页面模板，并配套创建 `stories/templates/<TemplateName>.stories.tsx` 与更新 `templates/README.md`。
3. **真实业务词典 (`products/cloudflare/domain.md`)**：根据多页实测内容补齐核心业务实体、真实术语与文案风格，替换默认占位说明。
4. **门禁验证**：对新建的 Blocks / Templates 逐个运行 `node scripts/verify-page.js <文件> --product cloudflare --strict` 确保零 P0/P1 违规。
