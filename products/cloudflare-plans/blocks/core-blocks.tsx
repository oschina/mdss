import * as React from "react";
import { Asterisk, ChevronDown, Search, ArrowUpDown, Send, Bot } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import { ProductButton } from "../components/actions-nav";
import { ProductTextInput, ProductSwitch, ProductField } from "../components/forms";
import { ProductAvatar, ProductBadge, ProductMetadataList, type ProductBadgeTone } from "../components/data-display";
import { ProductEmptyState, ProductSkeleton } from "../components/feedback";

export function ProductPageToolbar({
  title,
  countLabel,
  showQuickChat = true,
  actions,
}: {
  title: string;
  countLabel?: string;
  showQuickChat?: boolean;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex h-toolbar w-full shrink-0 items-center justify-between gap-3 border-b border-border bg-background px-3.5">
      <div className="flex min-w-0 items-center gap-2">
        <h1 className="truncate text-body font-emphasis text-foreground">{title}</h1>
        {countLabel && (
          <span className="rounded-chip bg-surface-panel px-1.5 py-0.5 font-mono text-micro tabular-nums text-muted-foreground">
            {countLabel}
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {showQuickChat && (
          <div className="hidden h-control items-center rounded-control border border-border bg-background sm:flex">
            <button type="button" className="flex h-full items-center gap-1.5 px-2 text-label text-muted-foreground hover:bg-surface-panel hover:text-foreground">
              <Asterisk className="h-3.5 w-3.5" />
              <span>Quick Chat</span>
            </button>
            <button type="button" aria-label="More" className="flex h-full items-center border-l border-border px-1.5 text-muted-foreground hover:bg-surface-panel">
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        {actions}
      </div>
    </header>
  );
}

export function ProductMetricStrip({
  items,
  loading = false,
}: {
  items: { label: string; value: string; delta?: string; hint?: string }[];
  loading?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 divide-x divide-border border-b border-border bg-background lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="px-4 py-3">
          {loading ? (
            <div className="space-y-2">
              <ProductSkeleton className="h-3 w-20" />
              <ProductSkeleton className="h-6 w-24" />
            </div>
          ) : (
            <>
              <div className="text-caption text-muted-foreground">{item.label}</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-heading font-emphasis tabular-nums text-foreground">{item.value}</span>
                {item.delta && <span className="font-mono text-caption text-muted-foreground">{item.delta}</span>}
              </div>
              {item.hint && <div className="mt-0.5 truncate text-caption text-muted-foreground">{item.hint}</div>}
            </>
          )}
        </div>
      ))}
    </div>
  );
}

export function ProductFilterToolbar({
  filters,
  activeFilter,
  onFilterChange,
  query,
  onQueryChange,
  sortLabel,
  onToggleSort,
}: {
  filters: { id: string; label: string; count: number }[];
  activeFilter: string;
  onFilterChange: (id: string) => void;
  query: string;
  onQueryChange: (q: string) => void;
  sortLabel: string;
  onToggleSort: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3.5 py-2">
      <div className="flex flex-wrap items-center gap-1">
        {filters.map((f) => {
          const active = f.id === activeFilter;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => onFilterChange(f.id)}
              className={cn(
                "inline-flex h-control items-center gap-1.5 rounded-chip px-2 text-label transition-colors",
                active ? "bg-surface-panel text-foreground font-emphasis" : "text-muted-foreground hover:bg-surface-panel/60 hover:text-foreground"
              )}
            >
              <span>{f.label}</span>
              <span className="font-mono text-micro tabular-nums text-muted-foreground">{f.count}</span>
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-1.5">
        <div className="relative flex h-control w-52 items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <ProductTextInput value={query} onChange={(e) => onQueryChange(e.target.value)} placeholder="Search records..." className="pl-8" />
        </div>
        <ProductButton variant="secondary" size="sm" onClick={onToggleSort}>
          <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
          <span>{sortLabel}</span>
        </ProductButton>
      </div>
    </div>
  );
}

export interface DataTableRecord {
  code: string;
  route: string;
  title: string;
  category: string;
  status: "active" | "review" | "pending";
  amount: number;
  owner: string;
  updatedAt: string;
}

const RECORD_STATUS: Record<DataTableRecord["status"], { label: string; tone: ProductBadgeTone }> = {
  active: { label: "Active", tone: "success" },
  review: { label: "In Review", tone: "info" },
  pending: { label: "Pending", tone: "warning" },
};

export function ProductDataTableBlock({
  rows,
  loading = false,
  onReset,
}: {
  rows: DataTableRecord[];
  loading?: boolean;
  onReset?: () => void;
}) {
  if (loading) {
    return (
      <div className="divide-y divide-border">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="flex h-button items-center gap-4 px-4">
            <ProductSkeleton className="h-3.5 w-16" />
            <ProductSkeleton className="h-3.5 w-48" />
            <ProductSkeleton className="ml-auto h-3.5 w-20" />
          </div>
        ))}
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <div className="p-6">
        <ProductEmptyState
          title="No matching records found"
          description="Try adjusting filters or clearing your search query."
          actionLabel={onReset ? "Reset filters" : undefined}
          onAction={onReset}
        />
      </div>
    );
  }
  return (
    <table className="w-full table-fixed border-collapse text-label">
      <thead>
        <tr className="h-control border-b border-border bg-sidebar-bg text-caption text-muted-foreground">
          <th className="w-[100px] px-3.5 text-left font-normal">ID</th>
          <th className="px-2 text-left font-normal">Name & Route</th>
          <th className="w-[96px] px-2 text-left font-normal">Status</th>
          <th className="w-[120px] px-2 text-right font-normal">Amount</th>
          <th className="w-[124px] px-2 text-left font-normal">Owner</th>
          <th className="w-[104px] px-3.5 text-right font-normal">Updated</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map((r) => {
          const st = RECORD_STATUS[r.status];
          return (
            <tr key={r.code} className="h-button transition-colors hover:bg-sidebar-bg">
              <td className="px-3.5 font-mono text-caption text-muted-foreground">{r.code}</td>
              <td className="px-2">
                <div className="truncate font-emphasis text-foreground">{r.title}</div>
                <div className="truncate font-mono text-micro text-muted-foreground">{r.route}</div>
              </td>
              <td className="px-2">
                <ProductBadge tone={st.tone} withDot>{st.label}</ProductBadge>
              </td>
              <td className="px-2 text-right font-mono text-label font-emphasis tabular-nums text-foreground">
                ${r.amount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
              </td>
              <td className="px-2">
                <div className="flex items-center gap-1.5">
                  <ProductAvatar initials={r.owner.slice(0, 2).toUpperCase()} size="xs" />
                  <span className="truncate text-label text-muted-foreground">{r.owner}</span>
                </div>
              </td>
              <td className="px-3.5 text-right font-mono text-caption tabular-nums text-muted-foreground">{r.updatedAt}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function ProductDetailMetadataPanel({
  title,
  items,
}: {
  title: string;
  items: { key: string; value: React.ReactNode }[];
}) {
  return (
    <div className="space-y-2.5">
      <div className="text-label font-emphasis text-foreground">{title}</div>
      <ProductMetadataList items={items} />
    </div>
  );
}

export function ProductActivityTimeline({
  events,
}: {
  events: { id: string; actor: string; time: string; summary: string }[];
}) {
  return (
    <div className="space-y-3">
      {events.map((ev) => (
        <div key={ev.id} className="flex items-start gap-2.5 rounded-card border border-border bg-background p-3 text-label">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-surface-panel text-muted-foreground">
            <Bot className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-emphasis text-foreground">{ev.actor}</span>
              <span className="font-mono text-micro text-muted-foreground">{ev.time}</span>
            </div>
            <p className="mt-0.5 text-muted-foreground">{ev.summary}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ProductChatComposerBlock({
  placeholder = "Ask the assistant or run a workflow...",
  disabled = false,
}: {
  placeholder?: string;
  disabled?: boolean;
}) {
  const [text, setText] = React.useState("");
  return (
    <div
      className={cn(
        "flex min-h-composer flex-col justify-between rounded-composer border border-border bg-card p-3 shadow-composer transition-[box-shadow,border-color,opacity] duration-normal ease-smooth hover:border-foreground/25 focus-within:border-foreground/35 focus-within:shadow-composer-focus",
        disabled && "pointer-events-none opacity-55 bg-surface-panel"
      )}
    >
      <textarea
        rows={2}
        value={text}
        disabled={disabled}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        className="w-full resize-none bg-transparent text-body text-foreground placeholder:text-muted-foreground focus:outline-none disabled:cursor-not-allowed"
      />
      <div className="mt-2 flex items-center justify-between pt-2">
        <span className="text-caption text-muted-foreground">Focus the input to preview elevation transition</span>
        <ProductButton variant="primary" size="sm" disabled={disabled || text.trim().length === 0} onClick={() => setText("")}>
          <Send className="h-3 w-3" />
          <span>Send</span>
        </ProductButton>
      </div>
    </div>
  );
}

export function ProductSettingsFormSection({
  title,
  description,
  workspaceName,
  onWorkspaceNameChange,
  autoSync,
  onAutoSyncChange,
}: {
  title: string;
  description: string;
  workspaceName: string;
  onWorkspaceNameChange: (v: string) => void;
  autoSync: boolean;
  onAutoSyncChange: (v: boolean) => void;
}) {
  return (
    <section className="rounded-card border border-border bg-background p-4 space-y-4">
      <div>
        <div className="text-body font-emphasis text-foreground">{title}</div>
        <div className="mt-0.5 text-caption text-muted-foreground">{description}</div>
      </div>
      <ProductField label="Workspace Name" hint="Displayed in the workspace header and notifications">
        <ProductTextInput value={workspaceName} onChange={(e) => onWorkspaceNameChange(e.target.value)} />
      </ProductField>
      <div className="flex items-center justify-between border-t border-border pt-3">
        <div>
          <div className="text-label font-emphasis text-foreground">Enable automated sync & alerts</div>
          <div className="text-caption text-muted-foreground">Notify owners automatically before upcoming milestones</div>
        </div>
        <ProductSwitch checked={autoSync} onChange={onAutoSyncChange} />
      </div>
    </section>
  );
}

export function ProductEmptyAndLoadingBlock() {
  const [loading, setLoading] = React.useState(false);
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <ProductButton variant="secondary" size="sm" onClick={() => setLoading((v) => !v)}>
          {loading ? "Switch to Empty" : "Switch to Skeleton"}
        </ProductButton>
      </div>
      {loading ? (
        <div className="space-y-2 rounded-card border border-border p-4">
          <ProductSkeleton className="h-4 w-40" />
          <ProductSkeleton className="h-4 w-full" />
          <ProductSkeleton className="h-4 w-3/4" />
        </div>
      ) : (
        <ProductEmptyState
          title="No data in this view"
          description="Empty states expose a secondary action rather than a primary CTA."
          actionLabel="Refresh"
          onAction={() => setLoading(true)}
        />
      )}
    </div>
  );
}
