import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductMarkdown } from "../../components/rich-content";

const meta: Meta = {
  title: "Components/RichContent/Markdown",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>按目标站 Foundations 令牌自动补齐</span></div>
        <ProductMarkdown title="续约条款摘要" paragraphs={["本合同自生效日起 12 个月自动续期，若提前 30 天未提出书面异议则按原价格执行。"]} />
      </div>
    );
  },
};
