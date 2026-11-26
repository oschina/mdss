# 线上网址实测提取证据 (source/evidence.md)

> 提取时间：2026-11-26
> 目标网址：https://www.skills.sh/

## 1. 页面基础信息
- **页面标题**：The Agent Skills Directory
- **页面简介**：Discover and install skills for AI agents.
- **默认主题 (defaultTheme)**：`dark`
- **默认语言 (defaultLocale)**：`en`

## 2. 实测核心样式映射
| 语义槽位 | 实测原始值 | 转换后 HSL / 字体 | 可信度 |
|---|---|---|---|
| `light.--background` | `#fafafa` | `0 0% 98%` | measured |
| `light.--foreground` | `#171717` | `0 0% 9%` | measured |
| `light.--primary` | `#171717` | `0 0% 9%` | measured |
| `dark.--background` | `#000000` | `0 0% 0%` | measured |
| `dark.--foreground` | `#ededed` | `0 0% 93%` | measured |
| `dark.--primary` | `#ededed` | `0 0% 93%` | measured |
| `--font-sans` | `"Geist", "Geist Fallback", system-ui, -apple-system, BlinkMacSystemFont, sans-serif` | - | measured |
| `--font-mono` | `"Geist Mono", "Geist Mono Fallback", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` | - | measured |

## 3. 页面高频色值 Top 10
| 排名 | Hex 色值 | 出现次数 | 饱和度 / 亮度 |
|---:|---|---:|---|
| 1 | `#ffffff` | 3 | S=0% / L=100% |
| 2 | `#1e293b` | 2 | S=33% / L=17% |

## 4. 壳层骨架与视觉密度实测
- **壳层范式 (archetype)**：`top-only`
- **顶栏高度 / 导航对齐**：`56px` / `right`（顶栏搜索: `无`, 顶栏主 CTA: `无`）
- **画布贴合方式 (shellSurface)**：`flush`（margin: `0px`, radius: `0px`, 侧栏右分割线: `有`）
- **视觉密度 (density)**：`comfortable`
- **侧边栏宽度**：`224px`
- **内嵌 ⌘K 搜索**：`否`
- **实测控件 / 按钮高度**：`默认` / `默认`
- **实测强调字重**：`600`

## 5. 整站同源扫描路由清单
| 路由 | 聚类模板 | 页面类别 | 标题 | 检出特征 |
|---|---|---|---|---|
| `/` | `/` | dashboard | The Agent Skills Directory | GlobalHeader, DialogOrPopover, Avatar, Kbd |
| `/packs` | `/packs` | workspace | The Agent Skills Directory | GlobalHeader, DialogOrPopover, Badge |
| `/topic` | `/topic` | workspace | Topics — Browse skills by domain | GlobalHeader, DialogOrPopover |
| `/official` | `/official` | workspace | Official Skills from Technology Makers | GlobalHeader, DialogOrPopover, Avatar, Badge |
| `/audits` | `/audits` | workspace | Security Audits | Skills | GlobalHeader, DialogOrPopover, Avatar, Badge |
| `/docs` | `/docs` | workspace | Documentation | Skills | Sidebar, GlobalHeader, DialogOrPopover, Badge |
| `/trending` | `/trending` | workspace | Trending AI Agent Skills — This Week | GlobalHeader, DialogOrPopover, Avatar, Kbd |
| `/hot` | `/hot` | workspace | Hot AI Agent Skills — Right Now | GlobalHeader, DialogOrPopover, Badge, Kbd |
| `/agent` | `/agent` | workspace | Agents — All AI agents that support the skills CLI | GlobalHeader, DialogOrPopover |
| `/about` | `/about` | workspace | About — skills.sh | GlobalHeader, DialogOrPopover |
| `/contact` | `/contact` | workspace | Contact — skills.sh | GlobalHeader, DialogOrPopover |
| `/privacy` | `/privacy` | workspace | Privacy — skills.sh | GlobalHeader, DialogOrPopover |
| `/terms` | `/terms` | workspace | Terms — skills.sh | GlobalHeader, DialogOrPopover |
| `/agent/claude-code` | `/agent/claude-code` | workspace | Skills for Claude Code — Install via the skills CLI | GlobalHeader, DialogOrPopover |
| `/agent/cursor` | `/agent/cursor` | workspace | Skills for Cursor — Install via the skills CLI | GlobalHeader, DialogOrPopover |
| `/topic/react` | `/topic/react` | workspace | Frontend &amp; React skills — skills.sh | GlobalHeader, DialogOrPopover |
| `/topic/nextjs` | `/topic/nextjs` | workspace | Next.js skills — skills.sh | GlobalHeader, DialogOrPopover |
| `/docs/cli` | `/docs/cli` | workspace | CLI | Skills Documentation | Sidebar, GlobalHeader, DialogOrPopover |
| `/docs/customize` | `/docs/customize` | list | Customize repo pages | Skills Documentation | Sidebar, GlobalHeader, Table, DialogOrPopover |
| `/vercel-labs/skills/find-skills` | `/vercel-labs/skills/find-skills` | workspace | find-skills — vercel-labs/skills | GlobalHeader, DialogOrPopover |

## 6. Logo 候选资产
- **favicon**：`/favicon.ico?favicon.3fpu2ql9ns1a0.ico`
- **og:image**：`https://www.skills.sh/og.jpeg`
- **inline-header-svg**：`已提取 2 段导航区真实内联矢量 SVG Logo（已生成 components/brand-logo.tsx）`
