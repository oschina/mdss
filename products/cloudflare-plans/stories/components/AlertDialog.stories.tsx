import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductButton } from "../../components/actions";
import { ProductAlertDialog } from "../../components/feedback";

const meta: Meta = {
  title: "Components/Feedback/AlertDialog",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [open, setOpen] = React.useState(false);
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>Synthesized from measured Foundations tokens</span></div>
        <div><ProductButton variant="destructive" onClick={() => setOpen(true)}>Delete Record</ProductButton><ProductAlertDialog open={open} title="Confirm Permanent Deletion" description="This action cannot be undone." onCancel={() => setOpen(false)} onConfirm={() => setOpen(false)} /></div>
      </div>
    );
  },
};
