import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { SasePage } from "../../templates/sase-page";
const meta: Meta<typeof SasePage> = { title: "Templates/SasePage", component: SasePage, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof SasePage> = {};
