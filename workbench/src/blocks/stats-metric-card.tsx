import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

export type TrendDirection = "up" | "down" | "neutral";

export interface StatsMetricCardProps {
  title: string;
  value: string | number;
  icon?: React.ReactNode;
  trend?: {
    value: string;
    direction: TrendDirection;
    isPositiveGood?: boolean;
  };
  comparisonLabel?: string;
  className?: string;
}

export function StatsMetricCard({
  title,
  value,
  icon,
  trend,
  comparisonLabel = "较上月同期",
  className,
}: StatsMetricCardProps) {
  return (
    <Card className={cn("p-6 shadow-sm select-none", className)}>
      <CardContent className="p-0 space-y-2">
        <div className="flex items-center justify-between pb-1">
          <span className="text-sm font-medium text-muted-foreground">{title}</span>
          {icon && <div className="text-muted-foreground">{icon}</div>}
        </div>

        <div className="text-2xl font-bold font-mono tracking-tight text-foreground">
          {value}
        </div>

        {trend && (
          <div className="flex items-center gap-2 pt-1 text-xs">
            <span
              className={cn(
                "inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-medium",
                trend.direction === "up" &&
                  (trend.isPositiveGood !== false
                    ? "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40"
                    : "text-rose-600 bg-rose-50 dark:bg-rose-950/40"),
                trend.direction === "down" &&
                  (trend.isPositiveGood !== false
                    ? "text-rose-600 bg-rose-50 dark:bg-rose-950/40"
                    : "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40"),
                trend.direction === "neutral" && "text-slate-500 bg-slate-100 dark:bg-slate-800"
              )}
            >
              {trend.direction === "up" && <TrendingUp className="w-3 h-3" />}
              {trend.direction === "down" && <TrendingDown className="w-3 h-3" />}
              {trend.direction === "neutral" && <Minus className="w-3 h-3" />}
              {trend.value}
            </span>
            <span className="text-muted-foreground">{comparisonLabel}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function StatsMetricCardSkeleton() {
  return (
    <Card className="p-6 space-y-3">
      <div className="flex justify-between items-center">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-4 rounded-full" />
      </div>
      <Skeleton className="h-8 w-32" />
      <Skeleton className="h-4 w-40" />
    </Card>
  );
}
