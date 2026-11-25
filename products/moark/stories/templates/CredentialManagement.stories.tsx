import type { Meta, StoryObj } from "@storybook/react";
import { CredentialManagement } from "@templates/credential-management/template";

const meta: Meta<typeof CredentialManagement> = {
  title: "Templates/CredentialManagement",
  component: CredentialManagement,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "**API 密钥与凭证治理模板**：100% 对齐 Figma 生产原稿 `API Keys (268:1052)`。集成单页唯一创建主按钮、开放式数据表格、Secret 单次展示高危告警横幅与 1.8s 微交互复位。",
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof CredentialManagement>;

export const Default: Story = {};
