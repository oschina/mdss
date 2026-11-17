import type { Meta, StoryObj } from "@storybook/react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { MoreHorizontal, Edit, Copy, RotateCw, Trash2, User, Settings, LogOut } from "lucide-react";

/**
 * ## MDSS Agent 规范摘要 (DropdownMenu)
 *
 * - **核心铁律**：用于展示可执行的动作集合（如用户头像菜单、表格行末尾操作菜单 `...`）。
 * - **菜单项规范**：单项高度统一为 32px (`h-8`)，支持图标前缀与快捷键指示。
 * - **反模式**：表单中的数据项下拉单选严禁使用 DropdownMenu（必须使用 Select）。
 */
const meta = {
  title: "Components/DropdownMenu",
  component: DropdownMenu,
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
1. **尺寸节奏**：单项高度严格保持 32px (\`h-8\`)，与控制台整体的高信息密度节奏完全契合。
2. **危险操作**：具有不可逆破坏性的操作（如删除/撤销）必须标注 \`destructive\` 属性，呈现醒目红色文字。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof DropdownMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 表格行末尾更多操作
export const TableRowActions: Story = {
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>操作项</DropdownMenuLabel>
        <DropdownMenuItem>
          <Copy className="mr-2 h-4 w-4" /> 复制 Endpoint URL
        </DropdownMenuItem>
        <DropdownMenuItem>
          <Edit className="mr-2 h-4 w-4" /> 编辑运行配额
        </DropdownMenuItem>
        <DropdownMenuItem>
          <RotateCw className="mr-2 h-4 w-4" /> 重启推理容器
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive>
          <Trash2 className="mr-2 h-4 w-4" /> 销毁实例
          <DropdownMenuShortcut>⌘⌫</DropdownMenuShortcut>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
};

// 2. 导航栏用户头像下拉菜单
export const UserAvatarMenu: Story = {
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <User className="h-4 w-4" /> 张工 (Admin)
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>我的工作区账号</DropdownMenuLabel>
        <DropdownMenuItem>
          <User className="mr-2 h-4 w-4" /> 个人中心
        </DropdownMenuItem>
        <DropdownMenuItem>
          <Settings className="mr-2 h-4 w-4" /> 团队偏好设置
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive>
          <LogOut className="mr-2 h-4 w-4" /> 退出登录
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
};
