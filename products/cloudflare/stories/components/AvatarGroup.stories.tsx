import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductAvatarGroup } from "../../components/data-display";

const meta: Meta = {
  title: "Components/DataDisplay/AvatarGroup",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>Synthesized from measured Foundations tokens</span></div>
        <ProductAvatarGroup users={[{ initials: "EV", name: "Elena" }, { initials: "SL", name: "Sofia" }, { initials: "MC", name: "Marcus" }, { initials: "DP", name: "David" }, { initials: "JM", name: "Jane" }]} max={3} />
      </div>
    );
  },
};
