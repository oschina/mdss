import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductMultiSelector } from "../../components/forms";

const meta: Meta = {
  title: "Components/Forms/MultiSelector",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [vals, setVals] = React.useState(["crm", "ai"]);
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>按目标站 Foundations 令牌自动补齐</span></div>
        <ProductMultiSelector values={vals} onChange={setVals} options={[{ value: "crm", label: "CRM" }, { value: "billing", label: "Billing" }, { value: "ai", label: "AI Agents" }, { value: "legal", label: "Legal" }]} />
      </div>
    );
  },
};
