import * as React from "react";
import { ChevronRight, X } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";

export type ProductBadgeTone = "success" | "warning" | "info" | "danger" | "neutral";

const TONE_MAP: Record<ProductBadgeTone, string> = {
  success: "bg-status-success-bg text-status-success-fg border-status-success-border",
  warning: "bg-status-warning-bg text-status-warning-fg border-status-warning-border",
  info: "bg-status-info-bg text-status-info-fg border-status-info-border",
  danger: "bg-status-danger-bg text-status-danger-fg border-status-danger-border",
  neutral: "bg-status-neutral-bg text-status-neutral-fg border-status-neutral-border",
};

const DOT_MAP: Record<ProductBadgeTone, string> = {
  success: "bg-status-success-fg",
  warning: "bg-status-warning-fg",
  info: "bg-status-info-fg",
  danger: "bg-status-danger-fg",
  neutral: "bg-status-neutral-fg",
};

export function ProductStatusDot({ tone = "neutral", label }: { tone?: ProductBadgeTone; label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-caption text-foreground">
      <span className={cn("h-2 w-2 shrink-0 rounded-full", DOT_MAP[tone])} />
      {label && <span>{label}</span>}
    </span>
  );
}

export function ProductBadge({
  tone = "neutral",
  withDot = false,
  className,
  children,
}: {
  tone?: ProductBadgeTone;
  withDot?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-chip border px-1.5 py-0.5 text-caption leading-4 font-emphasis", TONE_MAP[tone], className)}>
      {withDot && <span className={cn("h-1.5 w-1.5 rounded-full", DOT_MAP[tone])} />}
      {children}
    </span>
  );
}

export function ProductToken({
  label,
  onRemove,
}: {
  label: string;
  onRemove?: () => void;
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-chip border border-border bg-surface-panel px-2 py-0.5 text-caption text-foreground">
      <span>{label}</span>
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={`移除 ${label}`} className="text-muted-foreground hover:text-foreground">
          <X className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}

export function ProductAvatar({
  initials,
  title,
  size = "sm",
}: {
  initials: string;
  title?: string;
  size?: "xs" | "sm" | "md";
}) {
  const sizeClass = size === "xs" ? "h-5 w-5 text-micro" : size === "md" ? "h-8 w-8 text-caption" : "h-6 w-6 text-micro";
  return (
    <span
      title={title}
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full border border-border bg-surface-panel font-mono text-foreground", sizeClass)}
    >
      {initials}
    </span>
  );
}

export function ProductAvatarGroup({
  users,
  max = 4,
}: {
  users: { initials: string; name: string }[];
  max?: number;
}) {
  const visible = users.slice(0, max);
  const rest = users.length - visible.length;
  return (
    <div className="flex items-center -space-x-1.5">
      {visible.map((u) => (
        <ProductAvatar key={u.name} initials={u.initials} title={u.name} size="sm" />
      ))}
      {rest > 0 && (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border bg-sidebar-bg font-mono text-micro text-muted-foreground">
          +{rest}
        </span>
      )}
    </div>
  );
}

export function ProductCard({
  title,
  description,
  children,
  className,
}: {
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-card border border-border-hairline bg-card p-4 text-card-foreground", className)}>
      {(title || description) && (
        <div className="mb-3">
          {title && <div className="text-body font-emphasis text-foreground">{title}</div>}
          {description && <div className="mt-0.5 text-caption text-muted-foreground">{description}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

export function ProductClickableCard({
  title,
  description,
  selected = false,
  onClick,
}: {
  title: string;
  description: string;
  selected?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full rounded-card border p-3.5 text-left transition-all duration-fast ease-smooth hover:border-foreground/30 hover:shadow-low active:scale-[0.99]",
        selected ? "border-foreground bg-surface-panel/60" : "border-border bg-card"
      )}
    >
      <div className="text-label font-emphasis text-foreground">{title}</div>
      <div className="mt-1 text-caption text-muted-foreground">{description}</div>
    </button>
  );
}

export function ProductTable({
  headers,
  rows,
}: {
  headers: { label: string; align?: "left" | "right" }[];
  rows: React.ReactNode[][];
}) {
  return (
    <div className="overflow-hidden rounded-card border border-border bg-background">
      <table className="w-full border-collapse text-label">
        <thead>
          <tr className="h-control border-b border-border bg-sidebar-bg text-caption text-muted-foreground">
            {headers.map((h) => (
              <th key={h.label} className={cn("px-3 font-normal", h.align === "right" ? "text-right" : "text-left")}>
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((cells, rIdx) => (
            <tr key={rIdx} className="h-control transition-colors duration-fast hover:bg-sidebar-bg">
              {cells.map((cell, cIdx) => (
                <td key={cIdx} className={cn("px-3 text-foreground", headers[cIdx]?.align === "right" && "text-right font-mono tabular-nums")}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ProductList({
  items,
}: {
  items: { id: string; title: string; meta?: string }[];
}) {
  return (
    <ul role="list" className="divide-y divide-border rounded-card border border-border bg-background text-label">
      {items.map((it) => (
        <li key={it.id} className="flex items-center justify-between px-3.5 py-2.5 transition-colors duration-fast hover:bg-sidebar-bg">
          <span className="text-foreground">{it.title}</span>
          {it.meta && <span className="font-mono text-caption text-muted-foreground">{it.meta}</span>}
        </li>
      ))}
    </ul>
  );
}

export interface TreeNode {
  id: string;
  label: string;
  children?: TreeNode[];
}

export function ProductTreeList({ nodes }: { nodes: TreeNode[] }) {
  const [openMap, setOpenMap] = React.useState<Record<string, boolean>>({ [nodes[0]?.id || ""]: true });
  const renderNode = (node: TreeNode, depth: number) => {
    const hasKids = Boolean(node.children && node.children.length > 0);
    const open = Boolean(openMap[node.id]);
    return (
      <div key={node.id}>
        <button
          type="button"
          onClick={() => hasKids && setOpenMap((m) => ({ ...m, [node.id]: !m[node.id] }))}
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
          className="flex h-control w-full items-center gap-1.5 rounded-control pr-2 text-left text-label text-foreground hover:bg-sidebar-active"
        >
          {hasKids ? (
            <ChevronRight className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform duration-fast", open && "rotate-90")} />
          ) : (
            <span className="w-3.5" />
          )}
          <span className="truncate">{node.label}</span>
        </button>
        {hasKids && open && node.children!.map((c) => renderNode(c, depth + 1))}
      </div>
    );
  };
  return <div role="tree" className="rounded-card border border-border bg-background p-1.5">{nodes.map((n) => renderNode(n, 0))}</div>;
}

export function ProductMetadataList({ items }: { items: { key: string; value: React.ReactNode }[] }) {
  return (
    <dl className="divide-y divide-border rounded-card border border-border bg-background text-label">
      {items.map((item) => (
        <div key={item.key} className="flex items-center justify-between gap-4 px-3 py-2">
          <dt className="text-muted-foreground">{item.key}</dt>
          <dd className="font-mono text-foreground">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ProductOverflowList({ items, maxVisible = 3 }: { items: string[]; maxVisible?: number }) {
  const shown = items.slice(0, maxVisible);
  const hidden = items.length - shown.length;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {shown.map((x) => (
        <ProductToken key={x} label={x} />
      ))}
      {hidden > 0 && <ProductBadge tone="neutral">+{hidden} 更多</ProductBadge>}
    </div>
  );
}

export function ProductKbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-4 min-w-4 items-center justify-center rounded-chip border border-border bg-surface-panel px-1 font-mono text-micro text-muted-foreground">
      {children}
    </kbd>
  );
}
