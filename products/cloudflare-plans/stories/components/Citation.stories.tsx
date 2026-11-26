import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductCitation } from "../../components/ai-chat";

const meta: Meta = {
  title: "Components/AiChat/Citation",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>Synthesized from measured Foundations tokens</span></div>
        <div className="flex flex-wrap gap-1.5"><ProductCitation index={1} source="Overview-2026.pdf" /><ProductCitation index={2} source="Q4-Metrics.xlsx" /></div>
      </div>
    );
  },
};
