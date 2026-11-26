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
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: /official, /audits</span></div>
        <ProductChatMessageList messages={[{ id: "1", role: "user", author: "Jane", content: "汇总本周待审批采购申请", time: "10:01" }, { id: "2", role: "assistant", author: "Agent", content: "共 2 笔待审批，合计 $120,600.00。", time: "10:01" }]} />
      </div>
    );
  },
};
