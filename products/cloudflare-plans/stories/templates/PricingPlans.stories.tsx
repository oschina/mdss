import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { PricingPlansPage } from "../../templates/pricing-plans";

const meta: Meta<typeof PricingPlansPage> = {
  title: "Templates/PricingPlans",
  component: PricingPlansPage,
  parameters: { layout: "fullscreen" },
};
export default meta;

export const Default: StoryObj<typeof PricingPlansPage> = {};
