# Sheet

shadcn/ui `sheet` 侧滑抽屉组件。基于 Radix UI Dialog Primitive 构建，从屏幕边缘（通常是右侧或左侧）滑出的全高面板，用于展示对象完整详情、日志流或复杂的多字段配置表单，同时保持底层页面上下文可见。

---

## 何时用 / 何时不用

- **用于**：
  - 查看模型的完整调用明细、API 文档参数说明、日志实时输出。
  - 复杂的多步骤表单（如「创建算力实例与网络高级配置」）。
  - 移动端或小屏下的全局侧边栏抽屉展开。
- **不要用于**：
  - 极短的 1~2 个字段输入（改用 [`dialog`](./dialog.md) 居中弹窗）。
  - 纯上下文菜单（改用 [`dropdown-menu`](./dropdown-menu.md)）。

---

## 默认变体

`right`（右侧滑出）：贴合视口右侧边界，满高度展开（`h-full`），浅色白底、深色深灰底，带左边框投影。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **滑出方向** | 默认右侧滑出 (`side="right"`) | `inset-y-0 right-0` | 保持阅读视线平移 |
| **抽屉宽度** | 桌面端 400px ~ 600px | `w-3/4 sm:max-w-md lg:max-w-lg` | 容纳纵向滚动详情 |
| **边框与投影** | 1px `--border`，超大浮层投影 | `border-l border-border shadow-2xl` | 层次清晰 |
| **滚动支持** | 内部纵向独立自适应滚动 | `overflow-y-auto p-6 space-y-6` | 允许超长内容滚动 |
| **顶部标头** | 严格 20px 标题 + 弱化副标题 | `text-lg font-semibold leading-none` | 标定当前抽屉上下文 |

---

## 好例子

```tsx
// 模型详情与推理参数配置抽屉
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";

export function ModelDetailSheet() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm">查看规格详情</Button>
      </SheetTrigger>
      <SheetContent side="right" className="sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Llama-3.1-70B-Instruct</SheetTitle>
          <SheetDescription>Meta 开源顶尖开源通用大语言模型，支持 128k 上下文。</SheetDescription>
        </SheetHeader>
        <div className="py-4 space-y-4">
          <div className="space-y-1">
            <h4 className="text-sm font-medium">技术规格</h4>
            <p className="text-xs text-muted-foreground">架构：Dense Transformer · 上下文窗口：131,072 Tokens</p>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：在抽屉里没有设置滚动约束，导致多行配置在低分辨率屏幕下直接截断溢出
<SheetContent className="overflow-hidden">...</SheetContent>
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **slide-in** | 从屏幕右边缘平滑滑入 (`slide-in-from-right duration-300`) |
| **slide-out** | 平滑向右侧滑出退出 (`slide-out-to-right duration-200`) |
