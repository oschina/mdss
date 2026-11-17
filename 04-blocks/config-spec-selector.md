# config-spec-selector

算力与模型微调实例规格选配区块（Config Spec Selector）是 MoArk 控制台「算力容器服务」、「模型微调训练 (Fine-tuning)」与「专属推理端点部署」的核心配置 Block。它基于生产设计原稿（Node `17437:45854` / `1:63715`）抽取，采用卡片式单选网格，集“GPU/CPU 规格参数对比、选中项蓝边高亮、库存告罄禁用容灾与即时费用换算”于一体，确保开发者在资源开通与购买决策时高效透明。

---

## 用途

嵌入于算力创建向导、模型微调配置与 Serverless 端点定制流程中，为用户提供：
1. **多维度硬件参数对比**：清晰呈现 GPU 型号、显存容量、vCPU 核心数、内存与本地 SSD 盘大小；
2. **卡片式单选高亮交互**：选中项具备强烈的蓝色轮廓高亮 (`border-2 border-primary`) 与柔和浅蓝底衬，配合对勾指示圆圈；
3. **库存状态容灾（售罄/不可选）**：售罄实例呈现虚线灰底 (`border-dashed opacity-60 cursor-not-allowed`) 与「已售罄」微标，彻底避免无效创建；
4. **即时动态费用换算**：底部配套时长预设（1h / 8h / 24h / 7d / 30d）与自定义时长输入，等宽大字动态计算预估总价（单价 × 时长）；
5. **骨架屏容灾**：规格列表异步拉取时，配套多列对齐的骨架加载卡片。

---

## 依赖的组件 (Components)

- **[`card`](../03-components/card.md)**：标准 8px 圆角规格卡片容器。
- **[`badge`](../03-components/badge.md)**：推荐、售罄与能力标签。
- **[`button`](../03-components/button.md)**：预设时长切换胶囊。
- **[`input`](../03-components/input.md)**：自定义小时数字输入框。
- **[`skeleton`](../03-components/skeleton.md)**：初次加载骨架屏。

---

## 真实视觉规范与 Token 映射

| 区域 / 元素 | 规范值 / Token | Tailwind 对应 | 业务含义 |
|---|---|---|---|
| **规格网格** | 响应式网格，桌面端 4 列 | `grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4` | 规格横向对比 |
| **未选规格卡片** | 8px 圆角，浅色白底，1px `--border` | `border-border bg-card hover:border-slate-400 hover:shadow-sm cursor-pointer` | 普通可选规格 |
| **选中项高亮态** | **2px 品牌主蓝边框 (`#2563eb`) + 5%~10% 浅蓝底衬** | `border-2 border-primary bg-blue-50/25 dark:bg-blue-950/20 shadow-sm` | 明确选中焦点 |
| **选中状态指示符**| 20×20px 实心正圆主蓝底 + 白色粗对勾 | `w-5 h-5 rounded-full bg-primary border-primary text-primary-foreground` | 状态双重确认 |
| **售罄禁用态** | 虚线细灰框 + 浅灰底 + 60% 透明度 | `border-dashed border-border/80 bg-slate-50/70 opacity-60 cursor-not-allowed` | 资源告罄防呆 |
| **硬件参数行** | 12px (`--text-xs`), 弱化灰，小图符辅助 | `text-xs text-muted-foreground grid grid-cols-2 gap-2` | 规格核心数据 |
| **单价主数值** | **20px (`--text-xl`), 加粗等宽数字 (`font-mono font-bold`)** | `font-mono text-xl font-bold tracking-tight text-foreground` | 每小时计费基准 |
| **即时换算横梁** | 8px 圆角，浅灰底边线，内边距 16~20px | `rounded-lg border border-slate-200/90 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-4 sm:p-5` | 费用预算计算器 |
| **预估总费用** | **24px (`--text-2xl`), 品牌主蓝，加粗等宽大字** | `font-mono text-2xl font-bold tracking-tight text-primary` | 预算动态预估 |

---

## 结构解构 (ASCII Diagram)

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ [ 规格选择网格: grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 ]                 │
│                                                                                        │
│ ┌──────────────────────┐ ┌──────────────────────┐ ┌──────────────────┐ ┌─────────────┐ │
│ │ [✓ 选中蓝边高亮]     │ │ GPU 极速推理型       │ │ GPU 超算集群型   │ │ CPU 通用算力│ │
│ │ GPU 旗舰训练型 [推荐]│ │ RTX 4090 (24GB) [⚪] │ │ H100 (80GB)      │ │ 32核 128G   │ │
│ │ A100 (80GB)     (✓)  │ │                      │ │ [ 已售罄 虚线灰] │ │             │ │
│ │ ──────────────────── │ │ ──────────────────── │ │ ──────────────── │ │ ─────────── │ │
│ │ ⚡ 1 × 80GB 显存     │ │ ⚡ 1 × 24GB 显存     │ │ ⚡ 1 × 80GB 显存 │ │ 纯 CPU 无显 │ │
│ │ 💻 16 vCPU · 128 GB  │ │ 💻 8 vCPU · 64 GB    │ │ 💻 24 vCPU·192 GB│ │ 💻 32 vCPU  │ │
│ │ 💾 200 GB SSD 盘     │ │ 💾 100 GB SSD 盘     │ │ 💾 500 GB SSD 盘 │ │ 💾 300 GB   │ │
│ │ ──────────────────── │ │ ──────────────────── │ │ ──────────────── │ │ ─────────── │ │
│ │ ¥ 18.50 / 小时       │ │ ¥ 3.80 / 小时        │ │ ¥ 32.00 / 小时   │ │ ¥ 2.20 / 小时│ │
│ └──────────────────────┘ └──────────────────────┘ └──────────────────┘ └─────────────┘ │
└────────────────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ (即时费用换算条)
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ ⏱️ 预估使用时长： [ 1小时 ] [ 8小时 (选中) ] [ 24小时 ] [ 7天 ]  [ 8 ] 小时                │
│                                           当前选中：A100-80G   预估费用：¥ 148.00 元    │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 代码示例 (TSX)

```tsx
import React, { useState } from "react";
import { Check, Cpu, Zap, HardDrive } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface ConfigSpecItem {
  id: string;
  name: string;
  gpuModel?: string;
  gpuCount?: number;
  vramGb?: number;
  vCpu: number;
  ramGb: number;
  diskGb?: number;
  hourlyPrice: number;
  isRecommended?: boolean;
  isSoldOut?: boolean;
}

export function ConfigSpecCard({
  spec,
  isSelected,
  onSelect,
}: {
  spec: ConfigSpecItem;
  isSelected: boolean;
  onSelect?: (spec: ConfigSpecItem) => void;
}) {
  const isSoldOut = !!spec.isSoldOut;

  return (
    <Card
      onClick={() => !isSoldOut && onSelect?.(spec)}
      className={cn(
        "p-5 rounded-lg border transition-all select-none",
        isSoldOut && "border-dashed border-border/80 bg-slate-50/70 opacity-60 cursor-not-allowed",
        isSelected && !isSoldOut && "border-2 border-primary bg-blue-50/25 shadow-sm",
        !isSelected && !isSoldOut && "border-border bg-card hover:border-slate-400 cursor-pointer"
      )}
    >
      <CardContent className="p-0">
        <div className="flex justify-between items-start">
          <div>
            <div className="flex items-center gap-2">
              <h4 className={cn("text-base font-semibold", isSelected ? "text-primary" : "text-foreground")}>
                {spec.name}
              </h4>
              {isSoldOut ? (
                <Badge variant="outline" size="sm">已售罄</Badge>
              ) : spec.isRecommended ? (
                <Badge variant="recommended" size="sm">推荐</Badge>
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">{spec.gpuModel}</p>
          </div>

          {!isSoldOut && (
            <div className={cn("w-5 h-5 rounded-full flex items-center justify-center border", isSelected ? "bg-primary border-primary text-primary-foreground" : "border-slate-300")}>
              {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 my-4 pt-3 border-t border-border/60 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5"><Zap className="w-3.5 h-3.5" />{spec.vramGb}GB 显存</div>
          <div className="flex items-center gap-1.5"><Cpu className="w-3.5 h-3.5" />{spec.vCpu} vCPU · {spec.ramGb}GB</div>
        </div>

        <div className="pt-3 border-t border-border flex items-baseline justify-between">
          <div className="font-mono text-xl font-bold tracking-tight text-foreground">
            ¥{spec.hourlyPrice.toFixed(2)} <span className="text-xs font-normal text-muted-foreground">/ 小时</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
```
