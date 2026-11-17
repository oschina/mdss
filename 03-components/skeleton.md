# Skeleton

shadcn/ui `skeleton` 骨架屏占位组件。基于 MoArk 语义 Token 构建，用于在异步数据初次加载尚未完成时，在页面原位模拟真实卡片、表格行、文字与图标的轮廓，有效消除页面闪烁跳动与白屏焦虑。

---

## 何时用 / 何时不用

- **用于**：
  - **所有数据驱动的页面与组件初次加载态（遵循 AGENTS.md 强制规则）**。
  - 卡片网格（如模型卡片列表未返回时呈现 4~6 个骨架卡片）。
  - 数据表格初始化加载（呈现 5 行骨架条目）。
  - 用户个人信息或资产指标卡加载。
- **不要用于**：
  - 纯按钮点击触发的小动作等待（按钮内使用 Loading Spinner 即可）。
  - 数据量已经拉取完毕仅进行本地即时过滤的微小场景。

---

## 默认变体

`default`：浅灰底色 `--slate-100` (`dark:bg-slate-800`)，配合微弱的明暗呼吸脉冲动画（`animate-pulse`）。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **底色** | `--slate-100` (`dark:bg-slate-800`) | `bg-muted` 或 `bg-slate-100 dark:bg-slate-800` | 柔和浅灰底 |
| **动画** | 脉冲呼吸动画 | `animate-pulse` | 柔和告知加载中 |
| **圆角** | 文本条 4px，卡片外框 8px，图标圆形 `full` | `rounded` / `rounded-md` / `rounded-full` | 100% 对齐原真实元素 |
| **外边框对齐** | 必须与被占位的目标组件完全贴合 | 外层 padding 与 gap 绝对一致 | 防抖动铁律 |

---

## 好例子

```tsx
// 规范的模型卡片骨架屏 (ModelCardSkeleton)
import { Skeleton } from "@/components/ui/skeleton";

export function ModelCardSkeleton() {
  return (
    <div className="relative rounded-lg border border-border bg-card p-4 space-y-4">
      {/* 头部左图右两行 */}
      <div className="flex items-start gap-3">
        <Skeleton className="h-10 w-10 rounded-full shrink-0" />
        <div className="space-y-2 flex-1">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>
      {/* 简介两行 */}
      <div className="space-y-1.5">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-4/5" />
      </div>
      {/* 底部胶囊标签 */}
      <div className="flex gap-2 pt-2">
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-5 w-12 rounded-full" />
      </div>
    </div>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：骨架屏的长宽尺寸与真实渲染出的卡片差异巨大，导致数据返回后页面产生严重排版跳动 (Layout Shift)
<Skeleton className="h-20 w-full" />
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **pulse** | 以约 1.5 秒为周期进行浅灰明暗轻柔呼吸变换 |
| **loaded** | 数据返回后瞬间切换为真实业务组件 |
