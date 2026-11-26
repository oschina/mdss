import * as React from "react";
import { Globe2, Layers, ShieldCheck } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";

export interface PillarItem {
  id: string;
  title: string;
  description: string;
  icon: "globe" | "layers" | "shield";
}

export const DEFAULT_REGION_PILLARS: PillarItem[] = [
  {
    id: "everywhere",
    title: "Run everywhere",
    description: "Deploy once and execute close to every user without managing regional clusters or failover rules.",
    icon: "globe",
  },
  {
    id: "anywhere",
    title: "Run anywhere",
    description: "Combine serverless functions, containers, and stateful objects in one unified developer workflow.",
    icon: "layers",
  },
  {
    id: "scale",
    title: "Run at massive scale",
    description: "Absorb traffic spikes and DDoS attacks automatically on the same network powering 20% of the web.",
    icon: "shield",
  },
];

function PillarIcon({ icon, className }: { icon: PillarItem["icon"]; className?: string }) {
  if (icon === "layers") return <Layers className={className} />;
  if (icon === "shield") return <ShieldCheck className={className} />;
  return <Globe2 className={className} />;
}

export interface RegionEarthPillarsProps {
  eyebrow?: string;
  title?: string;
  description?: string;
  pillars?: PillarItem[];
  className?: string;
}

export function RegionEarthPillars({
  eyebrow = "Global Network",
  title = "Region: Earth",
  description = "One programmable network for users, applications, and AI workloads — secure by default.",
  pillars = DEFAULT_REGION_PILLARS,
  className,
}: RegionEarthPillarsProps) {
  return (
    <section aria-labelledby="region-earth-heading" className={cn("mx-auto w-full max-w-6xl px-4 py-12 sm:px-6", className)}>
      <div className="max-w-2xl">
        <p className="font-mono text-caption uppercase tracking-wider text-primary">{eyebrow}</p>
        <h2 id="region-earth-heading" className="mt-2 text-2xl font-emphasis tracking-tight text-foreground sm:text-3xl">
          {title}
        </h2>
        <p className="mt-3 text-body leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        {pillars.map((pillar) => (
          <div key={pillar.id} className="rounded-card border border-border bg-background p-6">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-card border border-border bg-surface-subtle text-primary">
              <PillarIcon icon={pillar.icon} className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-title font-emphasis text-foreground">{pillar.title}</h3>
            <p className="mt-2 text-label leading-relaxed text-muted-foreground">{pillar.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
