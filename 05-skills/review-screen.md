---
name: review-screen
description: 在构建、重构或审查任何 MoArk 页面后使用，对照 MDSS 规范与设计系统真实基准进行全面像素级走查。
---

# 审查一个页面 (review-screen)

> **核心目标**：以生产级 UI/UE 专家与第一性原理视角，对 Agent 构建或修改的任何 MoArk 页面开展 Pixel-Perfect 像素级走查，根除设计规范漂移与模型幻觉。  
> **审查铁律**：**「无证据即未审查 (No Evidence, No Pass)」**。审查必须给出真实代码行号、组件实体与 Token 引用凭据，杜绝无证据的感性判定；凡无证据者，一律标记为 `NOT INSPECTED`，全报告严禁通过。

---

## 一、 基于证据的评分准则 (Evidence-Required Rubric)

传统设计走查受限于 Agent 的自我确认偏差，极易沦为形式主义的“无证据打勾”。MDSS 审查技能全面吸收 **Anthropic 工业级证据评分准则**，确立不可妥协的证据链机制：

### 1. 证据三要素 (Evidence Triad)
任何审查断言（Check Item）必须在报告中完整出具以下三项物理凭据，缺失任一项均直接判定为**无效走查**：
1. **代码物理定位 (Line-level Anchor)**：明确的目标文件路径与精准代码行号（例如 `src/views/AvailableModels.tsx:L42-L58`），严禁模糊引用；
2. **组件与 DOM 实体 (Component/Element)**：被审查的具体 DOM 节点或 MDSS 组件名称（例如 `<Button>`、`<SidebarItem>`、`PageHeader`、`DataTableShell`）；
3. **真实样式与 Token 凭据 (Applied Tokens & Classes)**：当前代码实际应用的 Tailwind 类名、CSS 变量或计算样式（例如 `h-10 px-3 py-2 bg-slate-100 text-slate-900 font-semibold`）。

### 2. 四级状态判定标准 (Verdict Criteria)
- **`PASS`（合规通过）**：三要素凭据完备，样式与结构 100% 严格符合 MDSS 规范与 [`AGENTS.md`](../AGENTS.md) 现行铁律。
- **`FAIL`（违规驳回）**：三要素凭据完备，明确指出了样式偏差像素、错误 Token 或触犯的反模式，并附带了具体的 Actionable Code Diff 整改建议。
- **`NOT INSPECTED`（未走查/证据不足）**：未出具真实代码行号、无代码凭据或未实际走查的检查项。**严禁判 PASS，一律标记为 NOT INSPECTED**。**报告中只要存在任何一项 NOT INSPECTED，总体结论绝不可判定为 PASS**。
- **`BLOCKED`（阻断合并）**：违反 P0 级严重设计反模式（如多 Primary 按钮、即时搜索配主按钮、顶栏非 60px、侧栏非 40px、表格列折行等），阻断代码合入生产。

### 3. 缺陷严重度分级 (Severity Hierarchy)
- **P0（阻断级 Blockers）**：破坏系统全局核心架构、导航层级或品牌一致性（如全页多个 Primary 主按钮、即时搜索配主按钮、顶栏非 60px / 居中偏离、侧栏非 40px、表格列折行、硬编码魔法数值）。
- **P1（视觉与交互缺陷 Defects）**：组件状态、间距与微交互未按规范实现（如 Hover 缺乏位移立体阴影、微交互临时反馈未限时 1.5~2s 复位、营销与运行状态角标混淆、异步数据缺失 1:1 骨架屏）。
- **P2（优化与健壮性建议 Improvements）**：弱网容灾提示文案、超长边界溢出平滑滚动等非阻塞性体验完善。

### 4. 防模型幻觉硬性约束 (Anti-Hallucination Guardrails)
- **严禁虚假占位**：行号字段中禁止出现 `L?`、`Lxx`、`[行号]` 或空白；一旦出现，整个审查报告作废并强制重跑。
- **物理行数边界校验**：引用的代码行号必须严格落在目标文件的实际物理行数区间内（`1 <= L <= TotalLines`），严禁超出文件物理末尾。
- **Token 实体合法性**：引用的样式类名或 CSS 变量必须能在 [`01-primitives/primitives.css`](../01-primitives/primitives.css) 或 [`02-semantic/semantic.css`](../02-semantic/semantic.css) 中找到定义，严禁凭空编造不存在的魔法类名。

---

## 二、 审查执行标准工作流 (Standard Operating Procedure)

Agent 执行审查任务时，必须严格执行以下 5 步标准操作程序（SOP）：

```
[步骤 1: 源码勘测] 读取目标文件全文，锁定总行数与模块边界
       ↓
[步骤 2: 反模式快筛] 使用特征代码特征检索 18 类反模式，识别潜藏违规
       ↓
[步骤 3: 7 维度走查] 对照核对矩阵逐项提取代码行号、DOM 与 Token 凭据
       ↓
[步骤 4: 生成修复 Diff] 为所有 FAIL / BLOCKED 项生成即抄即用的统一代码差异
       ↓
[步骤 5: 汇编走查报告] 按标准化 Markdown 模板输出报告并下达最终裁定
```

1. **步骤 1：源码静态勘测**：读取目标 TSX 文件，记录物理总行数，划定 Header、Sidebar、Toolbar、Content 等区域的行号区间。
2. **步骤 2：反模式特征检索**：在代码中针对原生标签（`<button>`、`<input>`、`<svg>`）、未复位定时器、多实心按钮等高危反模式进行代码扫描。
3. **步骤 3：证据链矩阵核验**：逐维度比对 28 条铁律，将真实代码行号和实际类名填入矩阵。证据不足者坚决填入 `NOT INSPECTED`。
4. **步骤 4：生成可落地代码 Diff**：针对所有违规项，依据反模式替换表与规范 Block 范例，输出标准的 `git diff` 修复补丁。
5. **步骤 5：汇编走查报告**：严格依照第四节标准模板格式输出走查报告。

---

## 三、 反模式强制替换表 (Anti-Patterns Replacement Map)

全面吸收 **Astryx 风格最佳实践**：严禁零散、主观的防御性打补丁，建立确定性的**反模式特征 → 强制标准替换方案**映射机制。审查时一旦在源码中命中反模式特征，必须强制执行标准组件/结构的重构替换：

### 1. 反模式全量强制对照矩阵

| 序号 | 捕获的反模式特征 (Detected Anti-Pattern) | 产生的问题与危害 | 强制替换方案 (Mandatory Replacement) | 规范引用与代码凭据 |
|:---:|---|---|---|---|
| **1** | **原生 `<div>` 拼凑业务布局** | 破坏全局统一视觉层级、响应式断裂、缺乏统一样式继承与语义 | 替换为 **`Card` / `NavShell` / `PageHeader` / `DataTableShell`** 等规范 Block 容器 | 参考 [`04-blocks/`](../04-blocks/) 体系 |
| **2** | **原生 `<button>` 随意手写** | 尺寸、圆角、焦点与禁用态失控；极易破坏单页主次逻辑 | 替换为 **[`button`](../03-components/button.md) 规范组件**，并严格遵守**单页唯一 Primary** 铁律 | 全页仅 1 个实心 Primary |
| **3** | **原生 `<input>` 无装饰/手写** | 缺少一键清空、放大镜图标，高度与工具行控件参差不齐 | 替换为 **[`input`](../03-components/input.md) 规范组件**（内置左侧放大镜、动态清空 `x` 按钮，高度齐平 36px） | [`toolbar-row.md`](../04-blocks/toolbar-row.md) |
| **4** | **列表即时搜索右侧配 Primary 实心按钮** | 实时防抖/回车已触发检索，实心按钮抢占页面核心视觉焦点 | **强制剔除实心搜索按钮**；仅保留 Input 内部清除图标与防抖回车检索 | [`AGENTS.md`](../AGENTS.md) 规则 5 |
| **5** | **空状态 (Empty State) 放置 Primary 按钮** | 误导用户，破坏全页核心操作层级，将次要重置提升为主要行为 | 强制改为 **Outline、Secondary 或 Subtle 次要按钮**（如「重置筛选条件」） | [`AGENTS.md`](../AGENTS.md) 规则 6 & [`empty.md`](../03-components/empty.md) |
| **6** | **裸 `<svg>`、Emoji 替代或随意拼接第三方图标** | 图标风格断裂、线条粗细不一、尺寸不齐、业务图标缺失 | 遵循双轨图标规范：通用 UI 图标用 **`lucide-react`**，业务域图标用 **`@/components/ui/moark-icons`**，统一 `h-4 w-4 shrink-0` | [`icon.md`](../03-components/icon.md) |
| **7** | **操作微交互反馈无复位机制** | 点击复制/保存后成功绿态永久驻留，被误认为实体常驻运行状态 | **强制添加 1.5~2 秒限时定时器自动复位**为初始状态 | [`AGENTS.md`](../AGENTS.md) 规则 8 |
| **8** | **侧栏单项采用 32px (`h-8`) 压缩或浅蓝底高亮 (旧规)** | 侧栏比例失调、文字局促，大面积浅蓝底抢夺主工作区重心 | 严格锁定为 **40px (`h-10`)，内边距 `px-3 py-2`，中性灰底深色字高亮 (`bg-slate-100 text-slate-900 font-semibold`)** | [`AGENTS.md`](../AGENTS.md) 规则 13-16 & [`sidebar.md`](../04-blocks/sidebar.md) |
| **9** | **顶栏高度 56px (`h-14`) 或主导航常规弹性挤压 (旧规)** | 违反 Figma 原稿；大屏下主导航向左偏移，右侧矩形工具破坏呼吸感 | 严格锁定 **60px (`h-[60px]`)，主航道绝对居中 (`absolute left-1/2 -translate-x-1/2`)，右侧工具按钮统一 40×40px 正圆形 (`rounded-full`)** | [`AGENTS.md`](../AGENTS.md) 规则 17-18 & [`global-nav.md`](../04-blocks/global-nav.md) |
| **10** | **页面标头未通栏撑满或缺失浅灰底与边线** | 削弱功能域全局横梁分割感，主工作区缺乏纵深 | 强制 **横向 100% 撑满 Main Area，采用浅灰底（`bg-slate-50`）与底边线**，内层居中包裹内容 | [`AGENTS.md`](../AGENTS.md) 规则 19 & [`page-header.md`](../04-blocks/page-header.md) |
| **11** | **分类筛选胶囊单行横向滚动截断 / 32px (旧规)** | 选项隐藏在横滚条后造成严重认知盲区；32px 侵占过多纵向视口 | 强制 **多行自然平铺 (`flex-wrap`)，高度严格锁定为 28px (`h-7`)**，全圆角胶囊 | [`AGENTS.md`](../AGENTS.md) 规则 20 & [`filter-chip-group.md`](../04-blocks/filter-chip-group.md) |
| **12** | **工具行并排控件高度不齐 (如 32px/40px 杂糅)** | 控件参差不齐破坏控制台严密工业感 | 所有并排控件（Input、Select、Toggle、次级 Button）**高度绝对齐平统一为 36px (`h-9`)** | [`AGENTS.md`](../AGENTS.md) 规则 12 & [`toolbar-row.md`](../04-blocks/toolbar-row.md) |
| **13** | **卡片营销挂标降级为行内普通胶囊** | 挤占标题空间、破坏标题与紧随复制按钮的亲密性，降低商业识别度 | 强制采用 **绝对贴角定位（`absolute top-0 right-0`）**，外角贴合卡片圆角 | [`AGENTS.md`](../AGENTS.md) 规则 9 & [`model-card.md`](../04-blocks/model-card.md) |
| **14** | **卡片价格拉成通栏掉在 Logo 底部** | 人为割裂“Logo-标题-价格”核心信息流的连续性 | 强制保持 **“左图右两行（名称+紧随复制 / 价格行）”**，价格紧随标题缩进在 Logo 右侧 | [`AGENTS.md`](../AGENTS.md) 规则 10 |
| **15** | **营销角标与系统状态角标混用同套样式** | 商业导流标签与实例生命周期语义混淆，暗色模式下反色逻辑崩溃 | **严格隔离为两套独立体系**：营销角标独立配色；状态角标浅色反色/深色实底 | [`AGENTS.md`](../AGENTS.md) 规则 11 & [`badge.md`](../03-components/badge.md) |
| **16** | **数据驱动网格或列表异步加载无骨架屏** | 异步请求返回前白屏或空态跳动，破坏首屏稳定感 | 强制配备 **1:1 结构等比 Skeleton 骨架屏**（外框、padding、尺寸完全一致并带呼吸脉冲） | [`AGENTS.md`](../AGENTS.md) 规则 7 & [`skeleton.md`](../03-components/skeleton.md) |
| **17** | **卡片 Hover 缺乏三维微抬升与扩散阴影** | 密集卡片缺乏可交互实体感与 3D 深度反馈 | 强制添加 **`hover:-translate-y-0.5 hover:shadow-md transition-all duration-200`** | [`AGENTS.md`](../AGENTS.md) 规则 23 |
| **18** | **表格外层包裹厚卡片边框与大圆角** | 产生“盒子套盒子”的局促压迫感，严重压缩高密度数据展示空间 | 优先采用 **开放式边框（`variant="open"`，仅保留行间水平分割细线）** | [`AGENTS.md`](../AGENTS.md) 规则 24 & [`table.md`](../03-components/table.md) |
| **19** | **表格金额与数值列左对齐/常规字体** | 千分位与小数点无法纵向对准，字符宽窄不一导致垂直扫视跳动 | 强制 **严格右对齐 + 等宽字体 + 强制单行（`text-right font-mono whitespace-nowrap`）** | [`AGENTS.md`](../AGENTS.md) 规则 25 & 27 |
| **20** | **主从展开行切断主表列或使用浮层弹窗** | 割裂主资产记录与子流水明细的对照上下文，破坏视口排版 | 强制 **全宽贯通行（`colSpan`）+ 弱对比凹陷底色（`bg-slate-50/80`）** | [`AGENTS.md`](../AGENTS.md) 规则 26 & [`expandable-data-table.md`](../04-blocks/expandable-data-table.md) |
| **21** | **表格关键数据列与操作列被挤压折行** | 破坏工整度，导致数值、姓名与单位被拆断（如“100/元”断开） | 强制 **单行防折行（`whitespace-nowrap`）**，超宽由外层滚动容器承载 | [`AGENTS.md`](../AGENTS.md) 规则 27 |
| **22** | **假字母方块（如蓝底 `M`）或纯文本拼装 MoArk 品牌 Logo** | 破坏品牌识别度与生产级信任感，深浅主题切换失真 | 强制替换为官方矢量 **`<BrandLogo />`**（中文默认 `full-cn`，英文用 `full-en`，`theme="auto"` 自动双主题） | [`brand-logo.md`](../03-components/brand-logo.md) |

---

### 2. 经典反模式重构示范代码 (Astryx Before vs After Refactoring)

#### 范例 1：原生 `<div>` 手写容器 $\to$ 标准 Block 容器
```tsx
// ❌ 错误反模式：原生 div 随意拼凑，缺乏统一视觉语言与边界管理
<div className="border rounded-xl p-6 bg-white shadow-sm flex flex-col gap-4">
  <div className="text-lg font-bold">API 密钥管理</div>
  <div>...</div>
</div>

// ✅ 强制替换方案：引入规范 Block 体系
import { PageHeader } from "@/components/blocks/page-header";
import { DataTableShell } from "@/components/blocks/data-table-shell";

<div className="w-full min-h-screen bg-slate-50/50">
  <PageHeader title="API 密钥管理" description="管理您的 API 访问凭据与调用权限" />
  <main className="max-w-7xl mx-auto px-6 py-6">
    <DataTableShell>...</DataTableShell>
  </main>
</div>
```

#### 范例 2：原生 `<button>` / 多主按钮 $\to$ 规范 `<Button>` 且全页唯一 Primary
```tsx
// ❌ 错误反模式：手写 button、全页出现多个 Primary 实心按钮
<div className="flex gap-3">
  <button className="bg-blue-600 text-white px-4 py-2 rounded">保存设置</button>
  <button className="bg-blue-600 text-white px-4 py-2 rounded">导出报表</button>
</div>

// ✅ 强制替换方案：引入 Button 组件，严格维持全页唯一 Primary
import { Button } from "@/components/ui/button";

<div className="flex items-center gap-3">
  <Button variant="default">保存设置</Button>      {/* 全页唯一的 Primary 按钮 */}
  <Button variant="outline">导出报表</Button>      {/* 次级操作严格降级为 Outline */}
</div>
```

#### 范例 3：即时搜索配实心按钮 $\to$ 防抖 Input 且内置清空
```tsx
// ❌ 错误反模式：即时检索右侧放置实心搜索按钮，抢夺视觉焦点
<div className="flex gap-2">
  <input type="text" placeholder="搜索模型..." className="border p-2 rounded" />
  <button className="bg-blue-600 text-white px-4 py-2 rounded">搜索</button>
</div>

// ✅ 强制替换方案：剔除实心按钮，采用统一 36px Input 与内置清空
import { Input } from "@/components/ui/input";

<div className="relative w-72">
  <Input 
    placeholder="搜索模型名称或提供商..." 
    value={keyword}
    onChange={(e) => setKeyword(e.target.value)}
    className="h-9 pr-8"
  />
  {keyword && (
    <button onClick={() => setKeyword("")} className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600">
      <X className="h-4 w-4" />
    </button>
  )}
</div>
```

#### 范例 4：微交互临时反馈未复位 $\to$ 限时 1.5~2s 自动复位
```tsx
// ❌ 错误反模式：复制成功后绿态永久残留，被用户误认为服务运行状态
const handleCopy = (key: string) => {
  navigator.clipboard.writeText(key);
  setCopied(true); // 永久保留为 true
};

// ✅ 强制替换方案：添加 1.5~2s 限时定时器自动复位
const handleCopy = (key: string) => {
  navigator.clipboard.writeText(key);
  setCopied(true);
  setTimeout(() => setCopied(false), 2000); // 严格在 2 秒后复位为初始态
};
```

---

## 四、 MDSS 现行设计铁律逐项走查核对矩阵 (Pixel-Perfect Walkthrough Checklist)

审查任何 MoArk 页面时，必须自顶向下严格逐项比对以下 7 大核心审查维度。全面覆盖 [`AGENTS.md`](../AGENTS.md) 现行全量 28 条在册铁律与核心 Block 规范：

### 维度 1：Token 取值与语义纯粹性 (Design Tokens & Semantics)
- [ ] **[Token 规范 - AGENTS.md 规则 1] 严禁硬编码原始魔法值**：
  - 一切尺寸、颜色、间距、圆角与阴影必须映射至 [`01-primitives/primitives.css`](../01-primitives/primitives.css)。
  - 严禁出现 `13.5px` 字号、`10px` 间距、`#334155` 等硬编码原始数值。
- [ ] **[语义优先 - AGENTS.md 规则 2] 严格使用语义 Token**：
  - 组件及业务层优先采用语义 Token（如 `--text-muted`、`--border`、`--card-bg`），而非底层基元（如 `--gray-500`），详见 [`02-semantic/semantic.css`](../02-semantic/semantic.css)。
- [ ] **[色彩语义 - AGENTS.md 规则 3] 状态色纯粹性**：
  - 绿色（成功/运行中）、黄色（警告/等待）、红色（错误/终止）只在表达实体状态时使用，严禁挪作纯视觉装饰。
- [ ] **[双轨图标规范 - icon.md] 严格使用设计系统图标库**：
  - 通用 UI 图标一律来自 `lucide-react`，MoArk 专属业务图标一律来自 `@/components/ui/moark-icons`，禁止手写裸 `<svg>`、Emoji 替代或混用其他图标库；Flex 内图标必须携带 `shrink-0`。
- [ ] **[官方品牌 Logo - brand-logo.md] 接入官方矢量 `<BrandLogo />`**：
  - 顶栏、页脚、登录页等品牌区域必须使用 `<BrandLogo />`（中文产品默认 `full-cn`，英文产品用 `full-en`，`theme="auto"` 自动双主题），严禁字母方块占位或非等比拉伸。
- [ ] **[未定值禁猜 - AGENTS.md 规则 28] 规范未定义绝不臆测**：
  - 凡 MDSS 规范未定义或 Figma 无法推导的值，严禁自行填补，必须记录于 [`OPEN-QUESTIONS.md`](../OPEN-QUESTIONS.md) 提请确认。

### 维度 2：页面视觉层级与按钮操作权重 (Action Hierarchy)
- [ ] **[核心权重 - AGENTS.md 规则 4] 全页唯一 Primary 按钮铁律**：
  - 页面级有且仅有一个实心 Primary 按钮（`bg-primary text-primary-foreground`，通常位于 Page Header 右侧，如「申请新模型接入」或「创建 API 密钥」）。
  - 工具行、表格操作列、卡片内部及表单次级操作严禁使用 Primary 样式。
- [ ] **[检索克制 - AGENTS.md 规则 5] 即时搜索栏严禁配 Primary 按钮**：
  - 列表即时检索框依托防抖输入（debounce）或回车触发，右侧严禁附带实心 Primary 按钮抢夺视觉重心。
- [ ] **[空状态引导 - AGENTS.md 规则 6] 空状态仅配次要/重置操作**：
  - 筛选/搜索无结果的 Empty State 区域，引导用户「重置筛选条件」必须使用 Outline、Secondary 或 Ghost 变体，严禁滥用 Primary 按钮。详见 [`empty-state-card.md`](../04-blocks/empty-state-card.md)。

### 维度 3：全局顶栏与控制台侧边栏 (Global Nav & Sidebar)
- [ ] **[顶栏基准与居中 - AGENTS.md 规则 17 & global-nav.md] 顶栏严格 60px 与居中航道**：
  - 全局顶栏高度严格锁定为 **60px (`h-[60px]`)**，严禁使用 56px (`h-14`) 旧规。
  - 主航道导航序列（产品、模型广场、算力市场等）在视口中**必须绝对水平居中 (`absolute left-1/2 -translate-x-1/2`)**，严禁使用常规 flex 挤压导致大屏左偏。
- [ ] **[顶栏工具按钮 - AGENTS.md 规则 18] 顶栏右侧工具按钮统一 40×40 正圆形**：
  - 搜索、通知铃铛与主题切换等全局快捷工具按钮统一采用 **40×40px 正圆形 (`rounded-full`)**，严禁使用通用矩形圆角。
- [ ] **[侧栏单项尺寸 - AGENTS.md 规则 13] 侧栏单项严格 40px 高度**：
  - 侧边栏总宽严格 272px (`w-[272px]`)，导航单项宽 248px，高度严格锁定为 **40px (`h-10`)**，内边距 `px-3 py-2`。严禁压缩为 32px (`h-8`) 旧规。详见 [`sidebar.md`](../04-blocks/sidebar.md)。
- [ ] **[侧栏文字规范 - AGENTS.md 规则 14] 默认单项高对比正文黑**：
  - 默认未激活单项文字采用高对比正文黑（`text-slate-900 dark:text-slate-100`），字号 14px (`text-sm font-normal`)；图标采用中性灰（`text-slate-400`）。
- [ ] **[侧栏激活高亮 - AGENTS.md 规则 15] 中性灰底深色加粗高亮**：
  - 侧边栏当前激活项**必须采用中性灰底搭配深色加粗字（`bg-slate-100 text-slate-900 font-semibold dark:bg-slate-800 dark:text-white`）**，严禁使用大面积浅蓝底色块。
- [ ] **[侧栏防折行 - AGENTS.md 规则 16] 导航条目强制单行防折行**：
  - 侧边栏所有菜单项必须配置 `flex-nowrap whitespace-nowrap`，前缀图标与后缀数量小徽标（`h-5 px-1.5`）必须设置 `shrink-0`。

### 维度 4：标头与工具栏操作区 (Page Header & Toolbar)
- [ ] **[页面标头通栏 - AGENTS.md 规则 19] Page Header 横向 100% 撑满浅灰底**：
  - 控制台页面标头（Page Header）横向必须 **100% 撑满 Main Area 宽度**（外层通栏浅灰底 `bg-slate-50/90 dark:bg-slate-900/60` 与下边框 `border-b border-border`）。
  - 内层容器居中对齐主内容区（`max-w-7xl mx-auto`），承载 20~24px 主标题、状态徽标与全页唯一 Primary 按钮。详见 [`page-header.md`](../04-blocks/page-header.md)。
- [ ] **[筛选胶囊平铺 - AGENTS.md 规则 20] Filter Chips 自然平铺与 28px 高度**：
  - 分类筛选胶囊行**强制采用多行自然平铺（`flex-wrap`）**，严禁单行横向滚动截断将分类隐藏在视口之外。
  - 单个胶囊高度严格锁定为 **28px (`h-7`)**，全圆角（`rounded-full`），未选中为浅灰底细线，选中态为蓝边蓝字浅蓝底（`bg-blue-50 border-blue-600 text-blue-600`）。详见 [`filter-chip-group.md`](../04-blocks/filter-chip-group.md)。
- [ ] **[工具行齐平 - AGENTS.md 规则 12] Toolbar Row 高度绝对齐平 36px**：
  - 工具栏复合行内所有并排控件（排序下拉 Select、即时搜索框 Input、视图切换 Toggle）**高度必须绝对齐平为 36px (`h-9`)**，杜绝任何 1~2px 视觉高差。详见 [`toolbar-row.md`](../04-blocks/toolbar-row.md)。

### 维度 5：业务卡片网格与角标体系 (Cards & Dual Badges)
- [ ] **[卡片营销挂标 - AGENTS.md 规则 9] 重点挂标绝对贴角定位**：
  - 「推荐」等商业导流挂标必须采用**绝对贴角定位（`absolute top-0 right-0`）**，外角贴合卡片圆角（`rounded-tr-lg`），内角圆弧（`rounded-bl-md`），淡橙底深橙字（`bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400`），严禁降级为行内普通胶囊。详见 [`model-card.md`](../04-blocks/model-card.md)。
- [ ] **[卡片信息流 - AGENTS.md 规则 10] 核心信息流左图右两行**：
  - 卡片头部必须保持“左侧 36×36px 品牌 Logo，右侧两行垂直排布（第一行：标题+紧随复制；第二行：价格行）”。价格紧随标题下方，严禁拉成通栏掉在 Logo 底部。
  - 复制按钮以 `inline-flex` 形式紧贴在模型名称后方（`gap-1.5`），严禁孤立扔在最右侧。
- [ ] **[双角标隔离 - AGENTS.md 规则 11] 营销角标与系统运行状态角标严格隔离**：
  - **营销角标**：推荐（橙）、HOT（红底白字微标）、免费（价格行纯绿文字 `text-green-600 font-medium`，不做彩色背景胶囊）。
  - **系统运行状态角标**：仅用于端点与实例生命周期（Running, Pending, Error 等），遵循反色规则（浅色模式浅底深字；深色模式实底浅字）。两套体系代码与视觉绝对隔离。详见 [`badge.md`](../03-components/badge.md)。
- [ ] **[桌面网格列数 - AGENTS.md 规则 21] 1280px+ 桌面视口标准 3 列**：
  - 卡片网格标准配置为 `grid-cols-1 md:grid-cols-2 xl:grid-cols-3`，单卡阅读宽度锁定在 380~400px，严禁大屏仅排 2 列导致文字拉伸空洞。
- [ ] **[真实品牌 Logo - AGENTS.md 规则 22] 接入官方矢量 Logo**：
  - 模型与算力卡片必须接入官方品牌矢量 Logo（如 DeepSeek、Qwen 等），严禁使用粗糙的假字母缩写占位。
- [ ] **[实体交互反馈 - AGENTS.md 规则 23] Hover 态微抬升与立体阴影**：
  - 卡片 Hover 态必须具备微抬升位移与扩散立体阴影（`hover:-translate-y-0.5 hover:shadow-md transition-all duration-200`）。

### 维度 6：主数据表格与折叠明细 (Data Tables & Master-Detail)
- [ ] **[开放式表格 - AGENTS.md 规则 24] 页面级主表优先开放式边框**：
  - 控制台全屏数据表格优先采用开放式结构（`variant="open"`，`w-full overflow-x-auto`，仅保留行间下边框），严禁外层强加厚重的卡片外框和大圆角。详见 [`table.md`](../03-components/table.md) 与 [`data-table-shell.md`](../04-blocks/data-table-shell.md)。
- [ ] **[金融数值对齐 - AGENTS.md 规则 25] 金额与配额列严格右对齐与等宽字体**：
  - 金额、代币消耗、费用及配额列必须配置 **`text-right font-mono whitespace-nowrap`**，保证千分位与小数点纵向严格对齐。
- [ ] **[主从明细展开 - AGENTS.md 规则 26] Master-Detail 子行全宽贯通与凹陷底色**：
  - 内嵌流水折叠展开行必须通过 `colSpan` 覆盖主表全部列数实现全宽贯通；
  - 展开子面板必须采用弱对比微凹陷背景（`bg-slate-50/80 dark:bg-slate-900/70 border-y border-border/80`），严禁弹出遮挡浮层或挤乱主表列宽。详见 [`expandable-data-table.md`](../04-blocks/expandable-data-table.md)。
- [ ] **[表格防折行 - AGENTS.md 规则 27] 关键数据列与操作列单行防折行**：
  - 编号、金额数值、人员姓名及操作链接强制单行防折行（`whitespace-nowrap`），超宽由外层滚动容器承载，严禁汉字或“元”被强行折成两行。

### 维度 7：异步容灾与微交互 (Async States & Micro-Interactions)
- [ ] **[骨架屏配套 - AGENTS.md 规则 7] 异步数据驱动配套 1:1 骨架屏**：
  - 数据驱动的卡片网格与数据表格必须配备 Skeleton 骨架屏，其外边框、内边距、Logo 尺寸（36px）及条形占位高度必须与真实渲染 1:1 等比镜像，支持脉冲动画。详见 [`skeleton.md`](../03-components/skeleton.md)。
- [ ] **[反馈限时复位 - AGENTS.md 规则 8] 临时微交互反馈 1.5~2 秒自动复位**：
  - 复制成功、一键保存等轻量级成功提示，如果借用绿色图标/文字，必须在 1.5~2 秒后自动恢复为默认状态，严禁永久残留。
- [ ] **[双主题渲染] 完整支持 Light / Dark 双主题**：
  - 检查背景色（`--bg`）、容器背景（`--card-bg`）、边框（`--border`）是否均使用语义变量。深色模式下角标需柔化对比度，正文文本使用 `text-slate-100`，副文本使用 `text-slate-400`。

---

## 五、 标准化审查报告模板 (Standard Review Report Template)

Agent 执行审查任务后，必须严格按照以下标准化 Markdown 模板输出走查报告。**任何判断若无具体代码行号与证据，必须标记为 `NOT INSPECTED`；只要存在任一 `NOT INSPECTED`，报告总评严禁判定通过**：

```markdown
# MDSS 页面走查审查报告：[页面名称或业务模块名]

## 1. 走查元数据
- **目标文件**：`src/views/xxx.tsx` (共 xxx 行)
- **审查日期**：YYYY-MM-DD
- **审查 Agent**：[Agent 名称 / 模式]
- **对照规范版本**：MDSS 05-skills/review-screen.md (100% 对齐 AGENTS.md 28 条在册铁律与 Figma 原稿)
- **审查总评 (Verdict)**：`PASS` / `NEEDS_REVISION` / `NOT_INSPECTED` / `BLOCKED`
  *(判定法则：存在任一 P0 违规为 BLOCKED；存在 P1 违规为 NEEDS_REVISION；存在任一未审查项为 NOT_INSPECTED；全项出具行号证据且 100% 合规方可为 PASS)*

---

## 2. 核心证据审查矩阵 (Evidence-Required Matrix)

| 审查维度 | 检查项与 AGENTS 规则编号 | 代码定位 (精准行号) | 实际应用代码 / Token 凭据 | 判定状态 | 违规等级 | 整改建议摘要 |
|---|---|---|---|:---:|:---:|---|
| **维度 1: Token 取值** | 规则 1: 严禁硬编码原始魔法值 | `src/views/xxx.tsx:L34` | `className="p-[10px] text-[13.5px]"` | `FAIL` | P0 | 替换为规范 Token `p-2.5 text-sm` |
| **维度 1: 色彩语义** | 规则 3: 状态色纯粹性 | `src/views/xxx.tsx:L56` | `className="text-emerald-500"` (装饰用) | `FAIL` | P1 | 移除状态色，改用中性文字颜色 |
| **维度 2: 按钮层级** | 规则 4: 全页唯一 Primary 按钮 | `src/views/xxx.tsx:L82` | `<Button variant="default">` (全页第 2 个) | `FAIL` | P0 | 降级为 `<Button variant="outline">` |
| **维度 2: 检索克制** | 规则 5: 即时搜索禁配 Primary 按钮 | `src/views/xxx.tsx:L105` | 搜索框右侧 `<Button variant="default">搜索</Button>` | `FAIL` | P0 | 剔除实心搜索按钮，改用 Input 内置防抖回车 |
| **维度 3: 全局顶栏** | 规则 17: 主航道绝对水平居中 | `src/components/Nav.tsx:L28` | `absolute left-1/2 -translate-x-1/2` | `PASS` | - | 居中轴线合规 |
| **维度 3: 全局顶栏** | 规则 18: 右侧工具按钮正圆 40×40 | `src/components/Nav.tsx:L66` | `h-10 w-10 rounded-full` | `PASS` | - | 正圆工具按钮合规 |
| **维度 3: 顶栏基准** | global-nav.md: 顶栏高度严格 60px | `src/components/Nav.tsx:L12` | `className="h-[60px]"` | `PASS` | - | 60px 高度合规 |
| **维度 3: 侧边栏** | 规则 13: 侧栏单项严格 40px 高 | `src/components/Sidebar.tsx:L45` | `className="h-10 px-3 py-2"` | `PASS` | - | 40px 锁定合规 |
| **维度 3: 侧边栏** | 规则 15: 侧栏激活中性灰底深色字 | `src/components/Sidebar.tsx:L50` | `bg-slate-100 text-slate-900 font-semibold` | `PASS` | - | 中性灰激活态合规 |
| **维度 3: 侧边栏** | 规则 16: 侧栏单行防折行 | `src/components/Sidebar.tsx:L48` | `flex-nowrap whitespace-nowrap shrink-0` | `PASS` | - | 防折行合规 |
| **维度 4: 页面标头** | 规则 19: Page Header 100% 满宽浅灰底 | `src/views/xxx.tsx:L120` | `w-full bg-slate-50/90 border-b` | `PASS` | - | 满宽与浅灰底边线合规 |
| **维度 4: 筛选胶囊** | 规则 20: 筛选胶囊多行平铺/28px高 | `src/views/xxx.tsx:L152` | `flex-wrap gap-2 ... h-7 px-3 py-1 rounded-full` | `PASS` | - | 自然平铺与 28px 高度合规 |
| **维度 4: 工具行** | 规则 12: 工具栏控件齐平 36px | `src/views/xxx.tsx:L180` | Select 与 Input 统一 `h-9` | `PASS` | - | 36px 绝对齐平合规 |
| **维度 5: 业务卡片** | 规则 9: 推荐挂标绝对贴角 | `src/components/Card.tsx:L22` | `absolute top-0 right-0 rounded-tr-lg rounded-bl-md` | `PASS` | - | 贴角定位合规 |
| **维度 5: 业务卡片** | 规则 10: 左图右两行/价格不通栏 | `src/components/Card.tsx:L35` | 标题下直接排价格，缩进在 Logo 右侧 | `PASS` | - | 核心信息流结构合规 |
| **维度 5: 营销角标** | 规则 11: 营销与运行状态隔离 | `src/components/Card.tsx:L55` | 免费采用价格行内纯绿字 `text-green-600` | `PASS` | - | 双角标体系隔离合规 |
| **维度 5: 卡片交互** | 规则 23: Hover 态微抬升与阴影 | `(未定位到代码行)` | `(缺失样式凭据)` | `NOT INSPECTED` | P1 | 缺失代码行号凭据，严禁判 PASS，需复查补齐 |
| **维度 6: 数据表格** | 规则 24: 主表开放式边框 | `src/views/xxx.tsx:L210` | `<Table variant="open">` | `PASS` | - | 开放式边框合规 |
| **维度 6: 数据表格** | 规则 25: 金额右对齐等宽字体 | `src/views/xxx.tsx:L245` | `text-right font-mono whitespace-nowrap` | `PASS` | - | 等宽右对齐合规 |
| **维度 6: 数据表格** | 规则 26: 主从展开全宽微凹陷 | `src/views/xxx.tsx:L280` | `colSpan={8} bg-slate-50/80` | `PASS` | - | 全宽弱对比微凹陷合规 |
| **维度 7: 异步容灾** | 规则 7: 骨架屏 1:1 配套 | `src/views/xxx.tsx:L320` | `<CardSkeleton />` 尺寸结构等比 | `PASS` | - | 1:1 骨架屏合规 |
| **维度 7: 微交互** | 规则 8: 临时成功反馈 1.5~2s 复位 | `src/views/xxx.tsx:L340` | `setTimeout(() => setCopied(false), 2000)` | `PASS` | - | 限时 2s 复位机制合规 |

*(注：报告中必须真实覆盖被审查代码的相关项；凡未提供代码精准行号者，必须填为 `NOT INSPECTED` 并阻断总体 PASS)*

---

## 3. 捕获的反模式与整改清单 (Anti-Patterns Replacement)

| 序号 | 捕获的反模式代码位置 | 违规原因 | 强制替换方案与目标代码 | 修复状态 |
|:---:|---|---|---|:---:|
| 1 | `src/views/xxx.tsx:L105` | 即时搜索框配实心 Primary 按钮，抢占视觉焦点 | 移除 `<Button>搜索</Button>`，使用带有清空图标的 `Input` 组件，通过 `onChange` 防抖自动检索 | [ ] 待修复 |
| 2 | `src/views/xxx.tsx:L34` | 出现硬编码魔法值 `p-[10px]` | 替换为设计系统基元 Token `p-2.5` | [ ] 待修复 |
| 3 | `src/views/xxx.tsx:L82` | 页面出现第 2 个实心 Primary 按钮 | 将次级操作按钮改为 `<Button variant="outline">` | [ ] 待修复 |

---

## 4. 必须修复的代码 Diff 建议 (Actionable Code Diff)

```diff
@@ -102,8 +102,6 @@
         <div className="flex items-center gap-3">
           <Input 
             placeholder="搜索模型名称或提供商..." 
             className="w-80 h-9" 
             value={keyword}
             onChange={(e) => setKeyword(e.target.value)}
           />
-          <Button variant="default" className="h-9">
-            搜索
-          </Button>
         </div>
```

---

## 5. 新沉淀规则建议 (New Rule Proposals)
*若在审查中发现未被 `AGENTS.md` 覆盖的新设计冲突或边界情况，提炼为「规则 + 理由」标准格式在此列出，供团队评估追加至 `AGENTS.md`：*
- **规则**：[一句话明确规则]
  **理由**：[解释为什么，防止未来再次发生类似妥协]
```
