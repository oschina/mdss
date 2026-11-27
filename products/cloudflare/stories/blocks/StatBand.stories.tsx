import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { StatBand } from "../../blocks/marketing-blocks";
const meta: Meta<typeof StatBand> = { title: "Blocks/StatBand", component: StatBand, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof StatBand> = { render: () => <StatBand title="Cloudflare powers 45% of the Fortune 500" stat="45%" caption="of the Fortune 500" /> };
