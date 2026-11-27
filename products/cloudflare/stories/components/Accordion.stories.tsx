import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductAccordion } from "../../components/navigation";

const meta: Meta = {
  title: "Components/Navigation/Accordion",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">Matched: /galileo, /athenian, /impact</span></div>
        <ProductAccordion items={[{ id: "1", title: "How do automated alerts work?", content: "Enable automated notifications in workspace settings." }, { id: "2", title: "Which currencies are supported?", content: "USD, EUR, and multi-region billing are supported." }]} />
      </div>
    );
  },
};
