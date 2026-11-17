# page-header

页面标头（Page Header）是 MoArk 控制台各业务主页（如可用模型、Token 资源包、算力容器、密钥管理、费用中心）以及公共列表页顶部的统一标头 Block，负责展示业务主标题、类型/分类徽标、简要说明以及全局唯一的主操作按钮（Primary Action）。

> **基准来源**：Figma 业务原稿 Node `22812:23176` (`Header Container`，尺寸 `1456×96px`，填充 `rgb(248, 250, 252)` 即 `--slate-50`，内边距 `top=24, bottom=24, left=88, right=88`) 与线上生产环境（`moark.com/{user}/dashboard/available-models`）。

---

## 用途

位于控制台主体工作区最顶端（横向通栏贯通 Main Area），为用户提供：
1. **全局功能域锚定**：以大面积浅灰通栏背景横梁清晰划分页面上下层级；
2. **核心业务标题**：标准 20px~24px (`text-xl font-bold`) 加粗大标题；
3. **辅助信息标定**：标题后方附带计数小角标（如「86 款可用」）；
4. **业务简要释义**：标题下方 14px 灰色说明文字（`text-sm text-slate-500`）；
5. **页面唯一核心动作**：严格遵循 `AGENTS.md` 铁律，承载当前页面**唯一**的实心 Primary 按钮（如「申请新模型接入」、「创建 API 密钥」、「新建算力容器」）。

---

## 依赖的组件 (Components)

- **[`button`](../03-components/button.md)**：全局唯一 Primary 按钮（高度 36px / `h-9`）。
- **[`badge`](../03-components/badge.md)**：状态或数量指示微标。

---

## 真实视觉规范与 Token 映射

| 区域 / 元素 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **外层通栏容器** | **100% 满宽，浅灰背景 + 底细线** | `w-full shrink-0 border-b border-border bg-slate-50/90 dark:bg-slate-900/60 py-5 sm:py-6 px-4 sm:px-6 lg:px-8` | **通栏横向撑满整个 Main Area 宽度** |
| **内层居中区域** | 最大宽 1280px (`max-w-7xl mx-auto`) | `max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4` | 内部与下方卡片网格严格垂直对齐 |
| **主标题字号** | **20px~24px, 字重 700 (`font-bold`)** | `text-xl font-bold tracking-tight text-slate-900 dark:text-white` | 高对比度主标 |
| **标题旁徽标** | 浅蓝底蓝字细描边 | `px-2 py-0.5 rounded text-xs bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 text-blue-600 font-medium` | 如「86 款可用」 |
| **副标题说明** | 14px (`text-sm`), 弱化灰 | `text-sm text-slate-500 dark:text-slate-400 mt-1` | 解释本页核心业务目标 |
| **主操作按钮** | **高度 36px (`h-9`), 蓝色 `--primary`** | `h-9 px-4 bg-primary text-primary-foreground hover:bg-primary/90 font-medium rounded-md shadow-xs` | **页面唯一实心主按钮** |

---

## 结构解构 (ASCII Diagram)

```
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│ [⊞ 图标] 可用模型 [86 款可用]                                  [ + 申请新模型接入 (Primary) ]  │ ← 通栏 bg-slate-50
│          浏览并接入已支持的高性能大语言模型、视觉及多模态推理端点                                    │ ← 副标题
└──────────────────────────────────────────────────────────────────────────────────────────────┘
  ↑ 100% 撑满 Main Area 宽度，下附 border-b border-slate-200，内部 max-w-7xl 居中对齐
```

---

## 代码示例 (TSX)

```tsx
import React from "react";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PageHeaderProps {
  title: string;
  badgeText?: string;
  description?: string;
  icon?: React.ReactNode;
  actionText?: string;
  actionIcon?: React.ReactNode;
  onActionClick?: () => void;
  className?: string;
}

export function PageHeader({
  title,
  badgeText,
  description,
  icon,
  actionText,
  actionIcon,
  onActionClick,
  className,
}: PageHeaderProps) {
  return (
    <section
      className={cn(
        "w-full shrink-0 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/60 py-5 sm:py-6 px-4 sm:px-6 lg:px-8 transition-colors select-none",
        className
      )}
    >
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* 左侧：图标 + 标题行 + 说明描述 */}
        <div className="flex items-center gap-3.5">
          {icon && (
            <div className="h-11 w-11 rounded-lg bg-blue-100/70 dark:bg-blue-950/70 border border-blue-200/50 dark:border-blue-800/50 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0 shadow-2xs">
              {icon}
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                {title}
              </h1>
              {badgeText && (
                <span className="px-2 py-0.5 rounded text-xs bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800/70 text-blue-600 dark:text-blue-400 font-medium">
                  {badgeText}
                </span>
              )}
            </div>
            {description && (
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                {description}
              </p>
            )}
          </div>
        </div>

        {/* 右侧：页面唯一 Primary 动作按钮 (高度严格 36px / h-9) */}
        {actionText && (
          <Button
            variant="default"
            onClick={onActionClick}
            className="h-9 px-4 gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium shrink-0 self-start sm:self-auto cursor-pointer shadow-xs"
          >
            {actionIcon || <Plus className="h-4 w-4" />}
            <span>{actionText}</span>
          </Button>
        )}
      </div>
    </section>
  );
}
```

---

## 严禁的反模式 (Anti-patterns)

1. **❌ 严禁将 PageHeader 缩在内层受限 padding 容器中**：
   PageHeader 必须是通栏横向撑满整个 Main Area 宽度，内含 `bg-slate-50` 浅灰底与 `border-b` 贯通边框。若直接放在包含 padding 的内部容器中会导致左右产生白边断层。
2. **❌ 严禁出现多个 Primary 按钮**：
   PageHeader 上的实心主按钮是本页唯一最高层级动作，右侧或下方其他区域（如搜索栏、工具行、卡片内）严禁再出现实心 Primary 按钮。
