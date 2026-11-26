import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductAspectRatio } from "../../components/rich-content";

const meta: Meta = {
  title: "Components/RichContent/AspectRatio",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">Matched: /, /under-attack-hotline</span></div>
        <ProductAspectRatio ratio="16 / 9"><span className="font-mono text-caption text-muted-foreground">16 : 9 Preview Container</span></ProductAspectRatio>
      </div>
    );
  },
};
