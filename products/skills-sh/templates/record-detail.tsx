import * as React from "react";
import { Check } from "lucide-react";
import { ProductButton, ProductBreadcrumbs } from "../components/actions-nav";
import { ProductBadge } from "../components/data-display";
import { ProductAppShell, DEFAULT_NAV_ITEMS } from "../blocks/app-shell";
import { ProductPageToolbar, ProductDetailMetadataPanel, ProductActivityTimeline } from "../blocks/core-blocks";

export function RecordDetailPage() {
  const [activeNav, setActiveNav] = React.useState((DEFAULT_NAV_ITEMS[1] && DEFAULT_NAV_ITEMS[1].id) || "/records");
  return (
    <ProductAppShell workspaceName="Skills.sh" activeNavId={activeNav} onSelectNav={setActiveNav}>
      <ProductPageToolbar
        title="REC-1021 · 详情审阅"
        actions={
          <ProductButton variant="primary">
            <Check className="h-3.5 w-3.5" />
            <span>确认归档</span>
          </ProductButton>
        }
      />
      <div className="border-b border-border px-4 py-2">
        <ProductBreadcrumbs items={[{ label: "Skills.sh" }, { label: "台账列表" }, { label: "REC-1021" }]} />
      </div>
      <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-4 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <div className="text-body font-emphasis text-foreground">处理记录与时间线</div>
          <ProductActivityTimeline
            events={[
              { id: "e1", actor: "Legal Agent", time: "2026-11-24 14:20", summary: "已完成标准条款核对，未发现异常风险项。" },
              { id: "e2", actor: "Elena Vance", time: "2026-11-23 09:15", summary: "更新年度订阅金额为 $128,400.00 并提交终审。" },
            ]}
          />
        </div>
        <ProductDetailMetadataPanel
          title="基础属性"
          items={[
            { key: "记录编号", value: "REC-1021" },
            { key: "当前状态", value: <ProductBadge tone="success" withDot>生效中</ProductBadge> },
            { key: "年度金额", value: "$128,400.00" },
            { key: "负责人", value: "Elena Vance" },
            { key: "到期日期", value: "2027-03-15" },
          ]}
        />
      </div>
    </ProductAppShell>
  );
}
export default RecordDetailPage;
