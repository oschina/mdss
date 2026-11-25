import * as React from "react";
import { cn } from "../../../workbench/src/lib/utils";

export interface CompactMetricItem {
  label: string;
  value: string;
  delta?: string;
  sublabel?: string;
}

export interface CompactMetricStripProps {
  items: CompactMetricItem[];
  loading?: boolean;
  className?: string;
}

/**
 * Accordee 风格紧凑细线指标条：去掉笨重松散的大白卡片，改为单行细线分隔条
 */
export function CompactMetricStrip({
  items,
  loading = false,
  className,
}: CompactMetricStripProps) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 divide-x divide-border border-b border-border bg-background lg:grid-cols-4",
        className
      )}
    >
      {items.map((item) => (
        <div key={item.label} className="px-4 py-3">
          {loading ? (
            <div className="space-y-2">
              <div className="h-3 w-24 animate-pulse rounded bg-surface-panel" />
              <div className="h-6 w-28 animate-pulse rounded bg-surface-panel" />
            </div>
          ) : (
            <>
              <div className="text-[12px] text-muted-foreground">{item.label}</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-[20px] font-[440] leading-tight tabular-nums text-foreground">
                  {item.value}
                </span>
                {item.delta && (
                  <span className="whitespace-nowrap text-[11.5px] font-mono text-muted-foreground">
                    {item.delta}
                  </span>
                )}
              </div>
              {item.sublabel && (
                <div className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
                  {item.sublabel}
                </div>
              )}
            </>
          )}
        </div>
      ))}
    </div>
  );
}
