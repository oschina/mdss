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

const DETECTED_ICONS: string[] = ["chevron-down"];
const DETECTED_LOGOS: { kind: string; ref: string }[] = [{"kind":"favicon","ref":"/favicon.ico"},{"kind":"og:image","ref":"https://www.cloudflare.com/preview.png"},{"kind":"inline-header-svg","ref":"已通过渲染态实测提取 2 段无损自包含 SVG Logo（已剔除隐藏图层并固化真实色值）"}];

const meta: Meta = {
  title: "Foundations/Icons & Illustrations",
  parameters: { layout: "fullscreen" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const iconMd = getTokenInfo("--icon-md");
    const strokeW = getTokenInfo("--icon-stroke-width");
    return (
      <div className="mx-auto max-w-5xl space-y-6 p-6 font-sans text-foreground">
        <div className="border-b border-border pb-3">
          <h1 className="text-[18px] font-emphasis">Cloudflare · Icons &amp; Brand Assets</h1>
          <p className="text-[12px] text-muted-foreground">
            图标体系 <span className="font-mono">lucide</span> · 默认尺寸 <span className="font-mono">{iconMd.value}</span>（{iconMd.trust}） · 描边粗细 <span className="font-mono">{strokeW.value}</span>（{strokeW.trust}）
          </p>
        </div>
        <section className="space-y-2">
          <h2 className="text-[13px] font-medium text-muted-foreground">图标尺寸与描边令牌</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {["--icon-xs", "--icon-sm", "--icon-md", "--icon-lg", "--icon-stroke-width"].map((tok) => {
              const info = getTokenInfo(tok);
              return (
                <div key={tok} className="space-y-1 rounded-card border border-border p-3">
                  <div className="font-mono text-[11px] text-foreground">{tok}</div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-[11px] text-muted-foreground">{info.value}</span>
                    <ProductBadge tone={trustTone(info.trust)}>{info.trust}</ProductBadge>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        <section className="space-y-2">
          <h2 className="text-[13px] font-medium text-muted-foreground">整站实测检出图标清单 ({DETECTED_ICONS.length})</h2>
          <div className="flex flex-wrap gap-1.5">
            {DETECTED_ICONS.length > 0 ? (
              DETECTED_ICONS.map((name) => (
                <ProductBadge key={name} tone="neutral">{name}</ProductBadge>
              ))
            ) : (
              <span className="text-[12px] text-muted-foreground">未检出标准图标类名，默认采用通用 Lucide 线性图标体系。</span>
            )}
          </div>
        </section>
        <section className="space-y-2">
          <h2 className="text-[13px] font-medium text-muted-foreground">品牌 Logo 与插画资产线索</h2>
          <div className="divide-y divide-border rounded-card border border-border text-[12.5px]">
            {DETECTED_LOGOS.length > 0 ? (
              DETECTED_LOGOS.map((l, idx) => (
                <div key={idx} className="flex items-center justify-between px-3 py-2">
                  <span className="font-mono text-muted-foreground">{l.kind}</span>
                  <span className="truncate font-mono text-foreground">{l.ref}</span>
                </div>
              ))
            ) : (
              <div className="px-3 py-2 text-muted-foreground">暂无外部图片资产，采用纯矢量最小化空态规范。</div>
            )}
          </div>
        </section>
      </div>
    );
  },
};
