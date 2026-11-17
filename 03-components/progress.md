# Progress

shadcn/ui `progress` 进度条组件。基于 Radix UI Primitive 与 MoArk 语义 Token 构建，用于展示当前任务的完成百分比、Token 资源包已消耗比例或 GPU 显存负载占用。

---

## 何时用 / 何时不用

- **用于**：
  - Token 资源包额度使用比例监控（如已消耗 45.2%）。
  - 算力容器 GPU 显存 / CPU 负载利用率。
  - 模型微调或批量数据导入任务进度。
- **不要用于**：
  - 循环不确定时间的加载等待（改用 [`skeleton`](./skeleton.md) 骨架屏或 Loading Spinner 旋转器）。
  - 允许用户手动拖拽调节的输入项（改用 [`slider`](./slider.md)）。

---

## 默认变体

`default`：浅灰长条形底槽，内部填充主色 `--primary` 纯蓝实心进度条，支持基于阈值的警示变色（如超过 90% 变红色）。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **进度槽高度** | 4px ~ 8px (`h-1.5` / `h-2`) | `h-2 w-full` | 纤细不突兀 |
| **圆角** | 完全圆角胶囊 (`rounded-full`) | `rounded-full` | 规整胶囊槽 |
| **背景底槽** | 浅灰 `--slate-100` (`dark:bg-slate-800`) | `bg-secondary` | 底色衬托 |
| **默认填充色** | **主色 `--primary` (#2563eb)** | `bg-primary` | 正常额度消耗中 |
| **高危预警填充**| 红色 `--red-500` / 橙色 `--amber-500` | `bg-destructive` 或 `bg-amber-500` | 超过配额 90% 时切换 |
| **过渡动效** | 宽度平滑过渡 | `transition-all duration-300 ease-in-out` | 避免生硬突变 |

---

## 好例子

```tsx
// Token 资源包用量监控条
import { Progress } from "@/components/ui/progress";

export function TokenUsageProgress({ used = 68 }) {
  const isCritical = used >= 90;

  return (
    <div className="space-y-1.5 w-full">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>已消耗 Token</span>
        <span className="font-mono font-medium">{used}%</span>
      </div>
      <Progress
        value={used}
        className={isCritical ? "[&>div]:bg-destructive" : "[&>div]:bg-primary"}
      />
    </div>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：正常未超标时任意使用绿色/紫色等非规范装饰色彩（违背 AGENTS.md 状态色原则）
<Progress className="[&>div]:bg-green-500" />
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **normal (0~80%)** | 蓝色 `--primary` 稳步递增 |
| **warning (80~90%)** | 提示变为 `--amber-500` 警告色 |
| **critical (>90%)** | 提示变为 `--red-500` 危险告警色 |
| **indeterminate** | 持续左右往返平移动画 |
