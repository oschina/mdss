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
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>按目标站 Foundations 令牌自动补齐</span></div>
        <div><ProductButton variant="destructive" onClick={() => setOpen(true)}>删除记录</ProductButton><ProductAlertDialog open={open} title="永久删除确认" description="删除后不可恢复，关联账单将解除绑定。" onCancel={() => setOpen(false)} onConfirm={() => setOpen(false)} /></div>
      </div>
    );
  },
};
