import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductChatMessage } from "../../components/ai-chat";

const meta: Meta = {
  title: "Components/AiChat/ChatMessage",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: /official, /audits, /hot</span></div>
        <ProductChatMessage role="assistant" author="Agent" time="刚刚" content="已比对全部 5 份 Q4 采购申请，其中 PR-2026-0418 低于历史均价 6.2%。" />
      </div>
    );
  },
};
