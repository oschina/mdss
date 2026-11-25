import type { Meta, StoryObj } from "@storybook/react";
import { ConsoleOverview } from "@templates/console-overview/template";

const meta: Meta<typeof ConsoleOverview> = {
  title: "Templates/ConsoleOverview",
  component: ConsoleOverview,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "**工作台全局总览模板**：100% 对齐 Figma 生产原稿 `工作台 (0:1 / 923:11603)`。集成指标网格、时序趋势图、配额健康度与开放式实例表格，严格落实单页唯一 Primary 铁律。",
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof ConsoleOverview>;

export const Default: Story = {
  args: {
    userName: "Alex Chen (Tech Lead)",
  },
};

export const CustomAdmin: Story = {
  args: {
    userName: "MoArk Administrator",
  },
};
