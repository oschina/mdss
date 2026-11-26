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
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="info">Synthesized in site style</ProductBadge><span>Synthesized from measured Foundations tokens</span></div>
        <div className="space-y-2"><ProductTextInput placeholder="Default · smooth hover & focus transition" /><ProductTextInput aria-invalid="true" defaultValue="Invalid value (Error)" /><ProductTextInput disabled defaultValue="Disabled state" /></div>
      </div>
    );
  },
};
