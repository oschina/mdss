import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductSegmentedControl } from "../../components/navigation";

const meta: Meta = {
  title: "Components/Navigation/SegmentedControl",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [v, setV] = React.useState("list");
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: /, /settings/general</span></div>
        <ProductSegmentedControl value={v} onChange={setV} options={[{ id: "list", label: "列表" }, { id: "board", label: "看板" }, { id: "calendar", label: "日历" }]} />
      </div>
    );
  },
};
