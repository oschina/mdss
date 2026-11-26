import * as React from "react";
import { ProductAppShell } from "../blocks/app-shell";
import { ProductButton } from "../components/actions";
import { SolutionsResourceGrid, type SolutionCardItem } from "../blocks/solutions-resource-grid";
import { BuildCtaBanner } from "../blocks/build-cta-banner";

const RESOURCE_ITEMS: SolutionCardItem[] = [
  {
    id: "ref-arch-sase",
    category: "Reference Architecture",
    title: "Evolving to a SASE Architecture with Cloudflare One",
    description: "Step-by-step blueprint for replacing branch appliances and legacy VPN concentrators.",
    ctaLabel: "Read architecture guide",
    href: "/resource-hub/",
  },
  {
    id: "ebook-ai",
    category: "Whitepaper",
    title: "Securing Enterprise AI Workloads at the Edge",
    description: "Practical controls for shadow AI discovery, prompt filtering, and data loss prevention.",
    ctaLabel: "Read whitepaper",
    href: "/resource-hub/",
  },
  {
    id: "case-shopify",
    category: "Case Study",
    title: "How Global Commerce Platforms Simplify Edge Infrastructure",
    description: "Consolidating DNS, WAF, and edge compute to handle peak seasonal traffic without manual scaling.",
    ctaLabel: "Read case study",
    href: "/resource-hub/",
  },
  {
    id: "report-ddos",
    category: "Threat Report",
    title: "Quarterly DDoS Threat Intelligence Report",
    description: "Observed HTTP and L3/L4 attack trends mitigated autonomously across the global network.",
    ctaLabel: "View threat report",
    href: "/resource-hub/",
  },
  {
    id: "webinar-workers",
    category: "Webinar",
    title: "Building Stateful AI Agents with Durable Objects",
    description: "Live walkthrough of multi-step agent orchestration, Sandboxes, and Browser Rendering.",
    ctaLabel: "Watch on demand",
    href: "/resource-hub/",
  },
  {
    id: "checklist-zt",
    category: "Playbook",
    title: "Zero Trust Deployment Checklist for Security Teams",
    description: "30-60-90 day rollout sequence from identity integration to full Magic WAN adoption.",
    ctaLabel: "Open checklist",
    href: "/resource-hub/",
  },
];

export function ResourcesHubPage() {
  const [activeNav, setActiveNav] = React.useState("/resource-hub/");

  return (
    <ProductAppShell
      workspaceName=""
      activeNavId={activeNav}
      onSelectNav={setActiveNav}
      headerActions={
        <div className="hidden items-center gap-2 sm:flex">
          <ProductButton variant="secondary" size="sm" className="px-4">
            Login
          </ProductButton>
          <ProductButton variant="secondary" size="sm" className="px-4">
            Contact sales
          </ProductButton>
        </div>
      }
    >
      <section className="mx-auto w-full max-w-6xl px-4 pb-4 pt-14 sm:px-6">
        <p className="font-mono text-caption uppercase tracking-wider text-primary">
          Resource Hub
        </p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Cloudflare Resources
        </h1>
        <p className="mt-3 max-w-2xl text-body leading-relaxed text-muted-foreground">
          Reference architectures, threat reports, customer stories, and technical playbooks from Cloudflare engineering and security teams.
        </p>
      </section>
      <SolutionsResourceGrid
        title="Featured technical resources"
        subtitle="Filter by content type to explore architecture guides, reports, and playbooks."
        items={RESOURCE_ITEMS}
      />
      <BuildCtaBanner />
    </ProductAppShell>
  );
}

export default ResourcesHubPage;
