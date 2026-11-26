import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { SolutionsSasePage } from "../../templates/solutions-sase";
const meta: Meta<typeof SolutionsSasePage> = { title: "Templates/SolutionsSase", component: SolutionsSasePage, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof SolutionsSasePage> = {};
