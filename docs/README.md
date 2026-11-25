# MDSS 通用设计系统文档中心 (Docs Hub)

> **正式全称**：**MoArk Design System and Skills for AI Agents & Teams (MDSS)**  
> **面向岗位**：产品经理 (PM)、UI/UX 设计师、业务运营、前端/全栈工程师及 AI Coding Agent。  
> **目录原则**：本 `docs/` 目录**仅存放跨产品通用的多角色指南（共 11 篇）**，自动单源同步至 Storybook `Docs`；各产品独有的规矩与业务模板文档统一存放在各自产品档案包 `products/<产品ID>/docs/` 下（如 [MoArk 0 号产品专属指南](../products/moark/docs/moark-playbook.md)）。

---

## 📚 通用文档目录导航（01 ~ 11，与 Storybook 100% 同步）

1. [01. 欢迎来到 MDSS (Introduction)](./01-introduction.md) — 多产品“通用底座 + 产品档案包”全景与 4 类岗位导览
2. [02. 多角色上手实操秘籍 (Role-Based Playbooks)](./02-playbooks.md) — PM / 设计师 / 运营 / 开发通用工作流与唤醒话术
3. [03. 四层视觉语言与通用样式体系 (Tokens & Visual System)](./03-tokens.md) — 四层配色规矩、双主题反转、金额等宽靠右与 4px 网格
4. [04. 跨产品通用 B 端设计铁律 (Universal Laws)](./04-iron-laws.md) — 所有 B 端产品永恒成立的 13 条视觉、表格、交互与安全底线
5. [05. 通用 B 端页面骨架与一键打包带走 (Archetypes & Scaffolding)](./05-archetypes-and-scaffolding.md) — 5 套 B 端通用骨架、`--skeleton` 与 `--bundle` 递归打包
6. [06. 常见问题与避坑秘籍 (FAQ & Troubleshooting)](./06-faq.md) — 多产品建档、补料防覆盖、纠错沉淀、质检与老项目接入 10 问
7. [07. 一张图看懂「通用底座 + 产品档案包」](./07-core-and-product-packs.md) — `core/` 与 `products/<id>/` 结构、四层样式单源编译与 4 岗位分工
8. [08. 5 分钟给任意新产品建档](./08-onboard-new-product.md) — 单网址实测抓取、3 套 B 端预设、4 类岗位最小物料清单
9. [09. 产品包增量更新与“越用越成熟”手册](./09-update-and-evolve.md) — 4 级可信度防误覆盖、变更对比单、4 条沉淀正循环与一键体检
10. [10. 页面自动质检与 MCP 一键接入指南](./10-auto-verify-and-mcp.md) — 读懂红牌 P0 / 黄牌 P1 质检报告 + 1 分钟接入 MDSS MCP Server
11. [11. 存量老项目接入指南](./11-connect-existing-repo.md) — 扫描已有 React / Vue / AntD / Element 老仓库生成 `.design-pack/` 复用既有组件

---

## 📁 样板产品专属文档（归档在各自产品档案包内）

- **MoArk（0 号样板）**：[MoArk 专属使用与尺寸规范](../products/moark/docs/moark-playbook.md) · [MoArk 5 大业务模板画廊](../products/moark/docs/templates-gallery.md)
- **金账通 (`finledger`)**：[manifest.json](../products/finledger/manifest.json) · [业务词典](../products/finledger/domain.md) · [专属规矩](../products/finledger/rules.md)
- **星轨研发协同 (`linear-ops`)**：[manifest.json](../products/linear-ops/manifest.json) · [业务词典](../products/linear-ops/domain.md) · [专属规矩](../products/linear-ops/rules.md)

---

## 💻 本地交互式阅读 (Storybook Docs)

`docs/01~11.md` 为唯一源文件，运行同步脚本即可自动更新 Storybook 文档站：

```bash
node scripts/sync-storybook-docs.js
cd workbench && npm run storybook
```
