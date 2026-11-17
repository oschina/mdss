import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import {
  ConfigSpecSelector,
  ConfigSpecSelectorSkeleton,
  DEFAULT_CONFIG_SPECS,
  type ConfigSpecItem,
} from "@/blocks/config-spec-selector";

/**
 * ## MDSS Agent 规范摘要 (ConfigSpecSelector)
 *
 * - **生产溯源**：基于生产原稿 `Node 17437:45854 / 1:63715` (6AExmD4DmJ0I8gHjfvQDri)。
 * - **卡片式单选**：网格排布 (`grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4`)。
 * - **选中高亮**：选中项严格使用蓝边双像素边框与微蓝底衬 (`border-2 border-primary bg-blue-50/25`)，右上角伴随实心对勾正圆。
 * - **售罄禁用**：售罄或库存不足规格采用 `opacity-60 cursor-not-allowed border-dashed` 样式，徽标标明「已售罄」，不可选中。
 * - **即时费用换算**：底部配套时长预设胶囊（1h/8h/24h/7d/30d）与等宽大字动态预估费用 (`text-2xl font-mono font-bold text-primary`)。
 */
const meta = {
  title: "Blocks/ConfigSpecSelector",
  component: ConfigSpecSelector,
  parameters: {
    layout: "padded",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/6AExmD4DmJ0I8gHjfvQDri/MoArk?node-id=17437-45854",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则
1. **选中态强化**：选中规格卡片必须使用 \`border-2 border-primary\` 与对勾标记，严禁使用弱灰色边框导致用户无法判断当前选中规格。
2. **售罄隔离**：售罄实例禁止被用户点击选中，必须明确附带 \`border-dashed\` 与「已售罄」微标。
3. **等宽计费数字**：单价与预估总费用必须使用 \`font-mono font-bold\`，确保不同时长切换时排版无跳动。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof ConfigSpecSelector>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    specs: DEFAULT_CONFIG_SPECS,
    showCalculator: true,
  },
  render: (args) => (
    <div className="w-full max-w-6xl mx-auto">
      <ConfigSpecSelector {...args} />
    </div>
  ),
};

export const ControlledInteractive: Story = {
  render: () => {
    const [selectedId, setSelectedId] = useState("spec-4090-24g");
    const [durationHours, setDurationHours] = useState(24);

    return (
      <div className="w-full max-w-6xl mx-auto space-y-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground bg-muted/40 p-3 rounded border">
          <span>
            当前状态受控回调: ID = <code className="font-mono text-primary font-bold">{selectedId}</code>，时长 ={" "}
            <code className="font-mono text-primary font-bold">{durationHours} 小时</code>
          </span>
          <button
            type="button"
            className="text-xs text-primary underline"
            onClick={() => {
              setSelectedId("spec-a100-80g");
              setDurationHours(168);
            }}
          >
            一键重置为 A100 (7天)
          </button>
        </div>

        <ConfigSpecSelector
          specs={DEFAULT_CONFIG_SPECS}
          selectedId={selectedId}
          onSelect={(s) => setSelectedId(s.id)}
          durationHours={durationHours}
          onDurationChange={setDurationHours}
        />
      </div>
    );
  },
};

export const WithMultipleSoldOut: Story = {
  render: () => {
    const customSpecs: ConfigSpecItem[] = [
      {
        ...DEFAULT_CONFIG_SPECS[0],
        isSoldOut: true,
        badgeText: "售罄",
      },
      {
        ...DEFAULT_CONFIG_SPECS[1],
        isRecommended: true,
        badgeText: "推荐 · 现货充沛",
      },
      {
        ...DEFAULT_CONFIG_SPECS[2],
        isSoldOut: true,
      },
      {
        ...DEFAULT_CONFIG_SPECS[3],
        isSoldOut: false,
      },
    ];

    return (
      <div className="w-full max-w-6xl mx-auto">
        <ConfigSpecSelector
          specs={customSpecs}
          defaultSelectedId="spec-4090-24g"
        />
      </div>
    );
  },
};

export const AllSoldOut: Story = {
  render: () => {
    const allSoldOutSpecs: ConfigSpecItem[] = DEFAULT_CONFIG_SPECS.map((s) => ({
      ...s,
      isSoldOut: true,
      badgeText: "已抢光",
    }));

    return (
      <div className="w-full max-w-6xl mx-auto">
        <ConfigSpecSelector specs={allSoldOutSpecs} />
      </div>
    );
  },
};

export const EmptySpecs: Story = {
  args: {
    specs: [],
    showCalculator: true,
  },
  render: (args) => (
    <div className="w-full max-w-6xl mx-auto">
      <ConfigSpecSelector {...args} />
    </div>
  ),
};

export const WithoutCalculator: Story = {
  args: {
    specs: DEFAULT_CONFIG_SPECS,
    showCalculator: false,
  },
  render: (args) => (
    <div className="w-full max-w-6xl mx-auto">
      <ConfigSpecSelector {...args} />
    </div>
  ),
};

export const LoadingSkeleton: Story = {
  args: {
    isLoading: true,
  },
  render: () => (
    <div className="w-full max-w-6xl mx-auto">
      <ConfigSpecSelectorSkeleton />
    </div>
  ),
};
