# reference/screens — 可用模型 (available-models)

**URL**: `https://moark.com/{user}/dashboard/available-models`
**状态**: 第一个垂直切片 ✅ 已完成 1:1 对齐与走查修复 (2026-11-11)
**主题**: 当前抓取为浅色模式；产品已原生支持深浅双主题 (见 02-semantic/semantic.css)。

这是一个信息密度高的企业级 AI 控制台页面：全局居中顶栏 + 左侧垂直侧边栏 + 通栏页面标头 + 多行平铺分类筛选 + 3 列模型卡片网格。符合“先做垂直切片”的要求——先把这一页需要的组件和 block 走通，再横向扩展。

---

## 页面结构(自上而下)

1. **顶部全局导航条 (global-nav)** — 严格 60px 高度，Logo + 组织切换器(计科二班/教育微标签) + 主航道导航(产品/模型广场/算力市场/PocketClaw[HOT 角标]/文档，**绝对水平居中**) + 40px 正圆形（`rounded-full`）搜索/通知按钮 + 头像。
2. **左侧垂直侧边栏 (sidebar)** — 严格 272px 宽度，组织工作台顶置 + 分组(资源带[+]快捷微按钮/治理/费用/账号)，单项严格 40px 高度 (`h-10`，内边距 `px-3 py-2`)，默认文字采用高对比正文黑 (`text-slate-900`)，菜单项强制单行防折行，当前项"可用模型"高亮(**中性灰底 `bg-slate-100` + 深色字 `text-slate-900 font-medium`**)。
3. **通栏页面标头 (page-header)** — **横向 100% 撑满 Main Area 宽度**，浅灰背景（`bg-slate-50/90`）与底边细线，包含业务 icon + 标题「可用模型」+ 数量徽标「86 款可用」+ 副标题说明 + 页面唯一实心蓝色 Primary 按钮「申请新模型接入」(h-9 / 36px)。
4. **分类筛选胶囊行 (filter-chip-group)** — **多行自然平铺展示 (`flex-wrap gap-2`)，严禁单行滚动隐藏**，严格 **28px (`h-7`)** 精致高度全圆角胶囊：决策模型/AI 编程模型/OpenClaw 模型/AI for Science/文本生成/视觉模型/语音多模态/图像生成与处理/3D生成/文档处理OCR/视频生成/自动语音识别/语音和音频合成/向量化和重排/风控识别/行业大模型/海外模型/全部，每项带数量角标。当前选中项呈蓝色描边+蓝字+浅蓝底。
5. **工具行 (toolbar-row)** — 排序下拉 + 搜索框(带放大镜与一键清空 x 按钮) + 视图切换，高度绝对齐平 36px (h-9)。
6. **模型卡片网格 (model-card)** — **桌面端标准 3 列网格 (`xl:grid-cols-3`)**，单卡宽约 392~400px；贴角推荐挂标 + 官方正式矢量 Logo (NeoHorse、DeepSeek、Qwen、GLM、InternLM) + 左图右两行排布(标题+紧随复制 / 下方价格行，单位 /M) + 两行描述截断 + 底部规格胶囊；卡片具备 **Hover 微抬升与多层次扩散立体阴影**。
7. **右下角悬浮 (floating-action-buttons)** — 在线客服气泡 + 反馈建议气泡(两个 44px 圆形悬浮按钮)。

---

## 已抽出的 Block(垂直切片全部落地 ✅)

- [x] **[global-nav](../../04-blocks/global-nav.md)**: 全局顶栏（严格 60px 高度，Logo/组织切换微标签/主航道导航绝对居中/40px 正圆形搜索与通知/头像，Node 24312:13801）。
- [x] **[sidebar](../../04-blocks/sidebar.md)**: 垂直侧边栏（严格 272px 宽度，组织工作台顶置/资源组快捷新建微按钮/严格 40px 单项高度 h-10/高对比正文黑 text-slate-900/中性灰底深色字激活高亮/强制单行防折行/数量徽标，Node 25827:36854 结构 + 生产环境规范）。
- [x] **[nav-shell](../../04-blocks/nav-shell.md)**: 页面顶层布局外壳（顶层组合 global-nav + sidebar + 通栏 page-header + 独立滚动 Main 内容区）。
- [x] **[page-header](../../04-blocks/page-header.md)**: 通栏页面标头（横向 100% 撑满 Main Area，浅灰底色 `bg-slate-50` + 页面唯一实心主按钮）。
- [x] **[filter-chip-group](../../04-blocks/filter-chip-group.md)**: 分类筛选胶囊行（多行平铺 flex-wrap，严格 28px 高度 h-7，全圆角，全量 18 真实分类，选中项蓝边蓝字浅蓝底，带数量角标）。
- [x] **[toolbar-row](../../04-blocks/toolbar-row.md)**: 排序下拉 + 搜索框带一键清空 + 视图切换互斥组（高度齐平 h-9 / 36px）。
- [x] **[model-card](../../04-blocks/model-card.md)**: 核心模型卡片（标准 3 列网格/Hover 抬升扩散投影/官方正式矢量 Logo/贴角推荐挂标/左图右两行排布/单价 /M/两行截断/能力胶囊带箭头）。
- [x] **[floating-action-buttons](../../04-blocks/floating-action-buttons.md)**: 右下角常驻悬浮的客服/反馈按钮组。

---

## 完整页面组装示例 (TSX)

已通过 review-screen 审查的完整实现见：[available-models.tsx](./available-models.tsx)。
实现了 6 个 Block 的自顶向下装配、数据过滤与状态联动，并落实了唯一主按钮与 Empty 状态容灾。

---

## 已确认的真实视觉值(来自生产环境 + Figma,见 01-primitives / 02-semantic)

- 中性色: Tailwind slate 色阶(Figma Styles 与生产环境完全一致)。
- 标题文字色: `slate-900`。
- 描述文字色: `slate-600`。
- 价格与副标题色: `slate-500`。
- 规格标签文字色: `slate-700`。
- 选中态(导航高亮/筛选 chip): blue (`--primary`, **已拍板**), 约 `#2563eb`。
- 侧栏激活项: 中性灰底 `bg-slate-100` (`#f1f5f9`) + 深黑文字 `text-slate-900` (`#0f172a`)。
- 营销角标色: 推荐角标为橙色 (`text-orange-600 bg-orange-50`)，HOT 角标为红色 (`text-white bg-red-600`)，免费为纯绿字 (`text-green-600`)。
- 圆角: 8px (--radius, 卡片/弹层)、4px (badge/status 胶囊)、9999px (filter chips)。
- 字体: 中文 PingFang SC, 英文/UI 标签 Inter, 代码 Menlo(来自 Figma Typography)。
- 网格排布: 1280px 标准桌面下严格 3 列网格 (`xl:grid-cols-3 gap-4`)。
