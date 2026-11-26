import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductFooter } from "../../blocks/app-shell";
const meta: Meta = { title: "Blocks/Footer", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = {
  render: () => <ProductFooter />,
};
