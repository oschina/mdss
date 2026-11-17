# Toggle Group

shadcn/ui `toggle-group` 组件。多项胶囊互斥单选或复选操作组，基于 Radix UI Toggle Group Primitive 构建，广泛应用于工具栏视图模式切换（网格 Grid vs 列表 List）、代码输出格式选择与密度微调。

---

## 何时用 / 何时不用

- **用于**：
  - 工具行内 2~4 个互斥紧凑选项的快捷切换（如网格 ▦ 与列表 ≡ 视图切换）。
  - 格式、对齐或显示密度的单选/多选胶囊组。
- **不要用于**：
  - 承载整页路由或主视图切换的大模块（改用 [`tabs`](./tabs.md)）。
  - 表单内多于 5 项的长枚举字段（改用 [`select`](./select.md) 或 [`radio-group`](./radio-group.md)）。
  - 主动作提交触发（改用 [`button`](./button.md)）。

---

## 默认变体

`default`：外层包裹细边框容器（`border border-border rounded-md p-0.5`），内部子项等宽或自适应排列，激活项展示高亮底衬（`bg-accent text-accent-foreground`）。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **外层容器高度** | 标准 36px (`h-9`) | `h-9 inline-flex items-center rounded-md border border-border p-0.5` | 与 input/select 等齐 |
| **单项高度** | 30px ~ 32px | `h-full px-2.5 rounded-sm text-xs` | 嵌套于 36px 槽内 |
| **未激活子项** | 透明底，中性灰文字 | `text-muted-foreground hover:bg-muted/50 hover:text-foreground` | 低视觉重量 |
| **激活子项** | 浅灰底高亮，深色文字 | `data-[state=on]:bg-accent data-[state=on]:text-accent-foreground shadow-2xs font-medium` | 互斥焦点明确 |
| **图标尺寸** | 16×16px 矢量图标 | `h-4 w-4` | Grid / List 图标 |

---

## 好例子

```tsx
// 规范的列表与网格视图切换互斥组（已在 toolbar-row 中深度落地）
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { LayoutGrid, List } from "lucide-react";

export function ViewModeSwitch({
  mode,
  onModeChange,
}: {
  mode: "grid" | "list";
  onModeChange: (val: "grid" | "list") => void;
}) {
  return (
    <ToggleGroup
      type="single"
      value={mode}
      onValueChange={(val) => val && onModeChange(val as "grid" | "list")}
      className="h-9 border border-border rounded-md p-0.5 bg-background"
    >
      <ToggleGroupItem value="grid" aria-label="网格视图" className="h-7 px-2">
        <LayoutGrid className="h-4 w-4" />
      </ToggleGroupItem>
      <ToggleGroupItem value="list" aria-label="列表视图" className="h-7 px-2">
        <List className="h-4 w-4" />
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：在 ToggleGroup 内混入实心 Primary 按钮，破坏行内单色轻量逻辑
<ToggleGroup type="single">
  <ToggleGroupItem value="a" className="bg-primary text-white">选项A</ToggleGroupItem>
</ToggleGroup>
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **default (off)** | 透明底，灰色图标与文字 |
| **hover** | 悬浮子项轻微变灰 (`hover:bg-muted/50`) |
| **on (active)** | 实底高亮 (`bg-accent text-accent-foreground`) |
| **disabled** | 整体或单项透明度降至 50%，禁用指针 |
| **loading** | 不适用 |
| **empty** | 不适用 |
| **error** | 不适用 |

---

## 对齐规范与已拍板规则

- **工具行高度齐平**：作为 [`toolbar-row`](../04-blocks/toolbar-row.md) 的核心右侧部件，外框高度必须绝对锁定为 36px (`h-9`)，保持与左侧搜索框和排序下拉完全齐平。
