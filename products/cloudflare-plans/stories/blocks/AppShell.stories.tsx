import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductAppShell } from "../../blocks/app-shell";
import { ProductPageToolbar } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/AppShell", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <ProductAppShell>
      <ProductPageToolbar title="AppShell Preview (extracted)" />
      <div className="p-6 text-label text-muted-foreground">Main canvas area reflecting measured shell geometry and spacing.</div>
    </ProductAppShell>
  ),
};
