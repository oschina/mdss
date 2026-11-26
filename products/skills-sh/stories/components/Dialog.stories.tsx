import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductButton } from "../../components/actions";
import { ProductDialog } from "../../components/feedback";

const meta: Meta = {
  title: "Components/Feedback/Dialog",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [open, setOpen] = React.useState(false);
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: /, /packs, /topic</span></div>
        <div><ProductButton variant="secondary" onClick={() => setOpen(true)}>打开 Dialog</ProductButton><ProductDialog open={open} title="确认归档" description="归档后仍可检索历史记录。" onClose={() => setOpen(false)} footer={<><ProductButton variant="secondary" onClick={() => setOpen(false)}>取消</ProductButton><ProductButton variant="primary" onClick={() => setOpen(false)}>确认</ProductButton></>}>确认归档记录 CT-1021？</ProductDialog></div>
      </div>
    );
  },
};
