import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import tokensIndex from "../../generated/tokens-index.json";
import { ProductButton } from "../../components/actions-nav";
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
  title: "Foundations/Motion",
  parameters: { layout: "fullscreen" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [active, setActive] = React.useState(false);
    const [expanded, setExpanded] = React.useState(false);
    const easeInfo = getTokenInfo("--ease-smooth");
    const activeScaleInfo = getTokenInfo("--active-scale");
    const focusWidthInfo = getTokenInfo("--focus-ring-width");

    return (
      <div className="mx-auto max-w-5xl space-y-6 p-6 font-sans text-foreground">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div>
            <h1 className="text-[18px] font-emphasis">Cloudflare · Motion &amp; Interaction States</h1>
            <p className="text-[12px] text-muted-foreground">
              缓动曲线 <span className="font-mono">{easeInfo.value}</span>（{easeInfo.trust}） · 按压缩放 <span className="font-mono">{activeScaleInfo.value}</span> · 焦点环 <span className="font-mono">{focusWidthInfo.value}</span>
            </p>
          </div>
          <ProductButton variant="secondary" size="sm" onClick={() => setActive((v) => !v)}>
            触发时长轨道对比
          </ProductButton>
        </div>

        <section className="space-y-3">
          <h2 className="text-[13px] font-medium text-muted-foreground">1. 实测时长与缓动轨道</h2>
          {["--duration-fast", "--duration-normal", "--duration-panel", "--duration-slow"].map((d) => {
            const info = getTokenInfo(d);
            return (
              <div key={d} className="rounded-card border border-border p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[11.5px] text-foreground">{d}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-muted-foreground">{info.value}</span>
                    <ProductBadge tone={trustTone(info.trust)}>{info.trust}</ProductBadge>
                  </div>
                </div>
                <div className="h-2.5 w-full rounded-full bg-surface-panel p-0.5">
                  <div
                    className="h-1.5 w-16 rounded-full bg-primary"
                    style={{
                      transform: active ? "translateX(260px)" : "translateX(0px)",
                      transition: `transform var(${d}) var(--ease-smooth)`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </section>

        <section className="space-y-3">
          <h2 className="text-[13px] font-medium text-muted-foreground">2. 全交互状态实测预览（Hover / Active / Focus-visible / Expand）</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="group flex flex-col justify-between gap-3 rounded-card border border-border bg-background p-4 transition-all duration-normal ease-smooth hover:border-primary/60 hover:shadow-low">
              <div className="text-[12px] font-medium text-foreground">Hover &amp; Group-Hover</div>
              <p className="text-[11.5px] text-muted-foreground">悬停整张卡片，边框与内部按钮同步联动高亮。</p>
              <span className="inline-flex h-8 items-center justify-center rounded-control border border-border px-3 text-[12px] font-medium text-foreground transition-colors duration-fast ease-smooth group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground">
                悬停联动按钮
              </span>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-card border border-border bg-background p-4">
              <div className="text-[12px] font-medium text-foreground">Active 按压物理反馈</div>
              <p className="text-[11.5px] text-muted-foreground">按下按钮体验实测 scale 压缩回弹反馈。</p>
              <button
                type="button"
                className="inline-flex h-9 items-center justify-center rounded-control bg-primary px-4 text-[12px] font-medium text-primary-foreground transition-all duration-fast ease-smooth hover:bg-primary-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                按住体验 Active
              </button>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-card border border-border bg-background p-4">
              <div className="text-[12px] font-medium text-foreground">Focus-visible 键盘焦点</div>
              <p className="text-[11.5px] text-muted-foreground">使用 Tab 键切换至此按钮，验证无障碍焦点环。</p>
              <button
                type="button"
                className="inline-flex h-9 items-center justify-center rounded-control border border-border bg-surface-subtle px-4 text-[12px] font-medium text-foreground transition-all duration-fast ease-smooth hover:bg-surface-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                按 Tab 聚焦验证
              </button>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-card border border-border bg-background p-4">
              <div className="text-[12px] font-medium text-foreground">Expand 展开与收起</div>
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setExpanded((v) => !v)}
                className="inline-flex h-8 items-center justify-between rounded-control border border-border px-3 text-[12px] text-foreground transition-colors duration-fast ease-smooth hover:bg-surface-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>{expanded ? "收起详情" : "展开详情"}</span>
                <span className={"inline-block transition-transform duration-fast ease-smooth " + (expanded ? "rotate-180" : "")}>▾</span>
              </button>
              <div
                className={
                  "overflow-hidden rounded-control bg-surface-subtle text-[11.5px] text-muted-foreground transition-all duration-panel ease-smooth " +
                  (expanded ? "max-h-24 p-2.5 opacity-100" : "max-h-0 p-0 opacity-0")
                }
              >
                使用 --duration-panel 与 --ease-smooth 实现平滑展开与收起。
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  },
};
