# MoArk 专属规矩 (`products/moark/rules.md`)

> 这里**只写 MoArk 跟其他 B 端产品不一样的地方**。所有 B 端通用的好习惯（如单页唯一主按钮、数值右对齐、骨架屏、防 AI 廉价感）已沉淀在通用底座 `core/craft/` 中。

## 1. 品牌与双轨图标规范

- **官方品牌 Logo**：必须使用 `<BrandLogo />`（`workbench/src/components/ui/brand-logo.tsx`，来自 Figma Node `18544:804`），中文界面默认 `full-cn`，英文界面使用 `full-en`，严禁用蓝底字母 `M` 占位或私改品牌色。
- **双轨图标体系**：通用 UI 图标一律使用 `lucide-react`；MoArk 业务域图标（40 个）一律使用 `@/components/ui/moark-icons`（来自 Figma Node `4:463`），严禁手写裸 `<svg>` 或拿 Emoji 替代。

## 2. 控制台壳层黄金尺寸

- **全局顶栏高度锁定 60px**：主航道导航序列在视口中绝对水平居中（`absolute left-1/2 -translate-x-1/2`）；右侧快捷工具按钮（搜索、通知、主题切换）统一采用 `40×40px` 正圆形（`rounded-full`）。
- **左侧边栏导航单项高度锁定 40px（`h-10`）**：内边距 `px-3 py-2`，未激活文字使用高对比 `text-foreground`（14px `text-sm font-normal`），图标使用 `text-muted-foreground`；激活项使用中性浅底加粗字（`bg-muted text-foreground font-semibold`）；强制单行防折行（`flex-nowrap whitespace-nowrap`）。
- **页面标头（Page Header）通栏撑满 Main Area**：采用 `bg-surface-subtle` 与底边线 `border-b border-border`。

## 3. 模型广场与卡片专属规矩

- **3 列黄金网格**：1280px+ 桌面视口标准排布为 3 列（`grid-cols-1 md:grid-cols-2 xl:grid-cols-3`）。
- **左图右两行信息流**：模型名称（含紧随的复制按钮）与计费价格紧随 36px 官方品牌矢量 Logo 右侧垂直排布，严禁把价格拉成通栏掉到 Logo 下方。
- **贴角营销挂标**：重点营销挂标（推荐 / HOT）采用右上角绝对贴角定位（`absolute top-0 right-0`），严禁降级为行内胶囊；营销角标与系统运行状态角标严格隔离。
- **Hover 微抬升**：卡片悬停采用 `hover:-translate-y-0.5 hover:shadow-md`。
- **分类筛选胶囊行**：强制多行自然平铺（`flex-wrap`），高度锁定 `28px`（`h-7`），严禁横向滚动截断。
- **真实模型品牌 Logo**：模型卡片必须接入真实官方矢量 Logo（DeepSeek、Qwen、TokenRhythm 等），严禁字母方块占位。

## 4. 权威设计源溯源

- 基准设计系统（Design System）：Figma FileKey `lSA7p2jnDxwymLKJC2AKX4`
- 生产业务原稿（Production Design）：Figma FileKey `6AExmD4DmJ0I8gHjfvQDri`
