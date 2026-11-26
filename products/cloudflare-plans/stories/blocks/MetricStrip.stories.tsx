import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductMetricStrip } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/MetricStrip", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <ProductMetricStrip items={[{ label: "Active Volume", value: "$193,200.00", delta: "+14.2%" }, { label: "Pending Review", value: "$64,800.00", delta: "1 item" }, { label: "In Progress", value: "$96,000.00" }, { label: "Retention", value: "112.5%", delta: "+3.1%" }]} />
  ),
};
