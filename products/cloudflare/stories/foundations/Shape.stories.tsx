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
  title: "Foundations/Shape",
  parameters: { layout: "fullscreen" },
};
export default meta;

const RADII = ["--radius-chip", "--radius-control", "--radius-card", "--radius-popover", "--radius-panel", "--radius-full"];

export const Default: StoryObj = {
  render: () => {
    const bw = getTokenInfo("--border-width");
    const bh = getTokenInfo("--border-width-hairline");
    return (
      <div className="mx-auto max-w-5xl space-y-5 p-6 font-sans text-foreground">
        <div className="border-b border-border pb-3">
          <h1 className="text-[18px] font-emphasis">Cloudflare · Shape &amp; Border</h1>
          <p className="text-[12px] text-muted-foreground">
            标准边框线宽 <span className="font-mono">{bw.value}</span>（{bw.trust}） · 细线边框 <span className="font-mono">{bh.value}</span>（{bh.trust}）
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {RADII.map((r) => {
            const info = getTokenInfo(r);
            return (
              <div key={r} className="flex flex-col items-center gap-2 rounded-card border border-border p-4">
                <div
                  className="h-14 w-28 border-foreground/30 bg-surface-panel"
                  style={{
                    borderRadius: `var(${r})`,
                    borderWidth: "var(--border-width)",
                    borderStyle: "solid",
                  }}
                />
                <span className="font-mono text-[11.5px] text-foreground">{r}</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[11px] text-muted-foreground">{info.value}</span>
                  <ProductBadge tone={trustTone(info.trust)}>{info.trust}</ProductBadge>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  },
};
