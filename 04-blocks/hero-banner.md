# hero-banner

首屏营销与价值号召区块（Hero Banner）是 MoArk 线上公共页（首页 `moark.com/`、`moark.com/serverless-api`、`moark.com/models` 顶端）的核心呈现 Block，负责展示平台关键标语、核心价值定位、公测/推荐徽标以及关键动作触发按钮。

---

## 用途

位于公共页主体第一视口顶部，为用户提供：
1. **重磅品牌与价值主张**：高冲击力大标题（36px~48px，`--text-4xl`）；
2. **业务特性微标**：顶部徽标（如「企业级 Token 精细化治理平台」、「全新上线 DeepSeek-R1」）；
3. **两行精炼陈述**：阐释业务收益与核心卖点（如「一个 API 连接所有主流模型，降低 70% 综合调用成本」）；
4. **主次明确的行动号召 (CTA)**：**严格遵循 `AGENTS.md` 铁律，整块仅保留 1 个实心 Primary 按钮（如「免费开始使用」），搭配次要 Outline 按钮（如「查看接入文档」）**。

---

## 依赖的组件 (Components)

- **[`button`](../03-components/button.md)**：全局唯一 Primary 按钮与 Outline 辅助链接。
- **[`badge`](../03-components/badge.md)**：顶部营销/特性徽标。

---

## 真实视觉规范与 Token 映射

| 区域 / 元素 | 规范值 / Token | Tailwind 对应 | 备注 |
|---|---|---|---|
| **外层容器** | 垂直大留白，居中对齐，深/浅色背景 | `py-16 md:py-24 text-center flex flex-col items-center justify-center relative overflow-hidden` | 营造宽广视口 |
| **顶部徽标** | 浅蓝底 + 纯蓝字，全圆角胶囊 | `inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200 dark:border-blue-800 mb-6` | 抓人眼球引导 |
| **主标题字号** | **36px ~ 48px (`--text-3xl` / `--text-4xl`), font-bold** | `text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-foreground max-w-4xl` | 视觉头牌 |
| **副标题说明** | 16px ~ 18px (`--text-base` / `--text-lg`), 弱化灰 | `mt-4 text-base sm:text-lg text-muted-foreground max-w-2xl leading-relaxed` | 阐明产品价值 |
| **主 CTA 按钮** | **高度统一 40px (`h-10`) 或 36px (`h-9`), 蓝色 `--primary`** | `bg-primary text-primary-foreground hover:bg-primary/90 font-medium px-6` | 唯一主按钮 |
| **次 CTA 按钮** | Outline 边框，无底色 | `variant="outline" className="px-6"` | 辅助查阅 |

---

## 结构解构 (ASCII Diagram)

```
┌─────────────────────────────────────────────────────────────────────────┐
│                 [ 🚀 企业级 Token 精细化治理平台 > ]                    │ ← 特性胶囊
│                                                                         │
│                    一个 API，连接所有前沿 AI 模型                       │ ← 48px 大标题
│                                                                         │
│        汇聚全球顶尖开源大模型与专属推理集群，支持多级路由与自动容灾，   │ ← 16px 副标题
│                       助您快速构建高可用 Agent 应用。                   │
│                                                                         │
│                 [ 开始使用 (Primary) ]   [ 查看开发者文档 ]             │ ← 双 CTA 操作行
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 代码示例 (TSX)

```tsx
import React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Sparkles, BookOpen } from "lucide-react";

export interface HeroBannerProps {
  badgeText?: string;
  badgeHref?: string;
  title: string;
  description: string;
  primaryActionText: string;
  secondaryActionText?: string;
  onPrimaryAction?: () => void;
  onSecondaryAction?: () => void;
}

export function HeroBanner({
  badgeText = "企业级 Token 精细化治理平台",
  title = "一个 API，连接所有前沿 AI 模型",
  description = "汇聚全球顶尖开源大模型与专属推理集群，支持多级路由、用量配额管控与自动容灾，助您快速构建高可用企业级 Agent 应用。",
  primaryActionText = "免费开始使用",
  secondaryActionText = "浏览开发文档",
  onPrimaryAction,
  onSecondaryAction,
}: HeroBannerProps) {
  return (
    <section className="relative py-16 md:py-24 flex flex-col items-center justify-center text-center px-4 overflow-hidden select-none">
      {/* 1. 顶部特性微标 */}
      {badgeText && (
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200 dark:border-blue-800 mb-6">
          <Sparkles className="h-3.5 w-3.5" />
          <span>{badgeText}</span>
          <ArrowRight className="h-3 w-3 opacity-70" />
        </div>
      )}

      {/* 2. 核心大标题 */}
      <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-foreground max-w-4xl leading-tight">
        {title}
      </h1>

      {/* 3. 辅助价值副标题 */}
      <p className="mt-5 text-base sm:text-lg text-muted-foreground max-w-2xl leading-relaxed">
        {description}
      </p>

      {/* 4. 双 CTA 操作行：严格遵守 AGENTS.md 单页唯一 Primary 按钮铁律 */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
        <Button
          size="lg"
          onClick={onPrimaryAction}
          className="h-10 px-6 font-medium gap-2"
        >
          <span>{primaryActionText}</span>
          <ArrowRight className="h-4 w-4" />
        </Button>

        {secondaryActionText && (
          <Button
            size="lg"
            variant="outline"
            onClick={onSecondaryAction}
            className="h-10 px-6 font-normal gap-2"
          >
            <BookOpen className="h-4 w-4" />
            <span>{secondaryActionText}</span>
          </Button>
        )}
      </div>
    </section>
  );
}
```
