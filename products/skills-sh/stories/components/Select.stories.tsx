import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductSelect } from "../../components/forms";

const meta: Meta = {
  title: "Components/Forms/Select",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [v, setV] = React.useState("annual");
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>按目标站 Foundations 令牌自动补齐</span></div>
        <div className="space-y-2"><ProductSelect value={v} onChange={setV} options={[{ value: "annual", label: "年付 (Annual)" }, { value: "quarterly", label: "季付 (Quarterly)" }]} /><ProductSelect value="annual" onChange={() => {}} disabled options={[{ value: "annual", label: "已锁定周期 (Disabled)" }]} /></div>
      </div>
    );
  },
};
