# Switch

shadcn/ui `switch` 开关组件。基于 Radix UI Primitive 与 MoArk 语义 Token 构建，用于在两种互斥状态之间进行即时生效的切换（如启用流式响应、开启自动扩容、开启 IP 白名单）。

---

## 何时用 / 何时不用

- **用于**：
  - 用户触发后**即刻生效**、无需额外点击「保存」按钮的独立系统设置。
  - 功能特性的开启/关闭（如「开启流式输出 Stream」）。
  - 端点休眠模式切换（如「闲时自动缩容至 0」）。
- **不要用于**：
  - 依赖表单提交（带「确定/保存」按钮）的常规表单输入（改用 [`checkbox`](./checkbox.md)）。
  - 在多个方案中选择一项（改用 [`radio-group`](./radio-group.md) 或 [`tabs`](./tabs.md)）。

---

## 默认变体

`default`：开启状态下轨道为实心蓝色 `--primary` 底，关闭状态下为深灰/中灰轨道，滑块为白色正圆形阴影小球。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **开关轨道尺寸** | 宽 36px，高 20px | `h-5 w-9 shrink-0` | 紧凑型现代轨道 |
| **滑动圆钮尺寸** | **严格 16×16px** (`h-4 w-4`) | `h-4 w-4 rounded-full` | 白球圆滑过度 |
| **圆角** | 完全圆角胶囊 (`rounded-full`) | `rounded-full` | 胶囊外轨与圆球 |
| **关闭状态轨道** | 浅灰 `--slate-200` / 深色 `--slate-700` | `data-[state=unchecked]:bg-slate-200 dark:data-[state=unchecked]:bg-slate-700` | 中性未激活 |
| **开启状态轨道** | **主色 `--primary` (#2563eb)** | `data-[state=checked]:bg-primary` | 严密蓝色高亮 |
| **滑动位移** | 横向位移 16px | `data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0` | 平滑过渡动画 |
| **过渡动效** | 150ms 缓动 | `transition-transform duration-150 ease-in-out` | 丝滑滑动反馈 |

---

## 好例子

```tsx
// 配合 Label 与描述文案的开关项
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function AutoScaleSwitch() {
  return (
    <div className="flex items-center justify-between space-x-4 p-4 rounded-lg border border-border">
      <div className="space-y-0.5">
        <Label htmlFor="auto-scale" className="text-sm font-medium">
          闲时自动缩容 (Scale-to-Zero)
        </Label>
        <p className="text-xs text-muted-foreground">
          连续 15 分钟无 API 调用时自动暂停算力容器，最大化节省运行成本。
        </p>
      </div>
      <Switch id="auto-scale" defaultChecked />
    </div>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范 1：使用 green 绿色作为开关激活底色（破坏全局 primary 色彩一致性）
<Switch className="data-[state=checked]:bg-green-600" />

// ❌ 错误示范 2：将 Switch 塞在必须点击「提交保存」的复杂多步表单中（违背 Switch 即时生效心智）
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **unchecked** | 灰色轨道，白球停靠在左侧 |
| **checked** | 蓝色 `--primary` 轨道，白球向右滑动 16px |
| **hover** | 轨道明度微调 |
| **disabled** | 轨道与滑块半透明 50%，禁止光标，无法拖拽或点击 |
