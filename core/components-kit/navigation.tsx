import * as React from "react";
import { ChevronRight, ChevronLeft, Check, ExternalLink } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import { ProductButton } from "./actions";
import { ACTION_FOCUS_RING } from "./focus-ring";

export function ProductBreadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-label text-muted-foreground">
      {items.map((item, idx) => (
        <React.Fragment key={item.label}>
          {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
          <span className={cn(idx === items.length - 1 ? "text-foreground font-emphasis" : "hover:text-foreground transition-colors duration-fast")}>
            {item.label}
          </span>
        </React.Fragment>
      ))}
    </nav>
  );
}

export function ProductTabs({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: string; label: string; count?: number; disabled?: boolean }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div role="tablist" className="flex items-center gap-1 border-b border-border">
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            disabled={tab.disabled}
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              "inline-flex h-control items-center gap-1.5 border-b-2 px-2.5 text-label transition-colors duration-fast ease-smooth disabled:pointer-events-none disabled:opacity-45",
              ACTION_FOCUS_RING,
              active ? "border-foreground text-foreground font-emphasis" : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && <span className="font-mono text-micro tabular-nums text-muted-foreground">{tab.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function ProductSegmentedControl({
  options,
  value,
  onChange,
}: {
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div role="radiogroup" className="inline-flex rounded-control border border-border bg-surface-panel p-0.5">
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.id)}
            className={cn(
              "h-control rounded-chip px-2.5 text-caption transition-all duration-fast ease-smooth",
              ACTION_FOCUS_RING,
              active ? "bg-background text-foreground shadow-low font-emphasis" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function ProductPagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (p: number) => void;
}) {
  return (
    <nav aria-label="pagination" className="flex items-center gap-2 text-label text-muted-foreground">
      <ProductButton variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft className="h-3.5 w-3.5" />
        上一页
      </ProductButton>
      <span className="font-mono tabular-nums text-foreground">
        {page} / {totalPages}
      </span>
      <ProductButton variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        下一页
        <ChevronRight className="h-3.5 w-3.5" />
      </ProductButton>
    </nav>
  );
}

export function ProductCollapsible({
  title,
  defaultOpen = true,
  disabled = false,
  children,
  className,
}: {
  title: string;
  defaultOpen?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  return (
    <div className={cn("w-full", className)}>
      <button
        type="button"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex w-full items-center gap-1 rounded-control px-2 py-1 text-caption font-emphasis text-muted-foreground transition-colors duration-fast ease-smooth hover:text-foreground disabled:pointer-events-none disabled:opacity-45",
          ACTION_FOCUS_RING
        )}
      >
        <span className="truncate">{title}</span>
        <ChevronRight className={cn("h-3 w-3 shrink-0 transition-transform duration-fast ease-smooth", open && "rotate-90")} />
      </button>
      {open && <div className="mt-0.5 space-y-0.5">{children}</div>}
    </div>
  );
}

export function ProductAccordion({
  items,
}: {
  items: { id: string; title: string; content: string }[];
}) {
  const [openId, setOpenId] = React.useState<string | null>(items[0]?.id || null);
  return (
    <div className="divide-y divide-border rounded-card border border-border bg-background">
      {items.map((item) => {
        const open = openId === item.id;
        return (
          <div key={item.id}>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpenId(open ? null : item.id)}
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-label font-emphasis text-foreground transition-colors duration-fast hover:bg-sidebar-bg"
            >
              <span>{item.title}</span>
              <ChevronRight className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform duration-fast ease-smooth", open && "rotate-90")} />
            </button>
            {open && <div className="px-3.5 pb-3 text-caption text-muted-foreground">{item.content}</div>}
          </div>
        );
      })}
    </div>
  );
}

export function ProductStepper({
  steps,
  currentStep,
}: {
  steps: string[];
  currentStep: number;
}) {
  return (
    <ol className="flex items-center gap-3 text-caption">
      {steps.map((label, idx) => {
        const done = idx < currentStep;
        const active = idx === currentStep;
        return (
          <li key={label} aria-current={active ? "step" : undefined} className="flex items-center gap-2">
            <span
              className={cn(
                "flex h-5 w-5 items-center justify-center rounded-full border font-mono text-micro transition-colors duration-fast",
                done && "border-primary bg-primary text-primary-foreground",
                active && "border-foreground text-foreground font-emphasis",
                !done && !active && "border-border text-muted-foreground"
              )}
            >
              {done ? <Check className="h-3 w-3" /> : idx + 1}
            </span>
            <span className={cn(active ? "text-foreground font-emphasis" : "text-muted-foreground")}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function ProductLink({
  href = "#",
  external = false,
  children,
}: {
  href?: string;
  external?: boolean;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      className={cn(
        "inline-flex items-center gap-1 rounded-chip text-label text-foreground underline decoration-border underline-offset-4 transition-colors duration-fast hover:decoration-foreground",
        ACTION_FOCUS_RING
      )}
    >
      <span>{children}</span>
      {external && <ExternalLink className="h-3 w-3 text-muted-foreground" />}
    </a>
  );
}

export function ProductOutline({
  items,
  activeId,
  onSelect,
}: {
  items: { id: string; label: string; depth?: number }[];
  activeId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <nav aria-label="Outline" className="space-y-0.5 border-l border-border pl-3 text-caption">
      {items.map((it) => {
        const active = it.id === activeId;
        return (
          <button
            key={it.id}
            type="button"
            onClick={() => onSelect(it.id)}
            style={{ paddingLeft: `${(it.depth || 0) * 10}px` }}
            className={cn(
              "block w-full py-1 text-left transition-colors duration-fast",
              active ? "text-foreground font-emphasis" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {it.label}
          </button>
        );
      })}
    </nav>
  );
}
