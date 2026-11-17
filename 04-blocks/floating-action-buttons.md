# floating-action-buttons

悬浮快捷操作组（Floating Action Buttons）是控制台全局常驻的辅助支持控件组，通常固定在页面视口右下角。

## 用途

为控制台全站用户提供即时在线客服支持与产品使用问题反馈通道，不打扰主页面浏览流程，常驻在右下角。

---

## 依赖的组件 (Components)

- **[`button`](../03-components/button.md)**：圆形悬浮按钮组（固定容器内垂直堆叠）。
- **[`tooltip`](../03-components/tooltip.md)**：鼠标悬停时弹出的辅助文本气泡（如“在线客服”、“问题反馈”）。

---

## 真实视觉规范与 Token 映射

| 元素 | 规范值 / 变量 | Tailwind 对应 | 备注 |
|---|---|---|---|
| **固定定位** | 视口右下角，距离底部/右侧 24px (`--space-6`) | `fixed bottom-6 right-6 z-50` | 保证不遮挡主要操作 |
| **堆叠间距** | 垂直间距 12px (`--space-3`) | `flex flex-col gap-3` | |
| **按钮尺寸** | 直径 44px (`h-11 w-11`) 或 40px | `h-10 w-10 sm:h-11 sm:w-11` | 舒适的可点击触控尺寸 |
| **按钮形状** | 全圆形 (`--radius-full`) | `rounded-full` | |
| **投影效果** | 浮层投影 (`--shadow-lg` / `--elevation-popover`) | `shadow-lg hover:shadow-xl` | 产生明显立体悬浮层级 |
| **容器背景** | 纯白 / 深色卡片色 | `bg-card text-foreground` | 双主题自适应 |
| **描边颜色** | 极淡中性线 `--slate-200` | `border border-border/80` | 微细边框增强边界感 |
| **悬停动效** | 动效缓动 (`--motion-hover`) | `transition-all duration-150 hover:-translate-y-0.5` | |

---

## 结构解构 (ASCII Diagram)

```
                                          ┌──────────────┐
                                          │ 视口右下角   │
                                          │  [ 🎧 客服 ] │ ← 44x44px 圆形悬浮按钮 (带阴影)
                                          │      ↓ 12px  │
                                          │  [ 💬 反馈 ] │ ← 44x44px 圆形悬浮按钮
                                          └──────────────┘
```

---

## 代码示例 (TSX)

```tsx
import React from "react";
import { Headphones, MessageSquareQuote } from "lucide-react";
import { cn } from "@/lib/utils";

interface FloatingActionButtonsProps {
  onCustomerServiceClick?: () => void;
  onFeedbackClick?: () => void;
  className?: string;
}

export function FloatingActionButtons({
  onCustomerServiceClick,
  onFeedbackClick,
  className,
}: FloatingActionButtonsProps) {
  return (
    <aside
      aria-label="悬浮辅助操作"
      className={cn("fixed bottom-6 right-6 z-50 flex flex-col gap-3", className)}
    >
      {/* 在线客服按钮 */}
      <button
        type="button"
        onClick={onCustomerServiceClick}
        title="在线客服"
        className="group relative flex h-11 w-11 items-center justify-center rounded-full border border-border/80 bg-card text-foreground shadow-lg hover:shadow-xl hover:border-slate-300 dark:hover:border-slate-700 hover:-translate-y-0.5 transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <Headphones className="h-5 w-5 text-muted-foreground group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />
        <span className="sr-only">在线客服</span>
      </button>

      {/* 意见反馈按钮 */}
      <button
        type="button"
        onClick={onFeedbackClick}
        title="反馈建议"
        className="group relative flex h-11 w-11 items-center justify-center rounded-full border border-border/80 bg-card text-foreground shadow-lg hover:shadow-xl hover:border-slate-300 dark:hover:border-slate-700 hover:-translate-y-0.5 transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <MessageSquareQuote className="h-5 w-5 text-muted-foreground group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />
        <span className="sr-only">反馈建议</span>
      </button>
    </aside>
  );
}
```

---

## 好例子与坏例子

### 好例子
```tsx
// ✅ 优雅悬浮于右下角，拥有阴影层级、微动效与屏幕阅读器无障碍支持
<FloatingActionButtons
  onCustomerServiceClick={openServiceChat}
  onFeedbackClick={openFeedbackModal}
/>
```

### 坏例子
```tsx
// ❌ 坏例子 1：把悬浮按钮搞成实心的 Primary 大色块
{/* 错误：辅助性质的浮动按钮不应抢夺视线焦点，违背页面唯一主按钮原则 */}
<button className="bg-primary text-white p-4 rounded-full">客服</button>

// ❌ 坏例子 2：没有 z-index 或没有 fixed 定位导致随内容被遮挡或滚走
<div className="absolute right-0 bottom-0">...</div>
```
