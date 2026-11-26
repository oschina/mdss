import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductSelect } from "../../components/forms";

const meta: Meta = {
  title: "Components/Forms/Select",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [v, setV] = React.useState("annual");
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">Matched: /, /products, /sase</span></div>
        <div className="space-y-2"><ProductSelect value={v} onChange={setV} options={[{ value: "annual", label: "Annual" }, { value: "quarterly", label: "Quarterly" }]} /><ProductSelect value="annual" onChange={() => {}} disabled options={[{ value: "annual", label: "Locked cycle (Disabled)" }]} /></div>
      </div>
    );
  },
};
