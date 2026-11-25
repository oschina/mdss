import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { PurchaseRequestsPage } from "../../templates/purchase-requests";

const meta: Meta<typeof PurchaseRequestsPage> = {
  title: "Templates/PurchaseRequests",
  component: PurchaseRequestsPage,
  parameters: {
    layout: "fullscreen",
  },
};

export default meta;
type Story = StoryObj<typeof PurchaseRequestsPage>;

export const Default: Story = {};
