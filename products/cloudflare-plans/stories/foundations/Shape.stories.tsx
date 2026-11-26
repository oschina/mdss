import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";

const meta: Meta = {
  title: "Foundations/Shape",
  parameters: { layout: "fullscreen" },
};
export default meta;

const RADII = ["--radius-chip", "--radius-control", "--radius-card", "--radius-popover", "--radius-panel", "--radius-full"];

export const Default: StoryObj = {
  render: () => (
    <div className="mx-auto max-w-4xl space-y-5 p-6 font-sans text-foreground">
      <div className="border-b border-border pb-3">
        <h1 className="text-[18px] font-[440]">Cloudflare Plans · Shape &amp; Border</h1>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {RADII.map((r) => (
          <div key={r} className="flex flex-col items-center gap-2 rounded-md border border-border p-4">
            <div className="h-14 w-28 border border-foreground/30 bg-surface-panel" style={{ borderRadius: `var(${r})` }} />
            <span className="font-mono text-[11.5px] text-muted-foreground">{r}</span>
          </div>
        ))}
      </div>
    </div>
  ),
};
