import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductsPage } from "../../templates/products-page";
const meta: Meta<typeof ProductsPage> = { title: "Templates/ProductsPage", component: ProductsPage, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof ProductsPage> = {};
