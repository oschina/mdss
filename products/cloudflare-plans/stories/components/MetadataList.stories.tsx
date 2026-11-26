import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductMetadataList } from "../../components/data-display";

const meta: Meta = {
  title: "Components/DataDisplay/MetadataList",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">Matched: /domains</span></div>
        <ProductMetadataList items={[{ key: "Record ID", value: "REC-1021" }, { key: "Cycle", value: "Annual" }, { key: "Amount", value: "$128,400.00" }]} />
      </div>
    );
  },
};
