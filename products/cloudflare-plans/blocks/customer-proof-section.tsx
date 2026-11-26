import * as React from "react";
import { Quote } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";

export interface ProofStat {
  value: string;
  label: string;
}

export interface CustomerProofSectionProps {
  title?: string;
  subtitle?: string;
  quote?: string;
  author?: string;
  role?: string;
  stats?: ProofStat[];
  className?: string;
}

export const DEFAULT_PROOF_STATS: ProofStat[] = [
  { value: "1 in 5", label: "Web properties powered globally" },
  { value: "45%", label: "Of the Fortune 500 protected" },
  { value: "330+", label: "Cities connected on the edge network" },
];

export function CustomerProofSection({
  title = "Cloudflare powers 1 in 5 sites on the Internet",
  subtitle = "Trusted by the teams you trust.",
  quote = "For Shopify, the real challenge is not about how many different pieces of complex technology we can use, but the opposite — simplifying infrastructure while scaling globally.",
  author = "Duncan Davidson",
  role = "VP of Developer Productivity, Shopify",
  stats = DEFAULT_PROOF_STATS,
  className,
}: CustomerProofSectionProps) {
  return (
    <section aria-labelledby="proof-heading" className={cn("mx-auto w-full max-w-6xl px-4 py-12 sm:px-6", className)}>
      <div className="grid grid-cols-1 gap-6 rounded-card border border-border bg-surface-subtle p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-5">
          <p className="font-mono text-caption uppercase tracking-wider text-primary">{subtitle}</p>
          <h2 id="proof-heading" className="mt-2 text-2xl font-emphasis tracking-tight text-foreground sm:text-3xl">
            {title}
          </h2>
          <div className="mt-6 grid grid-cols-3 gap-4 border-t border-border pt-5">
            {stats.map((st) => (
              <div key={st.label}>
                <div className="font-mono text-title font-emphasis tabular-nums text-foreground">{st.value}</div>
                <div className="mt-1 text-caption leading-snug text-muted-foreground">{st.label}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-card border border-border bg-background p-6 lg:col-span-7">
          <Quote className="h-5 w-5 text-primary" aria-hidden="true" />
          <blockquote className="mt-3 text-body leading-relaxed text-foreground">
            “{quote}”
          </blockquote>
          <div className="mt-5 border-t border-border/70 pt-3">
            <div className="text-label font-emphasis text-foreground">{author}</div>
            <div className="text-caption text-muted-foreground">{role}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
