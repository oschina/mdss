import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductBanner } from "../../components/feedback";

const meta: Meta = {
  title: "Components/Feedback/Banner",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: (global-css)</span></div>
        <div className="space-y-2"><ProductBanner tone="info" title="自动对账已开启" description="每日 02:00 自动同步银行电汇回单。" /><ProductBanner tone="warning" title="1 份合同将在 30 天内到期" /></div>
      </div>
    );
  },
};
