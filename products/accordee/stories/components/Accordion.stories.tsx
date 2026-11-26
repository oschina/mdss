import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductAccordion } from "../../components/navigation";

const meta: Meta = {
  title: "Components/Navigation/Accordion",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: /, /home, /inbox</span></div>
        <ProductAccordion items={[{ id: "1", title: "如何开启自动续约提醒？", content: "在工作区设置中打开自动对账与续约提醒开关即可。" }, { id: "2", title: "支持哪些货币结算？", content: "支持 USD / EUR / CNY 多币种台账自动汇总。" }]} />
      </div>
    );
  },
};
