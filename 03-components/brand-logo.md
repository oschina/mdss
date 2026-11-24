# Brand Logo (品牌标志)

MoArk（模力方舟）官方品牌 Logo 组件与品牌资源使用规范。唯一真相源来自 Figma Design System [`logo standard` (Node `18544:804`)](https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System?node-id=18544-804)，原始官方矢量文件归档于 [`assets/brand/`](../assets/brand/)。

---

## 何时用 / 何时不用

- **用于**：
  - 全局顶栏（`GlobalNav`）左侧品牌入口与主页跳转链接。
  - 全局页脚（`GlobalFooter`）品牌背书区。
  - 登录/注册页、认证回调页、公开文档站与营销落地页首屏。
  - 侧边栏折叠态、浏览器 Favicon、App 图标与狭小正方形容器（使用纯图形 `icon` 变体）。
- **不要用于**：
  - **严禁用字母方块（如蓝底白字 `M`）或纯文本拼凑代替官方矢量 Logo**。
  - **不要用于第三方 AI 模型厂商 Logo**（DeepSeek、Qwen 等模型厂商 Logo 属于卡片业务资产，由 `ModelCard` 承载）。
  - 不要随意对官方 Logo 施加投影、渐变、描边、非等比拉伸或自定义品牌外颜色。

---

## 默认变体

- **中文产品 / 控制台默认**：`full-cn`（图形标志 +「模力方舟」字标，宽高比 `439.4 : 120` ≈ `3.66 : 1`），`theme="auto"` 自动随浅色/深色主题切换黑色与白色版本。
- **英文 / 国际化产品默认**：`full-en`（图形标志 +「MoArk」字标，宽高比 `415.9 : 120` ≈ `3.47 : 1`），`theme="auto"` 自动切换浅/深版本。
- **纯图形紧凑场景**：`icon`（`120 × 120` 地球经纬图形标，宽高比 `1 : 1`）。

---

## 真实视觉规范与 Token 映射

### 1. 官方标准变体清单（Figma Node `18544:804`）

| 变体 (`variant` + `theme`) | Figma 节点 ID | 原始画布尺寸 | 归档 SVG 资产 | 适用场景 |
|---|---|---|---|---|
| `full-cn` (`light`) | `18544:765` (`logo-full-cn`) | `439.4 × 120` | [`logo-full-cn.svg`](../assets/brand/logo-full-cn.svg) | **中文产品浅色背景默认**（顶栏、页脚、浅色登录页） |
| `full-cn` (`dark`) | `18544:774` (`logo-full-cn-white`) | `439.4 × 120` | [`logo-full-cn-white.svg`](../assets/brand/logo-full-cn-white.svg) | 中文产品深色背景 / `.dark` 模式自动切换 |
| `full-en` (`light`) | `18544:783` (`logo-full-en`) | `415.9 × 120` | [`logo-full-en.svg`](../assets/brand/logo-full-en.svg) | **英文/国际化产品浅色背景默认** |
| `full-en` (`dark`) | `18544:793` (`logo-full-en-white`) | `415.9 × 120` | [`logo-full-en-white.svg`](../assets/brand/logo-full-en-white.svg) | 英文/国际化产品深色背景 / `.dark` 模式自动切换 |
| `icon` (`auto` / `light` / `dark`) | `18544:811` (`logo-icon`) | `120 × 120` | [`logo-icon.svg`](../assets/brand/logo-icon.svg) | 折叠侧边栏、Favicon、移动端窄顶栏、正方形徽章 |

### 2. 尺寸、配色与安全留白规范

| 属性 | 规范值 / Token | Tailwind 对应 | 说明 |
|---|---|---|---|
| **顶栏标准高度 (`md`)** | `28px` ~ `32px` | `h-7` 或 `h-8 w-auto` | 置于 `60px` 顶栏内垂直居中，宽度随比例自适应 |
| **页脚 / 紧凑高度 (`sm`)** | `24px` | `h-6 w-auto` | 页脚品牌列、次级横幅标配 |
| **登录 / 营销高度 (`lg`)** | `36px` ~ `40px` | `h-9` 或 `h-10 w-auto` | 登录页主视觉、文档站首屏 |
| **最小不可压缩高度** | 横版 `>= 20px`；纯图形 `>= 16px` | `min-h-5` / `min-h-4` | 低于此高度文字笔画会糊成一团 |
| **浅色背景色彩** | 纯黑 / `--foreground` | `text-black dark:text-white` | `theme="auto"` 时使用 `currentColor` 自动跟随双主题 |
| **深色背景色彩** | 纯白 `#FFFFFF` | `text-white` | 深色顶栏、暗黑模式（`.dark`）强制切换白色版本 |
| **安全留白 (Clear Space)** | 四周至少 `0.5 × Logo 高度` | 如 28px 高配 `>= 14px` 留白 | 周边不侵入分割线、文字或组织切换器 |
| **纵横比锁定** | 严格等比缩放 | `w-auto shrink-0` | 只指定高度（`height` / `h-*`），禁止同时写死不匹配宽高 |

### 3. 品牌使用红线（严禁行为）

1. **禁止假占位**：严禁用 `<div className="bg-primary">M</div>` + `<span>MoArk</span>` 拼装假 Logo。
2. **禁止变形裁切**：严禁同时设置破坏原始比例的 `w-* h-*` 导致图形或字标压扁/拉长。
3. **禁止私改配色**：官方 Logo 仅限浅色底用黑色（`#000000`）、深色底用白色（`#FFFFFF`），严禁套用彩色渐变或状态色。
4. **禁止中英文混拼**：中文产品用 `full-cn`，英文产品用 `full-en`，严禁手写「MoArk 模力方舟」覆盖官方矢量字标。

---

## 好例子

```tsx
import { BrandLogo } from "@/components/ui/brand-logo";

// ✅ 中文控制台顶栏默认：自动适配浅/深双主题，严格保持比例
export function ConsoleNavLogo() {
  return (
    <a href="/" aria-label="模力方舟首页" className="inline-flex items-center shrink-0 hover:opacity-90 transition-opacity">
      <BrandLogo variant="full-cn" size="md" />
    </a>
  );
}

// ✅ 英文/国际化产品顶栏
export function EnglishNavLogo() {
  return (
    <a href="/" aria-label="MoArk Home" className="inline-flex items-center shrink-0 hover:opacity-90 transition-opacity">
      <BrandLogo variant="full-en" size="md" />
    </a>
  );
}

// ✅ 折叠侧边栏纯图形标
export function CollapsedSidebarLogo() {
  return <BrandLogo variant="icon" size="md" />;
}
```

---

## 坏例子

```tsx
// ❌ 反模式 1：用蓝底字母方块拼接假 Logo，严重破坏品牌识别度
<div className="flex items-center gap-2">
  <div className="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-black">
    M
  </div>
  <span>MoArk</span>
</div>

// ❌ 反模式 2：强行写死不匹配宽高导致矢量拉伸变形，或私改品牌色
<BrandLogo variant="full-cn" className="w-48 h-12 text-blue-600" />
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **Light Mode (`:root`)** | 自动渲染黑色矢量标志与字标（对应 `logo-full-cn` / `logo-full-en` / `logo-icon`） |
| **Dark Mode (`.dark`)** | `theme="auto"` 自动切换为纯白色矢量标志与字标（对应 `logo-full-cn-white` / `logo-full-en-white`） |
| **Hover (作为链接)** | 轻微降低不透明度 `hover:opacity-90 transition-opacity`，不改变形状与颜色 |
| **Focus-visible (作为链接)** | 呈现标准聚焦环 `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm` |
