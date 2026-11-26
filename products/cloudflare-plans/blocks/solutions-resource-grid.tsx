import * as React from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import { ProductBadge } from "../components/data-display";

export interface SolutionCardItem {
  id: string;
  category: string;
  title: string;
  description: string;
  ctaLabel: string;
  href: string;
}

export const DEFAULT_SOLUTION_ITEMS: SolutionCardItem[] = [
  {
    id: "safe-ai",
    category: "AI Security",
    title: "Safe AI Adoption",
    description: "Discover shadow AI usage, enforce DLP guardrails, and govern model traffic across every team.",
    ctaLabel: "Read reference architecture",
    href: "/sase/",
  },
  {
    id: "remote-access",
    category: "Zero Trust",
    title: "Modern Remote Access",
    description: "Replace legacy VPNs with identity-aware Zero Trust access to internal apps and infrastructure.",
    ctaLabel: "See SASE in action",
    href: "/sase/",
  },
  {
    id: "unified-sase",
    category: "Network",
    title: "Truly Unified SASE",
    description: "Converge WAN connectivity, firewall-as-a-service, and secure web gateway on a single control plane.",
    ctaLabel: "Explore Cloudflare One",
    href: "/sase/",
  },
  {
    id: "app-security",
    category: "Security",
    title: "Application & API Protection",
    description: "Stop automated bots, API abuse, and zero-day exploits at the edge before traffic reaches origin.",
    ctaLabel: "Explore solutions",
    href: "/solutions/",
  },
  {
    id: "dev-platform",
    category: "Developers",
    title: "Full-Stack Edge Applications",
    description: "Ship web apps, agents, and APIs globally with Workers, D1, R2, and zero cold-start overhead.",
    ctaLabel: "View developer docs",
    href: "/products/",
  },
  {
    id: "compliance",
    category: "Governance",
    title: "Data Localization & Compliance",
    description: "Keep inspection and storage bound to regional policies without sacrificing global performance.",
    ctaLabel: "Read trust hub",
    href: "/trust-hub/",
  },
];

export interface SolutionsResourceGridProps {
  title?: string;
  subtitle?: string;
  items?: SolutionCardItem[];
  showCategoryFilter?: boolean;
  className?: string;
}

export function SolutionsResourceGrid({
  title = "Solutions built for modern teams",
  subtitle = "Architectures, reference guides, and packaged controls tailored to your security and infrastructure goals.",
  items = DEFAULT_SOLUTION_ITEMS,
  showCategoryFilter = true,
  className,
}: SolutionsResourceGridProps) {
  const categories = React.useMemo(
    () => ["All", ...Array.from(new Set(items.map((i) => i.category)))],
    [items]
  );
  const [selected, setSelected] = React.useState("All");
  const visible = selected === "All" ? items : items.filter((i) => i.category === selected);

  return (
    <section aria-labelledby="solutions-grid-heading" className={cn("mx-auto w-full max-w-6xl px-4 py-12 sm:px-6", className)}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2 id="solutions-grid-heading" className="text-2xl font-emphasis tracking-tight text-foreground sm:text-3xl">
            {title}
          </h2>
          <p className="mt-3 text-body leading-relaxed text-muted-foreground">{subtitle}</p>
        </div>
        {showCategoryFilter && (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by category">
            {categories.map((cat) => {
              const active = cat === selected;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelected(cat)}
                  className={cn(
                    "h-8 rounded-control border px-3 text-caption font-medium transition-colors duration-fast",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  )}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((item) => (
          <a
            key={item.id}
            href={item.href}
            className="group flex flex-col justify-between rounded-card border border-border bg-background p-5 transition-colors duration-fast hover:border-primary/60 hover:bg-surface-subtle"
          >
            <div>
              <ProductBadge tone="neutral">{item.category}</ProductBadge>
              <h3 className="mt-3 text-body font-emphasis text-foreground">{item.title}</h3>
              <p className="mt-2 text-label leading-relaxed text-muted-foreground">{item.description}</p>
            </div>
            <div className="mt-5 inline-flex items-center gap-1.5 text-caption font-medium text-primary">
              <span>{item.ctaLabel}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform duration-fast group-hover:translate-x-0.5" />
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
