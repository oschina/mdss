import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductKbd } from "../../components/data-display";

const meta: Meta = {
  title: "Components/DataDisplay/Kbd",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>Synthesized from measured Foundations tokens</span></div>
        <div className="flex items-center gap-1.5">Global Search:<ProductKbd>⌘</ProductKbd><ProductKbd>K</ProductKbd> · Switch View:<ProductKbd>⌘</ProductKbd><ProductKbd>Y</ProductKbd></div>
      </div>
    );
  },
};
