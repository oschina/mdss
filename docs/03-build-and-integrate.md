# 03. 产品路线图（Roadmap）

> 清晰呈现 MDSS 当前已就绪的内测能力、近期重点投入方向与远期演进愿景。完整版本同步维护于根目录 [`ROADMAP.md`](../ROADMAP.md)。

---

## ✅ 已就绪 · 内测可用 (Available Now)

- **零命令行自动初始化**：`scripts/doctor.js --fix` 自动体检 Node / Chrome / 依赖并静默补齐，非程序员一句话开跑。
- **4 层可复用资产体系**：`Tokens → Components → Blocks → Pages`，按需加载（435KB → ~1.6KB）直接复用壳层与业务积木。
- **Agent 主动交互引导**：模糊指令自动进入 3 步向导，交付后主动给出 5 项快捷下一步选项（含一键转译导出其他技术栈）；严禁向非程序员反问技术栈。
- **高保真浏览器实测采集**：7 维 Tokens、SVG Sprite 内联去重图标、双层嵌套 Surface 壳层、真实的 Hover / Click 交互反馈（含 `--surface-hover`）、底栏二维切分与默认语言自动跟随。
- **侧栏壳层增量挂载与严格质检门禁**：侧边栏 `ProductAppShell` 支持 `extraNavItems` / `extraNavGroups` 增量扩展；`verify-page.js` 内置侧栏复用、`output/` 洁净度与旁路 CSS 门禁。
- **可控组件与零依赖动效**：`@radix-ui/react-select` 自绘浮层、分层 Focus 契约、`AnimatedPresenceSurface` / `SharedViewportMorph` 切换动效与 Storybook 全状态矩阵。
- **6+1 全维度视觉审计与提速**：6 维节点 1:1 审计 + 前景 3×3 热力 + 三联图 Auto-Repair Loop、`--all-states` 批量单实例提速、`--build --verify-states` 一键预览自检。

---

## 🚧 近期规划 · 下一阶段重点 (Next)

- [x] **登录态与鉴权后台抓取**：支持 `--cdp-url`、`--storage-state` 与 `--interactive-login` 三种鉴权采集通道，覆盖需登录的企业内部控制台与 SaaS 后台，并内置落盘前敏感凭据与隐私数据自动脱敏守卫。
- [x] **多技术栈输出适配器（`--stack`）**：保持 `react-tailwind` 单一参考栈真源，按需输出 **React + Tailwind**、**Next.js**、**原生 HTML5/CSS**、**Vue 3 + Tailwind**、**Vue 3 + Element Plus**、**Vue 3 + Ant Design Vue (v4)**、**React + Ant Design (v5)** 七大技术栈与主题桥接文件，贯通编译、仓库扫描、检索、质检、预览与 MCP 全链路。
- [x] **版本更新提醒与一键安全升级（`update.js`）**：基于 `VERSION` + Git Tag 与 24h 本地缓存后台零阻塞检测（自动跟随 Gitee/GitHub 源），Agent 末尾温和提醒；配套 `scripts/update.js` 安全快进升级，保护用户自建 `products/` 与 `output/` 并自动同步依赖。
- [x] **源站与宿主资源智能探测与复用体系（告别自造轮子）**：内置 Playwright 网络被动嗅探，统一打通图表库、Webfonts 字体、Icon Font 图标字体、视觉媒体与垂直领域库（代码高亮/公式/地图/动效等）的探测与复用——存量仓库复用宿主依赖（`scan-repo.js` + `preview-page.js --repo`），在线站点沿用源站远程脚本、字体、图标与固定色盘，无图表库时默认采用轻量 `echarts/core` 封装（`<ProductChart />`），并配套配色门禁与防盗链/破图探测。
- [ ] **Figma 设计稿直连补料增强**：按 4 级可信度与线上 URL 实测自动融合，绝不覆盖人工拍板项。
- [x] **前端仓库直连补料增强**：支持本地目录与 Gitee Remote MCP / v5 树索引零克隆直连（失败自动降级 MCP 遍历，完整兼容含斜杠分支与 Monorepo `--subpath`），5 维解耦提取依赖栈、样式 Token（含 `var(--*)` 解引用、RGB 通道与 `darkTokens`）、真实组件接口（Storybook 白名单）、多模式路由与宿主规范指针，独立落盘 `source/repo-*.json`、按 `official` 可信度合并（保护 `human` 并产出 `driftWarnings`）、内置 `commitSha` 增量检测与全链路自动定栈（详见 [`docs/06-repo-enrichment.md`](./06-repo-enrichment.md)）。
- [ ] **暗色主题全自动视觉回归**：将 6+1 全量节点审计与三联图原生扩展到 `dark` 主题。
- [ ] **内测反馈一键打包**：自动汇总复现 URL、三联对比图与 `qa-report.json`。

---

## 🔭 远期愿景 · 团队级演进 (Later)

1. **跨团队设计资产市场**：支持公司多产品线共享与一键订阅官方 Blocks / Templates / Rules。
2. **可视化微调工作台**：面向非程序员提供“点选区块 → 自然语言局部微调 → 即时对比”的轻量浏览器工作台。
3. **CI/CD 生产视觉回归门禁**：接入 GitHub Actions / GitLab CI，每次 PR 自动拦截破坏设计一致性的改动。
