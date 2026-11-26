import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductButton } from "../../components/actions";
import { ProductTooltip } from "../../components/feedback";

const meta: Meta = {
  title: "Components/Feedback/Tooltip",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: /, /home, /inbox</span></div>
        <div className="py-4"><ProductTooltip content="快捷键 ⌘ K 快速检索"><ProductButton variant="secondary">悬停查看 Tooltip</ProductButton></ProductTooltip></div>
      </div>
    );
  },
};
