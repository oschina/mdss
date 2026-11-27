import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { MarketingHero } from "../../blocks/marketing-blocks";
const meta: Meta<typeof MarketingHero> = { title: "Blocks/MarketingHero", component: MarketingHero, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof MarketingHero> = { render: () => <MarketingHero title="Scale predictably" description="Pay only for what you use." tabs={["Network & CDN", "SASE / Zero Trust"]} /> };
