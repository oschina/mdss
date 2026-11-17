import type { Meta, StoryObj } from "@storybook/react";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";

/**
 * ## MDSS Agent 规范摘要 (Accordion)
 *
 * - **核心铁律**：用于常见问题 FAQ、高级推理配置参数收起/展开，平滑 180 度旋转箭头。
 */
const meta = {
  title: "Components/Accordion",
  component: Accordion,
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
1. **适度折叠**：核心必填项禁止默认折叠在 Accordion 中，仅供高级次要参数使用。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Accordion>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. FAQ 典型折叠列表
export const FaqAccordion: Story = {
  args: {
    type: "single",
  },
  render: () => (
    <div className="w-[450px]">
      <Accordion type="single" collapsible className="w-full">
        <AccordionItem value="item-1">
          <AccordionTrigger>什么是 TokenRhythm 混合推理路由？</AccordionTrigger>
          <AccordionContent>
            混合推理路由会根据输入 Prompt 的复杂度动态分流，简单问答分流给轻量 4B 模型，深度逻辑推理自动路由至 70B/R1 旗舰模型。
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="item-2">
          <AccordionTrigger>闲时自动缩容至 0 会产生额外冷启动延迟吗？</AccordionTrigger>
          <AccordionContent>
            缩容至 0 期间不消耗任何 GPU 实例算力费用；首个请求到达时利用预置权重镜像可在 1.8 秒内极速预热。
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="item-3">
          <AccordionTrigger>支持通过标准 OpenAI SDK 无缝接入吗？</AccordionTrigger>
          <AccordionContent>
            100% 协议级兼容！仅需将 baseURL 更改为 https://api.moark.com/v1，其余代码一行无需修改。
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  ),
};
