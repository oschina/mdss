import type { Meta, StoryObj } from "@storybook/react";
import { AccordeeContractsLedgerPage } from "../../templates/contracts-ledger";

const meta: Meta<typeof AccordeeContractsLedgerPage> = {
  title: "Templates/ContractsLedger",
  component: AccordeeContractsLedgerPage,
  parameters: {
    layout: "fullscreen",
  },
};

export default meta;
type Story = StoryObj<typeof AccordeeContractsLedgerPage>;

export const Default: Story = {};
