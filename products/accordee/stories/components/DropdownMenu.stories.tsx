import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductDropdownMenu } from "../../components/feedback";

const meta: Meta = {
  title: "Components/Feedback/DropdownMenu",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: /, /home, /inbox</span></div>
        <ProductDropdownMenu triggerLabel="更多操作 ▾" items={[{ id: "edit", label: "编辑" }, { id: "dup", label: "复制" }, { id: "del", label: "删除（无权限）", disabled: true }]} />
      </div>
    );
  },
};
