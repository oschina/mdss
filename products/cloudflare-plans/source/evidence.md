# 线上网址实测提取证据 (source/evidence.md)

> 提取时间：2026-11-26
> 目标网址：https://www.cloudflare.com/plans/

## 1. 页面基础信息
- **页面标题**：Pricing
- **页面简介**：Transparent pricing for Cloudflare compute, storage, AI, and more — pay for what you use.
- **默认主题 (defaultTheme)**：`light`
- **默认语言 (defaultLocale)**：`en`
- **实测引擎模式**：`browser-rendered`
- **桌面参考截图**：`source/reference-desktop.png`
- **商业 / 自定义字体提示**：检测到源站使用自定义字体 `STK Bureau Sans`，本地离线预览缺少授权字体文件时将降级至系统无衬线字体。

## 2. 实测核心样式映射
| 语义槽位 | 实测原始值 | 转换后 HSL / 字体 | 可信度 |
|---|---|---|---|
| `light.--background` | `#ffffff` | `0 0% 100%` | measured |
| `light.--foreground` | `#262626` | `0 0% 15%` | measured |
| `light.--primary` | `#ff5e1f` | `17 100% 56%` | measured |
| `light.--border` | `#efefef` | `0 0% 94%` | measured |
| `dark.--background` | `#151414` | `0 2% 8%` | measured |
| `dark.--foreground` | `#f0e3de` | `17 37% 91%` | measured |
| `dark.--primary` | `#ff5e1f` | `17 100% 56%` | measured |
| `--radius-control` | `9999px` | pill (全圆角) | measured |
| `--radius-card` | `8px` | - | measured |
| `--font-sans` | `"STK Bureau Sans", sans-serif` | - | measured |
| `--font-mono` | `"Apercu Mono Pro", monospace` | - | measured |

## 3. 页面高频色值 Top 10
| 排名 | Hex 色值 | 出现次数 | 饱和度 / 亮度 |
|---:|---|---:|---|
| 1 | `#ffffff` | 51 | S=0% / L=100% |
| 2 | `#000000` | 14 | S=0% / L=0% |
| 3 | `#1a1a1a` | 7 | S=0% / L=10% |
| 4 | `#0f766e` | 5 | S=77% / L=26% |
| 5 | `#004e85` | 5 | S=100% / L=26% |
| 6 | `#013d19` | 5 | S=97% / L=12% |
| 7 | `#631aff` | 5 | S=100% / L=55% |
| 8 | `#ff5500` | 5 | S=100% / L=50% |
| 9 | `#e9d1bb` | 4 | S=51% / L=82% |
| 10 | `#98c379` | 4 | S=38% / L=62% |

## 4. 壳层骨架与视觉密度实测
- **壳层范式 (archetype)**：`top-only`
- **顶栏高度 / 导航对齐**：`72px` / `center`（顶栏搜索: `无`, 顶栏主 CTA: `有`）
- **画布贴合方式 (shellSurface)**：`flush`（margin: `0px`, radius: `0px`, 侧栏右分割线: `有`）
- **视觉密度 (density)**：`comfortable`
- **侧边栏宽度**：`224px`
- **内嵌 ⌘K 搜索**：`否`
- **实测控件 / 按钮高度**：`默认` / `42px`
- **实测强调字重**：`600`

## 5. 整站同源扫描路由清单
| 路由 | 聚类模板 | 页面类别 | 标题 | 检出特征 |
|---|---|---|---|---|
| `/plans/` | `/plans` | list | Pricing | GlobalHeader, Table, Tabs, Form, Badge |
| `/` | `/` | dashboard | Cloudflare: Build for the agent era | GlobalHeader, Tabs, Form, Badge |
| `/products` | `/products` | workspace | Products | Cloudflare | GlobalHeader, Tabs, Form, Badge |
| `/solutions` | `/solutions` | workspace | Solutions | Cloudflare | GlobalHeader, Form, Badge |
| `/resource-hub` | `/resource-hub` | workspace | Resources | Cloudflare | GlobalHeader, Form, Badge |
| `/sase` | `/sase` | workspace | Cloudflare One | The agile SASE platform | Cloudflare | GlobalHeader, Form, Badge |
| `/partners` | `/partners` | workspace | Partners | Cloudflare | GlobalHeader, Form, Badge |
| `/startups` | `/startups` | list | Startup Program | Cloudflare | GlobalHeader, Table, Form, Badge |
| `/under-attack-hotline` | `/under-attack-hotline` | workspace | Website Under Attack? | 24/7 Emergency Support | GlobalHeader, Form, Badge |
| `/domains` | `/domains` | workspace | Cloudflare Registrar - Search and Buy Domains at Cost | GlobalHeader, Form, DialogOrPopover, Badge |
| `/about` | `/about` | workspace | About us | Cloudflare | GlobalHeader, Form, Badge |
| `/careers` | `/careers` | workspace | Cloudflare Careers | Cloudflare | GlobalHeader, Form, Badge |
| `/press` | `/press` | workspace | Press Overview | Cloudflare | GlobalHeader, Form, Badge |
| `/network` | `/network` | workspace | Cloudflare Global Network | Data Center Locations | Cloudflare | GlobalHeader, Form, Badge |
| `/galileo` | `/galileo` | workspace | Project Galileo  | Cloudflare | GlobalHeader, Form, Badge |
| `/athenian` | `/athenian` | workspace | Athenian Project | Cloudflare | Cloudflare | GlobalHeader, Form, Badge |
| `/campaigns` | `/campaigns` | workspace | Cloudflare for Campaigns | Cloudflare | GlobalHeader, Form, Badge |
| `/fair-shot` | `/fair-shot` | workspace | Project Fair Shot - Fair and Efficient Vaccine Distribution | GlobalHeader, Form, Badge |
| `/impact` | `/impact` | workspace | Cloudflare Impact | Cloudflare | GlobalHeader, Tabs, Badge |
| `/trust-hub` | `/trust-hub` | workspace | Cloudflare Trust Hub | Cloudflare | GlobalHeader, Badge |

## 6. Logo 候选资产
- **favicon**：`/favicon.ico`
- **og:image**：`https://www.cloudflare.com/preview.png`
- **inline-header-svg**：`已通过渲染态实测提取 2 段无损自包含 SVG Logo（已剔除隐藏图层并固化真实色值）`
