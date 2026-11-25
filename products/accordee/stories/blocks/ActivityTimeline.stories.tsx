import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductActivityTimeline } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/ActivityTimeline", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <div className="w-[460px]"><ProductActivityTimeline events={[{ id: "1", actor: "Billing Agent", time: "5 分钟前", summary: "已自动核销电汇回单 INV-8812。" }]} /></div>
  ),
};
