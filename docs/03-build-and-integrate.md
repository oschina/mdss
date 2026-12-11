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
- [ ] **Figma 设计稿直连补料增强**：按 4 级可信度与线上 URL 实测自动融合，绝不覆盖人工拍板项。
- [ ] **前端仓库直连补料增强**：直连存量业务前端仓库扫描真实组件、设计 Token 与路由结构，反向补全并同步更新产品档案。
- [ ] **暗色主题全自动视觉回归**：将 6+1 全量节点审计与三联图原生扩展到 `dark` 主题。
- [ ] **内测反馈一键打包**：自动汇总复现 URL、三联对比图与 `qa-report.json`。

---

## 🛠️ 多技术栈输出适配器（`--stack`）用法指南

### 1. 怎么自然语言使用（零门槛推荐）
- **非程序员 / 先看效果**：直接说需求（如“基于 `moark` 做一个账单管理页”），系统默认生成可双击打开的高保真预览；验收满意后直接回复：“**页面效果满意了，帮我转成 Vue 3 + Element Plus / Vue 3 + Ant Design Vue / React + Ant Design / Next.js / 原生 HTML 代码（含配色主题配置）**”。转译产物会独立写入 `output/<product>/<slug>/<stack>/`，不覆盖原参考栈预览。
- **开发者直通**：直接说“在 `../admin-web` 里按 `moark` 风格加一个账单明细页”或“用 **React + Ant Design** 做一个结算单页”，Agent 自动识别或命中目标栈并执行桥接编译与静态质检。若仅说“用 React 写”或“用 Vue 写”，Agent 仅追问 1 轮极简数字选项（含 Ant Design / Element Plus / Tailwind / Next.js）。

### 2. 7 大标准栈与主题桥接接入方式
| Stack ID | 常用别名 | 默认入口 | 主题桥接文件（`products/<id>/generated/adapters/`） | 宿主工程 3 步接入要点 |
| :--- | :--- | :--- | :--- | :--- |
| `react-tailwind` | `react`, `tailwind`, `shadcn` | `page.tsx` | 复用 `generated/semantic.css` | 引入 `semantic.css` → 拷贝页面 → 复用 `ProductAppShell` |
| `nextjs` | `next`, `next.js` | `page.tsx` | 复用 `generated/semantic.css` | 在 `app/globals.css` 引入 `semantic.css` → 放入 `app/.../page.tsx` → 壳层提升至 `layout.tsx` |
| `html` | `vanilla`, `static` | `index.html` | `vanilla-tokens.css` + `shell-config.json` | 同目录放置 `index.html` 与 `vanilla-tokens.css` → 直接浏览器打开或部署静态托管 |
| `vue-tailwind` | `vue`, `vue3`, `vue-tw` | `Page.vue` | 复用 `semantic.css` + `shell-config.json` | 在 `main.ts` 引入 `semantic.css` → 拷贝 `Page.vue` → 挂载路由 |
| `vue-element-plus` | `element`, `element-plus`, `ep` | `Page.vue` | `element-plus.css` + `shell-config.json` | 在 `element-plus/dist/index.css` **之后**引入 `element-plus.css` → 拷贝 `Page.vue` → 接入路由 |
| `vue-antd` | `antdv`, `ant-design-vue`, `antd-vue` | `Page.vue` | `antd-theme.json` + `shell-config.json` | 在根组件 `<a-config-provider :theme="antdTheme.light">` 注入 → 拷贝 `Page.vue` → 接入路由 |
| `react-antd` | `antd`, `ant-design` | `Page.tsx` | `antd-theme.json` + `shell-config.json` | 在根组件 `<ConfigProvider theme={antdTheme.light}>` 注入 → 拷贝 `Page.tsx` → 接入路由 |

### 3. 常用 CLI 命令速查
```bash
# 按需编译某产品的指定栈（或 all）主题桥接文件与 shell-config.json
node scripts/compile-pack.js --product moark --stack vue-element-plus
node scripts/compile-pack.js --product moark --stack all

# 自动扫描宿主前端仓库并推断推荐 --stack
node scripts/scan-repo.js --repo ../my-admin-web

# 单入口检索目标栈规范卡与紧凑上下文（支持 --stack 或 --repo 自动推断）
node scripts/mdss-build.js "账单明细列表" --product moark --stack react-antd --dense

# 多栈静态严格质检（自动识别 .tsx / .vue / .html 并放行 --el-* / --ant-*）
node scripts/verify-page.js output/moark/billing/Page.vue --product moark --stack vue-element-plus --strict

# 预览与 Playwright 双视口自检（完整支持 react-tailwind / nextjs / html；vue/antd 优雅提示源码接入）
node scripts/preview-page.js output/moark/billing/index.html --product moark --stack html --build --verify-states

# 为外部业务仓库注入带默认 --stack 的 Agent 规则（自动扫描宿主栈或显式指定）
node scripts/init-agent.js --target ../my-admin-web --product moark --stack react-antd
```

> **单一真源原则**：官方产品档案库（`products/<id>/`）始终保持 `react-tailwind` 单一参考栈真源，`evolve-pack.js` 会自动拦截 `.vue` / `.html` 晋升，确保资产库长期可维护且不产生重型依赖膨胀。

---

## 🔭 远期愿景 · 团队级演进 (Later)

1. **跨团队设计资产市场**：支持公司多产品线共享与一键订阅官方 Blocks / Templates / Rules。
2. **可视化微调工作台**：面向非程序员提供“点选区块 → 自然语言局部微调 → 即时对比”的轻量浏览器工作台。
3. **CI/CD 生产视觉回归门禁**：接入 GitHub Actions / GitLab CI，每次 PR 自动拦截破坏设计一致性的改动。
