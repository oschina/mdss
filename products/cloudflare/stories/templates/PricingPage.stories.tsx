import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { PricingPage } from "../../templates/pricing-page";
const meta: Meta<typeof PricingPage> = { title: "Templates/PricingPage", component: PricingPage, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof PricingPage> = {};
