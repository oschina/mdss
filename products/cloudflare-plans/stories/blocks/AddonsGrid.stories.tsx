import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { AddonsGrid } from "../../blocks/addons-grid";
const meta: Meta = { title: "Blocks/AddonsGrid", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = { render: () => <AddonsGrid /> };
