import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { PricingTierGrid, DEFAULT_PRICING_TIERS_BY_CATEGORY } from "../../blocks/pricing-tier-grid";

const meta: Meta = {
  title: "Blocks/PricingTierGrid",
  parameters: { layout: "fullscreen" },
};
export default meta;

export const NetworkPlans: StoryObj = {
  render: () => (
    <div className="py-8">
      <PricingTierGrid tiers={DEFAULT_PRICING_TIERS_BY_CATEGORY.network} />
    </div>
  ),
};

export const ComputePlans: StoryObj = {
  render: () => (
    <div className="py-8">
      <PricingTierGrid tiers={DEFAULT_PRICING_TIERS_BY_CATEGORY.compute} />
    </div>
  ),
};
