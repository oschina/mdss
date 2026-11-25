import type { Meta, StoryObj } from "@storybook/react";
import { BillingInvoices } from "@templates/billing-invoices/template";

const meta: Meta<typeof BillingInvoices> = {
  title: "Templates/BillingInvoices",
  component: BillingInvoices,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "**财务开票与计费中心模板**：100% 对齐 Figma 生产原稿 `开票申请` 模块。集成 InvoiceSummaryBanner、DateRangePicker 时间范围联动与开放式开票流水表格。",
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof BillingInvoices>;

export const Default: Story = {};
