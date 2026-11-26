import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { Search, Settings, Plus } from "lucide-react";
import { ProductIconButton } from "../../components/actions";

const meta: Meta = {
  title: "Components/Actions/IconButton",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">Matched: /plans/, /, /products</span></div>
        <div className="flex items-center gap-2"><ProductIconButton label="Search" variant="secondary"><Search className="h-3.5 w-3.5" /></ProductIconButton><ProductIconButton label="Create" variant="secondary"><Plus className="h-3.5 w-3.5" /></ProductIconButton><ProductIconButton label="Settings"><Settings className="h-3.5 w-3.5" /></ProductIconButton><ProductIconButton label="Disabled" variant="secondary" disabled><Settings className="h-3.5 w-3.5" /></ProductIconButton></div>
      </div>
    );
  },
};
