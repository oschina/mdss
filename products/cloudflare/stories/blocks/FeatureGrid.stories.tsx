import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { FeatureGrid } from "../../blocks/marketing-blocks";
const meta: Meta<typeof FeatureGrid> = { title: "Blocks/FeatureGrid", component: FeatureGrid, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof FeatureGrid> = { render: () => <FeatureGrid title="Cloudflare Products" items={[{title:"Workers",description:"Global serverless functions"},{title:"Durable Objects",description:"Stateful compute"}]} /> };
