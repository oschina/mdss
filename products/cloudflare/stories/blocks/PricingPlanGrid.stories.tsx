import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { PricingPlanGrid } from "../../blocks/marketing-blocks";
const meta: Meta<typeof PricingPlanGrid> = { title: "Blocks/PricingPlanGrid", component: PricingPlanGrid, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof PricingPlanGrid> = { render: () => <PricingPlanGrid plans={[{name:"Free",description:"For personal projects.",price:"$0",billing:"/month",action:"Get started"},{name:"Pro",description:"For professional websites.",price:"$20",billing:"Monthly",action:"Get started"}]} /> };
