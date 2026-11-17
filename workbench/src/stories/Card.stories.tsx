import type { Meta, StoryObj } from "@storybook/react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Copy, ExternalLink } from "lucide-react";

/**
 * ## MDSS Agent 规范摘要 (Card)
 *
 * - **核心铁律**：严禁嵌套 Card（禁止在 Card 内部再套 Card，破坏视觉阶梯）。
 * - **营销挂标**：重点营销挂标必须采用绝对贴角定位（\`absolute top-0 right-0\`），营造强视觉吸引。
 * - **信息流排布**：模型类卡片核心信息流严格保持“左图右两行（名称+复制按钮 / 价格行）”，严禁价格通栏断层。
 */
const meta = {
  title: "Components/Card",
  component: Card,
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
1. **防套娃**：若需要二级分区，使用细分割线或灰底背景块，严禁塞入子 Card。
2. **内边距**：网格业务卡片严格使用 \`p-4\` (16px)，通用大看板使用 \`p-6\` (24px)。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 标准容器卡片
export const StandardCard: Story = {
  render: () => (
    <Card className="w-[380px]">
      <CardHeader>
        <CardTitle>Token 计费配额包</CardTitle>
        <CardDescription>企业标准团队专属额度与并发吞吐限制设置</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-muted-foreground">
        <div className="flex justify-between py-1 border-b border-border">
          <span>总调用限额</span>
          <span className="font-mono font-medium text-foreground">10,000,000 Tokens</span>
        </div>
        <div className="flex justify-between py-1 border-b border-border">
          <span>当前并发实例数</span>
          <span className="font-mono font-medium text-foreground">16 Pods</span>
        </div>
      </CardContent>
      <CardFooter className="flex justify-end gap-2">
        <Button variant="outline" size="sm">配置规则</Button>
        <Button size="sm">升级规格</Button>
      </CardFooter>
    </Card>
  ),
};

// 2. 真实业务模型卡片切片 (遵循绝对贴角挂标与双行价格流)
export const ModelCardSlice: Story = {
  render: () => (
    <Card className="relative w-[360px] p-4 overflow-hidden hover:border-slate-400 dark:hover:border-slate-600 transition-all cursor-pointer">
      {/* 绝对贴角推荐挂标 (严格遵循 AGENTS.md 规范) */}
      <div className="absolute top-0 right-0">
        <div className="bg-amber-500 text-white text-[11px] font-medium px-2 py-0.5 rounded-bl shadow-sm">
          推荐
        </div>
      </div>

      {/* 头部信息流: 左图右两行 */}
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-primary flex items-center justify-center shrink-0 border border-blue-200/50">
          <Sparkles className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0 pr-8">
          <div className="flex items-center gap-1.5">
            <h4 className="font-semibold text-sm truncate text-foreground">DeepSeek-R1-Distill</h4>
            <button className="text-muted-foreground hover:text-foreground shrink-0 p-0.5" title="复制模型名称">
              <Copy className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
            <span>DeepSeek</span>
            <span>•</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-medium font-mono">¥0.002 / 1k</span>
          </div>
        </div>
      </div>

      {/* 描述与标签 */}
      <p className="text-xs text-muted-foreground mt-3 line-clamp-2 leading-relaxed">
        基于通用大模型微调的极速推理模型，在编程、数学与长上下文推理中表现卓越。
      </p>

      {/* 底部属性与操作 */}
      <div className="flex items-center justify-between mt-4 pt-3 border-t border-border">
        <div className="flex items-center gap-1.5">
          <Badge variant="secondary">64K 上下文</Badge>
          <Badge variant="running">运行中</Badge>
        </div>
        <Button variant="ghost" size="sm" className="h-7 text-xs px-2">
          部署实例 <ExternalLink className="w-3 h-3 ml-1" />
        </Button>
      </div>
    </Card>
  ),
};
