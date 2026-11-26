import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductStatusDot } from "../../components/data-display";

const meta: Meta = {
  title: "Components/DataDisplay/StatusDot",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: /official, /agent/claude-code, /agent/cursor</span></div>
        <div className="flex flex-wrap gap-4"><ProductStatusDot tone="success" label="在线" /><ProductStatusDot tone="warning" label="延迟" /><ProductStatusDot tone="danger" label="中断" /><ProductStatusDot tone="neutral" label="离线" /></div>
      </div>
    );
  },
};
