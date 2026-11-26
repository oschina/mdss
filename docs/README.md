# MDSS 通用设计系统文档中心 (Docs Hub)

> **正式全称**：**MoArk Design System and Skills for AI Agents & Teams (MDSS)**  
> **面向岗位**：产品经理 (PM)、UI/UX 设计师、业务运营、前端/全栈工程师及 AI Coding Agent。  
> **目录原则**：本 `docs/` 目录**仅存放跨产品通用的系统级指南（共 5 篇）**，自动单源编译为独立静态网页 [docs/index.html](./index.html)；各产品独有的规矩与业务模板文档存放在各自产品档案包 `products/<产品ID>/` 下（如 [MoArk 0 号产品专属指南](../products/moark/docs/moark-playbook.md)）。

---

## 📚 系统级通用文档（01 ~ 05）

1. [01. 认识 MDSS：架构与核心机制](./01-overview.md) — 通用底座 + 产品档案包全景、五大工程机制与 4 类角色速查入口
2. [02. 视觉体系与 B 端设计铁律](./02-design-standards.md) — 四层 Tokens 单源编译、双主题/金额等宽/4px 网格与 13 条跨产品设计铁律
3. [03. 日常做页、老项目复用与 AI 接入](./03-build-and-integrate.md) — 静态规则 / MCP / 唤醒令接入、需求公式、5 套 B 端骨架与 `--bundle` 打包、老项目 `.design-pack/` 复用
4. [04. 产品建档、增量演进与版本治理](./04-product-lifecycle.md) — 网址/预设 5 分钟建档、4 级可信度防误覆盖、4 条日常沉淀正循环与快照回退/PR 权限护栏
5. [05. 自动质检与高频问答 (QA & FAQ)](./05-quality-and-faq.md) — P0 红牌 / P1 黄牌质检报告解读、全仓一键验收命令与高频避坑问答

---

## 📁 样板产品专属档案

- **MoArk（0 号样板）**：[MoArk 专属使用与尺寸规范](../products/moark/docs/moark-playbook.md) · [MoArk 5 大业务模板画廊](../products/moark/docs/templates-gallery.md)
- **金账通 (`finledger`)**：[manifest.json](../products/finledger/manifest.json) · [业务词典](../products/finledger/domain.md) · [专属规矩](../products/finledger/rules.md)
- **星轨研发协同 (`linear-ops`)**：[manifest.json](../products/linear-ops/manifest.json) · [业务词典](../products/linear-ops/domain.md) · [专属规矩](../products/linear-ops/rules.md)

---

## 💻 本地网页文档站与产品 Storybook

`docs/01~05.md` 为唯一源文件，运行构建脚本即可同步生成独立静态文档站 `docs/index.html`：

```bash
# 重新生成静态网页文档站（支持搜索与亮暗主题切换）
node scripts/build-docs-site.js

# 启动指定产品独立的 Storybook 组件与模板展台
node scripts/storybook-product.js dev moark -p 6006
```
