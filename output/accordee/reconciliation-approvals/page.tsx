import * as React from "react";
import { ArrowDownToLine, ChevronDown, ChevronLeft, ChevronRight, FileCheck2, Plus, Search } from "lucide-react";
import { ProductButton } from "../../../products/accordee/components/actions";
import { ProductBadge } from "../../../products/accordee/components/data-display";
import { ProductDialog, ProductEmptyState, ProductSkeleton } from "../../../products/accordee/components/feedback";
import { ProductTextInput } from "../../../products/accordee/components/forms";
import { DEFAULT_NAV_GROUPS, ProductSideNav, type ShellNavGroup } from "../../../products/accordee/blocks/app-shell";

type ApprovalStatus = "pending" | "approved" | "rejected";
type ReconciliationBatch = {
  batchNo: string;
  entity: string;
  total: number;
  status: ApprovalStatus;
  createdAt: string;
};

const INITIAL_BATCHES: ReconciliationBatch[] = [
  { batchNo: "REC-2026-11-008", entity: "Accordee 科技（上海）有限公司", total: 128640.5, status: "pending", createdAt: "2026-11-26 10:42" },
  { batchNo: "REC-2026-11-007", entity: "Accordee 商务服务（北京）有限公司", total: 86210, status: "approved", createdAt: "2026-11-25 16:18" },
  { batchNo: "REC-2026-11-006", entity: "Accordee 科技（上海）有限公司", total: 43680.75, status: "pending", createdAt: "2026-11-24 14:06" },
  { batchNo: "REC-2026-11-005", entity: "Accordee 企业服务（深圳）有限公司", total: 207500, status: "rejected", createdAt: "2026-11-22 09:31" },
  { batchNo: "REC-2026-11-004", entity: "Accordee 商务服务（北京）有限公司", total: 95420.2, status: "approved", createdAt: "2026-11-20 11:52" },
  { batchNo: "REC-2026-11-003", entity: "Accordee 企业服务（深圳）有限公司", total: 73108.4, status: "approved", createdAt: "2026-11-18 17:24" },
  { batchNo: "REC-2026-11-002", entity: "Accordee 科技（上海）有限公司", total: 184320, status: "pending", createdAt: "2026-11-17 13:08" },
];

const STATUS_META: Record<ApprovalStatus, { label: string; tone: "warning" | "success" | "danger" }> = {
  pending: { label: "待审批", tone: "warning" },
  approved: { label: "已通过", tone: "success" },
  rejected: { label: "已驳回", tone: "danger" },
};

const NAV_GROUPS: ShellNavGroup[] = DEFAULT_NAV_GROUPS.map((group) =>
  group.title === "Finance"
    ? {
        ...group,
        items: [
          ...group.items.slice(0, 1),
          { id: "/reconciliation-approvals", label: "月度对账审批", icon: "receipt" },
          ...group.items.slice(1),
        ],
      }
    : group
);

const FILTERS: { id: "all" | ApprovalStatus; label: string }[] = [
  { id: "all", label: "全部批次" },
  { id: "pending", label: "待审批" },
  { id: "approved", label: "已通过" },
  { id: "rejected", label: "已驳回" },
];

function formatAmount(amount: number) {
  return `¥ ${amount.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function downloadCsv(rows: ReconciliationBatch[]) {
  const header = ["对账批次号", "所属主体", "账单总额", "审批状态", "创建时间"];
  const lines = rows.map((row) => [
    row.batchNo,
    row.entity,
    row.total.toFixed(2),
    STATUS_META[row.status].label,
    row.createdAt,
  ]);
  const csv = [header, ...lines].map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "月度对账审批.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

function TableSkeleton() {
  return (
    <div className="divide-y divide-border" aria-label="正在加载对账批次" role="status">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="grid h-14 grid-cols-[190px_minmax(220px,1fr)_150px_120px_160px] items-center gap-4 px-4">
          <ProductSkeleton className="h-3.5 w-36" />
          <ProductSkeleton className="h-3.5 w-52" />
          <ProductSkeleton className="ml-auto h-3.5 w-24" />
          <ProductSkeleton className="h-5 w-14" />
          <ProductSkeleton className="h-3.5 w-32" />
        </div>
      ))}
      <span className="sr-only">对账批次加载中</span>
    </div>
  );
}

export function ReconciliationApprovalsPage() {
  const [activeNav, setActiveNav] = React.useState("/reconciliation-approvals");
  const [filter, setFilter] = React.useState<"all" | ApprovalStatus>("all");
  const [query, setQuery] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [period, setPeriod] = React.useState("2026-12");
  const [entity, setEntity] = React.useState("Accordee 科技（上海）有限公司");
  const [toast, setToast] = React.useState("");

  React.useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 650);
    return () => window.clearTimeout(timer);
  }, []);

  React.useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const rows = React.useMemo(() => {
    const keyword = query.trim().toLocaleLowerCase();
    return INITIAL_BATCHES.filter((row) => {
      const statusMatches = filter === "all" || row.status === filter;
      const queryMatches = !keyword || row.batchNo.toLocaleLowerCase().includes(keyword) || row.entity.toLocaleLowerCase().includes(keyword);
      return statusMatches && queryMatches;
    });
  }, [filter, query]);

  const resetFilters = () => {
    setFilter("all");
    setQuery("");
  };

  const startReconciliation = () => {
    setDialogOpen(false);
    setToast(`${period} 月度对账已发起`);
  };

  return (
    <div className="flex h-dvh min-h-[560px] w-full overflow-hidden bg-sidebar-bg text-label text-foreground">
      <aside className="hidden w-[196px] shrink-0 flex-col border-r border-border/60 bg-sidebar-bg py-2 px-1 md:flex">
        <div className="flex h-control shrink-0 items-center px-2 text-label font-emphasis text-foreground">
          <span className="mr-2 inline-flex h-4 w-4 items-center justify-center rounded-chip bg-primary font-mono text-micro text-primary-foreground">A</span>
          Accordee
        </div>
        <div className="px-1.5 pb-2 pt-1">
          <div className="flex h-control items-center gap-2 rounded-control border border-border bg-background px-2 text-caption text-muted-foreground">
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="flex-1">搜索</span>
            <kbd className="rounded-chip bg-surface-panel px-1 font-mono text-micro">⌘K</kbd>
          </div>
        </div>
        <ProductSideNav groups={NAV_GROUPS} activeNavId={activeNav} onSelectNav={setActiveNav} />
      </aside>

      <main className="my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-control border border-border bg-background shadow-low">
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-6">
            <div className="min-w-0">
              <div className="mb-1 text-caption text-muted-foreground">财务 / 对账管理</div>
              <h1 className="text-heading font-emphasis text-foreground">月度对账审批</h1>
              <p className="mt-1 text-caption text-muted-foreground">查看各主体月度账单汇总与审批进度。</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <ProductButton variant="secondary" size="sm" onClick={() => downloadCsv(rows)}>
                <ArrowDownToLine className="h-3.5 w-3.5 shrink-0" />
                导出
              </ProductButton>
              <ProductButton variant="primary" size="sm" onClick={() => setDialogOpen(true)}>
                <Plus className="h-3.5 w-3.5 shrink-0" />
                发起月度对账
              </ProductButton>
            </div>
          </header>

          <nav className="flex gap-1 overflow-x-auto border-b border-border px-3 py-2 md:hidden" aria-label="财务导航">
            <button type="button" onClick={() => setActiveNav("/invoices")} className="shrink-0 rounded-chip px-2.5 py-1.5 text-caption text-muted-foreground">账单</button>
            <button type="button" onClick={() => setActiveNav("/reconciliation-approvals")} aria-current={activeNav === "/reconciliation-approvals" ? "page" : undefined} className="shrink-0 rounded-chip bg-sidebar-active px-2.5 py-1.5 text-caption font-emphasis text-foreground">月度对账审批</button>
            <button type="button" onClick={() => setActiveNav("/balances")} className="shrink-0 rounded-chip px-2.5 py-1.5 text-caption text-muted-foreground">余额</button>
          </nav>

          <section className="space-y-3 border-b border-border px-4 py-3 sm:px-6" aria-label="对账批次筛选">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="按审批状态筛选">
                {FILTERS.map((item) => {
                  const selected = filter === item.id;
                  const count = item.id === "all" ? INITIAL_BATCHES.length : INITIAL_BATCHES.filter((row) => row.status === item.id).length;
                  return (
                    <button key={item.id} type="button" aria-pressed={selected} onClick={() => setFilter(item.id)} className={`inline-flex h-control items-center gap-1.5 rounded-chip px-2.5 text-caption transition-colors ${selected ? "bg-surface-panel font-emphasis text-foreground" : "text-muted-foreground hover:bg-surface-panel/70 hover:text-foreground"}`}>
                      {item.label}<span className="font-mono text-micro tabular-nums text-muted-foreground">{count}</span>
                    </button>
                  );
                })}
              </div>
              <label className="relative flex h-control w-full items-center sm:w-64">
                <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <ProductTextInput value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索批次号或所属主体" aria-label="搜索批次号或所属主体" className="pl-8" />
              </label>
            </div>
            <div className="text-caption text-muted-foreground">{rows.length} 个对账批次</div>
          </section>

          <section className="min-w-0 flex-1" aria-label="对账批次列表">
            {loading ? (
              <div className="overflow-hidden"><TableSkeleton /></div>
            ) : rows.length === 0 ? (
              <div className="p-4 sm:p-6">
                <ProductEmptyState title="没有找到符合条件的对账批次" description="调整审批状态或搜索条件后再试。" actionLabel="重置筛选" onAction={resetFilters} />
              </div>
            ) : (
              <div className="w-full overflow-x-auto" role="region" aria-label="可横向滚动的对账批次表格" tabIndex={0}>
                <table className="w-full min-w-[860px] border-collapse text-label">
                  <thead>
                    <tr className="h-10 border-b border-border bg-sidebar-bg text-caption text-muted-foreground">
                      <th scope="col" className="w-[190px] px-4 text-left font-normal">对账批次号</th>
                      <th scope="col" className="px-3 text-left font-normal">所属主体</th>
                      <th scope="col" className="w-[160px] px-3 text-right font-normal">账单总额</th>
                      <th scope="col" className="w-[132px] px-3 text-left font-normal">审批状态</th>
                      <th scope="col" className="w-[176px] px-4 text-left font-normal">创建时间</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {rows.map((row) => {
                      const status = STATUS_META[row.status];
                      return (
                        <tr key={row.batchNo} className="h-14 transition-colors hover:bg-surface-subtle">
                          <td className="whitespace-nowrap px-4 font-mono text-caption text-foreground">{row.batchNo}</td>
                          <td className="whitespace-nowrap px-3 text-label text-foreground">{row.entity}</td>
                          <td className="whitespace-nowrap px-3 text-right font-mono text-label tabular-nums text-foreground">{formatAmount(row.total)}</td>
                          <td className="whitespace-nowrap px-3"><ProductBadge tone={status.tone} withDot>{status.label}</ProductBadge></td>
                          <td className="whitespace-nowrap px-4 font-mono text-caption tabular-nums text-muted-foreground">{row.createdAt}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <footer className="flex h-12 items-center justify-between border-t border-border px-4 text-caption text-muted-foreground">
                  <span>显示 {rows.length} 个批次</span>
                  <div className="flex items-center gap-1.5">
                    <ProductButton variant="secondary" size="sm" disabled aria-label="上一页"><ChevronLeft className="h-3.5 w-3.5" />上一页</ProductButton>
                    <span className="px-1 font-mono tabular-nums">1 / 1</span>
                    <ProductButton variant="secondary" size="sm" disabled aria-label="下一页">下一页<ChevronRight className="h-3.5 w-3.5" /></ProductButton>
                  </div>
                </footer>
              </div>
            )}
          </section>
        </div>

        {toast && <div role="status" aria-live="polite" className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-control border border-border bg-background px-3 py-2 text-caption text-foreground shadow-med"><FileCheck2 className="h-4 w-4 shrink-0 text-status-success-fg" />{toast}</div>}

        <ProductDialog
          open={dialogOpen}
          title="发起月度对账"
          description="选择账期和所属主体后创建新的对账批次。"
          onClose={() => setDialogOpen(false)}
          footer={<><ProductButton variant="secondary" size="sm" onClick={() => setDialogOpen(false)}>取消</ProductButton><ProductButton variant="primary" size="sm" onClick={startReconciliation}>确认发起</ProductButton></>}
        >
          <div className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-caption font-emphasis text-foreground">对账账期</span>
              <ProductTextInput type="month" value={period} onChange={(event) => setPeriod(event.target.value)} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-caption font-emphasis text-foreground">所属主体</span>
              <div className="relative">
                <select value={entity} onChange={(event) => setEntity(event.target.value)} className="h-control w-full appearance-none rounded-control border border-border bg-background px-2.5 pr-8 text-label text-foreground focus:border-foreground focus:outline-none focus:ring-2 focus:ring-ring/20">
                  <option>Accordee 科技（上海）有限公司</option>
                  <option>Accordee 商务服务（北京）有限公司</option>
                  <option>Accordee 企业服务（深圳）有限公司</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              </div>
            </label>
          </div>
        </ProductDialog>
      </main>
    </div>
  );
}

export default ReconciliationApprovalsPage;
