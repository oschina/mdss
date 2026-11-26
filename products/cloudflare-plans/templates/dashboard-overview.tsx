import * as React from "react";
import { Plus, RefreshCw } from "lucide-react";
import { ProductButton } from "../components/actions-nav";
import { ProductAppShell, DEFAULT_NAV_ITEMS } from "../blocks/app-shell";
import {
  ProductPageToolbar,
  ProductMetricStrip,
  ProductDataTableBlock,
  ProductActivityTimeline,
  type DataTableRecord,
} from "../blocks/core-blocks";

const ROWS: DataTableRecord[] = [
  {
    "code": "REC-1021",
    "route": "/plans",
    "title": "Pricing",
    "category": "list",
    "status": "active",
    "amount": 18400,
    "owner": "Elena Vance",
    "updatedAt": "2026-11-10"
  },
  {
    "code": "REC-1022",
    "route": "/",
    "title": "Cloudflare: Build for the agent era",
    "category": "dashboard",
    "status": "review",
    "amount": 36800,
    "owner": "Marcus Chen",
    "updatedAt": "2026-11-11"
  },
  {
    "code": "REC-1023",
    "route": "/products",
    "title": "Products",
    "category": "workspace",
    "status": "review",
    "amount": 55200,
    "owner": "Sofia Lindqvist",
    "updatedAt": "2026-11-12"
  },
  {
    "code": "REC-1024",
    "route": "/solutions",
    "title": "Solutions",
    "category": "workspace",
    "status": "review",
    "amount": 73600,
    "owner": "David Park",
    "updatedAt": "2026-11-13"
  },
  {
    "code": "REC-1025",
    "route": "/resource-hub",
    "title": "Resources",
    "category": "workspace",
    "status": "review",
    "amount": 92000,
    "owner": "Elena Vance",
    "updatedAt": "2026-11-14"
  },
  {
    "code": "REC-1026",
    "route": "/sase",
    "title": "Cloudflare One | The agile SASE platform",
    "category": "workspace",
    "status": "review",
    "amount": 110400,
    "owner": "Marcus Chen",
    "updatedAt": "2026-11-15"
  },
  {
    "code": "REC-1027",
    "route": "/partners",
    "title": "Partners",
    "category": "workspace",
    "status": "review",
    "amount": 128800,
    "owner": "Sofia Lindqvist",
    "updatedAt": "2026-11-16"
  },
  {
    "code": "REC-1028",
    "route": "/startups",
    "title": "Startup Program",
    "category": "list",
    "status": "active",
    "amount": 147200,
    "owner": "David Park",
    "updatedAt": "2026-11-17"
  }
];

export function DashboardOverviewPage() {
  const [activeNav, setActiveNav] = React.useState((DEFAULT_NAV_ITEMS[0] && DEFAULT_NAV_ITEMS[0].id) || "/home");
  const [loading, setLoading] = React.useState(false);

  return (
    <ProductAppShell workspaceName="Cloudflare Plans" activeNavId={activeNav} onSelectNav={setActiveNav}>
      <ProductPageToolbar
        title="Cloudflare Plans · Dashboard Overview"
        countLabel={String(ROWS.length)}
        actions={
          <div className="flex items-center gap-1.5">
            <ProductButton variant="ghost" size="sm" onClick={() => setLoading((v) => !v)}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{loading ? "Restore" : "Skeleton"}</span>
            </ProductButton>
            <ProductButton variant="primary">
              <Plus className="h-3.5 w-3.5" />
              <span>New Item</span>
            </ProductButton>
          </div>
        }
      />
      <ProductMetricStrip
        loading={loading}
        items={[
          { label: "Total Volume", value: "$216,400.00", delta: "+12.4%", hint: "Rolling 30 days" },
          { label: "Active Records", value: String(ROWS.length), delta: "+3", hint: "Scanned site baseline" },
          { label: "Pending Review", value: "2", delta: "Due today", hint: "Pre-checked" },
          { label: "Automation Rate", value: "94.2%", delta: "+1.8%", hint: "Workflow efficiency" },
        ]}
      />
      <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-3">
        <div className="overflow-hidden rounded-card border border-border lg:col-span-2">
          <ProductDataTableBlock rows={ROWS.slice(0, 5)} loading={loading} />
        </div>
        <div className="space-y-2.5">
          <div className="text-label font-emphasis text-foreground">Recent Activity</div>
          <ProductActivityTimeline
            events={[
              { id: "1", actor: "Operations Bot", time: "10m ago", summary: "Completed automated verification for 3 recent workspace records." },
              { id: "2", actor: "Review Assistant", time: "2h ago", summary: "Prepared summary report for upcoming quarterly review." },
            ]}
          />
        </div>
      </div>
    </ProductAppShell>
  );
}
export default DashboardOverviewPage;
