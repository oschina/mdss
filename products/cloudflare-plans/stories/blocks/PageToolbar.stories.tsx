import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Plus } from "lucide-react";
import { ProductPageToolbar } from "../../blocks/core-blocks";
import { ProductButton } from "../../components/actions-nav";
const meta: Meta = { title: "Blocks/PageToolbar", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <ProductPageToolbar title="Records" countLabel="5" actions={<ProductButton variant="primary"><Plus className="h-3.5 w-3.5" />New Record</ProductButton>} />
  ),
};
