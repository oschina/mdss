# Aspect Ratio

shadcn/ui `aspect-ratio` 组件。基于 Radix UI Primitive 构建，用于在不同视口宽度下严格维持媒体元素或容器的宽高比（如 16:9 横版封面、1:1 正方形图标、4:3 图表）。

---

## 何时用 / 何时不用

- **用于**：
  - 应用市场卡片（[`app-card`](../04-blocks/app-card.md)）或模型详情页的 16:9 演示视频/截图容器。
  - 模型图标、头像（[`avatar`](./avatar.md)）的 1:1 正方形外框锁定。
  - 防止因图片懒加载异步载入导致的页面布局位移（CLS）。
- **不要用于**：
  - 高度依赖文本内容自适应拉伸的常规文本容器（改用 [`card`](./card.md)）。
  - 侧边栏与顶栏等绝对高度容器（改用固定 Tailwind `h-9`, `h-[60px]` 等）。

---

## 默认变体

`16/9`：默认标准宽屏比例，广泛用于视频、横版卡片封面与图表容器。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **常用比例** | 16:9 (标准宽屏), 1:1 (正方图符), 4:3 (紧凑卡片) | `ratio={16 / 9}` 或 `ratio={1}` | 锁定长宽比 |
| **容器圆角** | 8px (`--radius-lg`) 或 6px (`--radius-md`) | `rounded-lg overflow-hidden` | 溢出裁切保证圆角 |
| **背景垫底** | 浅灰占位底（防加载闪烁） | `bg-muted` | 占位骨架底 |

---

## 好例子

```tsx
// 规范的 16:9 模型横幅图展示容器
import { AspectRatio } from "@/components/ui/aspect-ratio";

export function ModelBanner({ imageUrl, alt }: { imageUrl: string; alt: string }) {
  return (
    <div className="w-full max-w-md overflow-hidden rounded-lg border border-border">
      <AspectRatio ratio={16 / 9} className="bg-muted">
        <img
          src={imageUrl}
          alt={alt}
          className="h-full w-full object-cover"
        />
      </AspectRatio>
    </div>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：内部直接硬编码固定像素宽高导致比例锁死失效或变形
<AspectRatio ratio={16 / 9}>
  <img src="/banner.jpg" style={{ width: "300px", height: "400px" }} />
</AspectRatio>
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **loading** | 图片加载中展示底衬浅灰 `bg-muted`，可叠加 [`skeleton`](./skeleton.md) 呼吸动画 |
| **loaded** | 图片渐入呈现，填满容器不拉伸 |
| **error** | 图片加载失败展示居中破损图符或缺省占位底 |
| **disabled** | 不适用 |
| **empty** | 不适用 |

---

## 对齐规范与已拍板规则

- **严禁布局偏移**：响应式栅格卡片中的图片必须外包 AspectRatio，避免未加载完成前高度为 0 引发布局剧烈跳动。
