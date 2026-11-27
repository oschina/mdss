import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductTimestamp } from "../../components/datetime";

const meta: Meta = {
  title: "Components/DateTime/Timestamp",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>Synthesized from measured Foundations tokens</span></div>
        <div className="flex items-center gap-4"><ProductTimestamp iso="2026-11-25T18:30:00Z" relative="5m ago" /><ProductTimestamp iso="2026-11-25 18:30" /></div>
      </div>
    );
  },
};
