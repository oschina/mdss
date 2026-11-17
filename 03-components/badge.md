# Badge / Status(状态角标)

shadcn/ui `badge` 组件(Figma 组件集 `badge`,node 136:1343)+ 两个专门的
状态变体 `Status-APP`(2782:10913)、`Status-Endpoints`(1419:3997)。

这份文档拆成两部分——**通用 badge**(纯展示用的标签)和 **status 用法**
(表达真实运行状态)。两者形状一样(同样的 pill),但颜色语义不同,
不要混着用。

## 通用 badge:何时用 / 何时不用

- 用于给一个对象打分类标签(如模型的"多模态""1M""缓存支持")。
- 不表达"好/坏/进行中"这类运行状态时,用通用 badge,不要借用 status 配色。

## 默认变体

- **通用分类展示**：默认使用 `secondary` 变体（浅灰底 `--slate-100` + 深灰字 `--slate-700`），避免高对比度抢夺主体文字视觉。
- **运行状态展示**：默认使用 `status-running` 语义变体（浅绿底 `--green-50` + 绿字 `--green-500`），严格遵循状态语义隔离规则。

## 真实视觉规范与 Token 映射 (通用 Badge)

| 变体 | 底色 | 文字色 | 边框 |
|---|---|---|---|
| Default | `--slate-900` | white | 无 |
| Secondary | `--slate-100` | `--slate-700` | 无 |
| Outline | white | `--slate-700` | `--slate-200` |
| Outline with icon | white | `--slate-700` | `--slate-200` |

选中态(`state=selected`):Default→`--slate-700`,Secondary→`--slate-200`,
Outline→`--slate-100` 底 + 同样描边。

通用尺寸:`padding: 2px 8px`,`border-radius: 4px`(`--radius-control`),
内部图标+文字间距 `4px`,纯文字间距 `8px`。字号统一 14px / 常规字重。

## Status 用法:何时用

- 用于表达一个"东西"真实的运行状态(应用构建状态、推理端点状态、训练任务状态等)。
- 每种状态只能对应一种颜色,不要为了好看换色。

## Status 真实状态 → 颜色映射(浅色 `Default` 主题)

| 状态(中文原文) | 语义 token | 文字色 | 底色 | 可信度 |
|---|---|---|---|---|
| 运行中 | `--status-running-*` | green-500 `#22c55e` | green-50 `#f0fdf4` | [confirmed] 已与 Figma 完全对齐 |
| 等待中 | `--status-pending-*` | amber-500 `#f59e0b` | amber-50 `#fffbeb` | [confirmed] 来自 Figma |
| 构建中 / 更新中 / 初始化中 | `--status-processing-*` | sky-500 `#0ea5e9` | sky-50 `#f0f9ff` | [confirmed] 来自 Figma |
| 异常中止 / 运行错误 / 更新失败 / 失败 | `--status-error-*` | red-500 `#ef4444` | red-50 `#fef2f2` | [confirmed] 来自 Figma |
| 已暂停 | `--status-paused-*` | slate-500 `#64748b` | slate-50 `#f8fafc` | [confirmed] 来自 Figma |
| 缩容至0 | `--status-scaled-to-zero-*` | indigo-500 `#6366f1` | indigo-50 `#eef2ff` | [confirmed] 来自 Figma |

✅ **"运行中"已与 Figma 原稿完全对齐**:Figma `Status-APP` 与 `Status-Endpoints` 组件中的"运行中"已于 2026-11-11 同步修正为标准绿色 Green 体系(浅色:green-50 底 + green-500 字;深色:green-500 底 + green-50 字),与生产环境及本规范 100% 一致。

**深色主题(`Theme=Dark`)不是简单套用暗色背景规则**,而是整个反过来:
实色底(如 running 的 green-500)+ 浅色字(如 green-50)。已在
`02-semantic/semantic.css` 的 `.dark` 块里写成对应的 `--status-*-fg/bg`。

## 好例子

```tsx
<Badge className="bg-[hsl(var(--status-running-bg))] text-[hsl(var(--status-running-fg))]">
  运行中
</Badge>
```

## 坏例子

```tsx
// ❌ 用"免费"角标的 green-600 纯文本样式去表达"运行中"状态——
// shade 和用法都不对,运行中要用 status-running(green-500 字 + green-50 底的胶囊)
<span className="text-green-600">运行中</span>

// ❌ 把营销角标的 orange 当成 pending/warning 状态色用
<Badge className="bg-orange-100 text-orange-600">等待中</Badge>
```

## 状态(指 badge 这个组件本身的交互状态,不要和上面的"业务状态"混淆)

| 状态 | 表现 |
|---|---|
| hover | ⚠️ [draft] 静态角标通常不响应 hover,待确认是否存在可点击的 badge |
| loading | 不适用 |
| empty | 不适用 |
| disabled | 不适用 |
| error | 见上方 status-error 映射 |

## 待确认

- 营销角标(推荐/HOT/免费,见 reference/screens/available-models.md)与这里的
  status-* 是两套独立配色,已分别记录,不要合并。
- Status 的 "Default" 主题图标/文字是否还有额外的点状指示器(dot),这次抓取
  的节点深度有限,尚未验证,见 OPEN-QUESTIONS.md。
