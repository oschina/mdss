import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ComparisonTable } from "../../blocks/marketing-blocks";
const meta: Meta<typeof ComparisonTable> = { title: "Blocks/ComparisonTable", component: ComparisonTable, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof ComparisonTable> = { render: () => <ComparisonTable title="Basin" description="Monthly included usage." items={[{name:"Basin Pipelines",detail:"Monthly included usage"},{name:"Basin Catalog",detail:"Monthly included usage"}]} /> };
