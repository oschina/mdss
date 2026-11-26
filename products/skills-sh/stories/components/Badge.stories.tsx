import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";


const meta: Meta = {
  title: "Components/DataDisplay/Badge",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: /packs, /official, /audits</span></div>
        <div className="flex flex-wrap gap-1.5"><ProductBadge tone="success" withDot>生效中</ProductBadge><ProductBadge tone="warning" withDot>待审批</ProductBadge><ProductBadge tone="info" withDot>复核中</ProductBadge><ProductBadge tone="neutral">草稿</ProductBadge><ProductBadge tone="danger" withDot>已驳回</ProductBadge></div>
      </div>
    );
  },
};
