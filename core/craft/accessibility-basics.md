# 诀窍卡：无障碍与键盘交互基础 (`accessibility-basics`)

> 适用场景：所有需要长期高频使用的 B 端工作台与后台系统。

## 核心手艺

1. **对比度达标，弱化文字也不能糊成一片**
   - 正文与背景对比度不低于 `4.5:1`，大标题与图标不低于 `3:1`。深浅双主题切换后，状态徽章与边框依然要清晰可辨。
2. **仅图标按钮必须配 `aria-label` 与 Tooltip**
   - 工具栏里的搜索图标、复制图标、关闭弹窗 `×` 按钮，必须写清楚 `aria-label="复制密钥"` 等语义标签，方便键盘用户和屏幕阅读器识别。
3. **键盘 Tab 顺序自然，聚焦环分层清晰**
   - 所有可点击元素使用语义化的 `<button>` 或 `<a>`，不要用裸 `<div onClick>` 充当按钮，不要用 `outline-none` 把焦点指示彻底抹掉。
   - **全 Token 化分层 Focus 契约（统一复用 `components/focus-ring.ts` 常量，禁止风格硬编码）**：
     - **表单输入/选择类控件**（`Input` / `TextArea` / `NumberInput` / `InputGroup` / `Select` / `Combobox`）：使用 **`CONTROL_FOCUS_RING`** / **`CONTROL_FOCUS_WITHIN_RING`**（`0` 间距紧贴融合，消费 `var(--focus-border-color)` 与 `var(--focus-input-shadow)`，由产品真源决定是微光、实心粗环还是纯细边），禁止写死 `ring-2 ring-ring` 或使用 `ring-offset-2` / `outline-offset-2` 产生白缝“游泳圈”；浮层触发器展开态叠加 **`CONTROL_OPEN_RING`**。
     - **动作触发类控件**（`Button` / `IconButton` / `Tab` / `Checkbox` / `Switch` / `Link`）：使用 **`ACTION_FOCUS_RING`**，严格仅键盘触发（消费 `var(--focus-ring-width)`、`var(--focus-border-color)` 与 `var(--focus-ring-offset)`），鼠标点击不出现突兀外框。
4. **下拉选择与弹出浮层统一自绘可控**
   - 严禁在业务页面裸写原生 `<select>`（系统原生下拉菜单样式不可控且与设计体系割裂），统一使用基于 `@radix-ui/react-select` 封装的 `ProductSelect`。
   - 所有弹出浮层（Select / Combobox / DropdownMenu / Popover / ContextMenu）统一消费 **`OVERLAY_SURFACE_CLASS`**（`z-50 overflow-hidden rounded-popover border border-border bg-popover p-1 text-foreground shadow-med`），与触发器保持 `sideOffset={4}` 呼吸间距，选项高亮态统一使用 `bg-surface-hover` 并配选中态 `Check` 图标及完整键盘方向键支持。
5. **表单控件与标签一一绑定**
   - 每个输入框都要有明确的 `<Label htmlFor="...">`，校验报错通过 `aria-invalid` / `aria-describedby` 关联。
6. **状态不能只靠颜色区分**
   - 运行中、警告、失败除了颜色差异外，必须配清晰文字或图标（如对勾、感叹号、叉号），色弱用户也能一眼看懂。
