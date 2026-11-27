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
  title: "Foundations/Elevation",
  parameters: { layout: "fullscreen" },
};
export default meta;

export const Default: StoryObj = {
  render: () => (
    <div className="mx-auto max-w-5xl space-y-5 p-6 font-sans text-foreground">
      <div className="border-b border-border pb-3">
        <h1 className="text-[18px] font-emphasis">Cloudflare · Elevation &amp; Shadows</h1>
        <p className="text-[12px] text-muted-foreground">按卡片 / 悬浮面板 / 弹窗三层阴影强度实测分级</p>
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        {["--shadow-low", "--shadow-med", "--shadow-high"].map((tok) => {
          const info = getTokenInfo(tok);
          return (
            <div
              key={tok}
              className="flex min-h-[128px] flex-col items-center justify-center gap-2 rounded-card border border-border bg-background p-4 text-center"
              style={{ boxShadow: `var(${tok})` }}
            >
              <span className="font-mono text-[12px] font-medium text-foreground">{tok}</span>
              <ProductBadge tone={trustTone(info.trust)}>{info.trust}</ProductBadge>
              <span className="max-w-full truncate font-mono text-[10.5px] text-muted-foreground" title={info.value}>
                {info.value}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  ),
};
