import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const DEFAULT_SASE_FAQS: FaqItem[] = [
  {
    id: "what-is-cf-one",
    question: "What is Cloudflare One?",
    answer: "Cloudflare One is a unified SASE platform that combines Zero Trust security services with global network-as-a-service connectivity across more than 330 cities.",
  },
  {
    id: "billing-model",
    question: "How does usage-based and annual pricing work?",
    answer: "Core network and developer services offer transparent free tiers and predictable monthly or annual plans, with Enterprise contracts available for custom SLAs and dedicated support.",
  },
  {
    id: "vpn-migration",
    question: "Can we migrate away from legacy VPNs incrementally?",
    answer: "Yes. Teams typically onboard critical internal web applications and SSH/RDP endpoints first using Cloudflare Tunnel and Access, then expand to full Gateway and Magic WAN coverage.",
  },
  {
    id: "sla-support",
    question: "What uptime commitments and support options are included?",
    answer: "Business plans include a 100% uptime SLA and 24/7 chat support, while Contract / Enterprise plans provide custom SLAs, 24/7 emergency phone support, and named solutions engineers.",
  },
];

export interface FaqAccordionSectionProps {
  title?: string;
  subtitle?: string;
  items?: FaqItem[];
  className?: string;
}

export function FaqAccordionSection({
  title = "Cloudflare SASE & Platform FAQs",
  subtitle = "Common questions about architecture, pricing, and enterprise deployment.",
  items = DEFAULT_SASE_FAQS,
  className,
}: FaqAccordionSectionProps) {
  const [openId, setOpenId] = React.useState<string | null>(items[0]?.id || null);

  return (
    <section aria-labelledby="faq-heading" className={cn("mx-auto w-full max-w-4xl px-4 py-12 sm:px-6", className)}>
      <div className="text-center">
        <h2 id="faq-heading" className="text-2xl font-emphasis tracking-tight text-foreground sm:text-3xl">
          {title}
        </h2>
        <p className="mt-2 text-body text-muted-foreground">{subtitle}</p>
      </div>
      <div className="mt-8 divide-y divide-border overflow-hidden rounded-card border border-border bg-background">
        {items.map((item) => {
          const open = openId === item.id;
          return (
            <div key={item.id}>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenId(open ? null : item.id)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-body font-emphasis text-foreground transition-colors hover:bg-surface-subtle"
              >
                <span>{item.question}</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-fast",
                    open && "rotate-180"
                  )}
                />
              </button>
              {open && (
                <div className="border-t border-border/60 bg-surface-subtle/40 px-5 py-4 text-label leading-relaxed text-muted-foreground">
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
