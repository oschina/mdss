import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { HomeOverviewPage } from "../../templates/home-overview";
const meta: Meta<typeof HomeOverviewPage> = { title: "Templates/HomeOverview", component: HomeOverviewPage, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof HomeOverviewPage> = {};
