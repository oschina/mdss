import type { Meta, StoryObj } from "@storybook/react";
import { ResourceMarket } from "@templates/resource-market/template";

const meta: Meta<typeof ResourceMarket> = {
  title: "Templates/ResourceMarket",
  component: ResourceMarket,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "**算力与模型资源市场模板**：100% 对齐 Figma 生产原稿 `可用模型 (314:6223)`。集成 18 维分类胶囊、36px 齐平工具栏、贴角营销卡片流与无结果空态重置。",
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof ResourceMarket>;

export const Default: Story = {};
