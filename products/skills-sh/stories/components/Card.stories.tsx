import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductCard } from "../../components/data-display";

const meta: Meta = {
  title: "Components/DataDisplay/Card",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>按目标站 Foundations 令牌自动补齐</span></div>
        <ProductCard title="订阅概览" description="Enterprise AI Suite · 250 Seats"><div className="font-mono text-heading tabular-nums">$128,400.00</div></ProductCard>
      </div>
    );
  },
};
