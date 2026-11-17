# Breadcrumb

shadcn/ui `breadcrumb` 面包屑导航组件。基于 MoArk 语义 Token 构建，用于标识当前页面在整个控制台或产品层级中的位置，并支持向上回退至上级节点。

---

## 何时用 / 何时不用

- **用于**：
  - 深层级详情页面顶部（如 `工作台 / 可用模型 / Llama-3.1-70B`）。
  - 让用户明确认知当前所属页面路径并能一键跳回上一级。
- **不要用于**：
  - 只有单级根目录的扁平页面（如直接位于首页或一级工作台）。
  - 线性向前的分步流程向导（改用 Steps 流程步骤条）。

---

## 默认变体

`default`：斜杠 `/` 或向右箭头 `>` 分隔，前置项为中灰超链接，末尾当前项为深色文字（加粗不可点击）。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **文字字号** | 14px (`--text-sm`) | `text-sm` | 与主体文字比例协调 |
| **层级间距** | 6px ~ 8px (`gap-1.5` / `gap-2`) | `flex items-center gap-1.5 sm:gap-2` | 适度横向留白 |
| **祖先节点文字** | `--muted-foreground` (`--slate-500`) | `text-muted-foreground hover:text-foreground` | 弱化链接 |
| **当前节点文字** | `--foreground` (`--slate-900`) | `text-foreground font-medium` | 突出当前所在处 |
| **分隔符图标** | 14×14px 细斜杠或 ChevronRight | `h-3.5 w-3.5 text-muted-foreground/60` | 规整细指示箭头 |

---

## 好例子

```tsx
// 详情页顶部的标准面包屑
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

export function ModelDetailBreadcrumb() {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink href="/dashboard">工作台</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbLink href="/dashboard/available-models">可用模型</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>DeepSeek-R1-Full</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：将最后一个表示当前页面的项也做成可点击链接并允许刷新本页
<BreadcrumbItem>
  <BreadcrumbLink href="/current-page">当前页</BreadcrumbLink>
</BreadcrumbItem>
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **ancestor hover** | 祖先链接文字颜色从弱灰切换为深黑高亮 `--foreground` |
| **current page** | 默认呈现为当前页面文字，不可点击聚焦 |
