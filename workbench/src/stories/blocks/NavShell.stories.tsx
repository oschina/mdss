import type { Meta, StoryObj } from "@storybook/react";
import { NavShell } from "@/blocks/nav-shell";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

/**
 * ## MDSS Agent 规范摘要 (NavShell)
 *
 * - **核心铁律**：控制台双壳整体骨架（顶栏 60px + 左侧栏 272px + 自适应主内容区）。
 */
const meta = {
  title: "Blocks/NavShell",
  component: NavShell,
  parameters: {
    layout: "fullscreen",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/6AExmD4DmJ0I8gHjfvQDri?node-id=24312-13801",
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof NavShell>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DefaultDashboardLayout: Story = {
  render: () => (
    <div className="h-[750px] border rounded-lg overflow-hidden flex flex-col">
      <NavShell
        navProps={{ currentOrg: "企业研发中心", orgType: "商业" }}
        sidebarProps={{ currentPath: "/models" }}
      >
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-xl font-bold">欢迎进入控制台</h2>
              <p className="text-xs text-muted-foreground">当前运行环境：生产集群华东-1</p>
            </div>
            <Button size="sm">快速开始</Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="p-4">
                <CardTitle className="text-sm">可用模型数</CardTitle>
                <CardDescription>当前已激活 32 款大模型</CardDescription>
              </CardHeader>
              <CardContent className="p-4 pt-0 font-mono text-2xl font-bold text-primary">
                32
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="p-4">
                <CardTitle className="text-sm">GPU 活跃节点</CardTitle>
                <CardDescription>并发负荷率 48%</CardDescription>
              </CardHeader>
              <CardContent className="p-4 pt-0 font-mono text-2xl font-bold text-emerald-600">
                16 Pods
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="p-4">
                <CardTitle className="text-sm">当月 Token 消耗</CardTitle>
                <CardDescription>额度结余 24.5M</CardDescription>
              </CardHeader>
              <CardContent className="p-4 pt-0 font-mono text-2xl font-bold text-foreground">
                75.5M
              </CardContent>
            </Card>
          </div>
        </div>
      </NavShell>
    </div>
  ),
};
