#!/usr/bin/env node

/**
 * MDSS Foundations Stories Generator — 通用 8 大 Foundations 可视化展台生成器
 * ============================================================
 * 纯原生 Node.js（零第三方依赖）。
 * 对照 Astryx Foundations 体系，为任意产品自动生成 8 份独立 Storybook 展台：
 *   AllTokens / Color / Typography / Spacing / Shape / Elevation / Motion / IconsAndIllustrations
 */

function escapeTs(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, ' ');
}

function generateFoundationsStories(manifest, analysis = null) {
  const safeName = escapeTs(manifest.name || manifest.id);
  const detectedIcons =
    (analysis && analysis.entryPage && analysis.entryPage.detectedIcons) || [];
  const iconLibrary = (analysis && analysis.measured && analysis.measured.iconLibrary) || 'lucide';
  const iconsJson = JSON.stringify(detectedIcons.slice(0, 32));
  const logosJson = JSON.stringify(((analysis && analysis.logos) || []).slice(0, 5));

  return {
    'stories/foundations/AllTokens.stories.tsx': `import * as React from "react";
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
            <h1 className="text-[18px] font-[440]">${safeName} · All Tokens</h1>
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
                <tr key={name} className="h-[36px] hover:bg-sidebar-bg">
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
`,

    'stories/foundations/Color.stories.tsx': `import * as React from "react";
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
        <h1 className="text-[18px] font-[440]">${safeName} · Color System</h1>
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
`,

    'stories/foundations/Typography.stories.tsx': `import * as React from "react";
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
        <h1 className="text-[18px] font-[440]">${safeName} · Typography</h1>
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
            <div style={{ fontSize: \`var(\${s.token})\`, fontWeight: "var(--font-weight-emphasis)" as unknown as number }}>
              {s.sample}
            </div>
          </div>
        ))}
      </div>
    </div>
  ),
};
`,

    'stories/foundations/Spacing.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";

const meta: Meta = {
  title: "Foundations/Spacing & Size",
  parameters: { layout: "fullscreen" },
};
export default meta;

const SIZES = [
  { token: "--control-height", desc: "输入框 / 紧凑导航项高度" },
  { token: "--button-height", desc: "标准按钮高度" },
  { token: "--toolbar-height", desc: "顶部单行工具栏高度" },
  { token: "--sidebar-width", desc: "左侧边栏默认宽度" },
];

export const Default: StoryObj = {
  render: () => (
    <div className="mx-auto max-w-4xl space-y-5 p-6 font-sans text-foreground">
      <div className="border-b border-border pb-3">
        <h1 className="text-[18px] font-[440]">${safeName} · Spacing &amp; Layout Size</h1>
      </div>
      <div className="divide-y divide-border rounded-md border border-border">
        {SIZES.map((s) => (
          <div key={s.token} className="flex items-center gap-4 px-4 py-3">
            <div className="w-44 font-mono text-[12px] text-foreground">{s.token}</div>
            <div className="w-48 text-[12px] text-muted-foreground">{s.desc}</div>
            <div className="h-3 rounded bg-primary" style={{ width: \`var(\${s.token})\` }} />
          </div>
        ))}
      </div>
    </div>
  ),
};
`,

    'stories/foundations/Shape.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";

const meta: Meta = {
  title: "Foundations/Shape",
  parameters: { layout: "fullscreen" },
};
export default meta;

const RADII = ["--radius-chip", "--radius-control", "--radius-card", "--radius-popover", "--radius-panel", "--radius-full"];

export const Default: StoryObj = {
  render: () => (
    <div className="mx-auto max-w-4xl space-y-5 p-6 font-sans text-foreground">
      <div className="border-b border-border pb-3">
        <h1 className="text-[18px] font-[440]">${safeName} · Shape &amp; Border</h1>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {RADII.map((r) => (
          <div key={r} className="flex flex-col items-center gap-2 rounded-md border border-border p-4">
            <div className="h-14 w-28 border border-foreground/30 bg-surface-panel" style={{ borderRadius: \`var(\${r})\` }} />
            <span className="font-mono text-[11.5px] text-muted-foreground">{r}</span>
          </div>
        ))}
      </div>
    </div>
  ),
};
`,

    'stories/foundations/Elevation.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";

const meta: Meta = {
  title: "Foundations/Elevation",
  parameters: { layout: "fullscreen" },
};
export default meta;

export const Default: StoryObj = {
  render: () => (
    <div className="mx-auto max-w-4xl space-y-5 p-6 font-sans text-foreground">
      <div className="border-b border-border pb-3">
        <h1 className="text-[18px] font-[440]">${safeName} · Elevation &amp; Shadows</h1>
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        {["--shadow-low", "--shadow-med", "--shadow-high"].map((tok) => (
          <div
            key={tok}
            className="flex h-28 flex-col items-center justify-center rounded-lg border border-border bg-background"
            style={{ boxShadow: \`var(\${tok})\` }}
          >
            <span className="font-mono text-[12px] text-foreground">{tok}</span>
          </div>
        ))}
      </div>
    </div>
  ),
};
`,

    'stories/foundations/Motion.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductButton } from "../../components/actions-nav";

const meta: Meta = {
  title: "Foundations/Motion",
  parameters: { layout: "fullscreen" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [active, setActive] = React.useState(false);
    return (
      <div className="mx-auto max-w-4xl space-y-5 p-6 font-sans text-foreground">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h1 className="text-[18px] font-[440]">${safeName} · Motion &amp; Easing</h1>
          <ProductButton variant="secondary" size="sm" onClick={() => setActive((v) => !v)}>
            触发动效预览
          </ProductButton>
        </div>
        <div className="space-y-3">
          {["--duration-fast", "--duration-normal", "--duration-slow", "--duration-panel"].map((d) => (
            <div key={d} className="rounded-md border border-border p-3">
              <div className="mb-2 font-mono text-[11.5px] text-muted-foreground">{d}</div>
              <div className="h-2.5 w-full rounded-full bg-surface-panel p-0.5">
                <div
                  className="h-1.5 w-16 rounded-full bg-primary"
                  style={{
                    transform: active ? "translateX(260px)" : "translateX(0px)",
                    transition: \`transform var(\${d}) var(--ease-smooth)\`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  },
};
`,

    'stories/foundations/IconsAndIllustrations.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";

const DETECTED_ICONS: string[] = ${iconsJson};
const DETECTED_LOGOS: { kind: string; ref: string }[] = ${logosJson};

const meta: Meta = {
  title: "Foundations/Icons & Illustrations",
  parameters: { layout: "fullscreen" },
};
export default meta;

export const Default: StoryObj = {
  render: () => (
    <div className="mx-auto max-w-4xl space-y-6 p-6 font-sans text-foreground">
      <div className="border-b border-border pb-3">
        <h1 className="text-[18px] font-[440]">${safeName} · Icons &amp; Brand Assets</h1>
        <p className="text-[12px] text-muted-foreground">检测图标体系：<span className="font-mono">${escapeTs(iconLibrary)}</span> · 实测检出 {DETECTED_ICONS.length} 个图标</p>
      </div>
      <section className="space-y-2">
        <h2 className="text-[13px] font-[440] text-muted-foreground">整站实测检出图标清单</h2>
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
        <h2 className="text-[13px] font-[440] text-muted-foreground">品牌 Logo 与插画资产线索</h2>
        <div className="divide-y divide-border rounded-md border border-border text-[12.5px]">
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
  ),
};
`,
  };
}

module.exports = { generateFoundationsStories };
