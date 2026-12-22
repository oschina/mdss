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
- [x] **智能图表库探测与复用体系（告别手写 SVG 造图表）**：自动探测存量仓库（`scan-repo.js` + `preview-page.js --repo`）与在线站点已使用的图表库、远程脚本地址及固定色盘并直接沿用；无图表库时默认使用基于 `echarts/core` 的轻量封装（`<ProductChart />`），自动套用产品 Color Tokens 并配套 `verify-page.js` 色值门禁，大幅节省图表生成 Token 与时间。
- [x] **源站远程资源全链路复用（字体 / 图标字体 / 视觉媒体 / 垂直领域库）**：内置 Playwright 网络被动嗅探，打通 Webfonts 全链路修复（中文开源字体、Next.js 字体名归一化、取消分片截断与 `html` 栈 `fonts.css` 闭环）、Icon Font 防覆写保护与跨域 SVG Sprite 拉取、视觉媒体 `source/media.json` 与防盗链探测，以及代码高亮/公式/地图/动效等垂直领域库与 `scan-repo.js` 同步探测。
- [ ] **Figma 设计稿直连补料增强**：按 4 级可信度与线上 URL 实测自动融合，绝不覆盖人工拍板项。
- [ ] **前端仓库直连补料增强**：直连存量业务前端仓库扫描真实组件、设计 Token 与路由结构，反向补全并同步更新产品档案。
- [ ] **暗色主题全自动视觉回归**：将 6+1 全量节点审计与三联图原生扩展到 `dark` 主题。
- [ ] **内测反馈一键打包**：自动汇总复现 URL、三联对比图与 `qa-report.json`。

---

## 🔭 远期愿景 · 团队级演进 (Later)

1. **跨团队设计资产市场**：支持公司多产品线共享与一键订阅官方 Blocks / Templates / Rules。
2. **可视化微调工作台**：面向非程序员提供“点选区块 → 自然语言局部微调 → 即时对比”的轻量浏览器工作台。
3. **CI/CD 生产视觉回归门禁**：接入 GitHub Actions / GitLab CI，每次 PR 自动拦截破坏设计一致性的改动。
