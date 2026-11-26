import * as React from "react";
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
        <h1 className="text-[18px] font-[440]">Cloudflare Plans · Spacing &amp; Layout Size</h1>
      </div>
      <div className="divide-y divide-border rounded-md border border-border">
        {SIZES.map((s) => (
          <div key={s.token} className="flex items-center gap-4 px-4 py-3">
            <div className="w-44 font-mono text-[12px] text-foreground">{s.token}</div>
            <div className="w-48 text-[12px] text-muted-foreground">{s.desc}</div>
            <div className="h-3 rounded bg-primary" style={{ width: `var(${s.token})` }} />
          </div>
        ))}
      </div>
    </div>
  ),
};
