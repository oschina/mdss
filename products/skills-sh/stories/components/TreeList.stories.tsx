import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductTreeList } from "../../components/data-display";

const meta: Meta = {
  title: "Components/DataDisplay/TreeList",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>按目标站 Foundations 令牌自动补齐</span></div>
        <ProductTreeList nodes={[{ id: "root", label: "Company", children: [{ id: "c1", label: "Contracts" }, { id: "c2", label: "Customers" }] }, { id: "fin", label: "Finance", children: [{ id: "f1", label: "Invoices" }] }]} />
      </div>
    );
  },
};
