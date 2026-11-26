import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { PrimitivesCatalogGrid } from "../../blocks/primitives-catalog-grid";

const meta: Meta = {
  title: "Blocks/PrimitivesCatalogGrid",
  parameters: { layout: "fullscreen" },
};
export default meta;

export const Default: StoryObj = {
  render: () => <PrimitivesCatalogGrid />,
};
