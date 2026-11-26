import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductProgress, ProductSpinner } from "../../components/feedback";

const meta: Meta = {
  title: "Components/Feedback/ProgressAndSpinner",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: (global-css)</span></div>
        <div className="space-y-4"><ProductProgress value={68} label="Q4 预算执行率" /><ProductSpinner label="正在同步账单流水..." /></div>
      </div>
    );
  },
};
