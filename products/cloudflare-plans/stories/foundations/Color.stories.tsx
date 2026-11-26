import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";

const meta: Meta = {
  title: "Foundations/Color",
  parameters: { layout: "fullscreen" },
};
export default meta;

const GROUPS = [
  {
    title: "Brand & Surfaces",
    items: [
      { name: "--background", cls: "bg-background" },
      { name: "--sidebar-bg", cls: "bg-sidebar-bg" },
      { name: "--sidebar-active", cls: "bg-sidebar-active" },
      { name: "--surface-panel", cls: "bg-surface-panel" },
      { name: "--primary", cls: "bg-primary" },
      { name: "--foreground", cls: "bg-foreground" },
    ],
  },
  {
    title: "Semantic Status",
    items: [
      { name: "--status-success-bg", cls: "bg-status-success-bg" },
      { name: "--status-warning-bg", cls: "bg-status-warning-bg" },
      { name: "--status-info-bg", cls: "bg-status-info-bg" },
      { name: "--status-danger-bg", cls: "bg-status-danger-bg" },
      { name: "--status-neutral-bg", cls: "bg-status-neutral-bg" },
    ],
  },
  {
    title: "Data Visualization (Chart Palette)",
    items: [
      { name: "--chart-1", style: { backgroundColor: "hsl(var(--chart-1))" } },
      { name: "--chart-2", style: { backgroundColor: "hsl(var(--chart-2))" } },
      { name: "--chart-3", style: { backgroundColor: "hsl(var(--chart-3))" } },
      { name: "--chart-4", style: { backgroundColor: "hsl(var(--chart-4))" } },
      { name: "--chart-5", style: { backgroundColor: "hsl(var(--chart-5))" } },
    ],
  },
];

export const Default: StoryObj = {
  render: () => (
    <div className="mx-auto max-w-5xl space-y-6 p-6 font-sans text-foreground">
      <div className="border-b border-border pb-3">
        <h1 className="text-[18px] font-[440]">Cloudflare Plans · Color System</h1>
        <p className="text-[12px] text-muted-foreground">支持顶部 Light / Dark 主题实时切换验证对比度与灰阶层级</p>
      </div>
      {GROUPS.map((g) => (
        <section key={g.title} className="space-y-2.5">
          <h2 className="text-[13.5px] font-[440] text-muted-foreground">{g.title}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {g.items.map((it) => (
              <div key={it.name} className="overflow-hidden rounded-md border border-border bg-background">
                <div className={"h-14 w-full border-b border-border " + (it.cls || "")} style={it.style} />
                <div className="px-2.5 py-2 font-mono text-[11px] text-foreground">{it.name}</div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  ),
};
