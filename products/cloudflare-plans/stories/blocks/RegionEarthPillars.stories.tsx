import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { RegionEarthPillars } from "../../blocks/region-earth-pillars";
const meta: Meta = { title: "Blocks/RegionEarthPillars", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = { render: () => <RegionEarthPillars /> };
