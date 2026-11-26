import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductCollapsible } from "../../components/navigation";

const meta: Meta = {
  title: "Components/Navigation/Collapsible",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: /, /packs, /topic</span></div>
        <div className="space-y-2"><ProductCollapsible title="Company"><div className="rounded-control px-2 py-1 hover:bg-surface-panel">Leads</div><div className="rounded-control px-2 py-1 hover:bg-surface-panel">Customers</div><div className="rounded-control px-2 py-1 hover:bg-surface-panel">Contracts</div></ProductCollapsible><ProductCollapsible title="Locked (Disabled)" disabled><div className="px-2 py-1 text-caption">不可展开</div></ProductCollapsible></div>
      </div>
    );
  },
};
