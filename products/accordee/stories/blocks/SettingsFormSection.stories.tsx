import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductSettingsFormSection } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/SettingsFormSection", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => {
    const [n, setN] = React.useState("Locally inc.");
    const [s, setS] = React.useState(true);
    return <div className="w-[520px]"><ProductSettingsFormSection title="工作区常规设置" description="配置名称与自动化规则" workspaceName={n} onWorkspaceNameChange={setN} autoSync={s} onAutoSyncChange={setS} /></div>;
  },
};
