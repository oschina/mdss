# 05. 进阶参考：命令行、MCP 与常见问题

> 非程序员无需阅读本页——日常只需用自然语言对 Agent 说话即可。本页供前端研发与工程化集成速查。

---

## 一、高频 CLI 速查（纯原生 Node.js）

```bash
# 1. 环境一键体检与自动初始化（Node / Chrome / workbench 依赖）
node scripts/doctor.js --fix

# 2. 从 URL 建立或增量更新产品档案（支持登录态后台：--cdp-url / --storage-state / --interactive-login）
node scripts/onboard-product.js --id acme --name "Acme" --url "https://example.com"
node scripts/onboard-product.js --id acme --name "Acme" --url "https://console.example.com" --storage-state /tmp/auth.json
node scripts/onboard-product.js --id acme --update --url "https://example.com" --force-override

# 3. 确定性按需检索（推荐 --dense 紧凑模式，仅 ~1.6KB / 20 行上下文）
node scripts/mdss-build.js "财务对账列表页" --product finledger --dense

# 4. 静态严格质检 + 渲染态 6+1 批量多态与动效校验
node scripts/verify-page.js output/acme/status/page.tsx --product acme --strict
node scripts/verify-render.js products/acme/blocks/app-shell.tsx --product acme --snapshot app-shell --all-states --verify-motion

# 5. 一键编译静态预览 + 桌面/移动端多态自检
node scripts/preview-page.js output/acme/status/page.tsx --product acme --build --verify-states

# 6. 启动产品独立 Storybook 展台 / 沉淀官方资产 / 版本回退
node scripts/storybook-product.js dev acme
node scripts/evolve-pack.js promote-template --product acme --name status --file output/acme/status/page.tsx --desc "状态监控页"
node scripts/evolve-pack.js rollback --product acme
```

---

## 二、多技术栈输出适配器（`--stack`）用法指南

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

### 3. 多栈 CLI 速查
```bash
# 按需编译某产品的指定栈（或 all）主题桥接文件与 shell-config.json
node scripts/compile-pack.js --product moark --stack vue-element-plus
node scripts/compile-pack.js --product moark --stack all

# 自动扫描宿主前端仓库并推断推荐 --stack
node scripts/scan-repo.js --repo ../my-admin-web

# 单入口检索目标栈规范卡与紧凑上下文（支持 --stack 或 --repo 自动推断）
node scripts/mdss-build.js "账单明细列表" --product moark --stack react-antd --dense

# 多栈静态严格质检（支持单文件或页面目录，自动识别 .tsx / .vue / .html 并放行 --el-* / --ant-*）
node scripts/verify-page.js output/moark/billing --product moark --stack vue-element-plus --strict

# 全部 7 大栈一键预览构建与 Playwright 双视口自检（外部框架栈首次自动缓存至 ~/.cache/mdss/preview-runtimes/，离线可加 --no-install 优雅降级）
node scripts/preview-page.js output/moark/billing/Page.vue --product moark --stack vue-element-plus --build --verify-states

# 为外部业务仓库注入带默认 --stack 的 Agent 规则（自动扫描宿主栈或显式指定）
node scripts/init-agent.js --target ../my-admin-web --product moark --stack react-antd
```

> **单一真源原则**：官方产品档案库（`products/<id>/`）始终保持 `react-tailwind` 单一参考栈真源，`evolve-pack.js` 会自动拦截 `.vue` / `.html` 晋升，确保资产库长期可维护且不产生重型依赖膨胀。

---

## 三、标准 MCP Server 接入

在 Cursor / Claude Code / Codex / Antigravity 的 MCP 配置中加入：

```json
{
  "mcpServers": {
    "mdss-design-engine": {
      "command": "node",
      "args": ["/你的本机路径/MDSS/scripts/mcp-server.js"]
    }
  }
}
```

即刻暴露 `mdss_list_products`、`mdss_plan_page`、`mdss_verify_page`、`mdss_evolve_rule`、`mdss_scan_repo` 5 个标准工具。

---

## 四、高频问答（FAQ）

**Q1：源站是英文的，但我用中文提问，为什么生成了英文页面？**  
这是刻意设计：为避免顶栏英文 + 正文中文的割裂感，MDSS 默认跟随产品档案 `manifest.defaultLocale`（源站语言）。如果你想出中文版，直接在 Prompt 里说“做成中文版”即可（质检时传 `--locale zh-CN` 豁免）。

**Q2：为什么首次建档需要 10~15 分钟，而后续生页只要几分钟？**  
首次建档需要用真实浏览器抓取源站 Tokens、SVG 图标、多层边框、Hover 与动效并完成三联图自动修复闭环（一次性投入）；建档完成后，后续生页按需加载 ~1.6KB 上下文并直接 `import` 复用数千行 Blocks，速度与 Token 成本都会大幅下降。

**Q3：源站需要登录或有验证码怎么办？**  
已原生支持三种登录态采集方式，均可直接走通 Phase 1 确定性建档：传 `--cdp-url http://127.0.0.1:9222` 复用你已登录的 Chrome 会话；传 `--storage-state /path/to/state.json` 导入 Cookie / LocalStorage 快照；或传 `--interactive-login` 在可见浏览器中由你手动完成登录/验证码后自动接管。所有落盘文本、HTML、CSS、URL 与 JSON 档案会自动触发敏感凭据与隐私数据脱敏守卫（截图仍建议人工目视确认后再入库）。

**Q4：对底层 AI 模型有什么要求？**  
MDSS 的核心闭环依赖多步工具调用与读取三联对比图做视觉自检自修，建议在 Codex / Claude Code / Cursor 中搭配具备**多模态视觉能力的一线 Coding 模型**（如 Claude / GPT / Gemini 主力模型）使用。

**Q5：源站使用了商业付费字体怎么处理？**  
MDSS 绝不盗拷商业字体二进制；本地预览默认使用带 `size-adjust` 度量校准的开源回退字体栈。若团队已购买字体授权，将 `.woff2` 放入 `products/<id>/source/fonts/` 重新编译即可无缝生效。
