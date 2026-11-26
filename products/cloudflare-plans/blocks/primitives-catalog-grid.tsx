import * as React from "react";
import { ArrowUpRight, Box, Cpu, Database, Globe, Layers, Terminal } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";

export interface PlatformPrimitiveItem {
  id: string;
  name: string;
  tagline: string;
  href: string;
  icon: "cpu" | "box" | "layers" | "terminal" | "globe" | "database";
}

export const DEFAULT_PLATFORM_PRIMITIVES: PlatformPrimitiveItem[] = [
  {
    id: "workers",
    name: "Workers",
    tagline: "Global serverless functions",
    href: "/developer-platform/products/workers/",
    icon: "cpu",
  },
  {
    id: "durable-objects",
    name: "Durable Objects",
    tagline: "Stateful compute with transactional storage",
    href: "/developer-platform/products/durable-objects/",
    icon: "layers",
  },
  {
    id: "containers",
    name: "Containers",
    tagline: "Any language, anywhere on the global edge",
    href: "/developer-platform/products/containers/",
    icon: "box",
  },
  {
    id: "browser-rendering",
    name: "Browser Rendering",
    tagline: "Automated headless browsers at scale",
    href: "/developer-platform/products/browser-rendering/",
    icon: "globe",
  },
  {
    id: "sandboxes",
    name: "Sandboxes",
    tagline: "Isolated, secure code execution",
    href: "/developer-platform/products/sandboxes/",
    icon: "terminal",
  },
  {
    id: "r2-storage",
    name: "R2 Object Storage",
    tagline: "S3-compatible storage with zero egress fees",
    href: "/developer-platform/products/r2/",
    icon: "database",
  },
];

function PrimitiveIcon({ icon, className }: { icon: PlatformPrimitiveItem["icon"]; className?: string }) {
  if (icon === "box") return <Box className={className} />;
  if (icon === "layers") return <Layers className={className} />;
  if (icon === "terminal") return <Terminal className={className} />;
  if (icon === "globe") return <Globe className={className} />;
  if (icon === "database") return <Database className={className} />;
  return <Cpu className={className} />;
}

export interface PrimitivesCatalogGridProps {
  title?: string;
  description?: string;
  items?: PlatformPrimitiveItem[];
  className?: string;
}

export function PrimitivesCatalogGrid({
  title = "Powerful primitives, seamlessly integrated.",
  description = "Built on systems powering 20% of the Internet, our platform runs on the same battle-tested infrastructure Cloudflare uses.",
  items = DEFAULT_PLATFORM_PRIMITIVES,
  className,
}: PrimitivesCatalogGridProps) {
  return (
    <section aria-labelledby="primitives-heading" className={cn("mx-auto w-full max-w-6xl px-4 py-12 sm:px-6", className)}>
      <div className="max-w-2xl">
        <h2 id="primitives-heading" className="text-2xl font-emphasis tracking-tight text-foreground sm:text-3xl">
          {title}
        </h2>
        <p className="mt-3 text-body leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <a
            key={item.id}
            href={item.href}
            className="group flex flex-col justify-between rounded-card border border-border bg-background p-5 transition-colors duration-fast hover:border-primary/60 hover:bg-surface-subtle"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-card border border-border bg-surface-subtle text-primary">
                <PrimitiveIcon icon={item.icon} className="h-4 w-4" />
              </span>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-fast group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
            </div>
            <div className="mt-5">
              <h3 className="text-body font-emphasis text-foreground">{item.name}</h3>
              <p className="mt-1 text-label text-muted-foreground">{item.tagline}</p>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
