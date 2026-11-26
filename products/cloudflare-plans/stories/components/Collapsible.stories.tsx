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
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">Matched: /domains, /galileo, /athenian</span></div>
        <div className="space-y-2"><ProductCollapsible title="Workspace"><div className="rounded-control px-2 py-1 hover:bg-surface-panel">Overview</div><div className="rounded-control px-2 py-1 hover:bg-surface-panel">Records</div><div className="rounded-control px-2 py-1 hover:bg-surface-panel">Settings</div></ProductCollapsible><ProductCollapsible title="Locked (Disabled)" disabled><div className="px-2 py-1 text-caption">Locked</div></ProductCollapsible></div>
      </div>
    );
  },
};
