import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductDateRangeInput } from "../../components/datetime";

const meta: Meta = {
  title: "Components/DateTime/DateRangeInput",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [s, setS] = React.useState("2026-11-01"); const [e, setE] = React.useState("2026-11-30");
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>Synthesized from measured Foundations tokens</span></div>
        <ProductDateRangeInput start={s} end={e} onStartChange={setS} onEndChange={setE} />
      </div>
    );
  },
};
