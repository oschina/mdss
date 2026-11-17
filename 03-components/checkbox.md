# Checkbox

shadcn/ui `checkbox` 复选框组件。基于 Radix UI Primitive 与 MoArk 语义 Token 构建，用于多选控制、列表项批量勾选以及协议同意确认。

---

## 何时用 / 何时不用

- **用于**：
  - 在列表或表格中支持单行或全选/批量操作。
  - 表单中独立的二元选项（如「我已阅读并同意服务协议与隐私条款」）。
  - 多维筛选面板中支持同时选定多个类别。
- **不要用于**：
  - 互斥的单选场景（改用 [`radio-group`](./radio-group.md) 或互斥 Tabs）。
  - 即时生效的系统配置开关（如启用/停用服务端点，改用 [`switch`](./switch.md)）。

---

## 默认变体

`default`：未勾选为浅灰细边框透明底，勾选后为实心蓝色 `--primary` 底 + 白色对勾 Check 图标。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **控件尺寸** | **严格 16×16px** (`h-4 w-4`) | `h-4 w-4 shrink-0` | 标准复选框尺寸 |
| **圆角** | 4px (`--radius-sm`) | `rounded-[4px]` | 精致微圆角 |
| **未选中底色/边框** | 白底/透明底，1px `--border` (`--slate-300`) | `border border-slate-300 dark:border-slate-700 bg-background` | 浅灰中性轮廓 |
| **选中态 (Checked)** | 实心蓝色 `--primary` (#2563eb) | `data-[state=checked]:bg-primary data-[state=checked]:border-primary data-[state=checked]:text-primary-foreground` | 白对勾 |
| **半选态 (Indeterminate)**| 实心蓝色 `--primary` 底 + 短横线 | `data-[state=indeterminate]:bg-primary` | 表格表头全选时的中间状态 |
| **聚焦环** | 2px 蓝色焦点外光环 | `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2` | 键盘可达性 |
| **标签文字** | 14px (`--text-sm`) | `text-sm font-medium leading-none` | 右侧配合 Label 组件 |

---

## 好例子

```tsx
// 配合 Label 紧密结合，带文本与协议链接
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

export function TermsCheckbox() {
  return (
    <div className="flex items-center space-x-2">
      <Checkbox id="terms" />
      <Label
        htmlFor="terms"
        className="text-sm font-normal text-muted-foreground leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
      >
        我已阅读并同意 <a href="/docs/terms" className="text-primary hover:underline">MoArk 服务协议</a>
      </Label>
    </div>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范 1：使用 green 绿色作为勾选底色（违背 AGENTS.md 状态色铁律）
<Checkbox className="data-[state=checked]:bg-green-500" />

// ❌ 错误示范 2：将 Checkbox 当作即时开闭服务开关（用户无法预知勾选即触发网络请求）
// 应该使用 Switch 开关！
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **hover** | 未选中态下边框高亮为 `--slate-400`；选中态下略微加深 |
| **checked** | 背景填充满 `--primary` 蓝色，中心渲染白色微缩勾选图标 |
| **indeterminate**| 表格全选状态下显示白色减号横条 |
| **disabled** | 整体透明度 50%，鼠标变为 `not-allowed` |
| **error** | 边框变为 `--red-500`，外圈带 `ring-1 ring-destructive` |
