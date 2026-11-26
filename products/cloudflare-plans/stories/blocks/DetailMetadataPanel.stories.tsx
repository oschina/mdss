import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductDetailMetadataPanel } from "../../blocks/core-blocks";
import { ProductBadge } from "../../components/data-display";
const meta: Meta = { title: "Blocks/DetailMetadataPanel", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <div className="w-[360px]"><ProductDetailMetadataPanel title="Record Properties" items={[{ key: "Record ID", value: "REC-1021" }, { key: "Status", value: <ProductBadge tone="success" withDot>Active</ProductBadge> }, { key: "Annual Value", value: "$128,400.00" }]} /></div>
  ),
};
