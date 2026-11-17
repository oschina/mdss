# MDSS 启动规划 (MoArk Design System for Agents)

> 目标:搭建一套面向 agent 的设计系统 + 规则 + 技能,让团队内任何人用任意 agent(Cursor、Claude Code、Copilot…)都能产出符合 MoArk 规范的网页。

本规划基于 rico(@_heyrico)《Build the design system and skills your agent can follow》的五层方法论,结合 MoArk(模力方舟 / Gitee AI)产品实际,以及已对齐的四项关键决策。

---

## 一、核心理念

设计系统不再只是团队共享的组件库,而是**把"什么是好"显式写下来、让 agent 能照着做的地方**。原本只存在设计师脑子里的判断(为什么这里用这个灰、为什么只有一个主按钮),如果不写下来,agent 只能猜,而它的猜测会慢慢变成产品的既成事实。

因此 MDSS 的每一层产物都服务于一个标准:**一个没见过 MoArk 的 agent,读完这些文件后,应该能产出和我们团队自己做的几乎一样的页面。**

四条贯穿始终的原则(来自方法论):

1. **一切从 token 取值,不凭空造新值。** 禁止出现 13.5px 字号、10px 间距这种"不知从哪来"的数字。
2. **语义优先。** 组件用 `--text-muted` 而不是 `--gray-500`;绿/黄/红只在表达"成功/警告/错误"时用,不做装饰。
3. **只记录真实存在的东西。** 没做出来的变体不要写进文档,否则 agent 会反复尝试去用。
4. **规则从错误里长出来。** agent 哪次做错了,就把"它做了什么、我想要什么、为什么"记成下一条规则。

---

## 二、已对齐的关键决策

| 维度 | 决策 | 含义 |
|---|---|---|
| 交付形态 | **工具无关的文件库** | 一个 git 仓库:CSS token + Markdown 文档 + `AGENTS.md`/`CLAUDE.md`。任意 agent 可直接读取,不绑定 Claude 生态。 |
| 设计源头 | **Figma 为基准 + 线上产品补细节 + 不确定值与你确认** | Figma design system 是规范基准;moark.com 实际页面补齐 Figma 未覆盖的细节;拿不准的值留 TODO 问你,不自行填补。 |
| 组件技术栈 | **React + Tailwind + shadcn/ui** | 组件层以 shadcn/ui 为起点,在其上记录 MoArk 的用法约定。 |
| 首阶段范围 | **先做垂直切片** | 五层全部打通,但只覆盖 1-2 个真实核心页面所需的组件和 block,快速验证"agent 能照着产出合格页面"这条链路,再逐步扩展。 |
| 首个切片页面 | **可用模型(available-models)** | `moark.com/{user}/dashboard/available-models`。信息密度高,覆盖导航壳/筛选胶囊/工具条/卡片等多类组件,拆解见 `reference/screens/available-models.md`。 |
| 主题 | **双主题(light/dark)** | 产品已原生用 shadcn/ui 标准 `:root`/`.dark` 模式实现,2026-11-10 已从生产环境直接抓取真实 HSL 语义变量,无需从零设计。 |

---

## 三、五层模型 × MoArk

MDSS 按 rico 的五层自底向上构建,每层喂给下一层:

**第 1 层 · 设计基元 (Primitives)** — 原始值:颜色、字体、字号、字重、间距、圆角、阴影、动效。放在一个文件里(`01-primitives/primitives.css`),文件顶部写一句话让 agent 只从这里取值。MoArk 是深色、科技感视觉,基元需从 Figma 提取其真实色阶(目前线上首页为深色主题,需确认产品控制台是否同一套)。

**第 2 层 · 语义基础 (Semantic tokens)** — 描述"值用来做什么"而非"长什么样":`--text-muted`、`--status-success`、`--radius-card`。每个语义 token 指回一个基元。拿不准的语义值留注释让 agent 先问。

**第 3 层 · 组件 (Components)** — 以 shadcn/ui 全集为底(Actions / Inputs / Overlays / Navigation / Layout / Data / Feedback / Agent-chat 八类)。每个我们**真实使用**的组件写清:何时用/何时改用别的、默认变体、一个好例子+一个坏例子、各状态(hover/pressed/loading/empty/disabled/error)表现。

**第 4 层 · 区块 (Blocks)** — 由组件拼成的小片段(如一张"模型调用卡片"、一个"用量统计卡"、一行"任务行")。**不预先设计 block**,而是先做真实页面,发现反复重建的部分再抽成 block,确保 block 来自产品而非模板。

**第 5 层 · 规则与技能 (Rules & Skills)**
- **Rules** — 一句话 + 紧跟的理由,全部放在 `AGENTS.md`/`CLAUDE.md`,agent 每次都读。理由能帮 agent 处理没写到的边界情况。
- **Skills** — 针对单一任务(如"审查一个页面")的指令文件,只在该任务出现时用。

---

## 四、仓库结构

```
MDSS/
├── README.md              # 入口:MDSS 是什么、任意 agent 如何使用它
├── AGENTS.md              # 永远生效的规则(通用 agent 读)
├── CLAUDE.md              # 指向 AGENTS.md(Claude 系 agent 读)
├── ROADMAP.md             # 本文件:启动规划与路线图
├── OPEN-QUESTIONS.md      # 待你拍板的未定值 / 决策日志
├── 01-primitives/
│   └── primitives.css     # 原始值 + "从这里取值"提示
├── 02-semantic/
│   └── semantic.css       # 语义 token,映射到基元
├── 03-components/
│   ├── README.md          # 组件文档模板 + 索引
│   └── <component>.md      # 每个在用组件一份文档
├── 04-blocks/
│   ├── README.md
│   └── <block>.md         # 从真实页面抽出的 block
├── 05-skills/
│   └── review-screen.md   # 单任务技能文件
└── reference/
    └── screens/           # 真实页面拆解(标注每个 block 及状态)
```

---

## 五、分阶段路线图

### 阶段 0 · 奠基(已完成 ✅)
- [x] 消化方法论、确认四项关键决策
- [x] 搭建仓库骨架 + 文档模板
- [x] **取得 Figma 访问权**(PAT 直连),抽取真实 primitives 与组件映射
- [x] 确认第一个垂直切片选哪个核心页面(`available-models`)

### 阶段 1 · 第一个垂直切片(验证链路 - 基本打通 ✅)
1. [x] **Primitives** — 从 Figma 提取 MoArk 真实色阶/字体/间距/圆角/阴影/动效,填入 `primitives.css`;线上产品补细节;拿不准的记入 `OPEN-QUESTIONS.md`。
2. [x] **Semantic tokens** — 基于基元定义语义层(已支持双主题)。
3. [x] **选 1 个真实核心页面** — 选定可用模型页(`moark.com/{user}/dashboard/available-models`)。
4. [x] **组件** — 只文档化该页面用到的组件(`button`, `badge`, `input`, `select`, `card`)。
5. [x] **Block** — 把该页面拆成有名字的 5 个 block 并全部成文落地。
6. [x] **Rules + 1 个 skill** — 落地首批规则 + `review-screen` 技能，并根据全域像素级走查与 Figma 原稿比对，反哺 6 条新规则到 `AGENTS.md`（骨架屏、状态复位、卡片贴角挂标、价格信息流、侧栏锁定 32px 且中性灰底高亮防折行、顶栏绝对居中且右侧 40px 正圆形按钮）。
7. [x] **验证与走查** — 完成 `global-nav`、`sidebar`、`nav-shell` 独立解耦与 `available-models.tsx`、`preview.html` 像素级对齐，打通阶段 1 完整闭环。剩余待在实际产品中捕获 loading/error 状态截图与深色微调。


### 阶段 2 · 横向铺开与全量入库 (已完成 ✅)
- [x] **全量组件入库 (35 个核心组件)**: 基于 Figma 与 shadcn/ui 全集，完成 Actions (button, toggle, toggle-group, kbd)、Inputs (input, textarea, checkbox, radio-group, switch, slider, select, label, command)、Overlays (dialog, alert-dialog, sheet, popover, tooltip, dropdown-menu)、Navigation (tabs, breadcrumb, pagination)、Layout (card, separator, accordion, scroll-area, aspect-ratio)、Data (badge, table, avatar, progress)、Feedback (alert, toast, skeleton, empty) 全部 35 个组件文档与 Token 映射落地。
- [x] **表格组件核心进化**：解除四周厚边框限制，原生支持 `variant="open"` 开放式行间分割线形态，并沉淀 6 类业务数据单元格排版范式（等宽右对齐金额、带外链服务名、带头像人员复合列、紧凑状态胶囊、行内文字操作流）。
- [x] **全量业务区块入库 (18 个核心区块)**: 深度剖析线上生产全域页面，完成 `nav-shell`、`global-nav`、`sidebar`、`page-header`、`global-footer`、`filter-chip-group`、`toolbar-row`、`floating-action-buttons`、`hero-banner`、`model-card`、`app-card`、`stats-metric-card`、`quota-usage-card`、`data-table-shell`、`expandable-data-table`、`dialog-modal`、`code-snippet-box` 与 `empty-state-card` 共 18 个通用业务单元的标准化抽象与 TSX 代码落地。
- [x] **第二个垂直切片「Token 资源包 (serverless)」全量落地**：完成线上真实页面拆解文档 `serverless.md`、全量 React TSX 代码 `serverless.tsx` 与本地独立可交互原型 `preview-serverless.html`（双主题、主从展开流水、空状态容灾测试）。
- [x] 铁律纠偏与严格对齐：侧边栏单项高度全面纠正为严格锁定 32px (`h-8`)，解决历史 Figma 节点 40px 与 `AGENTS.md` 铁律的冲突，全库统一。
- [x] 索引与规范整合：完成 `03-components/README.md` 与 `04-blocks/README.md` 全量分类索引与结构更新。

### 阶段 3 · 人类核验展台与三库打通 (全量 35 个组件 100% 入库 ✅)
- [x] **架构解耦隔离**：在不侵入 Agent 纯文本库（保持零依赖、零编译极简性）的前提下，于 `MDSS/workbench` 搭建轻量 Vite + React + Tailwind + Storybook 8 沙箱环境。
- [x] **单一样式真理源**：Workbench 直接 `@import` 引用 `01-primitives/primitives.css` 与 `02-semantic/semantic.css`，确保人类视觉与 Agent 知识库零偏差。
- [x] **全量 35 个原子/复合组件 100% 接入与打通**：
  - **Actions (4 个)**：`Button`, `Toggle`, `Toggle-Group`, `Kbd`（实测 Primary 蓝色、统一 36px 互斥切换、等宽快捷键提示）。
  - **Inputs (9 个)**：`Input`, `Textarea`, `Checkbox`, `Radio-Group`, `Switch`, `Slider`, `Select`, `Label`, `Command`（严格 16px 勾选、36×20px 开关、80px 提示词多行、cmdk 模糊检索）。
  - **Overlays (6 个)**：`Dialog`, `Alert-Dialog`, `Sheet`, `Popover`, `Tooltip`, `Dropdown-Menu`（居中模态、不可逆红色确认、全高侧滑抽屉、微型配置气泡、200ms 防晃提示、32px 菜单项）。
  - **Navigation (3 个)**：`Tabs`, `Breadcrumb`, `Pagination`（胶囊/下划线选项卡、末项不可点路径回溯、统一 36px 分页条）。
  - **Layout (5 个)**：`Card`, `Separator`, `Accordion`, `Scroll-Area`, `Aspect-Ratio`（8px 圆角容器、1px 细分割线、180度折叠面板、统一细滚动条、16:9 防抖比例）。
  - **Data (4 个)**：`Badge`, `Table`, `Avatar`, `Progress`（状态色/营销色严格隔离、40px 表头数据表、正圆防融色头像、平滑进度条）。
  - **Feedback (4 个)**：`Alert`, `Toast`, `Skeleton`, `Empty`（常驻公告、限时自动复位反馈、呼吸脉冲骨架屏、**严格遵守空状态不放 Primary 按钮铁律**）。
- [x] **Agent 规范同屏核验**：在 Storybook Docs 页面中直接渲染给 Agent 编写的排他规则与反模式警告。
- [x] **静态编译交付**：通过 `tsc --noEmit` 与 `npm run build-storybook` 静态编译验收。

### 阶段 4 · 全量 17 大业务区块 (Blocks) 装配与展台接入 (17/17 100% 达成 ✅)
- [x] **第 1 批：核心控制台与模型广场框架 (8 个 Blocks)**：
  - `GlobalNav`：全局顶栏主航道绝对居中，右侧 40×40px 正圆形快捷按钮，直连 Figma Node 24312:13801。
  - `Sidebar`：单项高度严格锁定 32px (`h-8`)，中性灰底深色字高亮，强制单行防折行，直连 Figma Node 25827:36854。
  - `NavShell`：顶栏 + 侧栏 + 主视口自适应双壳整体骨架。
  - `PageHeader`：页面主标头与唯一 Primary 主按钮操作区。
  - `ToolbarRow`：搜索 + 排序 + 视图切换，高度绝对齐平（统一 36px / `h-9`），搜索栏严禁配 Primary 按钮。
  - `FilterChipGroup`：横向分类胶囊序列，激活态实心深色底，未选态浅灰中性底。
  - `ModelCard`：重点营销挂标绝对贴角定位（`absolute top-0 right-0`），核心信息流左图右两行，附带骨架屏占位。
  - `FloatingActionButtons`：页面右下角绝对定位悬浮群（意见反馈与回到顶部）。
- [x] **第 2 批：看板监控、营销与容器模态 (9 个 Blocks)**：
  - `StatsMetricCard`：24px 加粗等宽主数值看板，支持正负向色彩与骨架屏。
  - `QuotaUsageCard`：用量比例监控卡，百分比 >90% 进度条高危变红预警。
  - `AppCard`：应用中心工作流模板卡，内置评分、标签与体验入口。
  - `DataTableShell`：通用数据表格标准外壳，整合筛选条与分页器。
  - `CodeSnippetBox`：多语言 (cURL / Python / Node.js) 切换代码调用框。
  - `HeroBanner`：暗色科技风 Hero 号召区块，蓝紫渐变文字与双主要动作。
  - `GlobalFooter`：全域统一样式多列页脚，含服务条款与集群健康状态。
  - `DialogModal`：预置标准业务模态框，规范主次按钮交互。
  - `EmptyStateCard`：空状态容灾卡片，**严格遵守空状态仅放 Outline 次要按钮铁律**。
- [x] **全量静态编译验收**：全量 35 个 Components + 17 个 Blocks 静态构建 100% 零报错通过。
- [x] **垂直切片 4 · 选项 B「访问令牌 (API Keys) / 凭证管理」全量落地**：完成屏幕拆解文档 `api-keys.md`、全量 React TSX 代码 `api-keys.tsx`、本地独立可交互原型 `preview-api-keys.html`，提炼并落地通用弹窗治理 Block `api-key-dialog-modal`（含创建表单、Secret 仅展示一次安全警示与一键复制 1.8s 复位、撤销二次确认），并在 Storybook 展台接入验收。

### 阶段 5 · 固化与团队推广
- 补齐 `README` 的"任意 agent 接入指南"(Cursor / Claude Code / Copilot 各自怎么挂载本仓库)。
- 建立维护节奏:每次 agent 产出不合格 → 加规则/skill;每次新增 UI → 更新对应层。
- 可选:额外打包一个 Claude Skill 作为便捷入口。

---

## 六、启动依赖 / 需要你拍板

1. ~~Figma 访问~~ → 已决定走 Figma 远程 MCP 连接器,见下方"配置 Figma 连接器"小节,待你完成 OAuth 授权。
2. ~~第一个垂直切片选哪页~~ → 已定:可用模型(available-models)。
3. ~~深色/浅色主题~~ → 已确认双主题,且已从生产环境抓到真实 token,见 `02-semantic/semantic.css`。

### Figma 访问方式(已变更)

最初计划走 Claude 桌面应用「设置 → 连接器」自助添加 Figma 远程 MCP,但用户的部署是企业
**Gateway 模式**,连接器设置页面没有自助添加入口。改为:用户提供一个 Figma
**Personal Access Token**(只读 scope),直接用 bash 调 Figma REST API 拉取数据。
已验证可行并完成第一轮真实数据提取(见下方阶段 1 进展)。令牌仅在单次会话内使用,
不写入仓库或记忆。以后如需更多 Figma 数据,直接问用户要一个新令牌即可。

---

## 七、工作方式约定

- 小步快跑:先打通一条垂直链路能用,再铺开,而不是先把基础层铺满。
- 每一层产物都以"陌生 agent 能照做"为验收标准。
- 未定的值一律留 `OPEN-QUESTIONS.md` 并问你,绝不自行填补成既成事实。
