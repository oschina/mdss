import type { Meta, StoryObj } from "@storybook/react";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Copy, RefreshCw, HelpCircle } from "lucide-react";

/**
 * ## MDSS Agent 规范摘要 (Tooltip)
 *
 * - **核心铁律**：用于为图标按钮、省略号截断文本或专有名词提供简短纯文本说明。
 * - **视觉风格**：反色深黑底（浅色下为 `--slate-900` 黑底白字），圆角 4px，200ms 防晃动延时。
 * - **反模式**：严禁在 Tooltip 内放置按钮、超链接或复杂交互（改用 Popover）。
 */
const meta = {
  title: "Components/Tooltip",
  component: Tooltip,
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
1. **纯文本**：Tooltip 仅用于短句释义，严禁塞入可点击交互元素。
2. **防晃眼**：触发延时保持默认 200ms，避免鼠标扫过视口时闪烁跳动。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 图标按钮的快捷说明
export const IconButtonTooltip: Story = {
  render: () => (
    <TooltipProvider delayDuration={200}>
      <div className="flex gap-4">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" size="icon">
              <Copy className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>复制 API 访问令牌至剪贴板</p>
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" size="icon">
              <RefreshCw className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>刷新当前实例健康状态</p>
          </TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  ),
};

// 2. 指标术语行内说明
export const TerminologyHelp: Story = {
  render: () => (
    <TooltipProvider delayDuration={200}>
      <div className="flex items-center gap-1.5 text-sm text-foreground">
        <span>首字时延 (TTFT): 180ms</span>
        <Tooltip>
          <TooltipTrigger asChild>
            <HelpCircle className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground cursor-pointer" />
          </TooltipTrigger>
          <TooltipContent>
            <p className="max-w-xs">Time To First Token，从服务端收到请求到输出第一个 Token 的物理耗时。</p>
          </TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  ),
};
