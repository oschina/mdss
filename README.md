# MDSS — MoArk Design System for Agents

MDSS 是 MoArk (模力方舟 / Gitee AI) 面向 **AI Agent** 构建的设计系统。它不仅是给人看的组件规范，更是一套**专门写给 Agent 读的高确定性范例金字塔与契约**：让团队任何人使用任意 AI Agent (Cursor、Claude Code、GitHub Copilot、Windsurf 等)，都能稳定、高保真地产出符合 MoArk 规范的生产级界面。

---

## 核心设计哲学

### "AI is a copycat, so we gave it good examples to copy."
现代大语言模型和编程 Agent 并不擅长在缺乏具体参考的情况下凭空“发明”严密的生产级 UI，但它们是极度优秀的**模仿者与适配者**。只要给它们提供具备真实上下文、经过工业级验证的高质量代码范例与不可妥协的铁律，Agent 就能输出惊人一致的高水准代码。

### 三级范例金字塔 (Three-tier Example Pyramid)

MDSS 摒弃了传统的平铺式文档，组织为自顶向下的三级范例金字塔架构：

```
       ▲
      / \
     /   \     Level 1: Templates 页面模板 (06-templates)
    /     \    5 大生产级全页面模板 (TSX + 双主题 HTML + Storybook 全屏展台 + 空间骨架)
   /-------\
  /         \  Level 2: Blocks 业务区块 (04-blocks)
 /           \ 23 大标准化复合区块 (NavShell, Sidebar 40px, GlobalNav 60px, OverviewGrid...)
/-------------\
/               \ Level 3: Components 原子组件 (03-components)
/                 \ 39 个规范化基础组件 (基于 React + Tailwind + shadcn/ui)
-------------------
```

1. **Templates 页面模板 (06-templates)**：最高复用层级。包含五大核心业务形态（工作台总览、算力与模型市场、API 密钥凭证治理、财务开票中心、算力部署向导），支持一键脚手架复制（`--scaffold`）与 Agent 极简空间骨架提取（`--skeleton`）。
2. **Blocks 业务区块 (04-blocks)**：中层复合装配单元。抽取反复出现的业务形态（指标网格、开票横幅、规格选配卡片、标头、侧边栏、工具条、模型卡片、开放式表格、安全弹窗等 23 个区块），杜绝 Agent 从零拼接碎片。
3. **Components 原子组件 (03-components)**：底层基石。涵盖 Combobox、DateRangePicker、Stepper、Upload、Button、Table 等 39 个原子组件，严格对齐 `01-primitives` 与 `02-semantic`，禁止私造魔数与原生裸标签。

---

## Templates 模板与 CLI 智能脚手架使用

MDSS 内置 Astryx 风格的原生模板 CLI 工具链：

```bash
# 1. 浏览 5 大可用生产模板
node scripts/mdss-build.js template --list

# 2. 输出专供 Agent 填充的极简空间骨架 (带空间排版注释与 3 条铁律)
node scripts/mdss-build.js template console-overview --skeleton

# 3. 一键将模板源码与依赖落地到业务项目
node scripts/mdss-build.js template provisioning-wizard --scaffold src/pages/wizard
```

---

## Docs 可视化交互文档中心 (Storybook 8)

MDSS 采用轻量极简的“双轨文档”策略，零新增外部复杂框架：
* **机器轨 (Agent)**：直接读取仓库内纯净 Markdown 体系（`01-primitives` ~ `06-templates` 及 `AGENTS.md`）；
* **人类轨 (Developers & Designers)**：基于 `workbench` 内置的 Storybook Docs Hub：
  ```bash
  cd workbench
  npm run storybook # 本地交互式文档预览 (带 Tokens 色卡、28 条铁律违规对比、Controls)
  npm run build-storybook # 一键静态编译为独立文档站点 (storybook-static)
  ```

---

## 30 秒多 Agent 快速接入指引

MDSS 提供原生 CLI 工具，支持 30 秒无痛挂载到任意工程，并覆盖主流 AI 编程助手：

### 1. 一键全量接入 (Cursor + Claude Code + Copilot + Windsurf)
在 MDSS 根目录下执行：
```bash
node scripts/init-agent.js --agent all
```

### 2. 挂载到外部任意前端工程
在任何现有前端工程中引入 MDSS 规范：
```bash
node /path/to/MDSS/scripts/init-agent.js --target /path/to/your-project --agent all
```

### 3. 支持的 Agent 配置文件
| Agent | 配置文件路径 | 命令参数 |
|---|---|---|
| **Cursor** | `.cursorrules` | `--agent cursor` |
| **Claude Code** | `CLAUDE.md` | `--agent claude` |
| **GitHub Copilot** | `.github/copilot-instructions.md` | `--agent copilot` |
| **Windsurf** | `.windsurfrules` | `--agent windsurf` |
| **全量配置** | 上述全部标准文件 | `--agent all` (默认) |

### 4. 标记隔离技术 (Marker Isolation)
工具采用双重标记机制：
```markdown
<!-- MDSS-RULES-START -->
... MDSS 核心规则与构建工具指引 ...
<!-- MDSS-RULES-END -->
```
- **绝不覆盖私有规则**：只替换标记区间内的内容，标记之外的人类私有提示词与定制配置完全保留；
- **严格幂等 (Idempotent)**：多次重复执行不改变文件内容，不堆叠多余空行；
- **零外部依赖**：纯原生 Node.js 实现，无需安装额外 npm 包。

---

## 单入口智能推荐构建工具 (`mdss-build.js`)

灵感源自 Meta Astryx 构建理念，MDSS 提供了单入口自然语言需求分析与资产推荐工具：

```bash
# 1. 标准模式：输出完整分析报表、范例路径、First Action 与 Figma 溯源
node scripts/mdss-build.js "构建模型检索广场并展示推荐挂标与价格"

# 2. 紧凑模式（推荐注入 Agent 上下文，严格约束 <= 35 行）
node scripts/mdss-build.js "开发带有展开流水的 Serverless Token 表格" --dense

# 3. 结构化 JSON 模式（供工具链与自动化流程解析）
node scripts/mdss-build.js "API 密钥生成与撤销弹窗" --json
```

- **确定性算法**：零外部网络依赖、基于加权词干与 N-gram 重合度算法，瞬时完成资产映射；
- **全量测试验收**：通过 160 项强类型断言测试，保证任意核心切片、复合区块与原子概念的泛化命中率 100%。

---

## Figma 官方双知识源

| 知识源 | 角色与职责 | FileKey 与链接 |
|---|---|---|
| **基准设计系统 (Design System)** | 原始基元 (Primitives)、标准色阶、21 类 Typography、双主题语义色、核心原子组件与运行状态角标 | [`lSA7p2jnDxwymLKJC2AKX4`](https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System) |
| **生产业务原稿 (Production Design)** | 控制台四大核心切片（模型广场、Token 表格、监控图表、API 密钥）、20 大复合区块架构与生产级交互拓扑 | [`6AExmD4DmJ0I8gHjfvQDri`](https://www.figma.com/design/6AExmD4DmJ0I8gHjfvQDri/MoArk) |

---

## 给 Agent 的规范读取顺序

在没有使用 `mdss-build.js` 单入口时，Agent 构建或修改任何 MoArk 页面前，按以下顺序读取：

1. **`AGENTS.md`** — 永远生效的铁律准则，每次必读。
2. **`01-primitives/primitives.css`** — 所有基元值（颜色/字体/间距/圆角/阴影/动效）。**只从这里取值，绝不造新值。**
3. **`02-semantic/semantic.css`** — 语义 token。组件中优先使用语义 token（如 `--text-muted`）而非基元（如 `--gray-500`）。
4. **`03-components/`** — 调用的原子组件规范（何时用、变体、好坏例子、全状态）。
5. **`04-blocks/`** — 可复用的页面区块。能用 block 就绝不从零拼。
6. **`05-skills/`** — 完成特定任务时（如审查页面）读取对应 skill（如 `review-screen.md`）。

遇到规范里没定义的值，**不要自行填补**——在 `OPEN-QUESTIONS.md` 记下并向人确认。

---

## 给团队成员与接手维护者的说明

- 本仓库是工具无关的纯文件库，把它作为上下文/工作目录挂给你的 Agent 即可。
- 项目演进路线详见 **`ROADMAP.md`**。
- **换设备 / 新会话 / 接手请先读 `HANDOFF.md`** —— 完整的交接上下文，不依赖本地记忆即可无缝恢复。
- Agent 做错了什么、你想要什么、为什么 —— 总结为“一句话 + 理由”，沉淀为 `AGENTS.md` 的新规则，设计系统借此持续正向生长。
