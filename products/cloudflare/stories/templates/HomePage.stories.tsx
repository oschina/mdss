import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { HomePage } from "../../templates/home-page";
const meta: Meta<typeof HomePage> = { title: "Templates/HomePage", component: HomePage, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof HomePage> = {};
