# app-card

应用市场卡片（App Card）是 MoArk 线上应用中心（`/appstore`）与生态模版的核心呈现 Block，用于展示基于平台模型开发的第三方 Agent 应用、垂直场景工具（如「智医灵枢」、「Lumi 小说推文」）以及开发者开源模板。

---

## 用途

位于应用市场瀑布流与推荐网格中，为用户提供：
1. **应用品牌图符**：48×48px 大圆角 Logo 图标；
2. **应用名称与认证标**：标题旁附带官方认证/社区标识；
3. **作者/厂商微信息**：展示开发者昵称与分类标签；
4. **两行业务摘要**：截断展示核心功能与适用人群；
5. **体验/部署动作入口**：底部提供热度指标（使用人数/收藏数）与「一键体验」操作按钮。

---

## 依赖的组件 (Components)

- **[`card`](../03-components/card.md)**：8px 圆角卡片。
- **[`avatar`](../03-components/avatar.md)**：应用图标容器。
- **[`badge`](../03-components/badge.md)**：分类微标签。
- **[`button`](../03-components/button.md)**：体验或部署按钮。

---

## 真实视觉规范与 Token 映射

| 区域 / 元素 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **外层卡片** | 8px 圆角，浅色白底，悬浮微浮起 | `rounded-lg border border-border bg-card p-5 hover:border-slate-300 hover:shadow-md transition-all flex flex-col justify-between` | 规整卡片 |
| **应用图标** | 48×48px 大圆角 (`rounded-xl`) | `h-12 w-12 rounded-xl object-cover border border-border shrink-0` | 鲜明品牌视觉 |
| **应用名称** | 16px (`--text-base`), 加粗 | `text-base font-semibold text-foreground group-hover:text-primary transition-colors` | 点击跳转详情 |
| **认证徽标** | 14×14px 蓝色对勾 Check | `h-3.5 w-3.5 text-primary` | 平台官方认证 |
| **简介文案** | 严格两行截断 (`line-clamp-2`), 13px | `text-xs text-muted-foreground line-clamp-2 mt-2 leading-relaxed` | 规整信息流 |
| **底部操作条** | 灰色小字统计 + 右侧体验按钮 | `flex items-center justify-between pt-4 mt-auto border-t border-border` | 操作触发点 |

---

## 结构解构 (ASCII Diagram)

```
┌──────────────────────────────────────────────────────────────┐
│ [ 📱 48px 图标 ]  智医灵枢 [✓ 认证]                          │ ← 图标 + 名称 + 认证
│                   分类：行业模型 · 临床辅助                  │
│                                                              │
│ 专为临床医生打造的病历速记与医学文献检索 Agent，支持辅助诊疗 │ ← 两行截断描述
│                                                              │
│ 👥 12.8k 人正在使用                           [ 立即体验 ]   │ ← 热度指标 + 体验按钮
└──────────────────────────────────────────────────────────────┘
```

---

## 代码示例 (TSX)

```tsx
import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Users, ArrowUpRight } from "lucide-react";

export interface AppCardProps {
  iconUrl: string;
  name: string;
  isVerified?: boolean;
  category: string;
  description: string;
  userCount?: string;
  onLaunch?: () => void;
}

export function AppCard({
  iconUrl,
  name,
  isVerified = false,
  category,
  description,
  userCount,
  onLaunch,
}: AppCardProps) {
  return (
    <Card className="hover:border-slate-300 hover:shadow-md transition-all flex flex-col justify-between overflow-hidden">
      <CardContent className="p-5 flex flex-col h-full">
        <div className="flex items-start gap-3.5">
          <img
            src={iconUrl}
            alt={name}
            className="h-12 w-12 rounded-xl object-cover border border-border shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h3 className="font-semibold text-base text-foreground truncate">{name}</h3>
              {isVerified && (
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0" title="官方认证" />
              )}
            </div>
            <div className="mt-1">
              <Badge variant="secondary" className="text-[11px] font-normal px-1.5 py-0">
                {category}
              </Badge>
            </div>
          </div>
        </div>

        <p className="text-xs text-muted-foreground line-clamp-2 mt-3 leading-relaxed flex-1">
          {description}
        </p>

        <div className="flex items-center justify-between pt-4 mt-4 border-t border-border">
          {userCount ? (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Users className="h-3.5 w-3.5" />
              <span>{userCount} 使用</span>
            </span>
          ) : (
            <div />
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={onLaunch}
            className="h-8 text-xs gap-1 hover:border-primary hover:text-primary"
          >
            <span>立即体验</span>
            <ArrowUpRight className="h-3 w-3" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
```
