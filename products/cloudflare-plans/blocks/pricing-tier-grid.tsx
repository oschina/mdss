import * as React from "react";
import { cn } from "../../../workbench/src/lib/utils";
import { ProductButton } from "../components/actions";
import type { PlatformCategoryId } from "./pricing-hero-tabs";

export interface PricingTierItem {
  id: string;
  name: string;
  description: string;
  price: string;
  billingNote: string;
  ctaLabel: string;
  highlighted?: boolean;
}

export const DEFAULT_PRICING_TIERS_BY_CATEGORY: Record<PlatformCategoryId, PricingTierItem[]> = {
  network: [
    {
      id: "free",
      name: "Free",
      description: "For personal or hobby projects that aren't business-critical.",
      price: "$0",
      billingNote: "/month",
      ctaLabel: "Get started",
    },
    {
      id: "pro",
      name: "Pro",
      description: "For professional websites that aren't business-critical.",
      price: "$20",
      billingNote: "/mo billed annually, or $25/mo billed monthly",
      ctaLabel: "Get started",
    },
    {
      id: "business",
      name: "Business",
      description: "For small businesses operating online.",
      price: "$200",
      billingNote: "/mo billed annually, or $250/mo billed monthly",
      ctaLabel: "Get started",
    },
    {
      id: "contract",
      name: "Contract",
      description: "For mission-critical applications that are core to your business.",
      price: "Custom",
      billingNote: "Billed annually",
      ctaLabel: "See plans",
      highlighted: true,
    },
  ],
  sase: [
    {
      id: "zt-free",
      name: "Zero Trust Free",
      description: "Secure up to 50 users with core Access and Gateway controls.",
      price: "$0",
      billingNote: "Up to 50 users",
      ctaLabel: "Get started",
    },
    {
      id: "zt-standard",
      name: "Zero Trust Standard",
      description: "Full SASE protection with DNS filtering, DLP, and CASB.",
      price: "$7",
      billingNote: "/user/month billed annually",
      ctaLabel: "Get started",
    },
    {
      id: "zt-contract",
      name: "Cloudflare One Enterprise",
      description: "Global network security, Magic WAN, and dedicated SLAs.",
      price: "Custom",
      billingNote: "Billed annually",
      ctaLabel: "Contact sales",
      highlighted: true,
    },
  ],
  compute: [
    {
      id: "workers-free",
      name: "Workers Free",
      description: "Deploy serverless functions across the global network.",
      price: "$0",
      billingNote: "100,000 requests/day included",
      ctaLabel: "Start building",
    },
    {
      id: "workers-paid",
      name: "Workers Paid",
      description: "Scale Workers, Durable Objects, R2, and D1 with usage billing.",
      price: "$5",
      billingNote: "/month minimum + usage",
      ctaLabel: "Get started",
    },
    {
      id: "workers-enterprise",
      name: "Enterprise Compute",
      description: "Custom limits, dedicated support, and enterprise compliance.",
      price: "Custom",
      billingNote: "Billed annually",
      ctaLabel: "Contact sales",
      highlighted: true,
    },
  ],
};

export interface PricingTierGridProps {
  tiers: PricingTierItem[];
  onSelectTier?: (tierId: string) => void;
  className?: string;
}

export function PricingTierGrid({ tiers, onSelectTier, className }: PricingTierGridProps) {
  const gridColsClass = tiers.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4";
  return (
    <section aria-label="Pricing tiers" className={cn("mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6", className)}>
      <div className="rounded-card border border-border bg-surface-subtle/40 p-3 sm:p-4">
        <div className={cn("grid grid-cols-1 gap-3 sm:grid-cols-2", gridColsClass)}>
          {tiers.map((tier) => (
            <article
              key={tier.id}
              className="group flex flex-col justify-between rounded-card border border-border bg-background p-5 transition-colors duration-fast hover:border-primary/60"
            >
              <div>
                <h2 className="text-title font-emphasis text-foreground">{tier.name}</h2>
                <p className="mt-2 min-h-[42px] text-label leading-relaxed text-muted-foreground">
                  {tier.description}
                </p>
                <div className="mt-5">
                  <div className="font-mono text-heading font-emphasis tabular-nums text-foreground">
                    {tier.price}
                  </div>
                  <p className="mt-1 min-h-[36px] text-caption leading-snug text-muted-foreground">
                    {tier.billingNote}
                  </p>
                </div>
              </div>
              <div className="mt-6">
                <ProductButton
                  variant={tier.highlighted ? "primary" : "secondary"}
                  onClick={() => onSelectTier && onSelectTier(tier.id)}
                  className="w-full"
                >
                  {tier.ctaLabel}
                </ProductButton>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
