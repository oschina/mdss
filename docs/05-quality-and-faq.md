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

## 二、标准 MCP Server 接入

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

## 三、高频问答（FAQ）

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
