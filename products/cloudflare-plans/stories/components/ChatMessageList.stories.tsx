import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductChatMessageList } from "../../components/ai-chat";

const meta: Meta = {
  title: "Components/AiChat/ChatMessageList",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>Synthesized from measured Foundations tokens</span></div>
        <ProductChatMessageList messages={[{ id: "1", role: "user", author: "Jane", content: "Summarize pending workspace items", time: "10:01" }, { id: "2", role: "assistant", author: "Assistant", content: "2 items pending approval totaling $120,600.00.", time: "10:01" }]} />
      </div>
    );
  },
};
