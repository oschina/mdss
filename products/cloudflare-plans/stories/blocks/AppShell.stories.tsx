import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductAppShell } from "../../blocks/app-shell";
const meta: Meta = { title: "Blocks/AppShell", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <ProductAppShell>
      <div className="mx-auto w-full max-w-6xl px-6 py-8">
        <div className="rounded-card border border-border bg-surface-subtle p-6">
          <h1 className="text-heading font-emphasis text-foreground">AppShell Preview</h1>
          <p className="mt-2 text-label text-muted-foreground">Main canvas area reflecting measured shell geometry and spacing.</p>
        </div>
      </div>
    </ProductAppShell>
  ),
};
