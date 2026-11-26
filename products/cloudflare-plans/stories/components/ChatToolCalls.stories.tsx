import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductChatToolCalls } from "../../components/ai-chat";

const meta: Meta = {
  title: "Components/AiChat/ChatToolCalls",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>Synthesized from measured Foundations tokens</span></div>
        <ProductChatToolCalls calls={[{ id: "1", tool: "query_quota", status: "done", detail: "Verify workspace quota" }, { id: "2", tool: "compare_metrics", status: "running", detail: "Compare usage metrics" }]} />
      </div>
    );
  },
};
