# Scroll Area

shadcn/ui `scroll-area` 自定义滚动区组件。基于 Radix UI Primitive 与 MoArk 语义 Token 构建，用于在指定宽度和高度内提供跨浏览器、跨平台视觉完全一致的优雅细滚动条（用于控制台侧栏、日志流、代码预览块）。

---

## 何时用 / 何时不用

- **用于**：
  - 高度受限但内容超长需滚动的容器（如侧边栏导航列表、终端实时输出日志流）。
  - 代码片段或长表格的横向/纵向内层滚动。
- **不要用于**：
  - 页面外层全局视口滚动（由浏览器原生 body 或主内容区域容器管理）。

---

## 默认变体

`default`：悬浮时才显现的 4px/6px 纤细半透明中性灰滚动滑块，支持横向与纵向。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **滑块宽度** | 纵向 6px~8px，横向 6px~8px | `w-2.5 p-[1px]` | 细长科技感 |
| **滑块圆角** | 完全圆角 (`rounded-full`) | `rounded-full` | 胶囊状滑块 |
| **滑块底色** | `--slate-300` (`dark:bg-slate-700`) | `bg-border` | 中性灰，不抢视线 |
| **悬浮触发** | 默认半透明，鼠标移入时显现 | `opacity-0 hover:opacity-100 transition-opacity` | 界面极度纯净 |

---

## 好例子

```tsx
// 终端调用日志实时滚动区
import { ScrollArea } from "@/components/ui/scroll-area";

export function RealtimeLogs() {
  return (
    <ScrollArea className="h-72 w-full rounded-md border border-border p-4 bg-slate-950 text-slate-100 font-mono text-xs">
      <div className="space-y-1">
        <p>[2026-11-11 16:00:01] INFO  Endpoint llama-3.1-70b healthcheck OK</p>
        <p>[2026-11-11 16:00:03] POST  /v1/chat/completions 200 OK - 245ms</p>
        <p>[2026-11-11 16:00:08] POST  /v1/chat/completions 200 OK - 180ms</p>
      </div>
    </ScrollArea>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：忘记为 ScrollArea 赋予明确的限定高度（如 h-72 或 max-h-[400px]），导致其高度无限自适应撑满，滚动条无法生效
<ScrollArea>...</ScrollArea>
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **idle** | 鼠标不移动时滚动条自动淡出淡隐 |
| **hover/scroll**| 细滚动条显现并随页面比例滚动 |
