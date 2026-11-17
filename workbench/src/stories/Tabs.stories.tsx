import type { Meta, StoryObj } from "@storybook/react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";

/**
 * ## MDSS Agent 规范摘要 (Tabs)
 *
 * - **核心铁律**：用于页面内部多子视图的无刷新平级切换（如代码多语言、配置分组）。
 * - **尺寸与高度**：胶囊槽高度严格统一为 36px (`h-9`)，内嵌触发项 14px 字号。
 * - **反模式**：会触发整页 URL 重定向跳转的外部主航道严禁使用 Tabs。
 */
const meta = {
  title: "Components/Tabs",
  component: Tabs,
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
1. **统一高度**：TabsList 严格使用 \`h-9\`，与整个系统的 Toolbar/Input/Select 保持绝对水平韵律。
2. **激活反衬**：胶囊激活项采用白底加微投影（深色模式下卡片底加白字），形成清脆浮起质感。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 代码多语言切换场景
export const CodeSnippetTabs: Story = {
  render: () => (
    <Tabs defaultValue="curl" className="w-[420px]">
      <div className="flex items-center justify-between pb-2">
        <span className="text-xs font-semibold text-muted-foreground uppercase">API 调用范式</span>
        <TabsList>
          <TabsTrigger value="curl">cURL</TabsTrigger>
          <TabsTrigger value="python">Python</TabsTrigger>
          <TabsTrigger value="nodejs">Node.js</TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="curl">
        <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto">
{`curl https://api.moark.com/v1/chat/completions \\
  -H "Authorization: Bearer $MOARK_API_KEY" \\
  -d '{"model": "deepseek-v3", "stream": true}'`}
        </pre>
      </TabsContent>

      <TabsContent value="python">
        <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto">
{`from openai import OpenAI
client = OpenAI(base_url="https://api.moark.com/v1")
resp = client.chat.completions.create(
    model="deepseek-v3",
    messages=[{"role": "user", "content": "Hello"}]
)`}
        </pre>
      </TabsContent>

      <TabsContent value="nodejs">
        <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto">
{`import OpenAI from "openai";
const client = new OpenAI({ baseURL: "https://api.moark.com/v1" });
const resp = await client.chat.completions.create({
  model: "deepseek-v3",
  messages: [{ role: "user", content: "Hello" }],
});`}
        </pre>
      </TabsContent>
    </Tabs>
  ),
};

// 2. 控制台面板视图切换
export const PanelViewTabs: Story = {
  render: () => (
    <Card className="w-[400px]">
      <CardHeader className="pb-3">
        <CardTitle>模型治理概览</CardTitle>
        <CardDescription>按不同指标维度查看集群健康度</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="throughput" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="throughput">实时吞吐 (TPS)</TabsTrigger>
            <TabsTrigger value="latency">P99 延迟 (Latency)</TabsTrigger>
          </TabsList>
          <TabsContent value="throughput" className="pt-3 text-sm text-muted-foreground">
            当前集群全量平均每秒输出 1,842 Tokens，整体负荷 64%。
          </TabsContent>
          <TabsContent value="latency" className="pt-3 text-sm text-muted-foreground">
            首字响应 (TTFT) 210ms，流式分块平均间隔 14ms。
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  ),
};
