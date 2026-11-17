# CLAUDE.md

本项目的 agent 规则统一维护在 [`AGENTS.md`](./AGENTS.md)。

请先阅读 `AGENTS.md`,并遵循 [`README.md`](./README.md) 中定义的取值顺序
(primitives → semantic → components → blocks → skills)。

<!-- MDSS-RULES-START -->
# MDSS (MoArk Design System for Agents) 核心规则与三级范例金字塔规范

> MDSS 是面向 AI Agent 的设计系统。在进行任何前端界面构建或修改时，必须严格遵守以下准则。

## 1. 单入口构建优先原则 (Build Tool First)
遇到新页面或模块开发需求时，**第一动作必须优先执行推荐命令**：
```bash
node scripts/mdss-build.js "<需求描述>"
# 或使用紧凑模式（推荐 Agent 上下文受限时使用）：
node scripts/mdss-build.js "<需求描述>" --dense
```
- 该工具基于确定性加权算法，精准输出最匹配的：
  - **Page 模板** (`reference/screens/*.tsx`)：作为脚手架直接克隆；
  - **Blocks 业务区块** (`04-blocks/*.md`)：拼接标准化业务块；
  - **Components 底层组件** (`03-components/*.md`)：复用通过 160 项强验证的底层组件；
  - **首动建议 (First Action)** 与 3 条关键铁律。

## 2. MDSS 核心铁律 (Core Golden Rules)
1. **取值规范（严禁私造数字）**：
   - 一切值必须从 `01-primitives/primitives.css` 取基元值，或从 `02-semantic/semantic.css` 取语义 Token；
   - 严禁臆造如 `13.5px` 字号或 `10px` 间距等不在规范内的魔数；
   - 组件内优先使用语义 Token（如 `--text-muted`）而非原始色（如 `--gray-500`）。
2. **全页唯一 Primary 主按钮**：
   - 整个页面视口中只允许存在一个实心主按钮（Primary）；
   - 列表即时搜索栏、空状态（Empty）等严禁配置 Primary 按钮，次要操作统一使用 outline 或 subtle 变体。
3. **控制台侧边栏严格 40px 高度**：
   - 侧边栏导航单项高度严格锁定为 40px (`h-10`)，内边距 `px-3 py-2`；
   - 默认文字采用正文黑（`text-slate-900 dark:text-slate-100`），激活项采用中性灰底（`bg-slate-100 text-slate-900 font-semibold dark:bg-slate-800 dark:text-white`）；
   - 菜单项强制单行防折行（`flex-nowrap whitespace-nowrap`，图标与微标 `shrink-0`）。
4. **全局顶栏 60px 且居中正圆按钮**：
   - 顶栏高度严格 60px；
   - 主航道导航序列在视口中必须绝对水平居中（`absolute left-1/2 -translate-x-1/2`）；
   - 顶栏右侧快捷工具按钮（搜索、通知、主题等）统一采用 40×40px 正圆形（`rounded-full`）。
5. **表格与金融金额等宽右对齐**：
   - 金融、金额与配额类表格列必须严格靠右对齐并使用等宽字体（`text-right font-mono`）；
   - 页面级主数据表格优先采用开放式边框（`variant="open"`），严禁外层强加厚边框与大圆角；
   - 关键数据列与操作列强制单行防折行（`whitespace-nowrap`）。

## 3. 反模式自检警示 (Anti-Patterns)
- ❌ **严禁裸写基础标签**：不许手写裸 `<div>`, `<button>`, `<input>`, `<select>` 拼凑业务卡片或控件，必须从 MDSS 规范库组件与区块复用。
- ❌ **严禁遗漏 Skeleton 骨架屏**：数据驱动的列表或卡片网格在异步初次加载时，必须配套同等尺寸外框的 Skeleton 骨架屏，杜绝白屏跳动。
- ❌ **严禁微交互状态常驻**：复制成功、临时保存等轻量反馈借用的状态色/图标，必须在 1.5~2.0 秒内自动复位，避免用户误读为常驻运行状态。
- ❌ **严禁状态色滥作装饰**：绿色/黄色/红色仅用于系统运行或业务状态（Success/Warning/Destructive），严禁用于普通装饰；营销角标与系统生命周期角标属于两套独立体系，严禁混淆。

## 4. Figma 双知识源溯源 (Dual Figma Sources)
在处理样式细节或不确定边界时，参考官方权威 Figma 知识源：
1. **基准设计系统 (Design System)**：
   - URL: `https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System`
   - FileKey: `lSA7p2jnDxwymLKJC2AKX4`
   - 职责：Tailwind 标准色阶、Typography 字体字号、双主题语义色、核心原子组件与运行状态角标。
2. **生产业务原稿 (Production Design)**：
   - URL: `https://www.figma.com/design/6AExmD4DmJ0I8gHjfvQDri/MoArk`
   - FileKey: `6AExmD4DmJ0I8gHjfvQDri`
   - 职责：控制台四大核心切片（模型广场、Token 表格、监控图表、API 密钥）、20 大复合区块架构与生产级交互拓扑。
<!-- MDSS-RULES-END -->
