import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import tokensIndex from "../../generated/tokens-index.json";
import { ProductBadge } from "../../components/data-display";

interface TokenMeta {
  layer: string;
  trustLevel: string;
  light?: string;
  dark?: string;
}

const TOKENS_MAP: Record<string, TokenMeta> =
  ((tokensIndex as { tokens?: Record<string, TokenMeta> }).tokens) || {};

function getTokenInfo(name: string): { value: string; trust: string } {
  const entry = TOKENS_MAP[name];
  if (!entry) return { value: "-", trust: "inferred" };
  return {
    value: entry.light || entry.dark || "-",
    trust: entry.trustLevel || "inferred",
  };
}

function trustTone(trust: string): "success" | "info" | "neutral" {
  if (trust === "measured" || trust === "human") return "success";
  if (trust === "official") return "info";
  return "neutral";
}

const meta: Meta = {
  title: "Foundations/Color",
  parameters: { layout: "fullscreen" },
};
export default meta;

const GROUPS = [
  {
    title: "Brand, Surfaces & Interactive States",
    items: [
      { name: "--background", cls: "bg-background" },
      { name: "--foreground", cls: "bg-foreground" },
      { name: "--primary", cls: "bg-primary" },
      { name: "--primary-hover", style: { backgroundColor: "hsl(var(--primary-hover))" } },
      { name: "--surface-subtle", cls: "bg-surface-subtle" },
      { name: "--surface-panel", cls: "bg-surface-panel" },
      { name: "--border", cls: "bg-border" },
      { name: "--ring", style: { backgroundColor: "hsl(var(--ring))" } },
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
        <h1 className="text-[18px] font-emphasis">Cloudflare · Color System</h1>
        <p className="text-[12px] text-muted-foreground">展示源站实测/推导的真实 HSL 值与可信度，支持顶部 Light / Dark 实时切换</p>
      </div>
      {GROUPS.map((g) => (
        <section key={g.title} className="space-y-2.5">
          <h2 className="text-[13.5px] font-medium text-muted-foreground">{g.title}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {g.items.map((it) => {
              const info = getTokenInfo(it.name);
              return (
                <div key={it.name} className="overflow-hidden rounded-card border border-border bg-background">
                  <div className={"h-14 w-full border-b border-border " + (it.cls || "")} style={it.style} />
                  <div className="space-y-1 px-2.5 py-2">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate font-mono text-[11px] text-foreground">{it.name}</span>
                      <ProductBadge tone={trustTone(info.trust)}>{info.trust}</ProductBadge>
                    </div>
                    <div className="truncate font-mono text-[10.5px] text-muted-foreground">{info.value}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  ),
};
