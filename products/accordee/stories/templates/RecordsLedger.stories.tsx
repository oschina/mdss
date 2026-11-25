import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { RecordsLedgerPage } from "../../templates/records-ledger";
const meta: Meta<typeof RecordsLedgerPage> = { title: "Templates/RecordsLedger", component: RecordsLedgerPage, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof RecordsLedgerPage> = {};
