import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductSkeleton, ProductEmptyState, ProductDivider } from "../../components/feedback";

const meta: Meta = {
  title: "Components/Feedback/SkeletonAndEmpty",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">Matched: /careers</span></div>
        <div className="space-y-3"><div className="space-y-1.5"><ProductSkeleton className="h-3.5 w-32" /><ProductSkeleton className="h-3.5 w-full" /></div><ProductDivider label="Empty State" /><ProductEmptyState title="No records yet" description="Empty states expose a secondary action." actionLabel="Refresh" /></div>
      </div>
    );
  },
};
