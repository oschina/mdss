import type { Meta, StoryObj } from "@storybook/react";
import { PageHeader } from "@/blocks/page-header";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

/**
 * ## MDSS Agent 规范摘要 (PageHeader)
 *
 * - **核心铁律**：每个页面标题区只配一个实心 Primary 按钮，次要操作必须使用 Outline 或 Ghost。
 */
const meta = {
  title: "Blocks/PageHeader",
  component: PageHeader,
  parameters: {
    layout: "padded",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System",
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof PageHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    title: "可用大模型广场",
    description: "浏览并一键部署官方及社区高品质开源模型，享受端到端高可用私有化推理与微调。",
  },
  render: (args) => (
    <div className="w-[720px] bg-card p-6 border rounded-lg">
      <PageHeader
        {...args}
        actions={
          <>
            <Button variant="outline" size="sm">导出模型列表</Button>
            <Button size="sm">
              <Plus className="w-4 h-4 mr-1.5" /> 部署自定义模型
            </Button>
          </>
        }
      />
    </div>
  ),
};
