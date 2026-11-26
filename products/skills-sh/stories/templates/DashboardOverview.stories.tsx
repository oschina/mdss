import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { DashboardOverviewPage } from "../../templates/dashboard-overview";
const meta: Meta<typeof DashboardOverviewPage> = { title: "Templates/DashboardOverview", component: DashboardOverviewPage, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof DashboardOverviewPage> = {};
