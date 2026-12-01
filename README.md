# MDSS — MoArk Design System and Skills for AI Agents & Teams

> **正式全称**：**MoArk Design System and Skills for AI Agents & Teams**  
> **核心定位**：面向 **产品经理、UI/UX 设计师、业务运营、前端开发与 AI Coding Agent** 的多产品 B 端页面生成与设计治理体系。

MDSS 现已从单一产品规范库演进为 **「产品无关通用底座 (`core/`) + 可插拔产品档案包 (`products/<id>/`)」** 架构：
- **通用底座 (`core/`)**：沉淀所有 B 端后台、SaaS 与 AI 工具共通的排版手艺、四层样式契约、5 套常见页面骨架、3 套视觉预设、6 张按需加载做页诀窍卡与 4 套核心工作流技能；
- **产品档案包 (`products/<id>/`)**：每个产品独立建档（含 MoArk 0 号样板与 `finledger`、`linear-ops` 等非 MoArk 实战样板），支持**只丢一个线上网址或零散资料 5 分钟建档**、**4 级可信度增量补料不丢人工配置**，并在日常使用中**越用越成熟**。

---

## 一句话上手（面向 Codex / Claude Code / Cursor 等 AI Agent）

在 `MDSS/` 目录下直接对 AI Agent 说大白话即可，**无需手敲脚本命令、无需指定产品 ID、无需在 Prompt 里罗列技术细节**——系统默认自动完成建档、渲染态校验（6 维节点审计 + 三联对比图 Auto-Repair Loop）与可点击预览生成：

| 场景 | 直接复制的最简 Prompt |
| :--- | :--- |
| **只从 URL 建档** | `帮我根据 https://example.com 建立产品档案` |
| **基于已有档案生成新页面** | `基于 cloudflare-plans 档案，帮我生成一个 Edge AI 服务状态监控页` |
| **从 0 到 1（建档 + 生成新页面一条搞定）** | `参考 https://example.com，帮我建好产品档案并生成一个 Edge AI 服务状态监控页` |

*(建档完成后，Agent 会自动告知生成的产品 ID、Storybook 预览命令以及新页面的静态预览路径 `preview/index.html`。)*

---

## 核心架构与工作闭环

```text
1. 两阶段建档 (onboard-product.js + AI 阶段2) --> 阶段1浏览器实测 Tokens/Logo/AppShell/页面区块 -> 阶段2 AI 抽象源站专属 Blocks/Templates
2. 编译与检索 (compile-pack / mdss-build.js) --> 唯一源头编译 CSS + 智能匹配模板或通用骨架
3. 打包与落地 (mdss-build.js --bundle / scan-repo.js) --> 新项目一键打包带走 / 老项目扫描复用宿主
4. 自动质检与沉淀 (verify-page.js / evolve-pack.js) --> 红黄牌拦截自修 + 纠错记规矩 + 定期体检
```

### 资产规模（全量通过 477 项自动化测试与全仓质检）
- **通用底座 (`core/`)**：3 套标准 Schema、1 套默认兜底基线、3 套 B 端视觉预设、5 套 B 端页面骨架规范、6 张按需做页诀窍卡、4 套核心 Skills；
- **参考组件与区块 (`03-components` / `04-blocks` / `workbench`)**：**41 个** 100% 语义化原子组件 + **23 个**可配置/可换肤业务区块（含响应式 `NavShell` 与泛型主从表 `GenericExpandableTable`）+ **5 套**单源生产级模板（`06-templates/`）；
- **产品档案包 (`products/`)**：内置 `moark`（0 号样板）、`finledger`（企业财务对账）、`linear-ops`（研发协同工作台），随时可扩展至任意新产品。

---

## 常用命令行工具箱（零第三方依赖 · 纯原生 Node.js）

```bash
# 1. 查看所有已建档产品 / 为新产品建档（支持单网址实测或预设起步）
node scripts/mdss-build.js --list-products
node scripts/onboard-product.js --id acme --name "Acme 后台" --url "https://example.com"

# 2. 补交新资料或改版（4 级可信度合并，绝不偷偷覆盖人工拍板项）
node scripts/onboard-product.js --id acme --update --primary "#059669"

# 3. 检索匹配模板或通用 B 端动态骨架（紧凑模式推荐喂给 AI）
node scripts/mdss-build.js "财务对账审批列表页" --product finledger --dense

# 4. 模板 + 递归依赖组件 + 产品配色一键打包带走
node scripts/mdss-build.js template billing-invoices --scaffold ../my-app/src/demo --bundle --product finledger

# 5. 页面级自动质检（拦截多主按钮、AI 廉价渐变、Emoji 图标、假文案、幽灵变量）
node scripts/verify-page.js src/pages/MyPage.tsx --product finledger

# 6. 纠错变规矩 / 收藏好积木 / 全库体检
node scripts/evolve-pack.js add-rule --product finledger --title "规则名" --rule "具体规矩" --reason "原因"
node scripts/evolve-pack.js audit --all

# 7. 存量老项目扫描（识别 React/Vue/AntD/Element 与既有组件，生成 .design-pack/）
node scripts/scan-repo.js --repo ../existing-app --emit-pack

# 8. 给任意工程一键挂载现代 AI 规则文件（AGENTS.md / .cursor/rules/mdss.mdc / SKILL.md）
node scripts/init-agent.js --agent modern --product moark --target ../your-app
```

---

## 标准 MCP Server 一键接入

在 Cursor / Claude Code / Antigravity / Windsurf 的 MCP 配置中加入：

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

即刻为 AI 提供 `mdss_list_products`、`mdss_plan_page`、`mdss_verify_page`、`mdss_evolve_rule`、`mdss_scan_repo` 5 个内置工具。

---

## 文档中心与 Storybook 可视化工作台

- **通用多角色文档中心**：详见 [docs/README.md](./docs/README.md)（5 篇面向产品经理、设计师、运营与开发的纯通用精简指南，同步编译为静态网页 `docs/index.html`）；
- **MoArk 0 号产品专属文档**：详见 [products/moark/docs/moark-playbook.md](./products/moark/docs/moark-playbook.md) 与 [products/moark/docs/templates-gallery.md](./products/moark/docs/templates-gallery.md)；
- **静态文档站与产品独立 Storybook 展台**：
  ```bash
  node scripts/build-docs-site.js                # 重新编译 docs/index.html 静态文档站
  node scripts/storybook-product.js dev moark    # 启动指定产品专属 Storybook 展台
  ```
- **全仓一键回归验收**：
  ```bash
  python3 scripts/validate-mdss.py
  node scripts/test-build.js && node scripts/test-init-agent.js && node scripts/test-phase1.js && node scripts/test-phase2.js && node scripts/test-phase3.js
  ```
