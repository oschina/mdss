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

export const WithHeaderAndFooterSlots: Story = {
  render: () => (
    <div className="h-[750px] border rounded-lg overflow-hidden flex flex-col">
      <NavShell
        activePath="/models"
        header={
          <div className="w-full border-b border-border bg-slate-50/90 dark:bg-slate-900/60 py-5 px-6">
            <div className="max-w-7xl mx-auto flex items-center justify-between">
              <div>
                <h1 className="text-xl font-bold">通栏页面标头 (Full Width PageHeader)</h1>
                <p className="text-xs text-muted-foreground mt-1">横向 100% 贯穿右侧主视口，浅灰背景与底线紧贴侧栏与右边框</p>
              </div>
              <Button size="sm">通栏操作</Button>
            </div>
          </div>
        }
        footer={
          <div className="max-w-7xl mx-auto py-3.5 px-6 flex items-center justify-between">
            <span className="text-xs text-muted-foreground font-medium">底部吸底操作栏 (仅在右侧视口内部吸附，实色防透字)</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm">取消</Button>
              <Button size="sm">提交部署</Button>
            </div>
          </div>
        }
      >
        <div className="space-y-6">
          <p className="text-sm text-muted-foreground">
            主内容区处于中间独立滚动区域中，无论向上或向下滚动，通栏标头和吸底底栏都不会越界侵入左侧 Sidebar。
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i}>
                <CardHeader>
                  <CardTitle className="text-sm">内容卡片 #{i + 1}</CardTitle>
                  <CardDescription>用于演示滚动视口中的吸底与防穿透表现</CardDescription>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  实色背景 bg-white / bg-slate-900 彻底杜绝了 backdrop-blur 半透明导致的文字穿透重叠。
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </NavShell>
    </div>
  ),
};

