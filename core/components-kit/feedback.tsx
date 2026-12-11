import * as React from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import { ProductButton } from "./actions";
import { ACTION_FOCUS_RING, OVERLAY_SURFACE_CLASS } from "./focus-ring";

export function ProductBanner({
  tone = "info",
  title,
  description,
}: {
  tone?: "info" | "success" | "warning" | "danger";
  title: string;
  description?: string;
}) {
  const map = {
    info: { cls: "bg-status-info-bg text-status-info-fg border-status-info-border", Icon: Info },
    success: { cls: "bg-status-success-bg text-status-success-fg border-status-success-border", Icon: CheckCircle2 },
    warning: { cls: "bg-status-warning-bg text-status-warning-fg border-status-warning-border", Icon: AlertCircle },
    danger: { cls: "bg-status-danger-bg text-status-danger-fg border-status-danger-border", Icon: AlertCircle },
  }[tone];
  const Icon = map.Icon;
  return (
    <div role="alert" className={cn("flex items-start gap-2.5 rounded-card border px-3 py-2.5 text-label", map.cls)}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0">
        <div className="font-emphasis">{title}</div>
        {description && <div className="mt-0.5 opacity-90">{description}</div>}
      </div>
    </div>
  );
}

export function ProductToast({
  title,
  description,
  onClose,
}: {
  title: string;
  description?: string;
  onClose?: () => void;
}) {
  return (
    <div role="status" aria-live="polite" className="flex items-start justify-between gap-3 rounded-popover border border-border bg-popover px-3.5 py-2.5 shadow-med">
      <div>
        <div className="text-label font-emphasis text-popover-foreground">{title}</div>
        {description && <div className="mt-0.5 text-caption text-muted-foreground">{description}</div>}
      </div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="关闭通知" className="text-muted-foreground hover:text-foreground">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

function useDialogFocusRestore(open: boolean, onClose: () => void) {
  const triggerRef = React.useRef<HTMLElement | null>(null);
  const panelRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (open) {
      triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const frame = requestAnimationFrame(() => {
        panelRef.current?.focus();
      });
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") onClose();
      };
      window.addEventListener("keydown", onKeyDown);
      return () => {
        cancelAnimationFrame(frame);
        window.removeEventListener("keydown", onKeyDown);
      };
    }
    const prev = triggerRef.current;
    if (prev && prev.isConnected) {
      requestAnimationFrame(() => prev.focus());
    }
    triggerRef.current = null;
  }, [open, onClose]);

  return panelRef;
}

export function ProductDialog({
  open,
  title,
  description,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const panelRef = useDialogFocusRestore(open, onClose);
  if (!open) return null;
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/20 p-4">
      <div ref={panelRef} tabIndex={-1} className="w-full max-w-md rounded-card border border-border bg-background shadow-high outline-none">
        <div className="flex items-start justify-between border-b border-border px-4 py-3">
          <div>
            <div className="text-body font-emphasis text-foreground">{title}</div>
            {description && <div className="mt-0.5 text-caption text-muted-foreground">{description}</div>}
          </div>
          <button type="button" onClick={onClose} aria-label="关闭" className="rounded-chip p-1 text-muted-foreground hover:bg-surface-panel">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4 text-label text-foreground">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-2.5">{footer}</div>}
      </div>
    </div>
  );
}

export function ProductAlertDialog({
  open,
  title,
  description,
  confirmLabel = "确认删除",
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const panelRef = useDialogFocusRestore(open, onCancel);
  if (!open) return null;
  return (
    <div role="alertdialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/25 p-4">
      <div ref={panelRef} tabIndex={-1} className="w-full max-w-sm rounded-card border border-border bg-background p-4 shadow-high space-y-3 outline-none">
        <div className="text-body font-emphasis text-foreground">{title}</div>
        <p className="text-label text-muted-foreground">{description}</p>
        <div className="flex justify-end gap-2 pt-1">
          <ProductButton variant="secondary" size="sm" onClick={onCancel}>取消</ProductButton>
          <ProductButton variant="destructive" size="sm" onClick={onConfirm}>{confirmLabel}</ProductButton>
        </div>
      </div>
    </div>
  );
}

export function ProductDrawer({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const panelRef = useDialogFocusRestore(open, onClose);
  if (!open) return null;
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex justify-end bg-foreground/20">
      <div ref={panelRef} tabIndex={-1} className="flex h-full w-full max-w-sm flex-col border-l border-border bg-background shadow-high outline-none">
        <div className="flex h-toolbar items-center justify-between border-b border-border px-4">
          <span className="text-body font-emphasis text-foreground">{title}</span>
          <button type="button" onClick={onClose} aria-label="关闭抽屉" className="rounded-chip p-1 text-muted-foreground hover:bg-surface-panel">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 text-label">{children}</div>
      </div>
    </div>
  );
}

export function ProductPopover({
  triggerLabel,
  children,
}: {
  triggerLabel: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="relative inline-block">
      <ProductButton variant="secondary" size="sm" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {triggerLabel}
      </ProductButton>
      {open && (
        <div className={cn(OVERLAY_SURFACE_CLASS, "absolute left-0 mt-1.5 w-64 p-3 text-label text-popover-foreground")}>
          {children}
        </div>
      )}
    </div>
  );
}

export function ProductDropdownMenu({
  triggerLabel,
  items,
}: {
  triggerLabel: string;
  items: { id: string; label: string; disabled?: boolean; onSelect?: () => void }[];
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="relative inline-block">
      <ProductButton variant="secondary" size="sm" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {triggerLabel}
      </ProductButton>
      {open && (
        <div role="menu" className={cn(OVERLAY_SURFACE_CLASS, "absolute left-0 mt-1.5 min-w-[160px]")}>
          {items.map((it) => (
            <button
              key={it.id}
              type="button"
              role="menuitem"
              disabled={it.disabled}
              onClick={() => {
                if (it.onSelect) it.onSelect();
                setOpen(false);
              }}
              className={cn(
                "flex h-control w-full items-center rounded-popover px-2 text-left text-label text-popover-foreground transition-colors duration-fast hover:bg-surface-hover disabled:pointer-events-none disabled:opacity-45",
                ACTION_FOCUS_RING
              )}
            >
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProductContextMenu({
  items,
  children,
}: {
  items: { id: string; label: string }[];
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <div
      className="relative"
      onContextMenu={(e) => {
        e.preventDefault();
        setOpen((v) => !v);
      }}
    >
      {children}
      {open && (
        <div role="menu" className={cn(OVERLAY_SURFACE_CLASS, "absolute right-2 top-2 min-w-[140px]")}>
          {items.map((it) => (
            <button
              key={it.id}
              type="button"
              onClick={() => setOpen(false)}
              className={cn(
                "flex h-control w-full items-center rounded-popover px-2 text-left text-label transition-colors duration-fast hover:bg-surface-hover",
                ACTION_FOCUS_RING
              )}
            >
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProductTooltip({ content, children }: { content: string; children: React.ReactNode }) {
  const [show, setShow] = React.useState(false);
  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
      onFocus={() => setShow(true)}
      onBlur={() => setShow(false)}
    >
      {children}
      {show && (
        <span role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-chip bg-foreground px-2 py-1 text-micro text-background shadow-low">
          {content}
        </span>
      )}
    </span>
  );
}

export function ProductProgress({ value, label }: { value: number; label?: string }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className="space-y-1">
      {label && (
        <div className="flex items-center justify-between text-caption text-muted-foreground">
          <span>{label}</span>
          <span className="font-mono tabular-nums text-foreground">{clamped}%</span>
        </div>
      )}
      <div role="progressbar" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-full overflow-hidden rounded-full bg-surface-panel">
        <div className="h-full rounded-full bg-primary transition-all duration-normal ease-smooth" style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
}

export function ProductSpinner({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-caption text-muted-foreground">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-foreground" />
      {label && <span>{label}</span>}
    </span>
  );
}

export function ProductSkeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-chip bg-surface-panel", className)} />;
}

export function ProductDivider({ label }: { label?: string }) {
  return label ? (
    <div className="flex items-center gap-2 text-micro text-muted-foreground">
      <span className="h-px flex-1 bg-border" />
      <span>{label}</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  ) : (
    <hr className="border-t border-border" />
  );
}

export function ProductEmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-border bg-background px-6 py-12 text-center">
      <div className="text-body font-emphasis text-foreground">{title}</div>
      {description && <p className="mt-1 max-w-sm text-label text-muted-foreground">{description}</p>}
      {actionLabel && (
        <div className="mt-3">
          <ProductButton variant="secondary" size="sm" onClick={onAction}>
            {actionLabel}
          </ProductButton>
        </div>
      )}
    </div>
  );
}
