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
    "route": "/home",
    "title": "Dashboard",
    "category": "dashboard",
    "status": "active",
    "amount": 18400,
    "owner": "Elena Vance",
    "updatedAt": "2026-11-10"
  },
  {
    "code": "REC-1022",
    "route": "/",
    "title": "Ask Rune",
    "category": "dashboard",
    "status": "review",
    "amount": 36800,
    "owner": "Marcus Chen",
    "updatedAt": "2026-11-11"
  },
  {
    "code": "REC-1023",
    "route": "/inbox",
    "title": "Inbox",
    "category": "workspace",
    "status": "review",
    "amount": 55200,
    "owner": "Sofia Lindqvist",
    "updatedAt": "2026-11-12"
  },
  {
    "code": "REC-1024",
    "route": "/messages",
    "title": "Messages",
    "category": "workspace",
    "status": "review",
    "amount": 73600,
    "owner": "David Park",
    "updatedAt": "2026-11-13"
  },
  {
    "code": "REC-1025",
    "route": "/emails",
    "title": "Emails",
    "category": "workspace",
    "status": "review",
    "amount": 92000,
    "owner": "Elena Vance",
    "updatedAt": "2026-11-14"
  },
  {
    "code": "REC-1026",
    "route": "/meetings",
    "title": "Meetings",
    "category": "workspace",
    "status": "review",
    "amount": 110400,
    "owner": "Marcus Chen",
    "updatedAt": "2026-11-15"
  },
  {
    "code": "REC-1027",
    "route": "/tasks",
    "title": "Tasks",
    "category": "list",
    "status": "review",
    "amount": 128800,
    "owner": "Sofia Lindqvist",
    "updatedAt": "2026-11-16"
  },
  {
    "code": "REC-1028",
    "route": "/notes",
    "title": "Notes",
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
    <ProductAppShell workspaceName="Accordee" activeNavId={activeNav} onSelectNav={setActiveNav}>
      <ProductPageToolbar
        title="Accordee · 核心台账列表"
        countLabel={String(filtered.length)}
        actions={
          <div className="flex items-center gap-1.5">
            <ProductButton variant="ghost" size="sm" onClick={() => setLoading((v) => !v)}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{loading ? "恢复" : "骨架屏"}</span>
            </ProductButton>
            <ProductButton variant="primary">
              <Plus className="h-3.5 w-3.5" />
              <span>新建记录</span>
            </ProductButton>
          </div>
        }
      />
      <ProductMetricStrip
        loading={loading}
        items={[
          { label: "台账总额", value: "$193,200.00", delta: "+14.2%", hint: "较上季度" },
          { label: "生效中", value: String(INITIAL_ROWS.filter((r) => r.status === "active").length), hint: "正常运行" },
          { label: "审批中", value: String(INITIAL_ROWS.filter((r) => r.status === "review").length), hint: "待复核" },
          { label: "待处理", value: String(INITIAL_ROWS.filter((r) => r.status === "pending").length), hint: "需跟进" },
        ]}
      />
      <ProductFilterToolbar
        filters={[
          { id: "all", label: "全部", count: INITIAL_ROWS.length },
          { id: "active", label: "生效中", count: INITIAL_ROWS.filter((r) => r.status === "active").length },
          { id: "review", label: "审批中", count: INITIAL_ROWS.filter((r) => r.status === "review").length },
          { id: "pending", label: "待处理", count: INITIAL_ROWS.filter((r) => r.status === "pending").length },
        ]}
        activeFilter={filter}
        onFilterChange={setFilter}
        query={query}
        onQueryChange={setQuery}
        sortLabel={desc ? "金额由高到低" : "金额由低到高"}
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
