import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { Star } from "lucide-react";
import { ProductToggleButton } from "../../components/actions";

const meta: Meta = {
  title: "Components/Actions/ToggleButton",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [on, setOn] = React.useState(true);
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">Matched: /plans/, /, /sase</span></div>
        <div className="flex items-center gap-2"><ProductToggleButton pressed={on} onPressedChange={setOn}><Star className="h-3.5 w-3.5" />{on ? "Starred" : "Star"}</ProductToggleButton><ProductToggleButton pressed={false} onPressedChange={() => {}} disabled>Disabled</ProductToggleButton></div>
      </div>
    );
  },
};
