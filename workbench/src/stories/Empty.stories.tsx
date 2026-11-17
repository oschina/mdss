import type { Meta, StoryObj } from "@storybook/react";
import {
  Empty,
  EmptyIcon,
  EmptyTitle,
  EmptyDescription,
  EmptyAction,
} from "@/components/ui/empty";
import { Button } from "@/components/ui/button";
import { SearchX, KeyRound, ServerOff } from "lucide-react";

/**
 * ## MDSS Agent 规范摘要 (Empty)
 *
 * - **核心铁律**：空状态只提供次要/重置操作，严禁放置 Primary 实心主按钮（AGENTS.md 强制规则）。
 * - **视觉风格**：虚线中性外边框、淡灰圆底图标、16px 标题与 14px 弱化解释文案。
 * - **反模式**：数据初次加载中严禁使用 Empty（改用 Skeleton）。
 */
const meta = {
  title: "Components/Empty",
  component: Empty,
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
1. **主次严谨**：空状态（如搜索无结果）下的“重置筛选”引导必须使用 Outline 或 Subtle，绝不能放 Primary 抢占页面焦点。
2. **防歧义**：明确告知用户为何为空（无数据 vs 筛选无匹配）。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Empty>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 搜索与筛选无结果 (最经典 Empty 场景)
export const SearchNoResults: Story = {
  render: () => (
    <Empty className="w-[480px]">
      <EmptyIcon>
        <SearchX className="h-6 w-6" />
      </EmptyIcon>
      <EmptyTitle>未找到匹配的模型服务</EmptyTitle>
      <EmptyDescription>
        尝试更换搜索关键字，或重置现有的标签分类筛选条件。
      </EmptyDescription>
      <EmptyAction>
        <Button variant="outline" size="sm">重置筛选条件</Button>
      </EmptyAction>
    </Empty>
  ),
};

// 2. 初次使用尚未创建资源
export const NoApiKeyCreated: Story = {
  render: () => (
    <Empty className="w-[480px]">
      <EmptyIcon>
        <KeyRound className="h-6 w-6" />
      </EmptyIcon>
      <EmptyTitle>暂无 API 密钥</EmptyTitle>
      <EmptyDescription>
        您尚未为当前工作区生成任何访问密钥。创建密钥后即可在本地代码或 Agent 工作流中调用。
      </EmptyDescription>
      <EmptyAction>
        <Button variant="outline" size="sm">查阅接入文档</Button>
      </EmptyAction>
    </Empty>
  ),
};

// 3. 实例离线容灾提示
export const InstanceOffline: Story = {
  render: () => (
    <Empty className="w-[480px]">
      <EmptyIcon>
        <ServerOff className="h-6 w-6" />
      </EmptyIcon>
      <EmptyTitle>暂无活跃的计算节点</EmptyTitle>
      <EmptyDescription>
        当前集群中所有 GPU 容器均已按调度策略进入休眠缩容态。
      </EmptyDescription>
      <EmptyAction>
        <Button variant="subtle" size="sm">唤醒实例</Button>
      </EmptyAction>
    </Empty>
  ),
};
