import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Sparkles, Terminal } from "lucide-react";
import { cn } from "@/lib/utils";

export interface HeroBannerProps {
  badgeText?: string;
  title?: string;
  highlightText?: string;
  subtitle?: string;
  primaryActionText?: string;
  secondaryActionText?: string;
  onPrimaryAction?: () => void;
  onSecondaryAction?: () => void;
  className?: string;
}

export function HeroBanner({
  badgeText = "MoArk 2.0 全新架构上线",
  title = "企业级 AI 模型接入与",
  highlightText = "Token 全域治理平台",
  subtitle = "秒级接入百款主流开源大模型，享受毫秒级流式分发、跨区高可用调度与精准的多租户配额风控。",
  primaryActionText = "免费开始使用",
  secondaryActionText = "查阅技术文档",
  onPrimaryAction,
  onSecondaryAction,
  className,
}: HeroBannerProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-surface-code-border bg-surface-code text-surface-code-foreground p-8 sm:p-12 md:p-16 text-center select-none shadow-xl",
        className
      )}
    >
      {/* 品牌主色氛围光晕 */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[300px] bg-primary/20 blur-[100px] pointer-events-none rounded-full" />

      <div className="relative z-10 max-w-3xl mx-auto space-y-6">
        {/* 顶部微胶囊 */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary/30 bg-primary/10 text-primary text-xs font-medium">
          <Sparkles className="w-3.5 h-3.5 text-primary" />
          <span>{badgeText}</span>
          <Badge variant="hot" size="sm" className="h-4 px-1 text-xs">
            NEW
          </Badge>
        </div>

        {/* 主标题 */}
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight leading-tight">
          {title}
          <span className="block text-primary">
            {highlightText}
          </span>
        </h1>

        {/* 副标题 */}
        <p className="text-sm sm:text-base text-surface-code-foreground/75 max-w-2xl mx-auto leading-relaxed">
          {subtitle}
        </p>

        {/* 核心操作按钮组 */}
        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          <Button
            size="lg"
            className="h-11 px-6 font-semibold shadow-lg shadow-primary/30 gap-2"
            onClick={onPrimaryAction}
          >
            {primaryActionText} <ArrowRight className="w-4 h-4" />
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="h-11 px-6 bg-surface-code/60 border-surface-code-border text-surface-code-foreground hover:bg-surface-code-border/60 hover:text-surface-code-foreground gap-2"
            onClick={onSecondaryAction}
          >
            <Terminal className="w-4 h-4" /> {secondaryActionText}
          </Button>
        </div>
      </div>
    </div>
  );
}
