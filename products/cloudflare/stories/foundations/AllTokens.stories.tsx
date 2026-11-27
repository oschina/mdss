import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import tokensIndex from "../../generated/tokens-index.json";
import { ProductBadge } from "../../components/data-display";
import { ProductTextInput } from "../../components/forms";

interface TokenEntry {
  layer: string;
  trustLevel: string;
  light?: string;
  dark?: string;
}

const TOKEN_ENTRIES = Object.entries(
  (tokensIndex as { tokens: Record<string, TokenEntry> }).tokens || {}
);

const meta: Meta = {
  title: "Foundations/All Tokens",
  parameters: { layout: "fullscreen" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [q, setQ] = React.useState("");
    const kw = q.trim().toLowerCase();
    const list = TOKEN_ENTRIES.filter(([k, v]) => !kw || k.toLowerCase().includes(kw) || String(v.light || "").toLowerCase().includes(kw));
    return (
      <div className="mx-auto max-w-5xl space-y-4 p-6 font-sans text-[13px] text-foreground">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div>
            <h1 className="text-[18px] font-emphasis">Cloudflare · All Tokens</h1>
            <p className="text-[12px] text-muted-foreground">共 {TOKEN_ENTRIES.length} 个语义与 Foundations 令牌（唯一源头：tokens.json + core/defaults）</p>
          </div>
          <div className="w-64">
            <ProductTextInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="按变量名或取值搜索..." />
          </div>
        </div>
        <div className="overflow-hidden rounded-md border border-border">
          <table className="w-full border-collapse text-[12.5px]">
            <thead>
              <tr className="h-[34px] border-b border-border bg-sidebar-bg text-[11.5px] text-muted-foreground">
                <th className="px-3 text-left font-normal">Token</th>
                <th className="px-3 text-left font-normal">Light / Layout</th>
                <th className="px-3 text-left font-normal">Dark</th>
                <th className="px-3 text-left font-normal">层级 / 可信度</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {list.map(([name, info]) => (
                <tr key={name} className="h-[36px] transition-colors duration-fast hover:bg-sidebar-bg">
                  <td className="px-3 font-mono text-foreground">{name}</td>
                  <td className="px-3 font-mono text-muted-foreground">{info.light || "-"}</td>
                  <td className="px-3 font-mono text-muted-foreground">{info.dark || "-"}</td>
                  <td className="px-3">
                    <ProductBadge tone={info.trustLevel === "measured" || info.trustLevel === "human" ? "success" : "neutral"}>
                      {info.layer} · {info.trustLevel}
                    </ProductBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  },
};
