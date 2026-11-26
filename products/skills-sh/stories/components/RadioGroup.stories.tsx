import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductRadioGroup } from "../../components/forms";

const meta: Meta = {
  title: "Components/Forms/RadioGroup",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [v, setV] = React.useState("modern");
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>按目标站 Foundations 令牌自动补齐</span></div>
        <ProductRadioGroup value={v} onChange={setV} options={[{ value: "modern", label: "Modern Inset", desc: "悬浮圆角白画布" }, { value: "classic", label: "Classic Flush", desc: "传统贴边平铺" }]} />
      </div>
    );
  },
};
