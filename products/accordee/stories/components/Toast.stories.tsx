import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductToast } from "../../components/feedback";

const meta: Meta = {
  title: "Components/Feedback/Toast",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: /, /home, /inbox</span></div>
        <ProductToast title="已保存更改" description="工作区配置已同步至所有在线成员。" onClose={() => {}} />
      </div>
    );
  },
};
