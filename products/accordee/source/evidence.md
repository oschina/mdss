# 线上网址实测提取证据 (source/evidence.md)

> 提取时间：2026-11-25
> 目标网址：https://demo.accordee.app/home

## 1. 页面基础信息
- **页面标题**：Dashboard · Accordee
- **页面简介**：Accordee is a modern AI-assisted CRM application for B2B teams. Your team manages customers, contracts, and billing in one place, and the agents do the busywork.

## 2. 实测核心样式映射
| 语义槽位 | 实测原始值 | 转换后 HSL / 字体 | 可信度 |
|---|---|---|---|
| `--background` | `#ffffff` | `0 0% 100%` | measured |
| `--foreground` | `#09090b` | `240 10% 4%` | measured |
| `--primary` | `#09090b` | `240 10% 4%` | measured |
| `--font-sans` | `inter` | - | measured |

## 3. 页面高频色值 Top 10
| 排名 | Hex 色值 | 出现次数 | 饱和度 / 亮度 |
|---:|---|---:|---|
| 1 | `#000000` | 16 | S=0% / L=0% |
| 2 | `#ffffff` | 10 | S=0% / L=100% |
| 3 | `#e5e5e5` | 5 | S=0% / L=90% |
| 4 | `#fafafa` | 3 | S=0% / L=98% |
| 5 | `#f5f5f5` | 3 | S=0% / L=96% |
| 6 | `#171717` | 3 | S=0% / L=9% |
| 7 | `#e5484d` | 3 | S=75% / L=59% |
| 8 | `#262626` | 2 | S=0% / L=15% |
| 9 | `#1c1c1c` | 2 | S=0% / L=11% |
| 10 | `#52525b` | 2 | S=5% / L=34% |

## 4. 壳层骨架与视觉密度实测
- **壳层范式 (archetype)**：`sidebar-only-compact`
- **画布贴合方式 (shellSurface)**：`inset-framed`（margin: `8px 8px 8px 0`, radius: `8px`, 侧栏右分割线: `无`）
- **视觉密度 (density)**：`compact`
- **侧边栏宽度**：`196px`
- **内嵌 ⌘K 搜索**：`是`
- **实测控件 / 按钮高度**：`28px` / `30px`
- **实测强调字重**：`440`

## 5. 整站同源扫描路由清单
| 路由 | 聚类模板 | 页面类别 | 标题 | 检出特征 |
|---|---|---|---|---|
| `/home` | `/home` | dashboard | Dashboard · Accordee | Sidebar, CommandSearch, Table, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |
| `/` | `/` | dashboard | Ask Rune · Accordee | Sidebar, CommandSearch, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |
| `/inbox` | `/inbox` | workspace | Inbox · Accordee | Sidebar, CommandSearch, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |
| `/messages` | `/messages` | workspace | Messages · Accordee | Sidebar, CommandSearch, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |
| `/emails` | `/emails` | workspace | Emails · Accordee | Sidebar, CommandSearch, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |
| `/meetings` | `/meetings` | workspace | Meetings · Accordee | Sidebar, CommandSearch, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |
| `/tasks` | `/tasks` | list | Tasks · Accordee | Sidebar, CommandSearch, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |
| `/notes` | `/notes` | list | Notes · Accordee | Sidebar, CommandSearch, Table, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |
| `/whiteboards` | `/whiteboards` | workspace | Whiteboards · Accordee | Sidebar, CommandSearch, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |
| `/leads` | `/leads` | list | Leads · Accordee | Sidebar, CommandSearch, Table, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |
| `/customers` | `/customers` | list | Customers · Accordee | Sidebar, CommandSearch, Table, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |
| `/contracts` | `/contracts` | list | Contracts · Accordee | Sidebar, CommandSearch, Table, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |
| `/network` | `/network` | list | Network · Accordee | Sidebar, CommandSearch, Table, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |
| `/documents` | `/documents` | list | Documents · Accordee | Sidebar, CommandSearch, Table, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |
| `/workflows` | `/workflows` | list | Workflows · Accordee | Sidebar, CommandSearch, Table, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |
| `/invoices` | `/invoices` | list | Invoices · Accordee | Sidebar, CommandSearch, Table, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |
| `/balances` | `/balances` | list | Balances · Accordee | Sidebar, CommandSearch, Table, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |
| `/transactions` | `/transactions` | list | Transactions · Accordee | Sidebar, CommandSearch, Table, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |
| `/apps` | `/apps` | workspace | App Library · Accordee | Sidebar, CommandSearch, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |
| `/settings/general` | `/settings/general` | settings | General · Settings · Accordee | Sidebar, Tabs, Form, DialogOrPopover, Avatar, Badge, Kbd |

## 6. Logo 候选资产
- **favicon**：`/icon.png?icon.2j004ybywo00a.png`
- **og:image**：`https://accordee.app/opengraph-image.jpg?opengraph-image.1ouetbn_88wy_.jpg`
- **inline-header-svg**：`页面导航区存在内联矢量 SVG Logo`
