import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductClickableCard } from "../../components/data-display";

const meta: Meta = {
  title: "Components/DataDisplay/ClickableCard",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [sel, setSel] = React.useState("a");
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: /, /packs, /topic</span></div>
        <div className="grid grid-cols-2 gap-2.5"><ProductClickableCard title="Stripe MCP" description="自动同步收款与电汇流水" selected={sel === "a"} onClick={() => setSel("a")} /><ProductClickableCard title="Slack" description="审批事件实时推送至频道" selected={sel === "b"} onClick={() => setSel("b")} /></div>
      </div>
    );
  },
};
