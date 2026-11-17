import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Combobox } from "@/components/ui/combobox";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Cpu, Server, Building2 } from "lucide-react";

/**
 * ## MDSS Agent 规范摘要 (Combobox)
 *
 * - **核心铁律**：用于选项数量较多（>10项）或需要打字即时模糊检索的单选场景（如算力实例规格、租户/人员切换）。
 * - **视觉风格**：标准 36px (`h-9`) 与 40px (`h-10`) 触发框，浅灰细框，右侧内嵌 ChevronsUpDown 箭头。
 * - **反模式**：少于 5 项的固定枚举严禁滥用 Combobox（改用 Select 或 RadioGroup）。
 */
const meta = {
  title: "Components/Combobox",
  component: Combobox,
  parameters: {
    layout: "centered",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/6AExmD4DmJ0I8gHjfvQDri/MoArk",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则
1. **输入即检索**：基于 Popover + Command 构建，支持拼音首字母/英文模糊匹配。
2. **复合信息承载**：支持在触发器与下拉选项内渲染人员头像（Avatar）、硬件图标（Icon）及角色徽标（Badge）。
3. **规范尺寸**：常规表单统一使用 \`h-9\` (36px)，工作区顶部租户切换使用 \`h-10\` (40px)。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Combobox>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 算力市场创建实例规格选择
const computeOptions = [
  {
    value: "a100-80gb",
    label: "NVIDIA A100 SXM4 (80GB)",
    description: "80GB HBM2e · 312 TFLOPS · 适用于万亿参数大模型微调",
    icon: <Cpu className="h-4 w-4 text-emerald-600" />,
    badge: <Badge variant="secondary" className="text-[10px] h-4 px-1">现货充足</Badge>,
    keywords: ["nvidia", "a100", "80g", "gpu", "算力"],
  },
  {
    value: "h100-80gb",
    label: "NVIDIA H100 PCIe (80GB)",
    description: "80GB HBM3 · 1,513 TFLOPS · Transformer 极速加速引擎",
    icon: <Cpu className="h-4 w-4 text-blue-600" />,
    badge: <Badge variant="secondary" className="text-[10px] h-4 px-1 text-primary">极速推荐</Badge>,
    keywords: ["h100", "nvidia", "80g", "hopper"],
  },
  {
    value: "rtx-4090",
    label: "NVIDIA RTX 4090 (24GB)",
    description: "24GB G6X · 82.6 TFLOPS · 消费级轻量微调与量化推理首选",
    icon: <Server className="h-4 w-4 text-amber-600" />,
    badge: <Badge variant="outline" className="text-[10px] h-4 px-1">经济实惠</Badge>,
    keywords: ["4090", "rtx", "24g", "推理"],
  },
  {
    value: "v100-32gb",
    label: "NVIDIA V100S (32GB)",
    description: "32GB HBM2 · 130 TFLOPS · 传统深度学习科研与实验",
    icon: <Server className="h-4 w-4 text-slate-500" />,
    disabled: true,
    badge: <Badge variant="outline" className="text-[10px] h-4 px-1 text-muted-foreground">已售罄</Badge>,
    keywords: ["v100", "32g"],
  },
];

export const InstanceSpecificationSelect: Story = {
  render: () => {
    const [val, setVal] = React.useState("a100-80gb");
    return (
      <div className="w-96 space-y-2">
        <label className="text-xs font-semibold text-muted-foreground uppercase">
          选择算力实例规格
        </label>
        <Combobox
          options={computeOptions}
          value={val}
          onValueChange={setVal}
          placeholder="请选择 GPU 算力机型..."
          searchPlaceholder="输入型号如 A100, 4090..."
          clearable
        />
        <p className="text-xs text-muted-foreground">
          当前选中: <span className="font-mono text-foreground">{val || "未选择"}</span>
        </p>
      </div>
    );
  },
};

// 2. 租户与组织人员切换 (带头像与角色 Badge)
const memberOptions = [
  {
    value: "usr-01",
    label: "李晨 (Chen Li)",
    description: "chen.li@moark.ai · 基础设施架构师",
    icon: (
      <Avatar className="h-5 w-5 text-[10px]">
        <AvatarFallback className="bg-primary/10 text-primary">LC</AvatarFallback>
      </Avatar>
    ),
    badge: <Badge variant="secondary" className="text-[10px] h-4 px-1">Owner</Badge>,
  },
  {
    value: "usr-02",
    label: "王雪 (Sherry Wang)",
    description: "sherry.wang@moark.ai · 算法工程师",
    icon: (
      <Avatar className="h-5 w-5 text-[10px]">
        <AvatarFallback className="bg-emerald-500/10 text-emerald-600">SW</AvatarFallback>
      </Avatar>
    ),
    badge: <Badge variant="outline" className="text-[10px] h-4 px-1">Admin</Badge>,
  },
  {
    value: "usr-03",
    label: "张博 (Bob Zhang)",
    description: "bob.zhang@moark.ai · 研发工程师",
    icon: (
      <Avatar className="h-5 w-5 text-[10px]">
        <AvatarFallback className="bg-blue-500/10 text-blue-600">BZ</AvatarFallback>
      </Avatar>
    ),
    badge: <Badge variant="outline" className="text-[10px] h-4 px-1">Member</Badge>,
  },
];

export const TenantOrUserSwitch: Story = {
  render: () => {
    const [selected, setSelected] = React.useState("usr-01");
    return (
      <div className="w-80 space-y-2">
        <label className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-1.5">
          <Building2 className="h-3.5 w-3.5" /> 团队操作人员切换
        </label>
        <Combobox
          options={memberOptions}
          value={selected}
          onValueChange={setSelected}
          size="lg"
          placeholder="切换负责人..."
          searchPlaceholder="搜索姓名或邮箱..."
        />
      </div>
    );
  },
};

// 3. 尺寸变体对比 (Default h-9 vs Large h-10)
export const SizeVariants: Story = {
  render: () => (
    <div className="w-80 space-y-4">
      <div className="space-y-1.5">
        <span className="text-xs text-muted-foreground font-mono">size="sm" (h-8 / 32px)</span>
        <Combobox size="sm" options={computeOptions} placeholder="紧凑尺寸..." />
      </div>
      <div className="space-y-1.5">
        <span className="text-xs text-muted-foreground font-mono">size="default" (h-9 / 36px) - 标准表单</span>
        <Combobox size="default" options={computeOptions} defaultValue="h100-80gb" />
      </div>
      <div className="space-y-1.5">
        <span className="text-xs text-muted-foreground font-mono">size="lg" (h-10 / 40px) - 顶栏/门户切换</span>
        <Combobox size="lg" options={computeOptions} defaultValue="a100-80gb" />
      </div>
    </div>
  ),
};

// 4. 禁用状态
export const Disabled: Story = {
  render: () => (
    <div className="w-80">
      <Combobox
        disabled
        options={computeOptions}
        defaultValue="a100-80gb"
        placeholder="只读锁定规格"
      />
    </div>
  ),
};
