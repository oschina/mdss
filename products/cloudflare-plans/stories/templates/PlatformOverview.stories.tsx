import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { PlatformOverviewPage } from "../../templates/platform-overview";

const meta: Meta<typeof PlatformOverviewPage> = {
  title: "Templates/PlatformOverview",
  component: PlatformOverviewPage,
  parameters: { layout: "fullscreen" },
};
export default meta;

export const Default: StoryObj<typeof PlatformOverviewPage> = {};
