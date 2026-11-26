import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { Plus, Download } from "lucide-react";
import { ProductButton } from "../../components/actions";

const meta: Meta = {
  title: "Components/Actions/Button",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">Matched: /plans/, /, /products</span></div>
        <div className="space-y-3"><div className="flex flex-wrap gap-2"><ProductButton variant="primary"><Plus className="h-3.5 w-3.5" />Primary</ProductButton><ProductButton variant="secondary"><Download className="h-3.5 w-3.5" />Secondary</ProductButton><ProductButton variant="ghost">Ghost</ProductButton><ProductButton variant="destructive">Delete</ProductButton></div><div className="flex flex-wrap gap-2"><ProductButton variant="primary" disabled>Disabled Primary</ProductButton><ProductButton variant="secondary" disabled>Disabled Secondary</ProductButton><ProductButton variant="primary" loading>Saving...</ProductButton></div></div>
      </div>
    );
  },
};
