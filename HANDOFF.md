# MDSS 项目交接文档 (HANDOFF)

> 最后更新: 2026-11-16
> 用途: 换设备 / 换会话 / 换人接手时,读这一份就能完整恢复上下文并继续。
> 仓库位置(原设备): `/Users/poorfish/MyWorks/mdss/MDSS`

---

## 0. 30 秒速览

- **项目**: 为 MoArk(模力方舟 / Gitee AI)搭一套**面向 agent 的设计系统 + 规则 + 技能**,简称 MDSS。目标是团队任何人用任意 agent(Cursor / Claude Code / Copilot / Windsurf 等)都能产出符合 MoArk 规范的网页。
- **方法论**: 照搬 rico(@_heyrico)《Build the design system and skills your agent can follow》的五层模型，并演进为**三级范例金字塔（Page -> Block -> Component）**与“AI is a copycat so we gave it good examples to copy”使用哲学。
- **当前阶段**: **阶段 3「融合 Meta Astryx：双轨 Docs 体系与生产级 Templates 模板脚手架」全面达成**！
  1. **阶段 1 回顾 (100% 达成)**：四大核心业务切片全量入库，39 个原子组件 + 23 个通用业务区块全部就绪。
  2. **阶段 2 回顾 (100% 达成)**：单入口 `mdss-build.js` 智能检索构建工具 + 多 Agent 标记隔离接入 (`init-agent.js`)。
  3. **阶段 3 新增里程碑（对标 Meta Astryx 打造 Docs & Templates）**：
     - **Docs 体系（双轨设计）**：
       - Agent 机器轨：Markdown 纯净规范（`01-primitives` 至 `06-templates`）；
       - 人类开发者轨：基于 Storybook 8 的交互式 Docs Hub（涵盖设计哲学、Tokens 色卡、28 条铁律违规对比、组件与区块 Controls API 面板、Templates 全屏展台）；
     - **Templates 模板体系（06-templates）**：
       - 规范落地 5 大生产级全页面模板：`console-overview`（工作台总览）、`resource-market`（模型与算力广场）、`credential-management`（API 密钥治理）、`billing-invoices`（财务开票中心）、`provisioning-wizard`（算力部署向导）；
       - 每个模板标配 TSX 源码、规范文档、独立可交互 HTML 与 Storybook 全屏 Page 展台；
     - **CLI 模板工具链支持**：
       - `mdss-build.js template --list`（模板检索清单）；
       - `mdss-build.js template <id> --skeleton`（输出专供 Agent 填充的空间骨架与插槽）；
       - `mdss-build.js template <id> --scaffold <dir>`（一键脚手架复制到业务项目）；
     - **全量测试与验证**：
       - `node scripts/test-build.js`：**285 项测试 100% PASS**；
       - `node scripts/test-init-agent.js`：**70 项测试 100% PASS**（总计 355 项自动化断言全部通过）；
       - `npx tsc --noEmit`：TypeScript 0 报错；
       - `npm run build-storybook`：1884 个模块静态编译成功。
- **已打通双 Figma 官方知识源**：基准设计系统 (`lSA7p2jnDxwymLKJC2AKX4`) + 生产业务原稿 (`6AExmD4DmJ0I8gHjfvQDri`)。
- **下一步**: 见第 6 节。阶段 3 扩展规划，真实产品环境差异持续反哺。

---

## 1. 背景与目标

MoArk(moark.com)是企业级 Token 治理 + 全模型接入平台，深色科技风官网 + 浅色为主的控制台。产品前端技术栈经核实为 **React + Tailwind + shadcn/ui**。

项目要交付的不是给人看的组件库文档，而是**写给 agent 读的规范文件库与三级范例金字塔**。验收标准：一个没见过 MoArk、只读了 MDSS 的 agent，应该能产出和团队自己做的几乎一样的生产级页面。

权威参考来源：
- 方法论原帖: `https://x.com/_heyrico/status/2116953958279479760`
- **Figma 知识源 1（基准设计系统）**: `https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System` (file key = `lSA7p2jnDxwymLKJC2AKX4`)
- **Figma 知识源 2（生产业务原稿）**: `https://www.figma.com/design/6AExmD4DmJ0I8gHjfvQDri/MoArk` (file key = `6AExmD4DmJ0I8gHjfvQDri`)

---

## 2. 三级范例金字塔与核心设计原则

```
       ▲
      / \
     /   \     Level 1: Page 页面切片 (Screens)
    /     \    完整可交互生产级页面 (TSX + 双主题 HTML + 100% 真实交互)
   /-------\
  /         \  Level 2: Blocks 业务区块 (Blocks)
 /           \ 20 大标准化复合区块 (NavShell, Sidebar 40px, GlobalNav 60px...)
/-------------\
/               \ Level 3: Components 原子组件 (Components)
/                 \ 35 个规范化基础组件 (基于 React + Tailwind + shadcn/ui)
-------------------
```

核心原则：
1. **AI is a copycat**：给 agent 提供高保真、跑得通的代码范例比长篇理论更有效；
2. **单入口构建优先**：遇到新需求优先调用 `node scripts/mdss-build.js "<需求>"` 获取最佳脚手架；
3. **标记隔离原则**：注入规则采用 `<!-- MDSS-RULES-START -->`，绝不污染或抹掉人类私有指令；
4. **铁律不可妥协**：零私造数值、单页唯一 Primary、侧栏 40px、顶栏 60px 居中正圆按钮、表格金额等宽靠右。

---

## 3. 已拍板的关键决策(全部)

| 决策 | 结论 | 备注 |
|---|---|---|
| 交付形态 | 工具无关的文件库(CSS + Markdown + Node 脚本 + AGENTS.md) | 不绑定单一生态 |
| 设计源头 | 双 Figma 知识源（基准系统 + 生产原稿）+ 真实生产环境核验 | 见第 1 节 |
| 组件技术栈 | React + Tailwind + shadcn/ui | 生产原生技术栈 |
| 推荐构建工具 | `node scripts/mdss-build.js` | 纯原生 Node.js、确定性算法、支持 `--dense` |
| Agent 接入工具 | `node scripts/init-agent.js` | 标记隔离、严格幂等、零外部依赖 |
| 主题体系 | 深浅双主题 | 产品已原生用 shadcn `:root`/`.dark` 实现 |
| **primary 主色** | **蓝色 `#2563eb`** | 覆盖 Figma 早期遗留色 |
| **运行中/成功状态色** | **green** | 覆盖 Figma 早期 teal 设定 |

---

## 4. 当前进度(逐文件)

仓库最新结构：

```
MDSS/
├── HANDOFF.md                       ← 本文件（最新全量架构与交接记录）
├── README.md                        ← 入口：30秒快速接入指引 + 哲学 + 金字塔模型
├── ROADMAP.md                       ← 路线图
├── OPEN-QUESTIONS.md                ← 未定值 / 决策日志
├── AGENTS.md                        ← 永远生效的核心设计规则
├── CLAUDE.md                        ← Claude Code 配置（带标记隔离注入区）
├── .cursorrules                     ← Cursor 规则配置（带标记隔离注入区）
├── .windsurfrules                   ← Windsurf 规则配置（带标记隔离注入区）
├── .github/
│   └── copilot-instructions.md     ← GitHub Copilot 指令（带标记隔离注入区）
├── scripts/
│   ├── catalog.json                 ✅ 三级范例金字塔资产索引元数据 (Pages, Blocks, Components, Iron Laws, Figma Sources)
│   ├── mdss-build.js                ✅ 单入口推荐构建工具 (Astryx 机制，支持标准/dense/json)
│   ├── test-build.js                ✅ 构建工具集成测试套件 (160 项强类型断言全通过)
│   ├── init-agent.js                ✅ 多 Agent 接入标准化与标记隔离挂载工具 (纯原生 Node.js)
│   ├── test-init-agent.js           ✅ Agent 接入与标记隔离测试套件 (70 项断言全通过)
│   └── validate-mdss.py             ✅ 语法与结构校验脚本
├── 01-primitives/
│   └── primitives.css               ✅ 真实数据:全 Tailwind 色阶 + 字体/字号 + 阴影
├── 02-semantic/
│   └── semantic.css                 ✅ 真实数据:shadcn 双主题 HSL 变量 + status-* 状态语义(双主题)
├── 03-components/                   ✅ 全量 35 个原子/复合组件文档
│   ├── README.md                    组件分类索引
│   ├── button.md ~ empty.md (35个)  真实变体、色值、状态规范与好坏案例
├── 04-blocks/                       ✅ 全量 20 大核心业务区块
│   ├── README.md                    区块索引
│   ├── nav-shell.md                 布局外壳
│   ├── global-nav.md                顶栏 (60px, 居中导航, 40px 正圆工具按钮)
│   ├── sidebar.md                   侧边栏 (锁定 40px 单项高, 中性灰底激活, 单行防折行)
│   ├── page-header.md               页面标头
│   ├── model-card.md                模型卡片 (贴角推荐挂标, 左图右两行)
│   ├── stats-metric-card.md         指标概览卡片
│   ├── usage-trend-chart.md         用量趋势图表 (自适应 SVG)
│   ├── expandable-data-table.md     开放式数据表格 + 嵌套流水展开行
│   ├── api-key-dialog-modal.md      凭证管理弹窗族
│   └── ... (共20个)
├── 05-skills/
│   └── review-screen.md             页面审查与合规质检 Skill
└── reference/
    └── screens/
        ├── available-models.*       ✅ 切片 1「可用模型广场」
        ├── serverless.*             ✅ 切片 2「Token 资源包明细」
        ├── statistics.*             ✅ 切片 3「统计与日志监控」
        └── api-keys.*               ✅ 切片 4「访问凭证与授权」
```

---

## 5. 核心工具链用法

### 1. 多 Agent 规则初始化与挂载 (`init-agent.js`)
```bash
# 全量接入当前仓库 (生成/更新 .cursorrules, CLAUDE.md, .github/copilot-instructions.md, .windsurfrules)
node scripts/init-agent.js --agent all

# 挂载到任意外部前端工程
node scripts/init-agent.js --target /path/to/my-web-app --agent all

# 演练预览 (不修改磁盘)
node scripts/init-agent.js --dry-run
```

### 2. 单入口需求推荐构建 (`mdss-build.js`)
```bash
# 标准分析报告模式
node scripts/mdss-build.js "构建模型检索广场并展示推荐挂标与价格"

# Agent 上下文紧凑模式 (<= 35 行)
node scripts/mdss-build.js "开发带有展开流水的 Serverless Token 表格" --dense

# JSON 模式
node scripts/mdss-build.js "API 密钥生成与撤销弹窗" --json
```

---

## 6. 接手指引 — 怎么在新设备上继续

1. **先读这几份**(按序): 本文件 → `README.md` → `AGENTS.md` → `ROADMAP.md`。
2. **测试运行验证**:
   ```bash
   cd MDSS
   node scripts/test-build.js      # 验证 160 项金字塔与推荐算法测试
   node scripts/test-init-agent.js # 验证 70 项 Agent 接入与标记隔离测试
   ```
3. **下一步工作队列**:
   - [x] **单入口构建工具链落地** (`catalog.json`, `mdss-build.js`, `test-build.js 160 tests PASS`)
   - [x] **多 Agent 接入标准化与标记隔离** (`init-agent.js`, `test-init-agent.js 70 tests PASS`)
   - [x] **更新 `.cursorrules`、`CLAUDE.md`、`README.md` 与 `HANDOFF.md`**
   - [ ] **根据线上真实环境演进更多 Blocks 与复合模板**
   - [ ] **探索 Figma Token 与 MDSS 基元的双向 CI 自动同步**
