import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductTable } from "../../components/data-display";

const meta: Meta = {
  title: "Components/DataDisplay/Table",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">Matched: /plans/, /startups</span></div>
        <ProductTable headers={[{ label: "ID" }, { label: "Account" }, { label: "Amount", align: "right" }]} rows={[["REC-1021", "Northstar Logistics", "$128,400.00"], ["REC-1029", "Vanguard Robotics", "$96,000.00"]]} />
      </div>
    );
  },
};
