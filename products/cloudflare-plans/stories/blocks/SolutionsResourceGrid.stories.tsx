import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { SolutionsResourceGrid } from "../../blocks/solutions-resource-grid";
const meta: Meta = { title: "Blocks/SolutionsResourceGrid", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = { render: () => <SolutionsResourceGrid /> };
