import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductOutline } from "../../components/navigation";

const meta: Meta = {
  title: "Components/Navigation/Outline",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [id, setId] = React.useState("s1");
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: /, /packs, /topic</span></div>
        <ProductOutline activeId={id} onSelect={setId} items={[{ id: "s1", label: "1. 概览" }, { id: "s2", label: "2. 费用明细", depth: 1 }, { id: "s3", label: "3. 合规附件" }]} />
      </div>
    );
  },
};
