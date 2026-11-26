import * as React from "react";
import { Check } from "lucide-react";
import { ProductButton, ProductBreadcrumbs } from "../components/actions-nav";
import { ProductBadge } from "../components/data-display";
import { ProductAppShell, DEFAULT_NAV_ITEMS } from "../blocks/app-shell";
import { ProductPageToolbar, ProductDetailMetadataPanel, ProductActivityTimeline } from "../blocks/core-blocks";

export function RecordDetailPage() {
  const [activeNav, setActiveNav] = React.useState((DEFAULT_NAV_ITEMS[1] && DEFAULT_NAV_ITEMS[1].id) || "/records");
  return (
    <ProductAppShell workspaceName="Cloudflare Plans" activeNavId={activeNav} onSelectNav={setActiveNav}>
      <ProductPageToolbar
        title="REC-1021 · Record Detail"
        actions={
          <ProductButton variant="primary">
            <Check className="h-3.5 w-3.5" />
            <span>Archive Record</span>
          </ProductButton>
        }
      />
      <div className="border-b border-border px-4 py-2">
        <ProductBreadcrumbs items={[{ label: "Cloudflare Plans" }, { label: "Records" }, { label: "REC-1021" }]} />
      </div>
      <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-4 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <div className="text-body font-emphasis text-foreground">Activity Timeline</div>
          <ProductActivityTimeline
            events={[
              { id: "e1", actor: "Audit Bot", time: "2026-11-24 14:20", summary: "Completed standard validation with no blocking issues found." },
              { id: "e2", actor: "Elena Vance", time: "2026-11-23 09:15", summary: "Updated annual allocation to $128,400.00 and submitted for approval." },
            ]}
          />
        </div>
        <ProductDetailMetadataPanel
          title="Record Properties"
          items={[
            { key: "Record ID", value: "REC-1021" },
            { key: "Status", value: <ProductBadge tone="success" withDot>Active</ProductBadge> },
            { key: "Annual Value", value: "$128,400.00" },
            { key: "Owner", value: "Elena Vance" },
            { key: "Target Date", value: "2027-03-15" },
          ]}
        />
      </div>
    </ProductAppShell>
  );
}
export default RecordDetailPage;
