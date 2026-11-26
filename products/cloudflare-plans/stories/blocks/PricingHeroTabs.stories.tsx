import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { PricingHeroTabs, type PlatformCategoryId } from "../../blocks/pricing-hero-tabs";

const meta: Meta = {
  title: "Blocks/PricingHeroTabs",
  parameters: { layout: "fullscreen" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [category, setCategory] = React.useState<PlatformCategoryId>("network");
    return <PricingHeroTabs activeCategory={category} onSelectCategory={setCategory} />;
  },
};
