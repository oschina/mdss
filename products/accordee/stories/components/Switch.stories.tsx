import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductSwitch } from "../../components/forms";

const meta: Meta = {
  title: "Components/Forms/Switch",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    const [c, setC] = React.useState(true);
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="success">Extracted from site</ProductBadge><span className="font-mono">命中: /workflows, /settings/general</span></div>
        <div className="flex flex-col gap-2.5"><ProductSwitch checked={c} onChange={setC} label="启用 AI 自动对账" /><ProductSwitch checked={true} onChange={() => {}} disabled label="禁用开启态" /><ProductSwitch checked={false} onChange={() => {}} disabled label="禁用关闭态" /></div>
      </div>
    );
  },
};
