# 01. 认识 MDSS：架构与核心机制

> **MDSS**（**MoArk Design System and Skills for AI Agents & Teams**）是一套面向任意 B 端后台、SaaS 与 AI 工具的多产品设计系统与 Agent 技能体系，连接 **产品经理、UI/UX 设计师、业务运营、前端开发与 AI Coding Agent**。

---

## 一、核心理念：通用底座 + 产品档案包

传统做法把“通用设计手艺”和“单一产品皮相”揉在一起，换一个产品就要重写规则；而纯靠几千字 Prompt 约束 AI，又极易触发上下文遗忘与风格漂移。

**MDSS 将两者彻底解耦**：

```text
MDSS/
├── core/                         # 🧱 通用底座（所有 B 端产品共享）
│   ├── schemas/ & defaults/      # 档案契约、四层样式标准、壳层与密度兜底基线
│   ├── presets/                  # 3 套绿地视觉预设（极简中性 / 高密度专业 / 暗黑科技）
│   ├── archetypes/               # 5 套常见 B 端页面骨架
│   ├── craft/                    # 6 张按需加载的做页诀窍卡
│   └── skills/                   # 4 套核心工作流技能（建档 / 出蓝图 / 质检 / 演进）
│
├── docs/                         # 📖 系统级通用文档（5 篇）与独立静态网页 docs/index.html
│
└── products/                     # 📁 产品档案包（每个产品物理隔离，含专属 Storybook 展台）
    ├── moark/                    # MoArk 0 号样板（含专属 docs/ 与三层 Stories）
    ├── accordee/                 # 示例：AI CRM 整站三层档案
    ├── finledger/                # 示例：企业财务对账台账（翡翠绿主色）
    ├── linear-ops/               # 示例：研发项目协同工作台（暗黑科技风）
    └── <产品ID>/                 # 任意新产品：manifest / tokens / domain / rules / 三层资产
        ├── manifest.json         # 档案身份证（来源、壳层密度契约、版本号）
        ├── tokens.json           # 唯一源头样式表（改这里，自动编译出 CSS）
        ├── domain.md             # 业务词典（真实名词、单位格式、状态流转）
        ├── rules.md              # 产品专属规矩（只写与其他产品不同的约定）
        ├── components/ blocks/ templates/  # 可运行三层资产与专属 .storybook/
        └── generated/            # 编译器自动产出（请勿手改）
```

- **通用底座 (`core/`)**：守住所有 B 端产品的专业底线（单页唯一主按钮、金额等宽右对齐、完整四态、防 AI 廉价感）；
- **产品档案包 (`products/<产品ID>/`)**：沉淀各产品独立的品牌色、壳层密度、业务词典与三层资产，换产品只换档案包，绝不串味。

---

## 二、五大核心工程机制

| 机制 | 解决什么痛点 | MDSS 怎么做 |
|---|---|---|
| **1. 分层样式与单源编译** | 改主题要全局替换；只换主色不换壳层/密度导致像“换皮克隆体” | `tokens.json` 四层样式 + `manifest.json` 壳层密度契约，经 `compile-pack.js` 单源编译出 `generated/semantic.css` |
| **2. 三层骨架与范例驱动** | AI 凭空自由发挥，每次布局与组件写法都不统一 | 沉淀 `Components → Blocks → Templates` 可运行资产与 5 套通用骨架，`--bundle` 一键递归打包依赖 |
| **3. 按需加载做页诀窍** | 几万字规范全塞进 Prompt，浪费 Token 且 AI 容易遗漏细节 | 将经验拆为 6 张极简诀窍卡（`core/craft/`），写表格只读表格卡+四态卡，上下文极度清爽 |
| **4. 自动化静态门禁** | 依赖人工肉眼找茬，AI 反复输出紫蓝渐变、Emoji 图标、幽灵变量 | `verify-page.js`（及 MCP 工具）交付前静态扫描 TSX，按 P0 红牌 / P1 黄牌直接打分拦停 |
| **5. 证据链与可信度治理** | 后续补交资料或重抓网页容易把人工调好的规范冲掉 | 建档保留 `source/evidence.md` 证据链，按 `human > official > measured > inferred` 四级保护，冲突生成确认单绝不静默覆盖 |

---

## 三、4 类角色极速导览

| 角色 | 核心关注点 | 常用操作与推荐阅读 |
|---|---|---|
| **产品经理 (PM)** | 5 分钟建档、先对页面小蓝图再写代码、用真实业务词典杜绝假数据 | 看 [03. 日常做页与接入](03-build-and-integrate.md)、[04. 产品建档与演进](04-product-lifecycle.md) |
| **UI / UX 设计师** | 改 `tokens.json` 一键换肤、用 `--trust human` 锁定规范、用质检拦住硬编码色阶 | 看 [02. 视觉体系与设计铁律](02-design-standards.md)、[05. 自动质检与问答](05-quality-and-faq.md) |
| **业务运营** | 营销标签与系统状态严格隔离、维护 `domain.md` 真实业务术语与金额写法 | 看 [02. 视觉体系与设计铁律](02-design-standards.md)、[04. 产品建档与演进](04-product-lifecycle.md) |
| **前端 / 全栈开发** | 挂载 AI 规则 / MCP、`--bundle` 打包、老项目扫描复用、CI 自动质检 | 看 [03. 日常做页与接入](03-build-and-integrate.md)、[05. 自动质检与问答](05-quality-and-faq.md) |
