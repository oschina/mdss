import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { Plus, Download } from "lucide-react";
import { ProductButton } from "../../components/actions";

const meta: Meta = {
  title: "Components/Actions/Button",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: /, /packs, /topic</span></div>
        <div className="space-y-3"><div className="flex flex-wrap gap-2"><ProductButton variant="primary"><Plus className="h-3.5 w-3.5" />主按钮</ProductButton><ProductButton variant="secondary"><Download className="h-3.5 w-3.5" />次按钮</ProductButton><ProductButton variant="ghost">轻量</ProductButton><ProductButton variant="destructive">删除</ProductButton></div><div className="flex flex-wrap gap-2"><ProductButton variant="primary" disabled>禁用主按钮</ProductButton><ProductButton variant="secondary" disabled>禁用次按钮</ProductButton><ProductButton variant="primary" loading>提交中</ProductButton></div></div>
      </div>
    );
  },
};
