import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductDateInput } from "../../components/datetime";

const meta: Meta = {
  title: "Components/DateTime/DateInput",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [d, setD] = React.useState("2026-11-25");
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>Synthesized from measured Foundations tokens</span></div>
        <div className="space-y-2"><ProductDateInput value={d} onChange={setD} /><ProductDateInput value="2026-12-31" onChange={() => {}} disabled /></div>
      </div>
    );
  },
};
