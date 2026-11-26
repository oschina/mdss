import * as React from "react";
import { ProductAppShell } from "../blocks/app-shell";
import { ProductButton } from "../components/actions";
import { RegionEarthPillars } from "../blocks/region-earth-pillars";
import { CustomerProofSection } from "../blocks/customer-proof-section";
import { PrimitivesCatalogGrid } from "../blocks/primitives-catalog-grid";
import { BuildCtaBanner } from "../blocks/build-cta-banner";

export function HomeOverviewPage() {
  const [activeNav, setActiveNav] = React.useState("/");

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
      <section className="mx-auto w-full max-w-5xl px-4 pb-10 pt-16 text-center sm:px-6">
        <p className="font-mono text-caption uppercase tracking-wider text-primary">
          Cloudflare · Build for the agent era
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Everything we learned from powering 20% of the Internet — yours by default
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-body leading-relaxed text-muted-foreground">
          Connect, protect, and build everywhere on a unified global cloud engineered for security, performance, and AI-native workloads.
        </p>
      </section>
      <RegionEarthPillars />
      <CustomerProofSection title="Cloudflare powers 45% of the Fortune 500" />
      <PrimitivesCatalogGrid />
      <BuildCtaBanner />
    </ProductAppShell>
  );
}

export default HomeOverviewPage;
