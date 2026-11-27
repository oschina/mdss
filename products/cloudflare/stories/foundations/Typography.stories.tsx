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
  title: "Foundations/Typography",
  parameters: { layout: "fullscreen" },
};
export default meta;

const SCALES = [
  { token: "--text-display", label: "Display / H1", sample: "Cloudflare Design System" },
  { token: "--text-heading", label: "Heading / H2", sample: "Section Heading & Primary Structure" },
  { token: "--text-title", label: "Title / H3", sample: "Card Title & Subsection Header" },
  { token: "--text-body", label: "Body / Paragraph", sample: "Readable body copy calibrated for clear hierarchy and sustained scanning." },
  { token: "--text-label", label: "Label / UI Control", sample: "Navigation Item · Primary Action" },
  { token: "--text-caption", label: "Caption / Metadata", sample: "Updated timestamp · Secondary helper text" },
  { token: "--text-micro", label: "Micro / Kbd", sample: "⌘ K · TABULAR 128,400.00" },
];

export const Default: StoryObj = {
  render: () => {
    const sans = getTokenInfo("--font-sans");
    const serif = getTokenInfo("--font-serif");
    const mono = getTokenInfo("--font-mono");
    const emphasis = getTokenInfo("--font-weight-emphasis");
    return (
      <div className="mx-auto max-w-5xl space-y-6 p-6 font-sans text-foreground">
        <div className="border-b border-border pb-3">
          <h1 className="text-[18px] font-emphasis">Cloudflare · Typography</h1>
          <p className="text-[12px] text-muted-foreground">Sans / Serif / Mono 字体栈与实测字号、强调字重（--font-weight-emphasis: {emphasis.value} · {emphasis.trust}）</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { token: "--font-sans", info: sans, preview: "Aa Bb Cc 123 中文无衬线", style: { fontFamily: "var(--font-sans)" } },
            { token: "--font-serif", info: serif, preview: "Aa Bb Cc Editorial Serif", style: { fontFamily: "var(--font-serif)" } },
            { token: "--font-mono", info: mono, preview: "0123456789 · monospace", style: { fontFamily: "var(--font-mono)" } },
          ].map((f) => (
            <div key={f.token} className="space-y-1.5 rounded-card border border-border p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-muted-foreground">{f.token}</span>
                <ProductBadge tone={trustTone(f.info.trust)}>{f.info.trust}</ProductBadge>
              </div>
              <div className="text-[16px] text-foreground" style={f.style}>{f.preview}</div>
              <div className="truncate font-mono text-[10.5px] text-muted-foreground" title={f.info.value}>{f.info.value}</div>
            </div>
          ))}
        </div>
        <div className="divide-y divide-border rounded-card border border-border">
          {SCALES.map((s) => {
            const info = getTokenInfo(s.token);
            return (
              <div key={s.token} className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-baseline sm:justify-between">
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-mono text-[11.5px] text-muted-foreground">{s.token}</span>
                  <span className="font-mono text-[11px] text-foreground">{info.value}</span>
                  <ProductBadge tone={trustTone(info.trust)}>{info.trust}</ProductBadge>
                </div>
                <div
                  className="truncate text-foreground"
                  style={{ fontSize: `var(${s.token})`, fontWeight: "var(--font-weight-emphasis)" as unknown as number }}
                >
                  {s.sample}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  },
};
