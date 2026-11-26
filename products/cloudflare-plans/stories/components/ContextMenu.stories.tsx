import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductContextMenu } from "../../components/feedback";

const meta: Meta = {
  title: "Components/Feedback/ContextMenu",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>Synthesized from measured Foundations tokens</span></div>
        <ProductContextMenu items={[{ id: "open", label: "Open Details" }, { id: "copy", label: "Copy Link" }]}><div className="rounded-card border border-dashed border-border p-5 text-center text-caption text-muted-foreground">Right-click in this area to open context menu</div></ProductContextMenu>
      </div>
    );
  },
};
