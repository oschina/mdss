import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductSideNav, DEFAULT_NAV_GROUPS } from "../../blocks/app-shell";
const meta: Meta = { title: "Blocks/SideNav", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => {
    const [active, setActive] = React.useState(DEFAULT_NAV_GROUPS[0]?.items[0]?.id || "");
    return (
      <div className="flex h-[560px] w-[212px] flex-col rounded-card border border-border bg-sidebar-bg p-1.5 shadow-low">
        <ProductSideNav groups={DEFAULT_NAV_GROUPS} activeNavId={active} onSelectNav={setActive} />
      </div>
    );
  },
};
