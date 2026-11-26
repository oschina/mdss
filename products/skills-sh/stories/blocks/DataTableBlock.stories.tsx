import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductDataTableBlock } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/DataTableBlock", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <ProductDataTableBlock rows={[{ code: "REC-1021", route: "/contracts/CT-1021", title: "Northstar Logistics Inc.", category: "list", status: "active", amount: 128400, owner: "Elena Vance", updatedAt: "2026-11-20" }]} />
  ),
};
