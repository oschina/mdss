import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { AiWorkspacePage } from "../../templates/ai-workspace";
const meta: Meta<typeof AiWorkspacePage> = { title: "Templates/AiWorkspace", component: AiWorkspacePage, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof AiWorkspacePage> = {};
