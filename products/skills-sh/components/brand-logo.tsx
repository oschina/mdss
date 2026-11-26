import * as React from "react";
import { cn } from "../../../workbench/src/lib/utils";

export interface ProductBrandLogoProps {
  label?: string;
  showLabel?: boolean;
  className?: string;
}

/**
 * 从源站导航区无损提取的真实矢量品牌 Logo（自动继承 currentColor 适配深/浅双主题）
 */
export function ProductBrandLogo({
  label = "Skills",
  showLabel = true,
  className,
}: ProductBrandLogoProps) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2 text-foreground", className)}>
      <span className="inline-flex shrink-0 items-center text-foreground" aria-hidden="true"><svg height="18" strokeLinejoin="round" viewBox="0 0 16 16" width="18"><path fillRule="evenodd" clipRule="evenodd" d="M8 1L16 15H0L8 1Z" fill="currentColor"></path></svg></span>
      <span className="inline-flex shrink-0 items-center text-muted-foreground/70" aria-hidden="true"><svg height="16" strokeLinejoin="round" viewBox="0 0 16 16" width="16"><path fillRule="evenodd" clipRule="evenodd" d="M4.01526 15.3939L4.3107 14.7046L10.3107 0.704556L10.6061 0.0151978L11.9849 0.606077L11.6894 1.29544L5.68942 15.2954L5.39398 15.9848L4.01526 15.3939Z" fill="currentColor"></path></svg></span>
      {showLabel && (
        <span className="truncate text-base font-medium tracking-tight text-foreground">{label}</span>
      )}
    </span>
  );
}
