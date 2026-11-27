import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { SolutionsPage } from "../../templates/solutions-page";
const meta: Meta<typeof SolutionsPage> = { title: "Templates/SolutionsPage", component: SolutionsPage, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof SolutionsPage> = {};
