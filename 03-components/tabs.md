# Tabs

shadcn/ui `tabs` 选项卡组件。基于 Radix UI Primitive 与 MoArk 语义 Token 构建，用于在同一视觉区域内组织多组互斥的内容视图（如「快速入门 / API 示例 / 模型参数」或模型分类切换）。

---

## 何时用 / 何时不用

- **用于**：
  - 页面内多个相关子视图的平级组织与快速无刷新切换。
  - 代码示例框的多语言切换（cURL / Python / Node.js）。
  - 设置页面的分组分区（基本信息 / 安全凭证 / 成员权限）。
- **不要用于**：
  - 会发生整页跳转的主航道外部链接（改用普通导航链接）。
  - 单纯的表单数据项选择（改用 [`radio-group`](./radio-group.md) 或 [`select`](./select.md)）。

---

## 默认变体

有两种核心变体：
1. **`pill`（胶囊底条式）**：浅灰底圆角槽，当前选中项为实心白底带微投影。
2. **`underline`（下划线强调式）**：透明底，当前选中项带蓝色 `--primary` 底部高亮边条。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **胶囊列表高度** | 36px (`h-9`) | `h-9 items-center justify-center rounded-lg bg-muted p-1` | 统一高度节奏 |
| **胶囊触发项** | 圆角 6px (`rounded-md`), 字号 14px | `px-3 py-1 text-sm font-medium` | 文字居中 |
| **胶囊激活态** | **白底/深色卡片底，微阴影，文字深黑** | `data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm` | 浮出感 |
| **下划线激活态** | **纯蓝字 + 2px 蓝色底边 (`--blue-600`)** | `border-b-2 border-primary text-primary font-semibold` | 极简线框 |
| **过渡动效** | 150ms 颜色与阴影平滑过渡 | `transition-all duration-150` | 丝滑切换反馈 |

---

## 好例子

```tsx
// 规范的多语言代码选项卡
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function CodeSnippetTabs() {
  return (
    <Tabs defaultValue="python" className="w-full">
      <TabsList className="grid w-full grid-cols-3 max-w-[360px]">
        <TabsTrigger value="curl">cURL</TabsTrigger>
        <TabsTrigger value="python">Python SDK</TabsTrigger>
        <TabsTrigger value="nodejs">Node.js</TabsTrigger>
      </TabsList>
      <TabsContent value="curl" className="mt-4">
        <pre className="p-4 rounded-lg bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto">
          curl -X POST https://api.moark.com/v1/chat/completions ...
        </pre>
      </TabsContent>
      <TabsContent value="python" className="mt-4">
        <pre className="p-4 rounded-lg bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto">
          import openai ...
        </pre>
      </TabsContent>
    </Tabs>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：把 TabTrigger 当成执行删除、提交等破坏性操作的按钮
<TabsTrigger value="delete" onClick={handleDelete}>删除</TabsTrigger>
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **inactive** | 字体颜色弱化为 `--muted-foreground`，透明底 |
| **hover** | 文字颜色略微变深 |
| **active** | 胶囊式高亮浮出白底并带微阴影；线框式呈现蓝色底边高亮 |
| **disabled** | 不可点击，透明度 50% |
