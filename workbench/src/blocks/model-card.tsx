import * as React from "react";
import { useState } from "react";
import { Sparkles, Copy, Check, ExternalLink } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export interface ModelCardData {
  id: string;
  name: string;
  provider: string;
  category?: string;
  logoSvg?: React.ReactNode;
  inputPrice: string;
  outputPrice: string;
  description: string;
  tags: string[];
  isRecommended?: boolean;
  isFree?: boolean;
}

export interface ModelCardProps {
  model: ModelCardData;
  onDeploy?: (model: ModelCardData) => void;
}

export function ModelCard({ model, onDeploy }: ModelCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(model.name);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500); // 微交互 1.5s 自动复位
  };

  return (
    <Card className="relative p-4 overflow-hidden hover:border-foreground/30 hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 group flex flex-col justify-between select-none">
      {/* 绝对贴角推荐挂标 (严格遵循 AGENTS.md 规范) */}
      {model.isRecommended && (
        <div className="absolute top-0 right-0">
          <div className="bg-promo-bg text-promo-fg border-b border-l border-promo-border text-xs font-semibold px-2 py-0.5 rounded-bl-md">
            推荐
          </div>
        </div>
      )}

      <div>
        {/* 核心信息流: 左图右两行 (名称+紧随复制 / 价格行) */}
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 border border-primary/20 overflow-hidden p-1">
            {model.logoSvg || <Sparkles className="w-5 h-5" />}
          </div>

          <div className="flex-1 min-w-0 pr-6">
            <div className="flex items-center gap-1.5">
              <h4 className="font-semibold text-sm truncate text-foreground leading-snug">
                {model.name}
              </h4>
              <button
                type="button"
                onClick={handleCopy}
                className="text-muted-foreground hover:text-foreground shrink-0 p-0.5 transition-colors"
                title="复制模型标识"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-status-success-fg" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1.5 flex-wrap">
              <span>{model.provider}</span>
              <span>•</span>
              {model.isFree ? (
                <span className="text-promo-free-fg font-medium font-mono">
                  免费
                </span>
              ) : (
                <span className="text-foreground font-medium font-mono text-xs">
                  输入 {model.inputPrice} / 输出 {model.outputPrice}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 描述文本 */}
        <p className="text-xs text-muted-foreground mt-3 line-clamp-2 leading-relaxed">
          {model.description}
        </p>
      </div>

      {/* 底部属性标签与操作 */}
      <div className="flex items-center justify-between mt-4 pt-3 border-t border-border">
        <div className="flex items-center gap-1.5 flex-wrap">
          {model.tags.map((tag) => (
            <Badge key={tag} variant="secondary" size="sm">
              {tag}
            </Badge>
          ))}
        </div>

        <Button
          variant="ghost"
          size="sm"
          className="h-7 text-xs px-2"
          onClick={() => onDeploy?.(model)}
        >
          部署实例 <ExternalLink className="w-3 h-3 ml-1" />
        </Button>
      </div>
    </Card>
  );
}

export function ModelCardSkeleton() {
  return (
    <Card className="p-4 space-y-4">
      <div className="flex items-start gap-3">
        <Skeleton className="h-10 w-10 rounded-lg shrink-0" />
        <div className="space-y-2 flex-1">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-20" />
        </div>
      </div>
      <div className="space-y-1.5 pt-1">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-4/5" />
      </div>
      <div className="flex items-center justify-between pt-3 border-t border-border">
        <div className="flex gap-1.5">
          <Skeleton className="h-5 w-12 rounded" />
          <Skeleton className="h-5 w-12 rounded" />
        </div>
        <Skeleton className="h-7 w-16 rounded" />
      </div>
    </Card>
  );
}
