import * as React from "react";
import { Globe, ShieldCheck, Zap } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";

export type PlatformCategoryId = "network" | "sase" | "compute";

export interface PlatformCategoryTab {
  id: PlatformCategoryId;
  label: string;
  icon: "globe" | "shield" | "zap";
}

export const DEFAULT_PLATFORM_CATEGORIES: PlatformCategoryTab[] = [
  { id: "network", label: "Network & CDN", icon: "globe" },
  { id: "sase", label: "SASE / Zero Trust", icon: "shield" },
  { id: "compute", label: "Compute & Storage", icon: "zap" },
];

function CategoryIcon({ icon, className }: { icon: PlatformCategoryTab["icon"]; className?: string }) {
  if (icon === "shield") return <ShieldCheck className={className} />;
  if (icon === "zap") return <Zap className={className} />;
  return <Globe className={className} />;
}

export interface PricingHeroTabsProps {
  title?: string;
  subtitle?: string;
  categories?: PlatformCategoryTab[];
  activeCategory: PlatformCategoryId;
  onSelectCategory: (id: PlatformCategoryId) => void;
  className?: string;
}

export function PricingHeroTabs({
  title = "Scale predictably",
  subtitle = "Pay only for what you use. Simple, transparent pricing for all Cloudflare products.",
  categories = DEFAULT_PLATFORM_CATEGORIES,
  activeCategory,
  onSelectCategory,
  className,
}: PricingHeroTabsProps) {
  return (
    <section className={cn("mx-auto w-full max-w-4xl px-4 pb-10 pt-14 text-center sm:px-6", className)}>
      <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
        {title}
      </h1>
      <p className="mx-auto mt-4 max-w-2xl text-body leading-relaxed text-muted-foreground">
        {subtitle}
      </p>
      <div className="mt-8 flex justify-center">
        <div
          role="tablist"
          aria-label="Platform categories"
          className="inline-flex flex-wrap items-center justify-center gap-1 rounded-control border border-border bg-background p-1 shadow-low"
        >
          {categories.map((cat) => {
            const active = cat.id === activeCategory;
            return (
              <button
                key={cat.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onSelectCategory(cat.id)}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-control px-4 text-label font-medium transition-colors duration-fast",
                  active
                    ? "bg-primary text-primary-foreground shadow-low"
                    : "text-foreground hover:bg-surface-panel"
                )}
              >
                <CategoryIcon icon={cat.icon} className="h-4 w-4 shrink-0" />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
