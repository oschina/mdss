import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { FeatureComparisonMatrix } from "../../blocks/feature-comparison-matrix";

const meta: Meta = {
  title: "Blocks/FeatureComparisonMatrix",
  parameters: { layout: "fullscreen" },
};
export default meta;

export const Default: StoryObj = {
  render: () => (
    <div className="py-8">
      <FeatureComparisonMatrix />
    </div>
  ),
};
