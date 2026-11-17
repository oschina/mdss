# Combobox (组合输入选择框)

shadcn/ui `combobox` 组件。基于 Radix UI Popover 与 cmdk Command 原生组合实现，专为海量选项或打字即时模糊检索的单选/实体切换场景设计（如算力实例规格选择、多租户/团队人员切换）。

---

## 何时用 / 何时不用

- **用于**：
  - 选项数量较多（通常 >10 项），或选项列表动态扩充需要打字模糊过滤（如 GPU 算力卡型、模型版本列表）。
  - 选项内包含复合结构：需要展示人员头像（Avatar）、组织徽标、硬件参数描述及角色角标（Badge）。
  - 控制台全局或页面级人员/租户快速切换（h-10 顶栏规格）。
- **不要用于**：
  - 选项少且静态固定（<= 5 项），如排序规则、简单枚举（改用 `select` 或 `radio-group`）。
  - 纯命令式全局快捷搜索弹窗（改用模态居中的 `command` 对话框）。
  - 批量勾选多项（改用带有 `checkbox` 的多选 Popover 面板）。

---

## 默认变体

`default`：标准 36px (`h-9`) 触发输入框，浅灰中性边框，左侧支持前缀图标/头像，右侧内嵌 `ChevronsUpDown` 双向箭头。点击在下方弹出搜索浮层，内含即时检索框与可滚动列表项。

---

## 真实视觉规范与 Token 映射

- **触发器 (Trigger)**：
  - 高度：常规表单内统一使用 **36px (`h-9`)**，顶栏租户切换使用 **40px (`h-10`)**。
  - 边框与背景：`border border-input bg-background text-foreground`，圆角 `rounded-md` (`--radius-control`)，微投影 `shadow-sm`。
  - 悬浮与聚焦：`hover:bg-accent/40`，聚焦时呈现主色光晕环 `focus:ring-2 focus:ring-ring focus:ring-offset-2`。
- **检索浮层 (PopoverContent)**：
  - 背景与边框：`bg-popover text-popover-foreground border border-border`，投影 `--elevation-popover` (`shadow-md`)。
  - 搜索栏 (`CommandInput`)：高度 `h-9`，内嵌 `Search` 图标，浅灰底边线分隔。
  - 选项项 (`CommandItem`)：内边距 `px-2 py-1.5`，圆角 `rounded-sm`，高亮激活态底色 `data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground`。
  - 选中标记：右侧固定配置 `Check` 图标 (`text-primary h-4 w-4`)。

---

## 状态表现 (States)

| 状态 | 表现 | 规范与 Tailwind |
|---|---|---|
| **default** | 与 Input 一致的浅灰中性细边框 | `h-9 border border-input bg-background text-sm` |
| **hover** | 浅灰微悬浮底色 | `hover:bg-accent/40` |
| **focus / open** | 蓝色光晕环 + 展开 Popover 浮层 | `focus:ring-2 focus:ring-ring ring-offset-2` |
| **disabled** | 不可交互，透明度降为 50% | `disabled:cursor-not-allowed disabled:opacity-50` |
| **selected** | 呈现选中项文本、头像与右侧对勾 | `data-[selected=true]:bg-accent` + `<Check className="text-primary" />` |
| **empty** | 模糊搜索无匹配结果时居中文案提示 | `text-muted-foreground text-sm py-6 text-center` |

---

## 代码示例 (TSX)

```tsx
import React, { useState } from "react";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { Cpu } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const instanceOptions: ComboboxOption[] = [
  {
    value: "a100-80gb",
    label: "NVIDIA A100 SXM4 (80GB)",
    description: "80GB HBM2e · 312 TFLOPS",
    icon: <Cpu className="h-4 w-4 text-emerald-600" />,
    badge: <Badge variant="secondary" className="text-[10px] h-4 px-1">现货</Badge>,
  },
  {
    value: "h100-80gb",
    label: "NVIDIA H100 PCIe (80GB)",
    description: "80GB HBM3 · 1513 TFLOPS",
    icon: <Cpu className="h-4 w-4 text-blue-600" />,
    badge: <Badge variant="secondary" className="text-[10px] h-4 px-1 text-primary">推荐</Badge>,
  },
];

export function ComputeInstanceSelector() {
  const [selectedInstance, setSelectedInstance] = useState("a100-80gb");

  return (
    <div className="w-80 space-y-1.5">
      <label className="text-xs font-semibold text-muted-foreground">算力机型规格</label>
      <Combobox
        options={instanceOptions}
        value={selectedInstance}
        onValueChange={setSelectedInstance}
        placeholder="请选择 GPU 机型..."
        searchPlaceholder="快速筛选机型..."
        clearable
      />
    </div>
  );
}
```

---

## 好例子与坏例子

### 好例子
```tsx
// ✅ 包含图标与角色角标，高度锁定 h-9，清晰呈现选中状态与即时过滤
<Combobox
  options={userOptions}
  value={currentUserId}
  onValueChange={setCurrentUserId}
  placeholder="选择负责人..."
  searchPlaceholder="输入姓名或邮箱检索..."
  className="h-9 w-72"
/>
```

### 坏例子
```tsx
// ❌ 仅有 2 项且无搜索需求的简单枚举，滥用 Combobox 增加用户认知与点击负担
<Combobox
  options={[
    { value: "asc", label: "升序" },
    { value: "desc", label: "降序" }
  ]}
  placeholder="排序方式"
/>
// 应改用：<Select> 或 <ToggleGroup>
```
