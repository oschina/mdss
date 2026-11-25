import type { Meta, StoryObj } from "@storybook/react";
import {
  ExpandableDataTable,
  PackageItem,
} from "@/blocks/expandable-data-table";

const MOCK_DATA: PackageItem[] = [
  {
    id: "D5EAGU5K3S1C",
    name: "全模型 Token 资源包",
    serviceUrl: "/serverless-api/packages/1910",
    status: "expired",
    total: "1,000,000.00 元",
    balance: "978,203.84 元",
    creator: "红薯",
    buyTime: "2026-08-09 16:31",
    logs: [
      {
        id: "log-1",
        caller: "彭文辉",
        callerDept: "(公有云/研发C组)",
        time: "2026-08-11 15:57",
        traceId: "7eee7d2e9c1...ee451f",
        resource: "Claude Opus 4.8 专线",
        api: "文本对话",
        statusCode: 200,
        duration: "35.38s",
        tps: "70.3 tok/s",
        tokens: "136,306 / 2,487",
        cost: "4.138",
      },
      {
        id: "log-2",
        caller: "詹庆生",
        callerDept: "(公有云/研发B组)",
        time: "2026-08-11 15:52",
        traceId: "9a41c0bf12a...78d310",
        resource: "DeepSeek-V4-Flash-0731",
        api: "文本对话",
        statusCode: 200,
        duration: "12.10s",
        tps: "112.5 tok/s",
        tokens: "24,510 / 1,200",
        cost: "0.0438",
      },
      {
        id: "log-3",
        caller: "白洋",
        callerDept: "(OSC 社区)",
        time: "2026-08-11 15:30",
        traceId: "3d22b8ca91f...991ab4",
        resource: "gpt-5.6-luna (号池)",
        api: "文本对话",
        statusCode: 400,
        duration: "0.85s",
        tps: "0 tok/s",
        tokens: "1,024 / 0",
        cost: "0.000",
      },
    ],
  },
  {
    id: "KUKYXDIGSIQC",
    name: "全模型 Token 资源包",
    serviceUrl: "/serverless-api/packages/1910",
    status: "depleted",
    total: "11,300.00 元",
    balance: "0 元",
    creator: "曾凯圳",
    creatorDept: "(公有云/产品)",
    buyTime: "2026-08-07 18:26",
    logs: [],
  },
];

/**
 * ## MDSS Agent 规范摘要 (ExpandableDataTable)
 *
 * - **核心用途**：主从折叠展开表格，在同一视口内平滑关联主资产与高频从属流水。
 * - **主从展开铁律**：展开子行必须通栏覆盖全量列数（`colSpan`），底色弱对比微凹陷（`bg-slate-50/80 dark:bg-slate-900/70`）。
 * - **金额与数值列**：必须严格右对齐 + 等宽 Menlo 字体。
 */
const meta = {
  title: "Blocks/ExpandableDataTable",
  component: ExpandableDataTable,
  parameters: {
    layout: "padded",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则
1. **主行保持上下文**：点击操作栏「调用详情」，就地在正下方平滑展开嵌套面板，严禁直接弹窗遮挡或跳转路由丢失对比上下文。
2. **通栏展开行 (colSpan)**：展开行容器必须设置 \`colSpan\` 撑满整行宽度，保证 9~13 列高密度从表水平呼吸空间。
3. **主从视觉区分**：展开子容器采用弱对比背景与细分割线，明确传达从属关系。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof ExpandableDataTable>;

export default meta;
type Story = StoryObj<typeof meta>;

// 1. 默认展开首行调用详情
export const DefaultExpanded: Story = {
  name: "1. 默认展开首行调用详情 (推荐)",
  args: {
    data: MOCK_DATA,
    defaultExpandedId: "D5EAGU5K3S1C",
  },
  render: (args) => (
    <div className="w-full max-w-5xl">
      <ExpandableDataTable {...args} />
    </div>
  ),
};

// 2. 全部折叠状态
export const AllCollapsed: Story = {
  name: "2. 全部折叠状态",
  args: {
    data: MOCK_DATA,
    defaultExpandedId: null,
  },
  render: (args) => (
    <div className="w-full max-w-5xl">
      <ExpandableDataTable {...args} />
    </div>
  ),
};
