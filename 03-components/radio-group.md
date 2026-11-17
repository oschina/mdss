# Radio Group

shadcn/ui `radio-group` 单选框组。基于 Radix UI Primitive 与 MoArk 语义 Token 构建，用于在一组互斥且互为备选的配置项中做出唯一选择。

---

## 何时用 / 何时不用

- **用于**：
  - 选项数量在 2~5 个之间且需要直接平铺展示的互斥选择（如计费模式：按量计费 / 包月订阅）。
  - 模型部署模式选择（Serverless 共享端点 / 独享实例容器）。
- **不要用于**：
  - 选项超过 5 个（改用 [`select`](./select.md) 下拉选择以节省纵向空间）。
  - 可同时选择多个选项的场景（改用 [`checkbox`](./checkbox.md)）。
  - 快速视图或分类筛选模式切换（改用互斥按钮组或 [`tabs`](./tabs.md)）。

---

## 默认变体

`default`：未选中时为灰色细圆环，选中时为蓝色边框 + 居中实心蓝色小圆点。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **圆环尺寸** | **严格 16×16px** (`h-4 w-4`) | `h-4 w-4 rounded-full shrink-0` | 圆形标准单选框 |
| **圆点指示器** | 尺寸约 8×8px，居中填充 | `h-2 w-2 fill-primary text-primary` | 选中时的实心指示中心 |
| **未选边框** | 1px `--border` (`--slate-300`) | `border border-slate-300 dark:border-slate-700` | 浅灰轮廓 |
| **选中态边框** | 1px 主色 `--primary` (#2563eb) | `border-primary text-primary` | 纯蓝高亮 |
| **聚焦环** | 2px 蓝色焦点外光环 | `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2` | 键盘可达性 |
| **组内垂直间距**| 8px / 12px (`space-y-2` / `gap-3`) | `grid gap-2` 或 `space-y-3` | 避免选项拥挤 |

---

## 好例子

```tsx
// 计费方式互斥选择，带描述文案
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

export function BillingModeSelector() {
  return (
    <RadioGroup defaultValue="pay-as-you-go" className="grid gap-4">
      <div className="flex items-start space-x-3">
        <RadioGroupItem value="pay-as-you-go" id="r1" className="mt-1" />
        <div className="grid gap-1">
          <Label htmlFor="r1" className="font-medium cursor-pointer">
            按 Token 量计费 (推荐)
          </Label>
          <p className="text-xs text-muted-foreground">根据实际 API 请求输入与输出的 Token 总量实时计费，无使用不扣费。</p>
        </div>
      </div>
      <div className="flex items-start space-x-3">
        <RadioGroupItem value="reserved" id="r2" className="mt-1" />
        <div className="grid gap-1">
          <Label htmlFor="r2" className="font-medium cursor-pointer">
            独占算力容器包月
          </Label>
          <p className="text-xs text-muted-foreground">锁定专用硬件算力卡，享受独享吞吐量与固定月度账单。</p>
        </div>
      </div>
    </RadioGroup>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：Radio Group 没有绑定 Label 或 htmlFor，导致点击文本无法触发选中
<RadioGroup>
  <div>
    <RadioGroupItem value="1" />
    <span>选项 1</span>
  </div>
</RadioGroup>
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **hover** | 未选中态外圆环变深至 `--slate-400`；选中态略微微调 |
| **checked** | 外圆环变为 `--primary` 蓝色，中心出现蓝色填充点 |
| **disabled** | 外环浅灰变淡，透明度 50%，禁用光标 |
| **error** | 外圈变红 `--red-500`，下方出现验证提示 |
