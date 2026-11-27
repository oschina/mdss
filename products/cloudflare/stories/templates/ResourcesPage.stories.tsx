import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ResourcesPage } from "../../templates/resources-page";
const meta: Meta<typeof ResourcesPage> = { title: "Templates/ResourcesPage", component: ResourcesPage, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof ResourcesPage> = {};
