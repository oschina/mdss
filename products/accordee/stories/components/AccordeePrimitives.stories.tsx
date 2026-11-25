import type { Meta, StoryObj } from "@storybook/react";
import { Plus, Download } from "lucide-react";
import {
  AccordeeButton,
  AccordeeBadge,
  AccordeeCommandTrigger,
  AccordeeAvatar,
  AccordeeKbd,
} from "../../components/compact-primitives";

const meta: Meta = {
  title: "Components/AccordeePrimitives",
  parameters: { layout: "centered" },
};

export default meta;
type Story = StoryObj;

export const Showcase: Story = {
  render: () => (
    <div className="w-[460px] space-y-5 rounded-lg border border-border bg-background p-5 text-[13px]">
      <div className="space-y-2">
        <div className="text-[11.5px] text-muted-foreground">Buttons (30px / Weight 440)</div>
        <div className="flex flex-wrap items-center gap-2">
          <AccordeeButton variant="primary">
            <Plus className="h-3.5 w-3.5" />
            新建合同
          </AccordeeButton>
          <AccordeeButton variant="secondary">
            <Download className="h-3.5 w-3.5" />
            导出台账
          </AccordeeButton>
          <AccordeeButton variant="ghost">次级操作</AccordeeButton>
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-[11.5px] text-muted-foreground">Status Badges (4px Radius)</div>
        <div className="flex flex-wrap items-center gap-1.5">
          <AccordeeBadge tone="success">生效中</AccordeeBadge>
          <AccordeeBadge tone="warning">30天待续约</AccordeeBadge>
          <AccordeeBadge tone="info">审批中</AccordeeBadge>
          <AccordeeBadge tone="neutral">草稿</AccordeeBadge>
          <AccordeeBadge tone="danger">已终止</AccordeeBadge>
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-[11.5px] text-muted-foreground">Command Search & Avatars</div>
        <div className="flex items-center gap-3">
          <div className="w-48">
            <AccordeeCommandTrigger />
          </div>
          <AccordeeAvatar initials="EV" title="Elena Vance" />
          <AccordeeAvatar initials="SL" title="Sofia Lindqvist" size="xs" />
          <AccordeeKbd>⌘</AccordeeKbd>
        </div>
      </div>
    </div>
  ),
};
