import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { BuildCtaBanner } from "../../blocks/build-cta-banner";

const meta: Meta = {
  title: "Blocks/BuildCtaBanner",
  parameters: { layout: "fullscreen" },
};
export default meta;

export const Default: StoryObj = {
  render: () => <BuildCtaBanner />,
};
