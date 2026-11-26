import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ResourcesHubPage } from "../../templates/resources-hub";
const meta: Meta<typeof ResourcesHubPage> = { title: "Templates/ResourcesHub", component: ResourcesHubPage, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof ResourcesHubPage> = {};
