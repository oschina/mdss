# Command / Combobox

shadcn/ui `command` (基于 `cmdk` 构建) 与 `combobox` 组件。提供快速搜索检索、键盘无障碍导航、命令面板（`⌘K`）与可过滤单选下拉能力，在线上所有 MoArk 生产页面（`moark.com/`, `/models`, `/compute`, `/appstore` 等）中高频落地。

---

## 何时用 / 何时不用

- **用于**：
  - 全局命令面板（按 `⌘K` 唤起的全局模型/页面检索弹窗）。
  - 可检索的 Combobox 下拉选择（当下拉选项超过 10 项且需要拼音/英文即时模糊过滤时）。
  - 模型切换器、地域节点选择器、Prompt 模板快速匹配。
- **不要用于**：
  - 只有 3~5 项的固定静态枚举（改用简单 [`select`](./select.md) 或 [`radio-group`](./radio-group.md)）。
  - 自由文本多行输入（改用 [`textarea`](./textarea.md)）。
  - 不需要筛选的轻量上下文菜单（改用 [`dropdown-menu`](./dropdown-menu.md)）。

---

## 默认变体

- **命令面板模式 (Dialog)**：居中弹窗（`max-w-xl`），包含顶部输入过滤栏（`h-12 border-b`）、快捷键提示徽标（[`kbd`](./kbd.md)）以及分组选项列表（`CommandGroup`）。
- **Combobox 下拉模式**：触发按钮高度统一为 36px (`h-9`)，展开为浮层气泡（[`popover`](./popover.md)）内置检索框。

---

## 真实视觉规范与 Token 映射

| 属性 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **面板外框** | 8px 圆角，浅色白底，浮层投影 | `rounded-lg border border-border bg-popover shadow-md overflow-hidden` | 居中或锚点弹出 |
| **检索输入条** | 44px~48px 高度，去边框，纯净聚焦 | `h-11 px-3 border-b border-border bg-transparent text-sm outline-none` | 内嵌放大镜图标 |
| **分组标题** | 12px (`--text-xs`), font-medium, 弱化灰 | `px-2 py-1.5 text-xs font-medium text-muted-foreground` | 如「模型」「文档」 |
| **单项高度** | 32px (`h-8`), 6px 圆角 | `h-8 px-2 py-1.5 rounded-sm text-sm flex items-center gap-2` | 键盘上下键平滑导航 |
| **选中项高亮** | 浅灰底，深色字 | `data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground` | 即时高亮 |
| **快捷键小标签** | 10px 等宽徽标 | `ml-auto text-xs tracking-widest text-muted-foreground` | 见 [`kbd`](./kbd.md) |

---

## 好例子

```tsx
// 规范的可检索 Combobox 下拉选择器
import * as React from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

const models = [
  { value: "deepseek-r1", label: "DeepSeek-R1 (推理增强)" },
  { value: "qwen-2.5-72b", label: "Qwen-2.5-72B-Instruct" },
  { value: "llama-3.3-70b", label: "Llama-3.3-70B" },
];

export function ModelCombobox() {
  const [open, setOpen] = React.useState(false);
  const [value, setValue] = React.useState("deepseek-r1");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-[260px] h-9 justify-between font-normal text-xs"
        >
          {value
            ? models.find((m) => m.value === value)?.label
            : "选择模型..."}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[260px] p-0" align="start">
        <Command>
          <CommandInput placeholder="搜索模型名称..." className="h-9 text-xs" />
          <CommandList>
            <CommandEmpty className="py-4 text-center text-xs text-muted-foreground">
              未找到匹配的模型
            </CommandEmpty>
            <CommandGroup>
              {models.map((model) => (
                <CommandItem
                  key={model.value}
                  value={model.value}
                  onSelect={(currentValue) => {
                    setValue(currentValue === value ? "" : currentValue);
                    setOpen(false);
                  }}
                  className="text-xs flex items-center justify-between"
                >
                  <span>{model.label}</span>
                  <Check
                    className={cn(
                      "h-3.5 w-3.5 text-primary",
                      value === model.value ? "opacity-100" : "opacity-0"
                    )}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
```

---

## 坏例子

```tsx
// ❌ 错误示范：在 Command 输入行右侧放置实心 Primary 搜索按钮
<div className="flex">
  <CommandInput placeholder="检索..." />
  <Button variant="default">检索</Button> {/* 严重违反 AGENTS.md 即时搜索不要配 Primary 按钮 */}
</div>
```

---

## 状态

| 状态 | 表现 |
|---|---|
| **closed** | 气泡或模态框收起关闭 |
| **open** | 浮层淡入微缩放展开，输入焦点自动就绪 |
| **selected** | 键盘聚焦或鼠标悬停项展示 `bg-accent text-accent-foreground` |
| **empty** | 无匹配项时展示清晰的纯文本弱化提示（杜绝放置 Primary 按钮） |
| **disabled** | 单项禁用展示淡化灰色，跳过键盘遍历 |
| **loading** | 列表顶部或右侧展示微旋转指示器 |
| **error** | 不适用 |

---

## 对齐规范与已拍板规则

- **严禁配置 Primary 按钮**：Command 依赖即时输入过滤（按键即搜），绝对严禁在右侧配备 Primary 搜索按钮，避免抢夺页面主动作视觉焦点。
