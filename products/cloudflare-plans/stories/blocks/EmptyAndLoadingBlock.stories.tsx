import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductEmptyAndLoadingBlock } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/EmptyAndLoadingBlock", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => <div className="w-[460px]"><ProductEmptyAndLoadingBlock /></div>,
};
