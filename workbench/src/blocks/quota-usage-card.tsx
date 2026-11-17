import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface QuotaUsageCardProps {
  packageName: string;
  statusText?: string;
  usedAmount: string;
  totalAmount: string;
  percentage: number;
  expireDate?: string;
  onUpgrade?: () => void;
  className?: string;
}

export function QuotaUsageCard({
  packageName,
  statusText = "生效中",
  usedAmount,
  totalAmount,
  percentage,
  expireDate = "2026-12-31",
  onUpgrade,
  className,
}: QuotaUsageCardProps) {
  const isCritical = percentage >= 90;

  return (
    <Card className={cn("p-5 shadow-sm space-y-4 select-none", className)}>
      <CardContent className="p-0 space-y-4">
        {/* 头部标题与状态 */}
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-foreground truncate">{packageName}</h4>
          <Badge variant="running" size="sm">
            {statusText}
          </Badge>
        </div>

        {/* 数值比例与进度条 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="font-medium text-foreground">
              {usedAmount} / {totalAmount}
            </span>
            <span className={cn("font-bold", isCritical ? "text-destructive" : "text-primary")}>
              {percentage.toFixed(1)}%
            </span>
          </div>

          <Progress
            value={percentage}
            indicatorClassName={isCritical ? "bg-destructive" : "bg-primary"}
          />
        </div>

        {/* 底部有效期与操作 */}
        <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground border-t border-border">
          <span>有效期至：{expireDate}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={onUpgrade}
            className="h-7 text-xs px-2 text-primary hover:text-primary/80"
          >
            扩充额度 <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
