import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductTabs } from "../../components/navigation";

const meta: Meta = {
  title: "Components/Navigation/Tabs",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [v, setV] = React.useState("overview");
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">Matched: /plans/, /, /products</span></div>
        <ProductTabs value={v} onChange={setV} tabs={[{ id: "overview", label: "Overview" }, { id: "billing", label: "Usage", count: 3 }, { id: "audit", label: "Audit", disabled: true }]} />
      </div>
    );
  },
};
