import type { Meta, StoryObj } from "@storybook/react";
import { FilterChipGroup } from "@/blocks/filter-chip-group";

/**
 * ## MDSS Agent 规范摘要 (FilterChipGroup)
 *
 * - **核心铁律**：用于全量模型、任务等多分类维度的横向快速切换。
 */
const meta = {
  title: "Blocks/FilterChipGroup",
  component: FilterChipGroup,
  parameters: {
    layout: "padded",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System",
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof FilterChipGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

const CATEGORIES = [
  { id: "all", label: "全部", count: 86 },
  { id: "decision", label: "决策模型", count: 8 },
  { id: "text", label: "文本生成", count: 32 },
  { id: "code", label: "AI 编程模型", count: 12 },
  { id: "vision", label: "视觉模型", count: 14 },
  { id: "multimodal", label: "语音多模态", count: 8 },
  { id: "embedding", label: "向量化与重排", count: 11 },
];

export const Default: Story = {
  args: {
    items: CATEGORIES,
    selectedId: "all",
    onSelect: () => {},
  },
  render: (args) => (
    <div className="w-[720px] p-4 border rounded-lg bg-card">
      <FilterChipGroup {...args} />
    </div>
  ),
};
