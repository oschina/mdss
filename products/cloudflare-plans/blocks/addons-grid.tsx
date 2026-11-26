import * as React from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import { ProductBadge } from "../components/data-display";

export interface AddonItem {
  id: string;
  name: string;
  description: string;
  price: string;
  tag?: string;
  href: string;
}

export const DEFAULT_ADDON_ITEMS: AddonItem[] = [
  {
    id: "argo",
    name: "Smart Shield + Argo Smart Routing",
    description: "Route traffic across the fastest, most reliable global network paths automatically.",
    price: "$5/mo + usage",
    tag: "Performance",
    href: "/application-services/products/argo-smart-routing/",
  },
  {
    id: "load-balancing",
    name: "Load Balancing",
    description: "Safeguard availability with local and global traffic steering and active health checks.",
    price: "From $5/mo",
    tag: "Reliability",
    href: "/application-services/products/load-balancing/",
  },
  {
    id: "stream",
    name: "Cloudflare Stream",
    description: "Live and on-demand video encoding, storage, and global delivery in one API.",
    price: "$1 / 1,000 mins",
    tag: "Media",
    href: "/products/cloudflare-stream/",
  },
  {
    id: "apo",
    name: "Automatic Platform Optimization (APO)",
    description: "Serve dynamic WordPress sites directly from the edge with near-instant TTFB.",
    price: "$5/mo",
    tag: "Edge Cache",
    href: "/application-services/products/automatic-platform-optimization/",
  },
  {
    id: "cache-reserve",
    name: "Cache Reserve",
    description: "Persistent upper-tier cache backed by R2 to minimize origin egress and cache misses.",
    price: "$0.015 / GB-mo",
    tag: "Storage",
    href: "/application-services/products/cache-reserve/",
  },
  {
    id: "log-explorer",
    name: "Log Explorer",
    description: "Store, search, and visualize HTTP and security logs directly inside Cloudflare.",
    price: "Usage-based",
    tag: "Observability",
    href: "/application-services/products/log-explorer/",
  },
];

export interface AddonsGridProps {
  title?: string;
  subtitle?: string;
  items?: AddonItem[];
  className?: string;
}

export function AddonsGrid({
  title = "Get more from Cloudflare",
  subtitle = "Take your performance and security even further with Cloudflare's paid add-ons.",
  items = DEFAULT_ADDON_ITEMS,
  className,
}: AddonsGridProps) {
  return (
    <section aria-labelledby="addons-heading" className={cn("mx-auto w-full max-w-6xl px-4 py-12 sm:px-6", className)}>
      <div className="max-w-2xl">
        <h2 id="addons-heading" className="text-2xl font-emphasis tracking-tight text-foreground sm:text-3xl">
          {title}
        </h2>
        <p className="mt-3 text-body leading-relaxed text-muted-foreground">{subtitle}</p>
      </div>
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <a
            key={item.id}
            href={item.href}
            className="group flex flex-col justify-between rounded-card border border-border bg-background p-5 transition-colors duration-fast hover:border-primary/60 hover:bg-surface-subtle"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                {item.tag && <ProductBadge tone="neutral">{item.tag}</ProductBadge>}
                <ArrowUpRight className="ml-auto h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-fast group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
              </div>
              <h3 className="mt-3 text-body font-emphasis text-foreground">{item.name}</h3>
              <p className="mt-2 text-label leading-relaxed text-muted-foreground">{item.description}</p>
            </div>
            <div className="mt-5 border-t border-border/70 pt-3 font-mono text-caption font-medium tabular-nums text-foreground">
              {item.price}
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
