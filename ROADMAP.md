# MDSS 产品路线图 (Roadmap)

> **告别手调像素，让 AI 交付品牌级界面。**  
> **简体中文** | [English](./ROADMAP.en.md)  
> 清晰展示 MDSS 当前已就绪的内测能力、近期重点投入方向与远期演进愿景。

---

## ✅ 已就绪 · 内测可用 (Available Now)

### 1. 零门槛体验与 4 层资产体系
- **零命令行自动初始化**：新增 `scripts/doctor.js --fix`，Agent 自动体检 Node / Chrome / 依赖并静默补齐，非程序员全程只需发自然语言。
- **4 层资产架构**：`Tokens → Components → Blocks → Pages`，一次建档后按需检索（435KB 全库规范压缩至 ~1.6KB / 20 行上下文），新页面直接 `import` 复用壳层与业务积木。
- **Agent 主动引导**：模糊需求自动触发 3 步交互向导，交付后主动给出 5 项快捷下一步选项（含一键转译导出其他技术栈）；严禁向非程序员反问技术栈。
- **默认语言跟随源站**：自动读取 `manifest.defaultLocale`，英文源站默认生成英文新页，彻底消除中英割裂。

### 2. 高保真无损采集与还原
- **URL 浏览器实测建档**：自动采集 7 维 Tokens、SVG Sprite 内联去重图标、策略 A 字体回退、多层嵌套 Surface 壳层、真实指针 Hover 色差（`--surface-hover`）与底栏二维区域切分（`panelFooter`）。
- **侧栏壳层增量挂载与严格质检门禁**：侧边栏 `ProductAppShell` 原生支持 `extraNavItems` / `extraNavGroups` 增量挂载；`verify-page.js` 内置侧栏复用、`output/` 目录洁净度与旁路 CSS 门禁。
- **零依赖通用动效原语**：内置 `AnimatedPresenceSurface`（入退场）与 `SharedViewportMorph`（共享视口平滑尺寸过渡 + 横向方向性切换）。
- **可控自绘组件底座**：`ProductSelect` 升级为 `@radix-ui/react-select` 自绘浮层，沉淀“表单 0 间距融合 vs 按钮 2px 键盘外扩”分层 Focus 契约，Storybook 补齐 `Default / Focus / OpenMenu / Error / Disabled` 全状态矩阵。

### 3. 自动化视觉闭环与提速
- **6+1 全维度通用审计引擎**：覆盖拓扑平级、四向边距/防贴边、边框阴影、逐节点文字色彩 ΔE、排版行数、动效轨迹（L4）与前景 3×3 分区热力 Diff。
- **三联对比图 Auto-Repair Loop**：自动合成 `side-by-side.png`（源站 / 本地 / Diff 高亮），驱动 Agent 自检自修至 0 P0。
- **批量复用提速**：`verify-render.js --all-states / --batch` 复用单一 Vite + 单一 Chromium 实例；`preview-page.js --build --verify-states` 一键产出保留动效的静态预览与桌面/移动端自检报告。

---

## 🚧 近期规划 · 下一阶段重点 (Next)

- [x] **登录态与鉴权后台抓取**：支持 `--cdp-url`（复用已登录浏览器会话）、`--storage-state`（导入 Cookie / Storage State 快照）与 `--interactive-login`（人工登录后自动接管），打通需登录后台的确定性采集，并内置落盘前敏感凭据与隐私数据自动脱敏守卫。
- [x] **多技术栈输出适配器（`--stack`）**：在保持单一参考栈真源的前提下，支持按需输出 `react-tailwind`（默认）、`nextjs`、`html`、`vue-tailwind`、`vue-element-plus`、`vue-antd`、`react-antd` 七大技术栈，自动递归编译 `element-plus.css` / `antd-theme.json` / `vanilla-tokens.css` 与 `shell-config.json` 桥接产物，并贯通 `scan-repo`、`mdss-build`、`verify-page`、`preview-page`、`evolve-pack` 与 MCP 全链路。
- [x] **版本更新提醒与一键安全升级（`update.js`）**：基于 `VERSION` + Git Tag 与 24h 本地缓存后台零阻塞检测（自动跟随 Gitee/GitHub 镜像源），在高频 CLI/MCP 入口透传 `[MDSS_UPDATE_AVAILABLE]` 信号由 Agent 末尾温和提醒；配套 `scripts/update.js` 安全快进升级，天然保留用户自建 `products/` 与 `output/` 资产，并在依赖变化时自动联动 `doctor.js --fix`。
- [x] **源站与宿主资源智能探测与复用体系（告别自造轮子与资源丢失）**：引入 Playwright 网络层被动嗅探底座（绕过跨域 CSS / SVG Sprite CORS 限制），贯通图表库、Webfonts 字体、Icon Font 图标字体、视觉媒体与垂直领域库的全链路复用——存量仓库通过 `scan-repo.js` + `preview-page.js --repo` 自动复用宿主依赖；在线站点自动沿用源站图表库/远程脚本/固定色盘（无则默认轻量 `echarts/core` 封装 + `verify-page.js` 配色门禁）、修复中文/Next.js 字体分片与 `html` 栈 `fonts.css` 闭环、保护阿里 Iconfont/FontAwesome 等图标字体不被覆写、提取 CSS 背景图/双态 Logo/Favicon 并附带防盗链与破图探测，以及统一识别代码高亮、公式/流程图、动效/3D、地图、富文本与日历等垂直领域库。
- [ ] **Figma 设计稿直连补料增强**：更顺滑地将 Figma Variables / 组件规范与线上 URL 实测融合（按 4 级可信度自动合并，绝不覆盖人工锁定项）。
- [x] **前端仓库直连补料增强**：支持本地目录与 Gitee Remote MCP / v5 树索引零克隆直连（失败自动降级 MCP 遍历，完整兼容含斜杠分支与 Monorepo `--subpath`），解耦提取依赖栈、四层样式 Token（含 `var(--*)` 跨文件解引用、RGB 通道与 `darkTokens`）、真实组件接口（含 Storybook 白名单标记）、多模式路由图谱与宿主规范指针；独立落盘 `source/repo-*.json`、按 `official` 4 级可信度合并 `tokens.json`（保护 `human` 并产出 `driftWarnings`）、内置 `commitSha` 增量跳过与全链路自动定栈（`manifest.defaultStack` 自动贯通编译、检索、质检、预览与 MCP）。
- [ ] **暗色主题全自动视觉回归**：将 6+1 全量节点审计与三联对比图原生扩展到 `dark` 主题双态校验。
- [ ] **内测反馈与异常一键打包**：自动收集复现 URL、三联图与 `qa-report.json`，降低内测提单与定位成本。

---

## 🔭 远期愿景 · 团队级演进 (Later)

- [ ] **跨团队设计资产市场**：支持企业内部多个产品线共享与一键订阅官方 Blocks / Templates / Rules。
- [ ] **可视化微调工作台**：面向非程序员提供“点选页面区块 → 自然语言局部微调 → 即时对比”的轻量浏览器工作台。
- [ ] **CI/CD 生产视觉回归门禁**：将 `verify-render.js --batch` 接入 GitHub Actions / GitLab CI，每次 PR 自动拦截破坏设计一致性的改动。
