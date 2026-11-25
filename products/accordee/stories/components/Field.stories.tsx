import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductField, ProductTextInput } from "../../components/forms";

const meta: Meta = {
  title: "Components/Forms/Field",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: /home, /, /inbox</span></div>
        <div className="space-y-3"><ProductField label="客户名称" hint="填写工商注册全称"><ProductTextInput defaultValue="Northstar Logistics Inc." /></ProductField><ProductField label="预算编码" error="预算编码不能为空"><ProductTextInput aria-invalid="true" placeholder="BUD-Q4-001" /></ProductField></div>
      </div>
    );
  },
};
