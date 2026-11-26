import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductButton } from "../../components/actions";
import { ProductDrawer } from "../../components/feedback";

const meta: Meta = {
  title: "Components/Feedback/Drawer",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [open, setOpen] = React.useState(false);
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: /, /packs, /topic</span></div>
        <div><ProductButton variant="secondary" onClick={() => setOpen(true)}>打开侧滑抽屉</ProductButton><ProductDrawer open={open} title="合同详情抽屉" onClose={() => setOpen(false)}>右侧滑出详情面板，支持独立滚动。</ProductDrawer></div>
      </div>
    );
  },
};
