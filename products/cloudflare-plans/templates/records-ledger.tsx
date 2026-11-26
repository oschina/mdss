import * as React from "react";
import { Plus, RefreshCw } from "lucide-react";
import { ProductButton } from "../components/actions-nav";
import { ProductAppShell, DEFAULT_NAV_ITEMS } from "../blocks/app-shell";
import {
  ProductPageToolbar,
  ProductMetricStrip,
  ProductFilterToolbar,
  ProductDataTableBlock,
  type DataTableRecord,
} from "../blocks/core-blocks";

const INITIAL_ROWS: DataTableRecord[] = [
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

export function RecordsLedgerPage() {
  const [activeNav, setActiveNav] = React.useState((DEFAULT_NAV_ITEMS[1] && DEFAULT_NAV_ITEMS[1].id) || "/records");
  const [filter, setFilter] = React.useState("all");
  const [query, setQuery] = React.useState("");
  const [desc, setDesc] = React.useState(true);
  const [loading, setLoading] = React.useState(false);

  const filtered = React.useMemo(() => {
    const kw = query.trim().toLowerCase();
    return INITIAL_ROWS.filter((r) => {
      if (filter !== "all" && r.status !== filter) return false;
      if (!kw) return true;
      return r.code.toLowerCase().includes(kw) || r.title.toLowerCase().includes(kw) || r.owner.toLowerCase().includes(kw);
    }).sort((a, b) => (desc ? b.amount - a.amount : a.amount - b.amount));
  }, [filter, query, desc]);

  return (
    <ProductAppShell workspaceName="Cloudflare Plans" activeNavId={activeNav} onSelectNav={setActiveNav}>
      <ProductPageToolbar
        title="Cloudflare Plans · Records Ledger"
        countLabel={String(filtered.length)}
        actions={
          <div className="flex items-center gap-1.5">
            <ProductButton variant="ghost" size="sm" onClick={() => setLoading((v) => !v)}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{loading ? "Restore" : "Skeleton"}</span>
            </ProductButton>
            <ProductButton variant="primary">
              <Plus className="h-3.5 w-3.5" />
              <span>New Record</span>
            </ProductButton>
          </div>
        }
      />
      <ProductMetricStrip
        loading={loading}
        items={[
          { label: "Ledger Total", value: "$193,200.00", delta: "+14.2%", hint: "vs. last quarter" },
          { label: "Active", value: String(INITIAL_ROWS.filter((r) => r.status === "active").length), hint: "Healthy" },
          { label: "In Review", value: String(INITIAL_ROWS.filter((r) => r.status === "review").length), hint: "Needs check" },
          { label: "Pending", value: String(INITIAL_ROWS.filter((r) => r.status === "pending").length), hint: "Follow up" },
        ]}
      />
      <ProductFilterToolbar
        filters={[
          { id: "all", label: "All", count: INITIAL_ROWS.length },
          { id: "active", label: "Active", count: INITIAL_ROWS.filter((r) => r.status === "active").length },
          { id: "review", label: "In Review", count: INITIAL_ROWS.filter((r) => r.status === "review").length },
          { id: "pending", label: "Pending", count: INITIAL_ROWS.filter((r) => r.status === "pending").length },
        ]}
        activeFilter={filter}
        onFilterChange={setFilter}
        query={query}
        onQueryChange={setQuery}
        sortLabel={desc ? "Amount: High to Low" : "Amount: Low to High"}
        onToggleSort={() => setDesc((v) => !v)}
      />
      <div className="flex-1 overflow-y-auto">
        <ProductDataTableBlock
          rows={filtered}
          loading={loading}
          onReset={() => {
            setFilter("all");
            setQuery("");
          }}
        />
      </div>
    </ProductAppShell>
  );
}
export default RecordsLedgerPage;
