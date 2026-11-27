import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ClosingCta } from "../../blocks/marketing-blocks";
const meta: Meta<typeof ClosingCta> = { title: "Blocks/ClosingCta", component: ClosingCta, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof ClosingCta> = { render: () => <ClosingCta title="Build without boundaries" description="Start building for free — no credit card required." /> };
