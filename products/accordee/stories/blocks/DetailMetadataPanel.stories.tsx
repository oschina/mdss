import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductDetailMetadataPanel } from "../../blocks/core-blocks";
import { ProductBadge } from "../../components/data-display";
const meta: Meta = { title: "Blocks/DetailMetadataPanel", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <div className="w-[360px]"><ProductDetailMetadataPanel title="合同属性" items={[{ key: "编号", value: "CT-1021" }, { key: "状态", value: <ProductBadge tone="success" withDot>生效中</ProductBadge> }, { key: "ARR", value: "$128,400.00" }]} /></div>
  ),
};
