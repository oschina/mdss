import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { RecordDetailPage } from "../../templates/record-detail";
const meta: Meta<typeof RecordDetailPage> = { title: "Templates/RecordDetail", component: RecordDetailPage, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof RecordDetailPage> = {};
