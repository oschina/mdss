# reference/screens — Token 资源包 (serverless)

**URL**: `https://moark.com/oschina/dashboard/serverless`  
**页面标题**: `Token 资源包 - 工作台 - 模力方舟（Gitee AI）`  
**状态**: 第二个垂直切片 ✅ 真实生产页面 1:1 拆解与规范对齐 (2026-11-12)  
**主题**: 原生支持深浅双主题 (浅色模式为标准基准，深色模式遵循 `02-semantic/semantic.css`)  

这是一个专为企业级组织设计的 **AI Token 资产管理与流水审查控制台页面**。与“可用模型广场”等卡片流导向页面不同，该页面具有极强的**金融/账簿属性**与**高密度数据审阅需求**：全屏通透无四周包边的开放式表格、等宽右对齐的金额与单位、以及点击行内操作触发的**主从折叠展开嵌套调用流水（Master-Detail Expandable Table）**。

---

## 页面结构(自上而下)

1. **顶部全局导航条 (global-nav)**
   - 严格 60px 高度。
   - 左侧品牌 Logo + 组织选择器（当前选中为 `开源中国`，具备“切换工作台”入口）。
   - 主航道导航序列（`产品`、`模型广场`、`算力市场`、`模型微调`、`PocketClaw`[带红色 HOT 徽标]、`文档`），**在视口中绝对水平居中**。
   - 右侧 40×40px 正圆形（`rounded-full`）快捷搜索、异步任务、通知铃铛与用户头像。
2. **左侧垂直侧边栏 (sidebar)**
   - 严格 272px 宽度，组织工作台顶置（`开源中国 · 组织`）。
   - 业务分组（资源 / 治理 / 费用 / 账号）。
   - 当前高亮激活项：**资源** 分组下的 **「Token 资源包」**，附带数量徽标 **`2`**；
   - 激活样式严格遵守 `AGENTS.md`：**中性灰底（`bg-slate-100 dark:bg-slate-800`）+ 深色字（`text-slate-900 font-semibold dark:text-white`）**，强制单行防折行。
3. **通栏页面标头 (page-header)**
   - **横向 100% 撑满 Main Area 宽度**，浅灰背景（`bg-slate-50 dark:bg-slate-900`）与底边细线，内部内容居中限宽 `max-w-[1440px]`。
   - 左侧图标：48×48px 彩色风车渐变矢量图标（`linearGradient` 蓝/青/紫色）。
   - 主标题（H1）：`Token 资源包`（`text-xl font-semibold text-slate-900`）。
   - **无副标题说明**（遵循真实生产设计）。
   - 右侧操作按钮：「**购买 Token 资源包**」，内置资源包/礼盒 SVG 图标，次级 Outline 样式（`border-input bg-background hover:bg-accent`），跳转至 `/serverless-api/order?namespace=oschina`。
4. **主内容工作区与开放式数据表格 (Open Table & Master-Detail Area)**
   - 居中限宽容器（`mx-auto w-full max-w-[1440px] px-4 sm:px-6 py-6`）。
   - **重要事实**：页面**无顶部指标概览卡片**，直接呈现核心数据表格。
   - **表格形态**：**开放式（`variant="open"`）**，无四周封闭的卡片厚框或大圆角，仅保留横向行间分割线（`border-b border-border`）。
   - **主表（8 列）**：
     1. `编号`（w-[140px]，`font-mono text-xs text-muted-foreground`，如 `D5EAGU5K3S1C`）
     2. `服务`（加粗 `font-medium text-foreground` + `ExternalLink` 外链微图标，如 `全模型 Token 资源包`）
     3. `状态`（语义角标：已到期灰底灰字、已用完红底红字、生效中绿底绿字）
     4. `总额`（**严格右对齐 + 等宽字体**，如 `1,000,000.00 元`）
     5. `余额`（**严格右对齐 + 等宽字体**，如 `978,203.84 元`、`0 元`）
     6. `创建人`（24px 圆形 Avatar + 昵称 + 弱化灰色组织/部门括号，如 `曾凯圳 (公有云/产品)`）
     7. `购买时间`（w-[160px]，`text-xs text-muted-foreground`，如 `2026-08-09 16:31`）
     8. `操作`（w-[180px]，纯文本链接组：`续费`、`订单`、`调用详情`）
5. **特色交互 —— 内嵌「调用详情」主从展开流水行 (Expanded Child Row)**
   - 点击主表操作列的「调用详情」，在该行正下方平滑展开通栏子面板（`colSpan={8}`）。
   - 子面板视觉：弱对比凹陷浅灰底（`bg-slate-50/70 dark:bg-slate-900/60`），上下带分割线。
   - 子面板标头：左侧「最近调用 (关联资源: ID)」，右侧「查看更多历史记录 >」穿透链接。
   - 内嵌从表（13 列紧凑型日志流）：
     `调用者`、`请求时间`、`Trace ID`、`访问令牌名称`、`资源/模型`、`API 类型`、`脱敏 IP`、`状态码 (200 绿/400 灰)`、`性能 (TTFT/耗时/TPS)`、`数据量 KB`、`Tokens 进出`、`扣费金额`、`详情`。
6. **右下角悬浮操作组 (floating-action-buttons)**
   - 蓝色圆形客服耳机图标悬浮按钮 + 蓝色圆形反馈铅笔图标悬浮按钮。

---

## 依赖与组合的区块 (Blocks)

- [x] **[nav-shell](../../04-blocks/nav-shell.md)**: 顶层布局外壳（global-nav + sidebar + 通栏 page-header + 主自适应区域）。
- [x] **[global-nav](../../04-blocks/global-nav.md)**: 全局顶栏（组织选择器切为 `开源中国`，主航道绝对居中，右侧 40px 正圆工具群）。
- [x] **[sidebar](../../04-blocks/sidebar.md)**: 垂直侧边栏（`Token 资源包` 项高亮，带徽标 `2`，32px 严格高度，中性灰底深色字）。
- [x] **[page-header](../../04-blocks/page-header.md)**: 通栏页面标头（48px 彩色风车图标，右侧「购买 Token 资源包」按钮）。
- [x] **[expandable-data-table](../../04-blocks/expandable-data-table.md)**: 核心主从折叠展开表格区块（开放式主表 + 内嵌 13 列流水展开子行）。
- [x] **[floating-action-buttons](../../04-blocks/floating-action-buttons.md)**: 右下角常驻在线客服与反馈悬浮组。
- [x] **[empty-state-card](../../04-blocks/empty-state-card.md)**: 组织无任何资源包时的空状态容灾分支（遵循空状态仅放 Outline 次要按钮铁律）。

---

## 已确认的真实视觉值与 Token 映射

| 视觉维度 | 规范值 / 变量 | Tailwind 映射 | 业务含义 |
|---|---|---|---|
| **页面主背景** | `--background` | `bg-white dark:bg-slate-950` | 保持干净开阔 |
| **标头底色** | `--muted` / `--slate-50` | `bg-slate-50 dark:bg-slate-900 border-b border-border` | 通栏横向贯通分割 |
| **表格边框形态** | **`open`（开放式）** | `variant="open"`，仅 `border-b` | 避免多层盒子嵌套 |
| **金额/货币数值** | **等宽 Menlo 字体 + 右对齐** | `text-right font-mono font-medium` | 保证千分位小数点纵向严整对齐 |
| **状态徽标: 已到期** | 中性灰阶 | `bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400` | 已失效非破坏性中性态 |
| **状态徽标: 已用完** | 预警红阶 | `bg-red-50 text-red-600 border border-red-200 dark:bg-red-950/40 dark:text-red-400` | 额度耗尽强提示 |
| **状态徽标: 生效中** | 成功绿阶 | `bg-green-50 text-green-700 border border-green-200 dark:bg-green-950/40 dark:text-green-400` | 正常运行状态色 |
| **展开子面板底色** | 弱对比浅灰 | `bg-slate-50/70 dark:bg-slate-900/60 border-y border-border/80` | 凹陷式从属面板 |
| **行内操作链接** | 纯文本主色 | `text-primary hover:underline text-sm font-medium` | 严禁堆砌实心彩色按钮 |

---

## 页面级组装代码

完整实现见：[serverless.tsx](./serverless.tsx)。
本地高保真双主题交互预览见：[preview-serverless.html](./preview-serverless.html)。
