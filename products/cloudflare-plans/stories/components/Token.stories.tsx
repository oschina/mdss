import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductToken } from "../../components/data-display";

const meta: Meta = {
  title: "Components/DataDisplay/Token",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [tags, setTags] = React.useState(["Enterprise", "Auto-Sync", "Q4 Priority"]);
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>Synthesized from measured Foundations tokens</span></div>
        <div className="flex flex-wrap gap-1.5">{tags.map(tag => <ProductToken key={tag} label={tag} onRemove={() => setTags(prev => prev.filter(x => x !== tag))} />)}</div>
      </div>
    );
  },
};
