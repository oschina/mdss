import * as React from "react";
import {
  ArrowDownToLine,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from "lucide-react";
import { ProductAppShell } from "../../../products/accordee/blocks/app-shell";
import { ProductButton } from "../../../products/accordee/components/actions";
import { ProductBadge, type ProductBadgeTone } from "../../../products/accordee/components/data-display";
import { ProductEmptyState, ProductSkeleton, ProductDialog } from "../../../products/accordee/components/feedback";
import { ProductTextInput } from "../../../products/accordee/components/forms";

type ApprovalStatus = "pending" | "reviewing" | "approved" | "returned";
type Reconciliation = {
  batchNo: string;
  entity: string;
  total: number;
  status: ApprovalStatus;
  createdAt: string;
};

const INITIAL_ROWS: Reconciliation[] = [
  { batchNo: "RC-2026-11-014", entity: "上海云拓科技有限公司", total: 1286420.5, status: "reviewing", createdAt: "2026-11-24 16:42" },
  { batchNo: "RC-2026-11-013", entity: "杭州澄海信息技术有限公司", total: 864230, status: "pending", createdAt: "2026-11-24 14:18" },
  { batchNo: "RC-2026-11-012", entity: "北京北辰企业服务有限公司", total: 2438100.75, status: "approved", createdAt: "2026-11-23 18:06" },
  { batchNo: "RC-2026-11-011", entity: "深圳矩阵云计算有限公司", total: 598430.2, status: "returned", createdAt: "2026-11-23 11:35" },
  { batchNo: "RC-2026-11-010", entity: "成都知行数字科技有限公司", total: 1728960, status: "reviewing", createdAt: "2026-11-22 17:20" },
  { batchNo: "RC-2026-11-009", entity: "苏州远帆智能制造有限公司", total: 936540.88, status: "pending", createdAt: "2026-11-22 10:04" },
  { batchNo: "RC-2026-11-008", entity: "广州景明供应链有限公司", total: 412780.6, status: "approved", createdAt: "2026-11-21 09:27" },
];

const STATUS_META: Record<ApprovalStatus, { label: string; tone: ProductBadgeTone }> = {
  pending: { label: "待审批", tone: "warning" },
  reviewing: { label: "审批中", tone: "info" },
  approved: { label: "已通过", tone: "success" },
  returned: { label: "已退回", tone: "danger" },
};

const FILTERS: { id: "all" | ApprovalStatus; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "pending", label: "待审批" },
  { id: "reviewing", label: "审批中" },
  { id: "approved", label: "已通过" },
  { id: "returned", label: "已退回" },
];

function formatMoney(value: number) {
  return `¥ ${value.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function ReconciliationSkeleton() {
  return (
    <div aria-label="正在加载对账批次" aria-busy="true" className="min-w-[860px] divide-y divide-border">
      <div className="grid h-control grid-cols-[1.3fr_1.5fr_1.1fr_1fr_1.25fr] items-center gap-4 bg-sidebar-bg px-4">
        {["批次号", "所属主体", "账单总额", "审批状态", "创建时间"].map((label) => (
          <span key={label} className="text-caption text-muted-foreground">{label}</span>
        ))}
      </div>
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="grid h-button grid-cols-[1.3fr_1.5fr_1.1fr_1fr_1.25fr] items-center gap-4 px-4">
          <ProductSkeleton className="h-3.5 w-28" />
          <ProductSkeleton className="h-3.5 w-40" />
          <ProductSkeleton className="ml-auto h-3.5 w-24" />
          <ProductSkeleton className="h-5 w-14 rounded-full" />
          <ProductSkeleton className="h-3.5 w-32" />
        </div>
      ))}
    </div>
  );
}

function downloadCsv(rows: Reconciliation[]) {
  const lines = [
    ["对账批次号", "所属主体", "账单总额", "审批状态", "创建时间"],
    ...rows.map((row) => [row.batchNo, row.entity, row.total.toFixed(2), STATUS_META[row.status].label, row.createdAt]),
  ];
  const csv = `\uFEFF${lines.map((line) => line.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\r\n")}`;
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "对账审批列表.csv";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export interface ReconciliationApprovalsPageProps {
  /** Storybook-only states keep each async boundary visible for review. */
  demoState?: "loading" | "empty";
}

export function ReconciliationApprovalsPage({ demoState }: ReconciliationApprovalsPageProps) {
  const [rows, setRows] = React.useState(INITIAL_ROWS);
  const [activeFilter, setActiveFilter] = React.useState<"all" | ApprovalStatus>("all");
  const [query, setQuery] = React.useState(demoState === "empty" ? "没有匹配的批次" : "");
  const [page, setPage] = React.useState(0);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [month, setMonth] = React.useState("2026-12");
  const [entity, setEntity] = React.useState("上海云拓科技有限公司");
  const pageSize = 5;
  const forcedLoading = demoState === "loading";

  const filteredRows = React.useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return rows.filter((row) => {
      const matchesStatus = activeFilter === "all" || row.status === activeFilter;
      const matchesQuery = !normalizedQuery || `${row.batchNo} ${row.entity}`.toLocaleLowerCase().includes(normalizedQuery);
      return matchesStatus && matchesQuery;
    });
  }, [activeFilter, query, rows]);
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const pageRows = filteredRows.slice(page * pageSize, (page + 1) * pageSize);
  const changeFilter = (value: "all" | ApprovalStatus) => {
    setActiveFilter(value);
    setPage(0);
  };
  const changeQuery = (value: string) => {
    setQuery(value);
    setPage(0);
  };
  const resetFilters = () => {
    setActiveFilter("all");
    setQuery("");
    setPage(0);
  };

  const createBatch = () => {
    const batchNo = `RC-${month.replace("-", "-")}-${String(rows.length + 8).padStart(3, "0")}`;
    const createdAt = new Date().toLocaleString("zh-CN", { hour12: false }).replaceAll("/", "-");
    setRows((current) => [{ batchNo, entity, total: 0, status: "pending", createdAt }, ...current]);
    resetFilters();
    setCreateOpen(false);
  };

  return (
    <ProductAppShell workspaceName="Accordee" activeNavId="/reconciliations">
      <header className="flex shrink-0 flex-col gap-3 border-b border-border bg-background px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-caption text-muted-foreground">
            <span>Finance</span><ChevronRight className="h-3 w-3" /><span>对账审批</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-heading font-emphasis tracking-tight text-foreground">月度对账审批</h1>
            <span className="rounded-chip bg-surface-panel px-1.5 py-0.5 font-mono text-micro tabular-nums text-muted-foreground">{filteredRows.length}</span>
            <span className="rounded-chip border border-border px-1.5 py-0.5 text-micro text-muted-foreground">演示数据</span>
          </div>
          <p className="mt-1 text-caption text-muted-foreground">查看账单核对结果，并跟进各所属主体的审批进度</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <ProductButton variant="secondary" size="sm" onClick={() => downloadCsv(filteredRows)}>
            <ArrowDownToLine className="h-3.5 w-3.5" />导出
          </ProductButton>
          <ProductButton variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
            <CalendarDays className="h-3.5 w-3.5" />发起月度对账
          </ProductButton>
        </div>
      </header>

      <section aria-label="筛选对账批次" className="flex shrink-0 flex-col gap-2 border-b border-border px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="按审批状态筛选">
          {FILTERS.map((filter) => {
            const count = filter.id === "all" ? rows.length : rows.filter((row) => row.status === filter.id).length;
            const selected = activeFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => changeFilter(filter.id)}
                className={`inline-flex h-control items-center gap-1.5 rounded-chip px-2 text-label transition-colors ${selected ? "bg-surface-panel font-emphasis text-foreground" : "text-muted-foreground hover:bg-surface-panel/60 hover:text-foreground"}`}
              >
                {filter.label}<span className="font-mono text-micro tabular-nums text-muted-foreground">{count}</span>
              </button>
            );
          })}
        </div>
        <label className="relative flex h-control w-full items-center lg:max-w-[280px]">
          <Search className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-muted-foreground" />
          <ProductTextInput value={query} onChange={(event) => changeQuery(event.target.value)} placeholder="搜索批次号或所属主体" aria-label="搜索批次号或所属主体" className="pl-7 pr-8" />
          {query && (
            <button type="button" onClick={() => changeQuery("")} aria-label="清除搜索" className="absolute right-2 text-muted-foreground hover:text-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </label>
      </section>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-x-auto" aria-live="polite">
          {forcedLoading ? (
            <ReconciliationSkeleton />
          ) : pageRows.length === 0 ? (
            <div className="p-4 sm:p-6">
              <ProductEmptyState
                title="没有找到匹配的对账批次"
                description="试试更换审批状态，或清除搜索条件后再查看。"
                actionLabel="清除筛选条件"
                onAction={resetFilters}
              />
            </div>
          ) : (
            <table className="min-w-[860px] w-full border-collapse text-label">
              <thead>
                <tr className="h-control border-b border-border bg-sidebar-bg text-caption text-muted-foreground">
                  <th scope="col" className="w-[205px] px-4 text-left font-normal">对账批次号</th>
                  <th scope="col" className="px-4 text-left font-normal">所属主体</th>
                  <th scope="col" className="w-[190px] px-4 text-right font-normal">账单总额</th>
                  <th scope="col" className="w-[150px] px-4 text-left font-normal">审批状态</th>
                  <th scope="col" className="w-[190px] px-4 text-left font-normal">创建时间</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pageRows.map((row) => {
                  const status = STATUS_META[row.status];
                  return (
                    <tr key={row.batchNo} className="h-button transition-colors hover:bg-sidebar-bg">
                      <td className="whitespace-nowrap px-4 font-mono text-label font-medium text-foreground">{row.batchNo}</td>
                      <td className="whitespace-nowrap px-4 text-label text-foreground">{row.entity}</td>
                      <td className="whitespace-nowrap px-4 text-right font-mono text-label tabular-nums text-foreground">{formatMoney(row.total)}</td>
                      <td className="whitespace-nowrap px-4"><ProductBadge tone={status.tone} withDot>{status.label}</ProductBadge></td>
                      <td className="whitespace-nowrap px-4 font-mono text-caption tabular-nums text-muted-foreground">{row.createdAt}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {!forcedLoading && filteredRows.length > 0 && (
          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2.5 text-caption text-muted-foreground sm:px-6">
            <span>共 {filteredRows.length} 条记录</span>
            <div className="flex items-center gap-2">
              <span className="font-mono tabular-nums">{page + 1} / {pageCount}</span>
              <ProductButton variant="secondary" size="sm" aria-label="上一页" disabled={page === 0} onClick={() => setPage((current) => Math.max(0, current - 1))}>
                <ChevronLeft className="h-3.5 w-3.5" />上一页
              </ProductButton>
              <ProductButton variant="secondary" size="sm" aria-label="下一页" disabled={page + 1 >= pageCount} onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))}>
                下一页<ChevronRight className="h-3.5 w-3.5" />
              </ProductButton>
            </div>
          </footer>
        )}
      </div>

      <ProductDialog
        open={createOpen}
        title="发起月度对账"
        description="选择结算月份与所属主体，创建新的对账批次。"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <ProductButton variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>取消</ProductButton>
            <ProductButton variant="primary" size="sm" onClick={createBatch}><Check className="h-3.5 w-3.5" />创建批次</ProductButton>
          </>
        }
      >
        <div className="space-y-3">
          <label className="block space-y-1.5">
            <span className="text-caption font-emphasis text-foreground">结算月份</span>
            <ProductTextInput type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-caption font-emphasis text-foreground">所属主体</span>
            <select value={entity} onChange={(event) => setEntity(event.target.value)} className="h-control w-full rounded-control border border-border bg-background px-2.5 text-label text-foreground focus:outline-none focus:ring-2 focus:ring-ring/20">
              {[...new Set(rows.map((row) => row.entity))].map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
          <p className="text-caption text-muted-foreground">新批次创建后将进入待审批列表，账单金额会在账单明细导入后更新。</p>
        </div>
      </ProductDialog>
    </ProductAppShell>
  );
}

export default ReconciliationApprovalsPage;
