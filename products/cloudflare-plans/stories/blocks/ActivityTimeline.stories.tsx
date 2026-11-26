import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductActivityTimeline } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/ActivityTimeline", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <div className="w-[460px]"><ProductActivityTimeline events={[{ id: "1", actor: "Operations Bot", time: "5m ago", summary: "Automatically verified and archived record REC-1021." }]} /></div>
  ),
};
