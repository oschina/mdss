import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductTextInput } from "../../components/forms";

const meta: Meta = {
  title: "Components/Forms/TextInput",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: /home, /, /inbox</span></div>
        <div className="space-y-2"><ProductTextInput placeholder="Default · 悬停与聚焦平滑过渡" /><ProductTextInput aria-invalid="true" defaultValue="非法格式输入 (Error)" /><ProductTextInput disabled defaultValue="Disabled 禁用态" /></div>
      </div>
    );
  },
};
