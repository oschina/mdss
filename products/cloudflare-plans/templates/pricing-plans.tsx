import * as React from "react";
import { ProductAppShell } from "../blocks/app-shell";
import { ProductButton } from "../components/actions";
import { PricingHeroTabs, type PlatformCategoryId } from "../blocks/pricing-hero-tabs";
import { PricingTierGrid, DEFAULT_PRICING_TIERS_BY_CATEGORY } from "../blocks/pricing-tier-grid";
import { FeatureComparisonMatrix } from "../blocks/feature-comparison-matrix";
import { AddonsGrid } from "../blocks/addons-grid";
import { CustomerProofSection } from "../blocks/customer-proof-section";
import { PrimitivesCatalogGrid } from "../blocks/primitives-catalog-grid";
import { BuildCtaBanner } from "../blocks/build-cta-banner";

export function PricingPlansPage() {
  const [activeNav, setActiveNav] = React.useState("/plans/");
  const [category, setCategory] = React.useState<PlatformCategoryId>("network");

  const tiers = DEFAULT_PRICING_TIERS_BY_CATEGORY[category].map((tier) => ({
    ...tier,
    highlighted: false,
  }));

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
      <PricingHeroTabs activeCategory={category} onSelectCategory={setCategory} />
      <PricingTierGrid tiers={tiers} />
      <FeatureComparisonMatrix />
      <AddonsGrid />
      <CustomerProofSection />
      <PrimitivesCatalogGrid />
      <BuildCtaBanner />
    </ProductAppShell>
  );
}

export default PricingPlansPage;
