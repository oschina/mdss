import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { CustomerProofSection } from "../../blocks/customer-proof-section";
const meta: Meta = { title: "Blocks/CustomerProofSection", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = { render: () => <CustomerProofSection /> };
