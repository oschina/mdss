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
  title: "Foundations/Spacing & Size",
  parameters: { layout: "fullscreen" },
};
export default meta;

const SIZES = [
  { token: "--container-max-width", desc: "主内容区最大宽度", barMax: true },
  { token: "--padding-page", desc: "区块垂直/页面留白" },
  { token: "--padding-card", desc: "卡片内部留白" },
  { token: "--control-height", desc: "输入框 / 紧凑控件高度" },
  { token: "--button-height", desc: "标准按钮高度" },
  { token: "--toolbar-height", desc: "顶部单行工具栏高度" },
  { token: "--sidebar-width", desc: "左侧边栏默认宽度" },
];

export const Default: StoryObj = {
  render: () => (
    <div className="mx-auto max-w-5xl space-y-5 p-6 font-sans text-foreground">
      <div className="border-b border-border pb-3">
        <h1 className="text-[18px] font-emphasis">Cloudflare · Spacing &amp; Layout Size</h1>
        <p className="text-[12px] text-muted-foreground">实测容器最大宽、卡片内边距、区块留白与控件尺寸标尺</p>
      </div>
      <div className="divide-y divide-border rounded-card border border-border">
        {SIZES.map((s) => {
          const info = getTokenInfo(s.token);
          return (
            <div key={s.token} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="w-48 font-mono text-[12px] text-foreground">{s.token}</div>
              <div className="w-24 font-mono text-[11.5px] text-muted-foreground">{info.value}</div>
              <div className="w-20">
                <ProductBadge tone={trustTone(info.trust)}>{info.trust}</ProductBadge>
              </div>
              <div className="w-44 text-[12px] text-muted-foreground">{s.desc}</div>
              {!s.barMax && (
                <div className="h-3 max-w-[240px] rounded bg-primary/85" style={{ width: `var(${s.token})` }} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  ),
};
