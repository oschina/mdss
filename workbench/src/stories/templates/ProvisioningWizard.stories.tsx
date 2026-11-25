import type { Meta, StoryObj } from "@storybook/react";
import { ProvisioningWizard } from "@templates/provisioning-wizard/template";

const meta: Meta<typeof ProvisioningWizard> = {
  title: "Templates/ProvisioningWizard",
  component: ProvisioningWizard,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "**算力选配与部署向导模板**：100% 对齐 Figma 生产原稿 `算力市场 / 容器配置`。集成 Stepper 步骤导航、ConfigSpecSelector 规格卡片单选、Upload 文件拖拽上传与向导底部推进栏。",
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof ProvisioningWizard>;

export const Default: Story = {};
