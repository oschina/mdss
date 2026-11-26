import * as React from "react";
import { Check, ChevronDown, Minus } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";

export interface FeatureComparisonRow {
  feature: string;
  values: (boolean | string)[];
}

export interface FeatureComparisonGroup {
  id: string;
  title: string;
  rows: FeatureComparisonRow[];
}

export const DEFAULT_COMPARISON_TIERS = ["Free", "Pro", "Business", "Contract"];

export const DEFAULT_COMPARISON_GROUPS: FeatureComparisonGroup[] = [
  {
    id: "core",
    title: "Core Features",
    rows: [
      { feature: "Fast, Easy-to-use DNS", values: [true, true, true, true] },
      { feature: "Unmetered DDoS Protection", values: [true, true, true, true] },
      { feature: "Global Content Delivery Network (CDN)", values: [true, true, true, true] },
      { feature: "Universal SSL Certificate", values: [true, true, true, true] },
    ],
  },
  {
    id: "security",
    title: "Application Security & WAF",
    rows: [
      { feature: "Cloudflare Managed WAF Rulesets", values: [false, true, true, true] },
      { feature: "Custom WAF Rules", values: ["5 rules", "20 rules", "100 rules", "Custom"] },
      { feature: "Bot Management & Turnstile", values: ["Basic", "Super Bot Fight", "Super Bot Fight", "Enterprise"] },
    ],
  },
  {
    id: "support",
    title: "Reliability & Support",
    rows: [
      { feature: "Uptime SLA", values: [false, false, "100% uptime", "Custom SLA"] },
      { feature: "24/7 Chat & Priority Support", values: [false, false, true, true] },
      { feature: "Dedicated Solutions Engineer", values: [false, false, false, true] },
    ],
  },
];

export interface FeatureComparisonMatrixProps {
  tiers?: string[];
  groups?: FeatureComparisonGroup[];
  className?: string;
}

export function FeatureComparisonMatrix({
  tiers = DEFAULT_COMPARISON_TIERS,
  groups = DEFAULT_COMPARISON_GROUPS,
  className,
}: FeatureComparisonMatrixProps) {
  const [openIds, setOpenIds] = React.useState<string[]>(() => groups.slice(0, 1).map((g) => g.id));
  const allExpanded = openIds.length === groups.length;

  const toggleAll = () => {
    setOpenIds(allExpanded ? [] : groups.map((g) => g.id));
  };

  const toggleGroup = (id: string) => {
    setOpenIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <section aria-label="Compare all features" className={cn("mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6", className)}>
      <div className="overflow-hidden rounded-card border border-border bg-background">
        <div className="flex items-center justify-between border-b border-border bg-surface-subtle px-5 py-3.5">
          <h2 className="text-body font-emphasis text-foreground">Compare all features</h2>
          <button
            type="button"
            onClick={toggleAll}
            className="text-caption font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            {allExpanded ? "Collapse all" : "Expand all"}
          </button>
        </div>

        <div className="hidden grid-cols-[minmax(220px,2fr)_repeat(4,minmax(0,1fr))] border-b border-border bg-background px-5 py-3 text-caption font-medium text-muted-foreground md:grid">
          <span>Capability</span>
          {tiers.map((tier) => (
            <span key={tier} className="text-center text-foreground">
              {tier}
            </span>
          ))}
        </div>

        <div className="divide-y divide-border">
          {groups.map((group) => {
            const open = openIds.includes(group.id);
            return (
              <div key={group.id}>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => toggleGroup(group.id)}
                  className="flex w-full items-center justify-between bg-surface-subtle/50 px-5 py-3.5 text-left text-label font-emphasis text-foreground transition-colors hover:bg-surface-panel"
                >
                  <span>{group.title}</span>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-fast",
                      open && "rotate-180"
                    )}
                  />
                </button>
                {open && (
                  <div className="divide-y divide-border/70">
                    {group.rows.map((row) => (
                      <div
                        key={row.feature}
                        className="grid grid-cols-1 items-center gap-2 px-5 py-3.5 md:grid-cols-[minmax(220px,2fr)_repeat(4,minmax(0,1fr))]"
                      >
                        <span className="text-label text-foreground">{row.feature}</span>
                        {row.values.map((val, idx) => (
                          <div
                            key={`${row.feature}-${tiers[idx] || idx}`}
                            className="flex items-center justify-between text-caption md:justify-center"
                          >
                            <span className="text-muted-foreground md:hidden">{tiers[idx]}</span>
                            {val === true ? (
                              <Check className="h-4 w-4 text-primary" aria-label="Included" />
                            ) : val === false ? (
                              <Minus className="h-4 w-4 text-muted-foreground/50" aria-label="Not included" />
                            ) : (
                              <span className="font-mono text-caption text-foreground">{val}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
