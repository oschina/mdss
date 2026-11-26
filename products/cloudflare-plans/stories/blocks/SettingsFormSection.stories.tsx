import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductSettingsFormSection } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/SettingsFormSection", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => {
    const [n, setN] = React.useState("Cloudflare Plans");
    const [s, setS] = React.useState(true);
    return <div className="w-[520px]"><ProductSettingsFormSection title="Workspace General Settings" description="Configure workspace name and automation rules" workspaceName={n} onWorkspaceNameChange={setN} autoSync={s} onAutoSyncChange={setS} /></div>;
  },
};
