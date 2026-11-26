import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { FaqAccordionSection } from "../../blocks/faq-accordion-section";
const meta: Meta = { title: "Blocks/FaqAccordionSection", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = { render: () => <FaqAccordionSection /> };
