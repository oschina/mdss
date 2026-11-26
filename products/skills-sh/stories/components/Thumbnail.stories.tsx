import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductThumbnail } from "../../components/rich-content";

const meta: Meta = {
  title: "Components/RichContent/Thumbnail",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: /, /official, /trending</span></div>
        <ProductThumbnail label="2026-Enterprise-MSA.pdf" meta="PDF · 2.4 MB · 更新于 10 分钟前" />
      </div>
    );
  },
};
