import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";

const meta: Meta = {
  title: "Foundations/Elevation",
  parameters: { layout: "fullscreen" },
};
export default meta;

export const Default: StoryObj = {
  render: () => (
    <div className="mx-auto max-w-4xl space-y-5 p-6 font-sans text-foreground">
      <div className="border-b border-border pb-3">
        <h1 className="text-[18px] font-[440]">Cloudflare Plans · Elevation &amp; Shadows</h1>
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        {["--shadow-low", "--shadow-med", "--shadow-high"].map((tok) => (
          <div
            key={tok}
            className="flex h-28 flex-col items-center justify-center rounded-lg border border-border bg-background"
            style={{ boxShadow: `var(${tok})` }}
          >
            <span className="font-mono text-[12px] text-foreground">{tok}</span>
          </div>
        ))}
      </div>
    </div>
  ),
};
