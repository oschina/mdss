# Separator

shadcn/ui `separator` 分割线组件。基于 Radix UI Separator Primitive 构建，用于在不同内容块、列表项或侧边栏分组之间建立视觉区隔。

---

## 何时用 / 何时不用

- **用于**：
  - 内容块之间的横向分隔。
  - 工具行控件之间的细纵向竖线（如搜索框与排序选择之间）。
  - 下拉菜单、列表卡片中的分组间隔。
- **不要用于**：
  - 纯粹通过合理的 margin / padding 留白即可区隔开的紧凑元素（过度使用分割线会造成视觉杂乱）。

---

## 默认变体

`horizontal`：1px 细横线，颜色取自 `--border` (`--slate-200` / 深色 `--slate-800`)。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **线条粗细** | **严格 1px** | `h-[1px] w-full` (水平) / `h-full w-[1px]` (垂直) | 纤细克制 |
| **线条颜色** | `--border` (`--slate-200` / 深色 `--slate-800`) | `bg-border` | 浅色下中性灰 |
| **内边距/外边距**| 随场景可配置 | `my-4` 或 `mx-2` | 保持间距对称 |

---

## 好例子

```tsx
// 标题与下方正文的规范横向分隔
import { Separator } from "@/components/ui/separator";

export function SectionDivider() {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-medium">访问凭据</h3>
        <p className="text-sm text-muted-foreground">管理当前工作区内的所有生产密钥与临时调用 Token。</p>
      </div>
      <Separator />
    </div>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：使用非规范的深黑粗线或自定义鲜艳色彩
<Separator className="h-2 bg-blue-500" />
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **default** | `bg-border shrink-0` 静态展示 |
