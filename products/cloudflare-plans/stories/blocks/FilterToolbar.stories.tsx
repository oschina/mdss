import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductFilterToolbar } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/FilterToolbar", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = {
  render: () => {
    const [f, setF] = React.useState("all");
    const [q, setQ] = React.useState("");
    return <ProductFilterToolbar filters={[{ id: "all", label: "All", count: 5 }, { id: "active", label: "Active", count: 3 }]} activeFilter={f} onFilterChange={setF} query={q} onQueryChange={setQ} sortLabel="Amount Desc" onToggleSort={() => {}} />;
  },
};
