import * as React from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import { ProductButton } from "../components/actions";

export interface BuildCtaBannerProps {
  title?: string;
  description?: string;
  primaryCtaLabel?: string;
  secondaryCtaLabel?: string;
  onPrimaryAction?: () => void;
  onSecondaryAction?: () => void;
  className?: string;
}

export function BuildCtaBanner({
  title = "Build without boundaries",
  description = "Join thousands of developers who've eliminated infrastructure complexity and deployed globally with Cloudflare. Start building for free — no credit card required.",
  primaryCtaLabel = "Start building for free",
  secondaryCtaLabel = "View docs",
  onPrimaryAction,
  onSecondaryAction,
  className,
}: BuildCtaBannerProps) {
  return (
    <section aria-labelledby="build-cta-heading" className={cn("mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6", className)}>
      <div className="rounded-card border border-border bg-surface-subtle px-6 py-12 text-center sm:px-12">
        <h2 id="build-cta-heading" className="text-2xl font-emphasis tracking-tight text-foreground sm:text-3xl">
          {title}
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-body leading-relaxed text-muted-foreground">
          {description}
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <ProductButton variant="primary" onClick={onPrimaryAction} className="px-5">
            <span>{primaryCtaLabel}</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </ProductButton>
          <ProductButton variant="secondary" onClick={onSecondaryAction} className="px-5">
            {secondaryCtaLabel}
          </ProductButton>
        </div>
      </div>
    </section>
  );
}
