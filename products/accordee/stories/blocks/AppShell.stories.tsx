import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductAppShell } from "../../blocks/app-shell";
import { ProductPageToolbar } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/AppShell", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <ProductAppShell>
      <ProductPageToolbar title="AppShell 壳层预览 (extracted)" />
      <div className="p-6 text-label text-muted-foreground">主画布内容区（精准还原原站壳层几何与留白）。</div>
    </ProductAppShell>
  ),
};
