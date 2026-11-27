#!/usr/bin/env node

/**
 * MDSS Foundations Stories Generator — 通用 8 大 Foundations 可视化展台生成器
 * ============================================================
 * 纯原生 Node.js（零第三方依赖）。
 * 为任意产品自动生成 8 份独立 Storybook 展台：
 *   AllTokens / Color / Typography / Spacing / Shape / Elevation / Motion / IconsAndIllustrations
 * 各展台直接读取编译产物 generated/tokens-index.json，实时展示实测真实值与可信度。
 */

function escapeTs(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, ' ');
}

const TOKEN_HELPER_SNIPPET = `interface TokenMeta {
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
}`;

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
            <h1 className="text-[18px] font-emphasis">${safeName} · All Tokens</h1>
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
`,

    'stories/foundations/Color.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import tokensIndex from "../../generated/tokens-index.json";
import { ProductBadge } from "../../components/data-display";

${TOKEN_HELPER_SNIPPET}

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
        <h1 className="text-[18px] font-emphasis">${safeName} · Color System</h1>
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
`,

    'stories/foundations/Typography.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import tokensIndex from "../../generated/tokens-index.json";
import { ProductBadge } from "../../components/data-display";

${TOKEN_HELPER_SNIPPET}

const meta: Meta = {
  title: "Foundations/Typography",
  parameters: { layout: "fullscreen" },
};
export default meta;

const SCALES = [
  { token: "--text-display", label: "Display / H1", sample: "${safeName} Design System" },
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
          <h1 className="text-[18px] font-emphasis">${safeName} · Typography</h1>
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
                  style={{ fontSize: \`var(\${s.token})\`, fontWeight: "var(--font-weight-emphasis)" as unknown as number }}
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
`,

    'stories/foundations/Spacing.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import tokensIndex from "../../generated/tokens-index.json";
import { ProductBadge } from "../../components/data-display";

${TOKEN_HELPER_SNIPPET}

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
        <h1 className="text-[18px] font-emphasis">${safeName} · Spacing &amp; Layout Size</h1>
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
                <div className="h-3 max-w-[240px] rounded bg-primary/85" style={{ width: \`var(\${s.token})\` }} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  ),
};
`,

    'stories/foundations/Shape.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import tokensIndex from "../../generated/tokens-index.json";
import { ProductBadge } from "../../components/data-display";

${TOKEN_HELPER_SNIPPET}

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
          <h1 className="text-[18px] font-emphasis">${safeName} · Shape &amp; Border</h1>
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
                    borderRadius: \`var(\${r})\`,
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
`,

    'stories/foundations/Elevation.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import tokensIndex from "../../generated/tokens-index.json";
import { ProductBadge } from "../../components/data-display";

${TOKEN_HELPER_SNIPPET}

const meta: Meta = {
  title: "Foundations/Elevation",
  parameters: { layout: "fullscreen" },
};
export default meta;

export const Default: StoryObj = {
  render: () => (
    <div className="mx-auto max-w-5xl space-y-5 p-6 font-sans text-foreground">
      <div className="border-b border-border pb-3">
        <h1 className="text-[18px] font-emphasis">${safeName} · Elevation &amp; Shadows</h1>
        <p className="text-[12px] text-muted-foreground">按卡片 / 悬浮面板 / 弹窗三层阴影强度实测分级</p>
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        {["--shadow-low", "--shadow-med", "--shadow-high"].map((tok) => {
          const info = getTokenInfo(tok);
          return (
            <div
              key={tok}
              className="flex min-h-[128px] flex-col items-center justify-center gap-2 rounded-card border border-border bg-background p-4 text-center"
              style={{ boxShadow: \`var(\${tok})\` }}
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
`,

    'stories/foundations/Motion.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import tokensIndex from "../../generated/tokens-index.json";
import { ProductButton } from "../../components/actions-nav";
import { ProductBadge } from "../../components/data-display";

${TOKEN_HELPER_SNIPPET}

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
            <h1 className="text-[18px] font-emphasis">${safeName} · Motion &amp; Interaction States</h1>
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
                      transition: \`transform var(\${d}) var(--ease-smooth)\`,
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
`,

    'stories/foundations/IconsAndIllustrations.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import tokensIndex from "../../generated/tokens-index.json";
import { ProductBadge } from "../../components/data-display";

${TOKEN_HELPER_SNIPPET}

const DETECTED_ICONS: string[] = ${iconsJson};
const DETECTED_LOGOS: { kind: string; ref: string }[] = ${logosJson};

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
          <h1 className="text-[18px] font-emphasis">${safeName} · Icons &amp; Brand Assets</h1>
          <p className="text-[12px] text-muted-foreground">
            图标体系 <span className="font-mono">${escapeTs(iconLibrary)}</span> · 默认尺寸 <span className="font-mono">{iconMd.value}</span>（{iconMd.trust}） · 描边粗细 <span className="font-mono">{strokeW.value}</span>（{strokeW.trust}）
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
`,
  };
}

module.exports = { generateFoundationsStories };
