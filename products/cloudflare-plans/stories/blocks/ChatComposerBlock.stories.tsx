import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductChatComposerBlock } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/ChatComposerBlock", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <div className="w-[540px] space-y-5">
      <div className="space-y-1.5">
        <div className="text-caption text-muted-foreground">Interactive (hover/focus to preview elevation; type to enable Send)</div>
        <ProductChatComposerBlock />
      </div>
      <div className="space-y-1.5">
        <div className="text-caption text-muted-foreground">Disabled State</div>
        <ProductChatComposerBlock disabled placeholder="This thread is archived and read-only..." />
      </div>
    </div>
  ),
};
