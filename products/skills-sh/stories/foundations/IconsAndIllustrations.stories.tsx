import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";

const DETECTED_ICONS: string[] = ["menu","x","search","sparkles"];
const DETECTED_LOGOS: { kind: string; ref: string }[] = [{"kind":"favicon","ref":"/favicon.ico?favicon.3fpu2ql9ns1a0.ico"},{"kind":"og:image","ref":"https://www.skills.sh/og.jpeg"},{"kind":"inline-header-svg","ref":"已提取 2 段导航区真实内联矢量 SVG Logo（已生成 components/brand-logo.tsx）"}];

const meta: Meta = {
  title: "Foundations/Icons & Illustrations",
  parameters: { layout: "fullscreen" },
};
export default meta;

export const Default: StoryObj = {
  render: () => (
    <div className="mx-auto max-w-4xl space-y-6 p-6 font-sans text-foreground">
      <div className="border-b border-border pb-3">
        <h1 className="text-[18px] font-[440]">Skills.sh · Icons &amp; Brand Assets</h1>
        <p className="text-[12px] text-muted-foreground">检测图标体系：<span className="font-mono">lucide</span> · 实测检出 {DETECTED_ICONS.length} 个图标</p>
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
