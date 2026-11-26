import * as React from "react";
import { ProductAppShell } from "../blocks/app-shell";
import { ProductButton } from "../components/actions";
import { SolutionsResourceGrid } from "../blocks/solutions-resource-grid";
import { FaqAccordionSection } from "../blocks/faq-accordion-section";
import { CustomerProofSection } from "../blocks/customer-proof-section";
import { BuildCtaBanner } from "../blocks/build-cta-banner";

export function SolutionsSasePage() {
  const [activeNav, setActiveNav] = React.useState("/solutions/");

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
      <section className="mx-auto w-full max-w-5xl px-4 pb-8 pt-14 text-center sm:px-6">
        <p className="font-mono text-caption uppercase tracking-wider text-primary">
          Cloudflare One · SASE & Zero Trust
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          The agile SASE platform
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-body leading-relaxed text-muted-foreground">
          Complexity is the enemy of security. Converge Zero Trust access, secure web gateway, and global WAN connectivity on one programmable network.
        </p>
      </section>
      <SolutionsResourceGrid title="SASE & security solutions" />
      <FaqAccordionSection />
      <CustomerProofSection />
      <BuildCtaBanner
        title="Ready to modernize your security architecture?"
        primaryCtaLabel="Talk to an expert"
        secondaryCtaLabel="Try Cloudflare One"
      />
    </ProductAppShell>
  );
}

export default SolutionsSasePage;
