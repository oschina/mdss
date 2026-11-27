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
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>Synthesized from measured Foundations tokens</span></div>
        <div className="space-y-2"><ProductBanner tone="info" title="Automated sync enabled" description="Records synchronize daily at 02:00 UTC." /><ProductBanner tone="warning" title="1 item requires review within 30 days" /></div>
      </div>
    );
  },
};
