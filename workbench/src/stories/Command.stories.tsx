import type { Meta, StoryObj } from "@storybook/react";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
} from "@/components/ui/command";
import { Calculator, Calendar, Smile, User } from "lucide-react";

/**
 * ## MDSS Agent 规范摘要 (Command)
 *
 * - **核心铁律**：基于 cmdk 构建，用于全局命令面板 (⌘K) 或海量数据模糊检索 Combobox。
 */
const meta = {
  title: "Components/Command",
  component: Command,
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
1. **海量搜索选择**：选项多于 15 项且需即时打字过滤时改用 Command，严禁使用原生 Select。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Command>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 命令面板
export const Palette: Story = {
  render: () => (
    <div className="w-[420px] rounded-lg border border-border shadow-md">
      <Command>
        <CommandInput placeholder="输入命令或搜索模型..." />
        <CommandList>
          <CommandEmpty>未找到相关指令或模型。</CommandEmpty>
          <CommandGroup heading="常用快捷操作">
            <CommandItem>
              <Calendar className="mr-2 h-4 w-4" />
              <span>部署推理端点</span>
              <CommandShortcut>⌘D</CommandShortcut>
            </CommandItem>
            <CommandItem>
              <Smile className="mr-2 h-4 w-4" />
              <span>新建微调任务</span>
            </CommandItem>
            <CommandItem>
              <Calculator className="mr-2 h-4 w-4" />
              <span>Token 账单计算器</span>
            </CommandItem>
          </CommandGroup>
          <CommandGroup heading="导航直达">
            <CommandItem>
              <User className="mr-2 h-4 w-4" />
              <span>个人安全中心</span>
              <CommandShortcut>⌘P</CommandShortcut>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </div>
  ),
};
