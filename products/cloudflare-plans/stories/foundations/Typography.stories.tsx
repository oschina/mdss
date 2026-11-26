import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";

const meta: Meta = {
  title: "Foundations/Typography",
  parameters: { layout: "fullscreen" },
};
export default meta;

const SCALES = [
  { token: "--text-display", label: "Display / Hero", sample: "Good morning, Workspace" },
  { token: "--text-heading", label: "Heading", sample: "Contracts & Revenue Overview" },
  { token: "--text-title", label: "Title", sample: "Subscription Details & Billing" },
  { token: "--text-body", label: "Body", sample: "Manage customers, contracts, and automated workflows in one place." },
  { token: "--text-label", label: "Label / UI Control", sample: "Active Contracts · 250 Seats" },
  { token: "--text-caption", label: "Caption", sample: "Updated 5 minutes ago by Billing Agent" },
  { token: "--text-micro", label: "Micro / Kbd", sample: "⌘ K · TABULAR 128,400.00" },
];

export const Default: StoryObj = {
  render: () => (
    <div className="mx-auto max-w-4xl space-y-6 p-6 font-sans text-foreground">
      <div className="border-b border-border pb-3">
        <h1 className="text-[18px] font-[440]">Cloudflare Plans · Typography</h1>
        <p className="text-[12px] text-muted-foreground">Sans / Serif / Mono 字体栈与实测字号、字重阶梯</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-md border border-border p-3">
          <div className="font-mono text-[11px] text-muted-foreground">--font-sans</div>
          <div className="mt-1 text-[16px]" style={{ fontFamily: "var(--font-sans)" }}>Aa Bb 123 中文无衬线</div>
        </div>
        <div className="rounded-md border border-border p-3">
          <div className="font-mono text-[11px] text-muted-foreground">--font-serif</div>
          <div className="mt-1 text-[16px]" style={{ fontFamily: "var(--font-serif)" }}>Good morning, Jane</div>
        </div>
        <div className="rounded-md border border-border p-3">
          <div className="font-mono text-[11px] text-muted-foreground">--font-mono</div>
          <div className="mt-1 font-mono text-[15px] tabular-nums">$128,400.00 · REC-1021</div>
        </div>
      </div>
      <div className="divide-y divide-border rounded-md border border-border">
        {SCALES.map((s) => (
          <div key={s.token} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-baseline sm:justify-between">
            <div className="font-mono text-[11.5px] text-muted-foreground">{s.token} ({s.label})</div>
            <div style={{ fontSize: `var(${s.token})`, fontWeight: "var(--font-weight-emphasis)" as unknown as number }}>
              {s.sample}
            </div>
          </div>
        ))}
      </div>
    </div>
  ),
};
