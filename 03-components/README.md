# 组件 (Components)

以 **shadcn/ui** 全集为起点 (React + Tailwind)，在其上记录 MoArk 的真实用法约定。
所有组件遵循 rico 五层模型，100% 严密映射自 `01-primitives/primitives.css` 与 `02-semantic/semantic.css`，并严格遵守 `AGENTS.md` 铁律。

---

## shadcn/ui 全集 (按职责分组)

- **Actions**: [button](./button.md), [toggle](./toggle.md), [toggle-group](./toggle-group.md), [kbd](./kbd.md)
- **Inputs**: [input](./input.md), [textarea](./textarea.md), [checkbox](./checkbox.md), [radio-group](./radio-group.md), [switch](./switch.md), [slider](./slider.md), [select](./select.md), [combobox](./combobox.md), [date-range-picker](./date-range-picker.md), [upload](./upload.md), [label](./label.md), [command](./command.md)
- **Overlays**: [dialog](./dialog.md), [alert-dialog](./alert-dialog.md), [sheet](./sheet.md), [popover](./popover.md), [tooltip](./tooltip.md), [dropdown-menu](./dropdown-menu.md)
- **Navigation**: [tabs](./tabs.md), [breadcrumb](./breadcrumb.md), [pagination](./pagination.md), [stepper](./stepper.md)
- **Layout**: [card](./card.md), [separator](./separator.md), [accordion](./accordion.md), [scroll-area](./scroll-area.md), [aspect-ratio](./aspect-ratio.md)
- **Data**: [badge](./badge.md), [table](./table.md), [avatar](./avatar.md), [progress](./progress.md)
- **Feedback**: [alert](./alert.md), [toast](./toast.md), [skeleton](./skeleton.md), [empty](./empty.md)
- **Brand & Iconography**: [brand-logo](./brand-logo.md), [icon](./icon.md)

---

## 每个组件文档写清的要素

1. **何时用 / 何时改用别的**
2. **默认变体**是哪个
3. **真实变体与 Token 映射**
4. **一个好例子 + 一个坏例子** (来自真实代码 / 反模式解析)
5. **各状态表现**: hover、pressed、loading、empty、disabled、error
6. **对齐规范与已拍板规则**

---

## 全量已入库组件索引 (41 个核心组件)

### 1. Actions (操作类)
- [button](./button.md) — 按钮组件，含真实变体/色值（primary 明确为蓝色覆盖旧值，单页唯一主按钮铁律）
- [toggle](./toggle.md) — 压下式切换按钮（36px/32px，用于独立单属性开启/关闭、置顶与标记）
- [toggle-group](./toggle-group.md) — 胶囊互斥组（统一 h-9 / 36px，用于网格 Grid 与列表 List 视图切换）
- [kbd](./kbd.md) — 键盘快捷键指示器（Menlo 等宽字体，用于 ⌘K、ESC、回车键等全局快捷键说明）

### 2. Inputs (表单输入与检索类)
- [input](./input.md) — 文本/搜索输入框（统一 h-9 / 36px，focus 蓝色高亮环，带清除与图标变体）
- [textarea](./textarea.md) — 多行文本输入（min-h-[80px]，用于 System Prompt、问题反馈、大段文本）
- [checkbox](./checkbox.md) — 复选框（严格 16×16px，全选与半选 indeterminate，协议与批量操作）
- [radio-group](./radio-group.md) — 单选框组（16×16px，2~5 项互斥平铺选择，如计费模式）
- [switch](./switch.md) — 即时开关（36×20px 轨道 + 16px 白球，主色高亮，用于流式响应/自动缩容即刻生效配置）
- [slider](./slider.md) — 滑动条（6px 纤细轨道，用于 Temperature / Top-P 数值调节，右侧配伴生数字）
- [select](./select.md) — 下拉选择菜单（统一 h-9 / 36px，浮层中性投影，排序与枚举单选）
- [combobox](./combobox.md) — 组合输入选择框（基于 Popover + Command，支持单选/检索/人员租户切换，统一 h-9 / h-10）
- [date-range-picker](./date-range-picker.md) — 日期区间选择器（胶囊触发按钮 + 双月日历或日期区间浮层 + 快捷预设，用于发票流水与用量过滤）
- [upload](./upload.md) — 文件上传器（虚线拖拽区域 + 上传进度条 + 列表文件项，用于微调数据集与资质凭证）
- [label](./label.md) — 表单标签（14px font-medium，支持必填星号与 peer-disabled 联动）
- [command](./command.md) — 搜索命令面板与下拉检索（基于 cmdk，全局 ⌘K 弹窗与 Combobox 下拉模糊过滤）

### 3. Overlays (浮层遮罩类)
- [dialog](./dialog.md) — 模态对话框（居中最大宽 512px，50% 遮罩，用于创建密钥、充值等子任务表单）
- [alert-dialog](./alert-dialog.md) — 危险二次确认框（Destructive 红色按钮，用于不可逆删除与下线）
- [sheet](./sheet.md) — 侧滑抽屉（右侧滑出，自适应滚动，用于查看完整模型规格参数与长配置）
- [popover](./popover.md) — 气泡弹出卡（锚点浮动，点击外部关闭，用于轻量复合筛选或列显隐）
- [tooltip](./tooltip.md) — 文字提示（200ms 延迟，反色深灰黑底，用于纯图标按钮与截断文字解释）
- [dropdown-menu](./dropdown-menu.md) — 下拉菜单（32px 项高，用于头像菜单与表格行操作菜单 `...`）

### 4. Navigation (导航类)
- [tabs](./tabs.md) — 选项卡（胶囊式 / 下划线式，统一 h-9 高度，用于多视图无刷新切换）
- [breadcrumb](./breadcrumb.md) — 面包屑（斜杠/箭头分隔，末项当前页不可点，标定页面层级）
- [pagination](./pagination.md) — 分页条（统一 h-9 / 36px 按钮，带上下页微箭头与页码省略号）
- [stepper](./stepper.md) — 流程向导步骤条（水平向导步骤条，清晰指示 completed/active/pending 状态，用于新建微调任务与实例创建流程）

### 5. Layout (容器与布局类)
- [card](./card.md) — 基础卡片容器（标准 8px 圆角，p-4/p-6 规范留白，禁止容器嵌套）
- [separator](./separator.md) — 分割线（严格 1px `--border`，横向与纵向分隔）
- [accordion](./accordion.md) — 手风琴折叠面板（180度平滑旋转箭头，用于 FAQ 与高级设置）
- [scroll-area](./scroll-area.md) — 自定义滚动区（纤细半透明胶囊滚动条，用于侧栏与代码日志流）
- [aspect-ratio](./aspect-ratio.md) — 宽高比容器（16:9 封面 / 1:1 正方图符，防止异步加载布局跳动）

### 6. Data (数据展示类)
- [badge](./badge.md) — 徽标角标（营销角标与运行状态角标两套独立体系，双主题色值映射）
- [table](./table.md) — 数据表格（统一 40px 表头，单行悬浮微变色，数值居右，操作居右）
- [avatar](./avatar.md) — 头像（圆形 36~40px，1px 内描边，带首字母降级占位 Fallback）
- [progress](./progress.md) — 进度条（8px 圆角胶囊槽，主色蓝色填充，超 90% 触发红色告警）

### 7. Feedback (反馈与占位类)
- [alert](./alert.md) — 静态警告框（常驻页面与表单顶部，info/warning/destructive 三重语义）
- [toast](./toast.md) — 浮层通知（右下角弹出，3~4 秒自动关闭，借用绿色状态图标限时 1.5~2s 复位）
- [skeleton](./skeleton.md) — 骨架屏（浅灰 pulse 呼吸动效，尺寸外框 100% 贴合目标组件，防白屏闪烁）
- [empty](./empty.md) — 空状态（居中微圆图标 + 说明 + 次要 Outline 重置操作，严禁放 Primary 按钮）

### 8. Brand & Iconography (品牌与图标类)
- [brand-logo](./brand-logo.md) — MoArk 官方品牌 Logo（对齐 Figma `18544:804`，5 大标准矢量变体，中文默认 `full-cn`、英文用 `full-en`，原生双主题自适应，严禁假字母占位）
- [icon](./icon.md) — MoArk 双轨图标体系（对齐 Figma `4:463`：884 个 Lucide 通用线性图标 + 40 个 MoArk 专属业务图标，严禁裸 `<svg>` 与混用第三方图标库）
