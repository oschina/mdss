import type { Meta, StoryObj } from "@storybook/react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * ## MDSS Agent 规范摘要 (Select)
 *
 * - **核心铁律**：工具栏中的 Select 高度必须严格与 Input 齐平，统一锁定为 36px (`h-9`)。
 * - **适用场景**：适用于 3~10 项的离散有限选项集合（如排序方式、时间跨度、过滤状态）。
 * - **反模式**：超过 15 项且需即时打字筛选的场景严禁使用纯 Select（改用 Command / Combobox）。
 */
const meta = {
  title: "Components/Select",
  component: Select,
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
1. **统一高度**：Trigger 必须保持 \`h-9\` (36px)，不得出现 38px 或 40px 的散碎尺寸。
2. **两项互斥**：二元对立开关严禁使用 Select，必须使用 Switch 或 ToggleGroup。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 默认模型排序下拉菜单
export const DefaultSort: Story = {
  render: () => (
    <div className="w-56">
      <Select defaultValue="popular">
        <SelectTrigger>
          <SelectValue placeholder="选择排序方式" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>模型排序规则</SelectLabel>
            <SelectItem value="popular">最受欢迎 (Popular)</SelectItem>
            <SelectItem value="newest">最新上线 (Newest)</SelectItem>
            <SelectItem value="price-asc">价格由低到高</SelectItem>
            <SelectItem value="price-desc">价格由高到低</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  ),
};

// 2. 带分组的推理端点规格选择
export const GroupedSelect: Story = {
  render: () => (
    <div className="w-64">
      <Select defaultValue="gpu-a100">
        <SelectTrigger>
          <SelectValue placeholder="选择计算规格" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>高性能 GPU 算力</SelectLabel>
            <SelectItem value="gpu-h100">NVIDIA H100 (80GB SXM5)</SelectItem>
            <SelectItem value="gpu-a100">NVIDIA A100 (80GB PCIe)</SelectItem>
          </SelectGroup>
          <SelectGroup>
            <SelectLabel>通用型算力</SelectLabel>
            <SelectItem value="gpu-4090">GeForce RTX 4090 (24GB)</SelectItem>
            <SelectItem value="cpu-standard">Standard CPU (16C 64G)</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  ),
};

// 3. 禁用状态
export const Disabled: Story = {
  render: () => (
    <div className="w-56">
      <Select disabled defaultValue="locked">
        <SelectTrigger>
          <SelectValue placeholder="固定环境" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="locked">生产集群 (不可切换)</SelectItem>
        </SelectContent>
      </Select>
    </div>
  ),
};
