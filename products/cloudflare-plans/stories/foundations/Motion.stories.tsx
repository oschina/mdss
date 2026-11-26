import * as React from "react";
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
          <h1 className="text-[18px] font-[440]">Cloudflare Plans · Motion &amp; Easing</h1>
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
                    transition: `transform var(${d}) var(--ease-smooth)`,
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
