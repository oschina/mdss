import { Sparkles, ArrowRight, Star } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface AppCardProps {
  id: string;
  title: string;
  author: string;
  description: string;
  tags: string[];
  stars?: number;
  isPopular?: boolean;
  onUse?: (id: string) => void;
  className?: string;
}

export function AppCard({
  id,
  title,
  author,
  description,
  tags,
  stars = 120,
  isPopular,
  onUse,
  className,
}: AppCardProps) {
  return (
    <Card
      className={cn(
        "relative p-5 flex flex-col justify-between hover:border-slate-400 dark:hover:border-slate-600 hover:shadow-sm transition-all select-none group",
        className
      )}
    >
      <div>
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-200/50 shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          {isPopular && (
            <Badge variant="hot" size="sm">
              HOT
            </Badge>
          )}
        </div>

        <h4 className="font-semibold text-sm text-foreground truncate group-hover:text-primary transition-colors">
          {title}
        </h4>
        <div className="text-xs text-muted-foreground mt-0.5">by {author}</div>

        <p className="text-xs text-muted-foreground mt-3 line-clamp-2 leading-relaxed">
          {description}
        </p>
      </div>

      <div className="mt-5 pt-3 border-t border-border flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
          <span className="font-mono">{stars}</span>
          <span className="mx-1">•</span>
          <Badge variant="secondary" size="sm">
            {tags[0] || "Agent"}
          </Badge>
        </div>

        <Button
          size="sm"
          variant="outline"
          className="h-7 text-xs px-2.5 group-hover:bg-primary group-hover:text-primary-foreground group-hover:border-primary transition-colors"
          onClick={() => onUse?.(id)}
        >
          立即体验 <ArrowRight className="w-3 h-3 ml-1" />
        </Button>
      </div>
    </Card>
  );
}
