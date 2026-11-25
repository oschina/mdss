import type { Meta, StoryObj } from "@storybook/react";
import { FileText, Plus } from "lucide-react";
import { CompactPageToolbar } from "../../blocks/compact-page-toolbar";
import { CompactMetricStrip } from "../../blocks/compact-metric-strip";
import { AccordeeButton } from "../../components/compact-primitives";

const meta: Meta = {
  title: "Blocks/AccordeeHeaderAndMetrics",
  parameters: { layout: "fullscreen" },
};

export default meta;
type Story = StoryObj;

export const ToolbarAndMetricStrip: Story = {
  render: () => (
    <div className="min-h-[260px] bg-background">
      <CompactPageToolbar
        icon={<FileText className="h-4 w-4" />}
        title="Contracts · 客户与合同台账"
        countLabel="5"
        collaborators={[
          { initials: "EV", name: "Elena Vance" },
          { initials: "MC", name: "Marcus Chen" },
        ]}
        onQuickChat={() => {}}
        actions={
          <AccordeeButton variant="primary">
            <Plus className="h-3.5 w-3.5" />
            新建合同
          </AccordeeButton>
        }
      />
      <CompactMetricStrip
        items={[
          { label: "生效中 ARR", value: "$193,200.00", delta: "+14.2%", sublabel: "较上季度增长" },
          { label: "30 天内待续约", value: "$64,800.00", delta: "1 份", sublabel: "续约 Agent 已起草" },
          { label: "审批中金额", value: "$96,000.00", delta: "1 份", sublabel: "法务比对完成" },
          { label: "年度净留存 (NDR)", value: "112.5%", delta: "+3.1%", sublabel: "近 12 个月" },
        ]}
      />
    </div>
  ),
};
