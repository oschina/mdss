# Slider

shadcn/ui `slider` 滑动调节杆组件。基于 Radix UI Primitive 与 MoArk 语义 Token 构建，用于在连续或离散的数值区间内进行直观的滑动调节（如模型推理温度 Temperature、Top-P、最大生成 Token 数量限制）。

---

## 何时用 / 何时不用

- **用于**：
  - 在一定范围内的数值参数微调（如温度 0.0 ~ 2.0，步长 0.1）。
  - 上下界明确、用户更看重直观相对比例而非精准到极小小数点的配置。
  - 通常在右侧或上方配有伴生数字指示器，并允许双向联动。
- **不要用于**：
  - 区间跨度极大或离散无序的值（如端口号、密码、自定义域名）。
  - 二元开闭选择（改用 [`switch`](./switch.md)）。

---

## 默认变体

`default`：中灰细轨道，已覆盖进度段填充为主色 `--primary` 蓝色，滑动拖拽滑块为带白底和投影的圆形圆钮。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **轨道粗细** | 高度严格 6px (`h-1.5`) | `h-1.5 w-full rounded-full` | 纤细科技感轨道 |
| **未激活轨道底色**| 浅灰 `--slate-100` / 深色 `--slate-800` | `bg-slate-100 dark:bg-slate-800` | 铺底轨道 |
| **激活段填充色** | **主色 `--primary` (#2563eb)** | `bg-primary rounded-full` | 进度填充 |
| **滑块圆钮尺寸** | 严格 16×16px (`h-4 w-4`) | `h-4 w-4 rounded-full` | 适度触控手柄 |
| **滑块样式** | 白底 + 1px 主色边框 + 轻微投影 | `border-2 border-primary bg-background shadow-sm ring-offset-background` | 清晰边缘 |
| **聚焦环** | 2px 蓝色焦点外光环 | `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring` | 键盘可达性 |

---

## 好例子

```tsx
// 模型推理温度滑动杆，带右侧实时联动数字框
import React, { useState } from "react";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

export function TemperatureSlider() {
  const [val, setVal] = useState([0.7]);

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between">
        <Label htmlFor="temperature" className="text-sm font-medium">
          温度 (Temperature)
        </Label>
        <span className="text-xs font-mono text-muted-foreground w-12 text-right">
          {val[0].toFixed(1)}
        </span>
      </div>
      <Slider
        id="temperature"
        min={0}
        max={2}
        step={0.1}
        value={val}
        onValueChange={setVal}
        className="w-full"
      />
      <p className="text-xs text-muted-foreground">更高的数值会使输出更加随机，较低的数值会使输出更加集中与确定。</p>
    </div>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：Slider 孤立放置，没有标尺上限、下限或当前数值指示，用户完全盲猜
<Slider defaultValue={[50]} />
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **hover** | 滑块略微放大，投影增强 |
| **active / dragging** | 滑块保持高亮，外圈伴随轻微蓝色阴影扩散 |
| **disabled** | 轨道变灰，滑块不可拖拽，整体透明度 50% |
