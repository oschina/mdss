import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { WorkspaceSettingsPage } from "../../templates/workspace-settings";
const meta: Meta<typeof WorkspaceSettingsPage> = { title: "Templates/WorkspaceSettings", component: WorkspaceSettingsPage, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof WorkspaceSettingsPage> = {};
