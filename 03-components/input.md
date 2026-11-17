# Input (输入框)

shadcn/ui `input` 组件。经 Figma 组件集 `input`（node ID: `2440:13174`）与生产环境双重交叉比对完全对齐。

## 何时用 / 何时不用

- **用于**：单行文本输入、关键字搜索检索、数值或参数输入。
- **不要用于**：
  - 多行长文本输入（改用 `textarea`，Figma 节点 `8:268`）。
  - 在固定的预设有限集合中选择（3~10项改用 `select`；选项极多且需检索改用 `combobox`）。
  - 开关布尔量状态（改用 `switch` 或 `checkbox`）。

---

## 默认变体

`default`：标准单行文本输入框，高度严格统一为 36px (`h-9`)，圆角 6px (`rounded-md`)，浅灰中性边框，白底（深色模式为深灰底），聚焦时出现 2px 主色蓝色光晕环。

---

## Figma 真实参数与 Token 映射 (已深度对齐)

| 属性 | Figma 节点实测 (`2440:13174`) | MDSS Token / Tailwind | 说明 |
|---|---|---|---|
| **控件高度** | 36px | `h-9` (36px) | [confirmed] Figma 实测高度 36px |
| **容器圆角** | 6px | `rounded-md` (0.375rem / 6px) | [confirmed] Figma `cornerRadius: 6.0` |
| **默认边框** | `#cbd5e1` (Tailwind slate-300) | `border border-border` | [confirmed] Figma `strokes: #cbd5e1` |
| **内边距** | 上下 8px，左 12px (`padding: 8px 12px`) | `px-3 py-2` | [confirmed] |
| **占位符文字** | `#94a3b8` (Tailwind slate-400) | `placeholder:text-muted-foreground` | [confirmed] Figma `fill: #94a3b8` |
| **聚焦边框/光晕** | `#2563eb` (Tailwind blue-600) | `focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/50` | [confirmed] Figma 聚焦实测颜色为 `#2563eb` |
| **错误边框/状态** | `#ef4444` (Tailwind red-500) | `aria-invalid:border-destructive` | [confirmed] Figma State=error 实测 |
| **禁用状态** | 透明度衰减，光标禁用 | `disabled:cursor-not-allowed disabled:opacity-50` | [confirmed] |

---

## 状态表现 (States)

| 状态 | Figma 对应变体 | 表现与视觉 Token | Tailwind 类 |
|---|---|---|---|
| **default** | `State=default` | 浅灰细边框 (`#cbd5e1`)，白底 | `border border-border bg-background text-foreground` |
| **hover** | — | 边框微加深至 slate-400 | `hover:border-slate-400 dark:hover:border-slate-600` |
| **focused** | `State=focused` | 聚焦蓝色光晕环 (`#2563eb`) | `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:border-primary` |
| **completed** | `State=completed` | 文本输入完成态，深色文字 | `text-foreground` |
| **error** | `State=error` | 红色边框 (`#ef4444`) 与告警文字 | `aria-invalid:border-destructive aria-invalid:ring-destructive/20` |
| **disabled** | `State=disabled` | 禁用灰底与低透明度 | `disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-muted/50` |

---

## 带图标模式 (Icon Prefix / Suffix)

当作为搜索框使用时，图标居左绝对定位，Input 增加左侧内边距 `pl-9`：

```tsx
<div className="relative">
  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
  <Input
    type="text"
    placeholder="搜索模型名称..."
    className="pl-9 h-9 text-sm"
  />
</div>
```

---

## 好例子与坏例子

### 好例子
```tsx
// ✅ 严格遵循 Figma 实测尺寸与圆角 (h-9, rounded-md)，提供规范的 focus 与 aria-invalid 表现
<Input
  type="text"
  placeholder="请输入 API 密钥..."
  className="h-9 rounded-md border-border"
  aria-invalid={hasError}
/>
```

### 坏例子
```tsx
// ❌ 坏例子 1：硬编码特殊高度（如 45px）或 12px 圆角，脱离 Figma 规范
<input className="h-[45px] rounded-xl border-gray-200" />

// ❌ 坏例子 2：移除 focus-visible 环破坏键盘导航与视觉对齐
<Input className="focus:ring-0 focus:outline-none" />
```
