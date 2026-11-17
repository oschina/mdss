# reference/screens

真实页面的拆解放这里:每个页面一份,标注它由哪些 block 组成、每个 block 的状态。
这些拆解是 block 层和组件层的来源(先有真实页面,再抽 block)。

阶段 1 会放入第一个垂直切片所选核心页面的截图 + 拆解。

## 页面实现与独立预览

### 垂直切片 1: 可用模型 (available-models)
- [available-models.md](./available-models.md) — 页面结构、真实视觉值与抽出的 5 个核心 Block
- [available-models.tsx](./available-models.tsx) — 基于 React + Tailwind + shadcn/ui 的全量组装代码
- [preview.html](./preview.html) — **本地可交互的高保真独立预览网页**（双击或在浏览器中打开即可实时查看、筛选、搜索及切换深浅主题）

### 垂直切片 2: Token 资源包 (serverless)
- [serverless.md](./serverless.md) — 真实生产页面结构、8 列开放式主表 + 13 列流水展开结构与 Token 映射
- [serverless.tsx](./serverless.tsx) — 基于 React + Tailwind + shadcn/ui 的全量组装代码（支持主从折叠展开、双主题、空状态容灾）
- [preview-serverless.html](./preview-serverless.html) — **本地可交互的高保真独立预览网页**（双击即可在本地查看开放式表格、点击“调用详情”平滑展开流水、深浅主题切换与空状态测试）

### 垂直切片 3 · 选项 A: 统计与日志 (Statistics) / 费用中心
- [statistics.md](./statistics.md) — 页面结构、DateRangePicker 时间区间、4 联排指标看板、零依赖原生 SVG 用量趋势图表与 Token 映射
- [statistics.tsx](./statistics.tsx) — 全量 React + TSX 页面实现（快捷时间区间与时序数据联动、日/小时粒度切换、报表导出状态流、空状态容灾）
- [preview-statistics.html](./preview-statistics.html) — **本地可交互的高保真独立预览网页**（双击在浏览器打开即可体验深浅双主题、时间范围联动图表与指标、自定义日期 Popover 浮层、动态 SVG 悬浮 Tooltip 贴边与 Trace 复制）

### 垂直切片 4 · 选项 B: 访问令牌 (API Keys) / 凭证管理
- [api-keys.md](./api-keys.md) — 页面结构、开放式密钥数据表格、创建新令牌复杂弹窗、权限多选 Checkbox/Radio 组、Secret 仅展示一次安全警告与一键复制、撤销二次确认
- [api-keys.tsx](./api-keys.tsx) — 基于 React + Tailwind + shadcn/ui 的全量组装代码（单页唯一主按钮、开放式表格、等宽字体、1.8 秒微交互自动复位）
- [preview-api-keys.html](./preview-api-keys.html) — **本地可交互的高保真独立预览网页**（双主题切换、创建弹窗表单、Secret 仅展示一次高危警示与一键复制 1.8s 复位、安全勾选确认门禁、撤销二次确认、模拟空状态）

