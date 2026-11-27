import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Testimonial } from "../../blocks/marketing-blocks";
const meta: Meta<typeof Testimonial> = { title: "Blocks/Testimonial", component: Testimonial, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof Testimonial> = { render: () => <Testimonial quote="For Shopify, the real challenge is not about how many different pieces of complex technology we can use…" attribution="Duncan Davidson" role="VP of Developer Productivity, Shopify" /> };
