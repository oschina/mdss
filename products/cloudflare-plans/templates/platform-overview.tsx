import * as React from "react";
import { ProductAppShell } from "../blocks/app-shell";
import { ProductButton } from "../components/actions";
import { PrimitivesCatalogGrid } from "../blocks/primitives-catalog-grid";
import { BuildCtaBanner } from "../blocks/build-cta-banner";

export function PlatformOverviewPage() {
  const [activeNav, setActiveNav] = React.useState("/products/");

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
      <section className="mx-auto w-full max-w-6xl px-4 pb-8 pt-14 sm:px-6">
        <div className="max-w-3xl">
          <p className="font-mono text-caption uppercase tracking-wider text-primary">
            Cloudflare Developer Platform
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Build for the agent era on a global cloud
          </h1>
          <p className="mt-4 text-body leading-relaxed text-muted-foreground">
            Run serverless functions, containers, stateful objects, and zero-egress storage across a unified global network built for security and speed.
          </p>
        </div>
      </section>
      <PrimitivesCatalogGrid />
      <BuildCtaBanner />
    </ProductAppShell>
  );
}

export default PlatformOverviewPage;
