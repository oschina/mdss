import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductBlockquote } from "../../components/rich-content";

const meta: Meta = {
  title: "Components/RichContent/Blockquote",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>按目标站 Foundations 令牌自动补齐</span></div>
        <ProductBlockquote cite="MDSS Design Principle">组件只消费语义令牌，严禁硬编码原始色阶与任意像素。</ProductBlockquote>
      </div>
    );
  },
};
