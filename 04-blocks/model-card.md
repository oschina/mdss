# model-card

模型卡片是 MoArk 控制台核心页面（如 `available-models` 可用模型列表）的核心展示单元。

> **基准来源**：Figma 官方业务原稿 Node `16728:35926`、Node `971:7530` 与线上生产环境（`moark.com/{user}/dashboard/available-models`）。

---

## 用途

以结构化卡片形式展示单个 AI 模型的基础信息，包括厂商官方矢量 Logo、模型名称与紧随其后的复制图标、计费价格、两行截断描述、能力与规格特性标签，以及绝对贴在卡片右上角的推荐角标。在 1280px 标准桌面宽度下以 **3 列网格** 平铺排布。

---

## 依赖的组件 (Components)

- **[`card`](../03-components/card.md)**：卡片基础外壳。
- **[`badge`](../03-components/badge.md)**：右上角贴角推荐挂标与底部特性胶囊。
- **[`button`](../03-components/button.md)**：标题旁一键复制按钮。
- **[`skeleton`](../03-components/skeleton.md)**：配套的骨架屏（`ModelCardSkeleton`）。

---

## 真实视觉规范与 Token 映射

根据线上生产环境实际视觉与 Figma 原稿最新核验：

| 维度 | 真实线上规范 | Tailwind 类名 | 备注 |
|---|---|---|---|
| **网格布局** | **桌面端严格 3 列排布** | `grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4` | ⚠️ **单卡宽约 392~400px，杜绝 2 列过度横向拉伸** |
| **外层容器** | 相对定位，8px 圆角，1px 细边框 | `relative p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900` | 必须设 `relative overflow-hidden` |
| **Hover 动效与投影**| **微抬升 + 扩散深度阴影** | `hover:-translate-y-0.5 hover:shadow-md transition-all duration-200` | **对齐 Figma State=Hover** |
| **推荐角标位置** | **右上角贴边挂标（绝对定位）** | `absolute top-0 right-0 rounded-tr-lg rounded-bl-md` | ⚠️ **绝不是 Header 行内的普通胶囊** |
| **推荐角标颜色** | 橙黄淡底 + 橙色文本 | `bg-orange-50 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 text-xs px-2.5 py-0.5 font-medium border-b border-l border-orange-200/50` | 贴紧卡片顶边与右边 |
| **Header 结构** | **左图右文横向并排** | `flex items-start gap-3` | 价格在 Logo 右侧，紧跟标题正下方 |
| **厂商 Logo** | **官方正式矢量 SVG (36×36px)** | `h-9 w-9 shrink-0 rounded-md bg-slate-50 dark:bg-slate-800/80 p-1.5` | **接入官方矢量 Logo，杜绝假字母** |
| **标题与复制** | 模型名紧跟复制图标 | `flex items-center gap-1.5` | 复制图标紧挨名字右侧，不扔到最右 |
| **标题文字颜色** | 深黑高对比 (`--slate-900`) | `text-sm sm:text-base font-bold text-slate-900 dark:text-white` | 核心品名 |
| **计费价格位置** | **紧贴模型名称正下方（Logo 右侧）** | `text-xs sm:text-sm text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-1` | ⚠️ **绝不是通栏掉到 Logo 下面** |
| **计费价格文案** | `输入 ¥ X /M  \|  输出 ¥ Y /M` | 包含空格与 `/M` 百万单位 | 支持免费模型的条件判断 |
| **简介描述** | 2 行超出截断，中性暗灰 | `text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-2 mt-3 leading-relaxed` | 描述文字颜色为 `slate-600` |
| **底部标签** | 浅灰底中性细描边胶囊 | `px-2 py-0.5 text-xs rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300` | 文字颜色为 `slate-700` |

---

## 卡片真实区域解构 (生产环境 1:1 对齐)

```
┌─────────────────────────────────────────────────────────────[ 推荐 ]┐ ← absolute top-0 right-0
│                                                                     │
│  ┌──────────┐  NeoHorse-Jev-4B [📋]                                 │ ← 复制图标紧挨名称
│  │ 官方矢量 │                                                       │
│  │   Logo   │  输入 ¥ 0.1 /M  |  输出 ¥ 0 /M                       │ ← 位于 Logo 右侧、标题正下方！
│  └──────────┘                                                       │
│                                                                     │
│  NeoHorse-Jev-4B 是 TokenRhythm 发布的 4B 级结构化决策模型，基于...   │ ← 2行截断描述 (text-slate-600)
│                                                                     │
│  [↓↑ 32K]  [多模态]                                                 │ ← 规格标签 (text-slate-700)
└─────────────────────────────────────────────────────────────────────┘
  ↑ Hover 时向上浮动 2px (-translate-y-0.5)，带有 0 10px 24px -4px rgba(15,23,42,0.08) 投影
```

---

## 代码示例 (TSX)

```tsx
import React, { useState } from "react";
import { Copy, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ModelCardItem {
  id: string;
  name: string;
  provider: string;
  logoSvg: React.ReactNode;
  inputPrice: string;   // 例如 "¥ 0.1 /M" 或 "免费"
  outputPrice: string;  // 例如 "¥ 0 /M" 或 "免费"
  description: string;
  tags: string[];
  isRecommended?: boolean;
  isFree?: boolean;
}

export function ModelCard({
  model,
  onSelect,
}: {
  model: ModelCardItem;
  onSelect?: (id: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(model.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      onClick={() => onSelect?.(model.id)}
      className="group relative flex flex-col justify-between p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer overflow-hidden"
    >
      {/* 1. 右上角绝对贴边推荐挂标 */}
      {model.isRecommended && (
        <div className="absolute top-0 right-0 rounded-tr-lg rounded-bl-md bg-orange-50 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 text-xs font-medium px-2.5 py-0.5 tracking-wide border-b border-l border-orange-200/50 dark:border-orange-800/40 select-none">
          推荐
        </div>
      )}

      <div>
        {/* 2. 头部：左图右两行 (标题紧随复制 / 价格) */}
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 shrink-0 rounded-md bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-800 flex items-center justify-center p-1.5 overflow-hidden">
            {model.logoSvg}
          </div>

          <div className="min-w-0 flex-1 pr-6">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                {model.name}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                title={copied ? "已复制" : "复制模型标识"}
                className="h-5 w-5 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              >
                {copied ? <Check className="h-3 w-3 text-green-600" /> : <Copy className="h-3 w-3" />}
              </button>
            </div>

            {/* 价格行：紧贴标题下方 */}
            <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-1">
              {model.isFree ? (
                <span className="text-green-600 dark:text-green-400 font-medium">免费</span>
              ) : (
                <>
                  <span>输入 {model.inputPrice}</span>
                  <span className="text-slate-300 dark:text-slate-700">|</span>
                  <span>输出 {model.outputPrice}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* 3. 两行描述 */}
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-2 mt-3 leading-relaxed">
          {model.description}
        </p>
      </div>

      {/* 4. 底部特性标签 */}
      <div className="flex flex-wrap items-center gap-1.5 mt-4 pt-1">
        {model.tags.map((tag, idx) => (
          <span
            key={idx}
            className="px-2 py-0.5 text-xs rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-normal"
          >
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
}
```

---

## 严禁的反模式 (Anti-patterns)

1. **❌ 严禁在大屏下排布为 2 列过度拉伸卡片**：
   桌面端（`xl` 及以上）网格必须使用 3 列（`xl:grid-cols-3`），保持 392~400px 的黄金比例。
2. **❌ 严禁丢失卡片 Hover 阴影与微抬升反馈**：
   卡片必须挂载 `hover:-translate-y-0.5 hover:shadow-md`，提供真实的空间立体进深感。
3. **❌ 严禁使用假字母缩写替代官方矢量 Logo**：
   必须接入官方正式矢量 SVG，确保品牌专业度。
