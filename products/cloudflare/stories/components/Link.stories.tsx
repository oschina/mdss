import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductLink } from "../../components/navigation";

const meta: Meta = {
  title: "Components/Navigation/Link",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">Matched: /plans/, /, /products</span></div>
        <div className="flex items-center gap-4"><ProductLink href="#doc">View documentation</ProductLink><ProductLink href="https://example.com" external>External guide</ProductLink></div>
      </div>
    );
  },
};
