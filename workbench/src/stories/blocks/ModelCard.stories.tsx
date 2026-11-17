import type { Meta, StoryObj } from "@storybook/react";
import { ModelCard, ModelCardSkeleton } from "@/blocks/model-card";

/**
 * ## MDSS Agent 规范摘要 (ModelCard)
 *
 * - **核心铁律**：卡片重点营销挂标采用绝对贴角定位（`absolute top-0 right-0`），严禁降级为行内普通胶囊。
 * - **信息流排布**：卡片核心信息流必须保持“左图右两行（名称+紧随复制 / 价格行）”，严禁价格通栏截断。
 * - **微交互复位**：点击复制模型名称后，绿色对勾图标必须在 1.5 秒内自动复位。
 */
const meta = {
  title: "Blocks/ModelCard",
  component: ModelCard,
  parameters: {
    layout: "centered",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则
1. **绝对贴角**：推荐等营销角标必须使用 \`absolute top-0 right-0 rounded-bl\`，严禁塞进行内破坏标题与复制按钮的亲密性。
2. **左图右两行**：计费价格属于模型最核心属性之一，必须紧随标题垂直排布在 Logo 右侧。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof ModelCard>;

export default meta;
type Story = StoryObj<typeof meta>;

const MOCK_MODEL = {
  id: "deepseek-r1-distill",
  name: "DeepSeek-R1-Distill",
  provider: "DeepSeek",
  category: "text",
  inputPrice: "¥0.002 / 1k",
  outputPrice: "¥0.008 / 1k",
  description: "基于通用大语言模型精调的深度推理模型，在数学解题、代码生成与复杂 Agent 规划中具备优异推理性能。",
  tags: ["64K", "结构化输出", "思考推理"],
  isRecommended: true,
};

export const DefaultRecommended: Story = {
  args: {
    model: MOCK_MODEL,
  },
  render: (args) => (
    <div className="w-[360px]">
      <ModelCard {...args} />
    </div>
  ),
};

export const FreeModel: Story = {
  args: {
    model: {
      ...MOCK_MODEL,
      id: "qwen-2.5-coder",
      name: "Qwen-2.5-Coder-7B",
      provider: "Alibaba Cloud",
      isRecommended: false,
      isFree: true,
      description: "开源代码旗舰小钢炮，专注单测生成、跨文件上下文补全与多语言代码纠错。",
      tags: ["32K", "代码补全"],
    },
  },
  render: (args) => (
    <div className="w-[360px]">
      <ModelCard {...args} />
    </div>
  ),
};

export const LoadingSkeleton: Story = {
  args: {
    model: MOCK_MODEL,
  },
  render: () => (
    <div className="w-[360px]">
      <ModelCardSkeleton />
    </div>
  ),
};
