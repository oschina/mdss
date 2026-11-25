import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductMetricStrip } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/MetricStrip", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <ProductMetricStrip items={[{ label: "生效中 ARR", value: "$193,200.00", delta: "+14.2%" }, { label: "待续约", value: "$64,800.00", delta: "1 份" }, { label: "审批中", value: "$96,000.00" }, { label: "NDR", value: "112.5%", delta: "+3.1%" }]} />
  ),
};
