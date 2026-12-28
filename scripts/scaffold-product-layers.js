#!/usr/bin/env node

/**
 * MDSS Full 3-Layer Product Scaffolder — 全量三层对标提取与按原站风格自动补齐生成器
 * ============================================================
 * 纯原生 Node.js（零第三方依赖）。
 * 依据整站实测的 manifest.layout（含 shellSurface: inset-framed | flush、mainMargin、mainRadius）、
 * tokens.json 与 source/catalog-audit.json，在 products/<id>/ 下自动生成完整三层可运行资产：
 *   - Components (22 项独立可交互组件 + 22 份独立 Stories)
 *   - Blocks     (10 项业务区块含精确 inset-framed AppShell + 10 份独立 Stories)
 *   - Templates  (5 大标准页面模板 + 5 份独立 Stories)
 */

const fs = require('fs');
const path = require('path');
const { generateFoundationsStories } = require('./scaffold-foundations-stories.js');
const { generateAllComponentStories } = require('./scaffold-components-stories.js');

const COMPONENTS_KIT_DIR = path.resolve(__dirname, '..', 'core', 'components-kit');

function escapeTs(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, ' ');
}

function writeIfMissing(filePath, content, force = false) {
  if (!force && fs.existsSync(filePath)) return false;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
  return true;
}

function buildNavItemsFromAnalysis(analysis) {
  const raw = (analysis && analysis.entryPage && analysis.entryPage.navItems) || [];
  const cleaned = [];
  const seen = new Set();
  for (const item of raw) {
    const label = String(item.label || '').trim();
    if (!label || label.length > 32 || seen.has(label.toLowerCase())) continue;
    seen.add(label.toLowerCase());
    cleaned.push({
      id: item.href || `nav-${cleaned.length}`,
      label,
      ...(item.icon ? { icon: item.icon } : {}),
      ...(item.badge ? { badge: item.badge } : {}),
      ...(item.kbd ? { kbd: item.kbd } : {}),
      ...(Array.isArray(item.children) && item.children.length > 0 ? { children: item.children } : {}),
    });
    if (cleaned.length >= 24) break;
  }
  if (cleaned.length > 0) return cleaned;
  return [
    { id: '/home', label: 'Dashboard', icon: 'home' },
    { id: '/records', label: 'Records', icon: 'file-text' },
    { id: '/inbox', label: 'Workspace', icon: 'inbox' },
    { id: '/settings', label: 'Settings', icon: 'settings' },
  ];
}

function buildNavGroupsFromAnalysis(analysis, fallbackItems) {
  const rawGroups = (analysis && analysis.entryPage && analysis.entryPage.navGroups) || [];
  if (rawGroups.length > 0) {
    const cleaned = [];
    for (const g of rawGroups) {
      const items = (g.items || []).map((item, idx) => ({
        id: item.href || `nav-${cleaned.length}-${idx}`,
        label: String(item.label || '').trim(),
        ...(item.icon ? { icon: item.icon } : {}),
        ...(item.badge ? { badge: item.badge } : {}),
        ...(item.kbd ? { kbd: item.kbd } : {}),
        ...(Array.isArray(item.children) && item.children.length > 0 ? { children: item.children } : {}),
      })).filter((x) => x.label);
      if (items.length > 0) {
        cleaned.push({
          ...(g.title ? { title: g.title } : {}),
          collapsible: Boolean(g.collapsible),
          items,
        });
      }
    }
    if (cleaned.length > 0) return cleaned;
  }
  return [{ collapsible: false, items: fallbackItems }];
}

function buildRouteRowsFromAnalysis(manifest, analysis) {
  const pages = (analysis && analysis.sitePages) || [];
  if (pages.length > 0) {
    return pages.slice(0, 8).map((p, idx) => ({
      code: `REC-${String(1021 + idx)}`,
      route: p.cluster || p.route || '/',
      title: (p.title || p.route || manifest.name).replace(/\s*[·|]\s*[^·|]+$/, '').trim() || manifest.name,
      category: p.pageType || 'workspace',
      status: p.features && p.features.hasTable ? 'active' : p.pageType === 'settings' ? 'pending' : 'review',
      amount: (idx + 1) * 18400,
      owner: ['Elena Vance', 'Marcus Chen', 'Sofia Lindqvist', 'David Park'][idx % 4],
      updatedAt: `2026-11-${String(10 + idx).padStart(2, '0')}`,
    }));
  }
  return [
    { code: 'REC-1021', route: '/home', title: `${manifest.name} Core Plan`, category: 'dashboard', status: 'active', amount: 48000, owner: 'Elena Vance', updatedAt: '2026-11-18' },
    { code: 'REC-1022', route: '/records', title: `${manifest.name} Enterprise`, category: 'list', status: 'review', amount: 96000, owner: 'Marcus Chen', updatedAt: '2026-11-20' },
    { code: 'REC-1023', route: '/settings', title: `${manifest.name} Add-on`, category: 'settings', status: 'pending', amount: 24000, owner: 'Sofia Lindqvist', updatedAt: '2026-11-22' },
  ];
}

function getAuditMap(catalogAudit, layer) {
  const map = {};
  const list = (catalogAudit && catalogAudit[layer]) || [];
  for (const item of list) {
    map[item.id] = item;
  }
  return map;
}

function provenanceBannerJsx(auditItem) {
  const isExtracted = auditItem && auditItem.status === 'extracted';
  const routes = (auditItem && auditItem.matchedRoutes && auditItem.matchedRoutes.length > 0)
    ? auditItem.matchedRoutes.slice(0, 3).join(', ')
    : '';
  const badgeText = isExtracted ? 'Extracted from site' : 'Synthesized in site style';
  const tone = isExtracted ? 'success' : 'info';
  return `<div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground">
        <ProductBadge tone="${tone}">${badgeText}</ProductBadge>
        ${routes ? `<span className="font-mono">命中路由: ${escapeTs(routes)}</span>` : '<span>依据目标站实测 Token 与密度标尺自动补齐</span>'}
      </div>`;
}

// ============================================================
// 1. COMPONENTS 层（22 个标准组件，分 4 个高内聚文件）
// ============================================================
function generateActionsNavTsx(manifest) {
  return `import * as React from "react";
import { ChevronRight, ChevronLeft } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";

export interface ProductButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "destructive";
  size?: "sm" | "default";
  loading?: boolean;
}

export const ProductButton = React.forwardRef<HTMLButtonElement, ProductButtonProps>(
  ({ className, variant = "secondary", size = "default", loading = false, disabled, children, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-control text-label leading-none transition-all duration-fast ease-smooth active:scale-[0.98] focus-visible:outline focus-visible:[outline-width:var(--focus-ring-width)] focus-visible:[outline-color:var(--focus-border-color)] focus-visible:[outline-offset:var(--focus-ring-offset)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45",
        size === "sm" ? "h-control px-3" : "h-button px-4",
        variant === "primary" && "bg-primary text-primary-foreground hover:opacity-90 font-emphasis shadow-low",
        variant === "secondary" && "border border-border bg-background text-foreground hover:bg-surface-panel hover:border-foreground/25 font-emphasis",
        variant === "ghost" && "bg-transparent text-muted-foreground hover:bg-surface-panel hover:text-foreground",
        variant === "destructive" && "bg-destructive text-destructive-foreground hover:opacity-90 font-emphasis",
        className
      )}
      {...props}
    >
      {loading && <span className="h-3 w-3 animate-spin rounded-full border-[1.5px] border-current border-t-transparent" />}
      {children}
    </button>
  )
);
ProductButton.displayName = "ProductButton";

export function ProductButtonGroup({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("inline-flex items-center overflow-hidden rounded-control border border-border bg-background divide-x divide-border", className)}>
      {children}
    </div>
  );
}

export function ProductBreadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-label text-muted-foreground">
      {items.map((item, idx) => (
        <React.Fragment key={item.label}>
          {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
          <span className={cn(idx === items.length - 1 ? "text-foreground font-emphasis" : "hover:text-foreground")}>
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
  tabs: { id: string; label: string; count?: number }[];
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
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              "inline-flex h-control items-center gap-1.5 border-b-2 px-2.5 text-label transition-colors",
              active
                ? "border-foreground text-foreground font-emphasis"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span className="font-mono text-micro tabular-nums text-muted-foreground">{tab.count}</span>
            )}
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
              "h-control rounded-chip px-2.5 text-caption transition-colors",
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
        className="flex w-full items-center gap-1 rounded-control px-2 py-1 text-caption font-emphasis text-muted-foreground transition-colors duration-fast ease-smooth hover:text-foreground focus-visible:outline focus-visible:[outline-width:var(--focus-ring-width)] focus-visible:[outline-color:var(--focus-border-color)] focus-visible:[outline-offset:var(--focus-ring-offset)] disabled:pointer-events-none disabled:opacity-45"
      >
        <span className="truncate">{title}</span>
        <ChevronRight
          className={cn(
            "h-3 w-3 shrink-0 transition-transform duration-fast ease-smooth",
            open && "rotate-90"
          )}
        />
      </button>
      {open && <div className="mt-0.5 space-y-0.5">{children}</div>}
    </div>
  );
}
`;
}

function generateFormsTsx(manifest) {
  return `import * as React from "react";
import { Search, Check } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";

export const ProductTextInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "h-control w-full rounded-control border border-border bg-background px-2.5 text-label text-foreground placeholder:text-muted-foreground transition-[border-color,box-shadow,background-color] duration-fast ease-smooth hover:border-foreground/30 focus:outline-none focus:ring-offset-0 focus:[border-color:var(--focus-border-color)] focus:[box-shadow:var(--focus-input-shadow)] aria-[invalid=true]:border-destructive aria-[invalid=true]:focus:[border-color:hsl(var(--destructive))] aria-[invalid=true]:focus:[box-shadow:0_0_0_2px_hsl(var(--destructive)/0.16)] disabled:cursor-not-allowed disabled:bg-surface-panel disabled:opacity-55",
      className
    )}
    {...props}
  />
));
ProductTextInput.displayName = "ProductTextInput";

export const ProductTextArea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "min-h-[76px] w-full rounded-card border border-border bg-background px-2.5 py-2 text-label text-foreground placeholder:text-muted-foreground transition-[border-color,box-shadow] duration-fast ease-smooth hover:border-foreground/30 focus:outline-none focus:ring-offset-0 focus:[border-color:var(--focus-border-color)] focus:[box-shadow:var(--focus-input-shadow)] aria-[invalid=true]:border-destructive aria-[invalid=true]:focus:[border-color:hsl(var(--destructive))] aria-[invalid=true]:focus:[box-shadow:0_0_0_2px_hsl(var(--destructive)/0.16)] disabled:cursor-not-allowed disabled:bg-surface-panel disabled:opacity-55",
      className
    )}
    {...props}
  />
));
ProductTextArea.displayName = "ProductTextArea";

export function ProductSelect({
  options,
  value,
  onChange,
  disabled = false,
  className,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <select
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "h-control w-full rounded-control border border-border bg-background px-2 text-label text-foreground transition-[border-color,box-shadow] duration-fast ease-smooth hover:border-foreground/30 focus:outline-none focus:ring-offset-0 focus:[border-color:var(--focus-border-color)] focus:[box-shadow:var(--focus-input-shadow)] disabled:cursor-not-allowed disabled:bg-surface-panel disabled:opacity-55",
        className
      )}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function ProductCheckbox({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 text-label text-foreground transition-opacity duration-fast ease-smooth focus-visible:outline focus-visible:[outline-width:var(--focus-ring-width)] focus-visible:[outline-color:var(--focus-border-color)] focus-visible:[outline-offset:var(--focus-ring-offset)] rounded-chip disabled:cursor-not-allowed disabled:opacity-45"
    >
      <span
        className={cn(
          "flex h-4 w-4 items-center justify-center rounded-chip border transition-all duration-fast ease-smooth",
          checked ? "border-primary bg-primary text-primary-foreground scale-100" : "border-border bg-background hover:border-foreground/40"
        )}
      >
        {checked && <Check className="h-3 w-3" />}
      </span>
      <span>{label}</span>
    </button>
  );
}

export function ProductSwitch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 text-label text-foreground transition-opacity duration-fast ease-smooth focus-visible:outline focus-visible:[outline-width:var(--focus-ring-width)] focus-visible:[outline-color:var(--focus-border-color)] focus-visible:[outline-offset:var(--focus-ring-offset)] rounded-full disabled:cursor-not-allowed disabled:opacity-45"
    >
      <span
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-border transition-colors duration-panel ease-smooth",
          checked ? "bg-primary border-primary" : "bg-surface-panel hover:border-foreground/30"
        )}
      >
        <span
          className={cn(
            "inline-block h-3.5 w-3.5 rounded-full bg-background shadow-low transition-transform duration-panel ease-smooth",
            checked ? "translate-x-4" : "translate-x-0.5"
          )}
        />
      </span>
      {label && <span>{label}</span>}
    </button>
  );
}

export function ProductRadioGroup({
  options,
  value,
  onChange,
}: {
  options: { value: string; label: string; desc?: string }[];
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div role="radiogroup" className="space-y-2">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              "flex w-full items-start gap-2.5 rounded-card border p-2.5 text-left transition-colors",
              active ? "border-foreground bg-surface-panel/50" : "border-border bg-background hover:bg-sidebar-bg"
            )}
          >
            <span
              className={cn(
                "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                active ? "border-primary" : "border-border"
              )}
            >
              {active && <span className="h-2 w-2 rounded-full bg-primary" />}
            </span>
            <span className="min-w-0">
              <span className="block text-label font-emphasis text-foreground">{opt.label}</span>
              {opt.desc && <span className="block text-caption text-muted-foreground">{opt.desc}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function ProductField({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-label font-emphasis text-foreground">{label}</label>
      {children}
      {error ? (
        <div className="text-caption text-status-danger-fg">{error}</div>
      ) : hint ? (
        <div className="text-caption text-muted-foreground">{hint}</div>
      ) : null}
    </div>
  );
}

export function ProductCommandTrigger({
  placeholder = "Search",
  onClick,
  className,
}: {
  placeholder?: string;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-control w-full items-center gap-2 rounded-control border border-border bg-background px-2 text-label text-muted-foreground transition-colors hover:bg-sidebar-active",
        className
      )}
    >
      <Search className="h-3.5 w-3.5 shrink-0" />
      <span className="flex-1 truncate text-left">{placeholder}</span>
      <kbd className="rounded bg-surface-panel px-1 font-mono text-micro text-muted-foreground">
        ⌘K
      </kbd>
    </button>
  );
}
`;
}

function generateDataDisplayTsx(manifest) {
  return `import * as React from "react";
import { cn } from "../../../workbench/src/lib/utils";

export type ProductBadgeTone = "success" | "warning" | "info" | "danger" | "neutral";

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
  const toneClass: Record<ProductBadgeTone, string> = {
    success: "bg-status-success-bg text-status-success-fg border-status-success-border",
    warning: "bg-status-warning-bg text-status-warning-fg border-status-warning-border",
    info: "bg-status-info-bg text-status-info-fg border-status-info-border",
    danger: "bg-status-danger-bg text-status-danger-fg border-status-danger-border",
    neutral: "bg-status-neutral-bg text-status-neutral-fg border-status-neutral-border",
  };
  const dotClass: Record<ProductBadgeTone, string> = {
    success: "bg-status-success-fg",
    warning: "bg-status-warning-fg",
    info: "bg-status-info-fg",
    danger: "bg-status-danger-fg",
    neutral: "bg-status-neutral-fg",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-chip border px-1.5 py-0.5 text-caption leading-4 font-emphasis",
        toneClass[tone],
        className
      )}
    >
      {withDot && <span className={cn("h-1.5 w-1.5 rounded-full", dotClass[tone])} />}
      {children}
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
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border border-border bg-surface-panel font-mono text-foreground",
        sizeClass
      )}
    >
      {initials}
    </span>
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
              <th
                key={h.label}
                className={cn("px-3 font-normal", h.align === "right" ? "text-right" : "text-left")}
              >
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((cells, rIdx) => (
            <tr key={rIdx} className="h-control hover:bg-sidebar-bg">
              {cells.map((cell, cIdx) => (
                <td
                  key={cIdx}
                  className={cn(
                    "px-3 text-foreground",
                    headers[cIdx] && headers[cIdx].align === "right" && "text-right font-mono tabular-nums"
                  )}
                >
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

export function ProductKbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-4 min-w-4 items-center justify-center rounded-chip border border-border bg-surface-panel px-1 font-mono text-micro text-muted-foreground">
      {children}
    </kbd>
  );
}

export function ProductCodeBlock({ code, label }: { code: string; label?: string }) {
  return (
    <div className="overflow-hidden rounded-card border border-border bg-surface-code text-surface-code-foreground">
      {label && (
        <div className="border-b border-surface-code-border px-3 py-1 text-micro text-muted-foreground">
          {label}
        </div>
      )}
      <pre className="overflow-x-auto p-3 font-mono text-caption leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}
`;
}

function generateFeedbackTsx(manifest) {
  return `import * as React from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import { ProductButton } from "./actions-nav";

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
  const triggerRef = React.useRef<HTMLElement | null>(null);
  const dialogRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (open) {
      triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const frame = requestAnimationFrame(() => {
        dialogRef.current?.focus();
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

  if (!open) return null;
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/20 p-4">
      <div ref={dialogRef} tabIndex={-1} className="w-full max-w-md rounded-card border border-border bg-background shadow-high outline-none">
        <div className="flex items-start justify-between border-b border-border px-4 py-3">
          <div>
            <div className="text-body font-emphasis text-foreground">{title}</div>
            {description && <div className="mt-0.5 text-caption text-muted-foreground">{description}</div>}
          </div>
          <button type="button" onClick={onClose} aria-label="关闭" className="rounded p-1 text-muted-foreground hover:bg-surface-panel">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4 text-label text-foreground">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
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
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-panel">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: \`\${clamped}%\` }} />
      </div>
    </div>
  );
}

export function ProductSkeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded bg-surface-panel", className)} />;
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
        <div role="menu" className="absolute left-0 z-40 mt-1.5 min-w-[160px] rounded-popover border border-border bg-popover p-1 shadow-med">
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
              className="flex h-control w-full items-center rounded-chip px-2 text-left text-label text-popover-foreground transition-colors duration-fast hover:bg-surface-panel disabled:pointer-events-none disabled:opacity-45"
            >
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProductTooltip({
  content,
  children,
}: {
  content: string;
  children: React.ReactNode;
}) {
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
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-chip bg-foreground px-2 py-1 text-micro text-background shadow-low"
        >
          {content}
        </span>
      )}
    </span>
  );
}
`;
}

// ============================================================
// 1.5 BRAND LOGO 组件（无损承载从源站提取的真实内联矢量 SVG 或图片 Logo）
// ============================================================
const WIDE_WORDMARK_LOGO_RE = /(?:logo[-_]?black|logo[-_]?white|wordmark|(?:^|[-_/])full(?:[-_.]|$)|full[-_]?logo)/i;

function extractSvgAspectRatio(svgStr) {
  const openTagMatch = String(svgStr || '').match(/<svg\b[^>]*>/i);
  if (!openTagMatch) return null;
  const openTag = openTagMatch[0];
  const vbMatch = openTag.match(/\bviewBox=["']([^"']+)["']/i);
  if (vbMatch) {
    const parts = vbMatch[1].trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && Number.isFinite(parts[2]) && Number.isFinite(parts[3]) && parts[2] > 0 && parts[3] > 0) {
      return parts[2] / parts[3];
    }
  }
  const wMatch = openTag.match(/\bwidth=["']([\d.]+)(?:px)?["']/i);
  const hMatch = openTag.match(/\bheight=["']([\d.]+)(?:px)?["']/i);
  if (wMatch && hMatch) {
    const w = parseFloat(wMatch[1]);
    const h = parseFloat(hMatch[1]);
    if (w > 0 && h > 0) return w / h;
  }
  return null;
}

function isWideWordmarkLogo(brandLogo) {
  if (!brandLogo || typeof brandLogo !== 'object') return false;
  if (brandLogo.isWordmark === true) return true;
  if (typeof brandLogo.aspectRatio === 'number' && brandLogo.aspectRatio >= 1.8) return true;
  if (
    typeof brandLogo.naturalWidth === 'number' &&
    typeof brandLogo.naturalHeight === 'number' &&
    brandLogo.naturalWidth > 0 &&
    brandLogo.naturalHeight > 0 &&
    brandLogo.naturalWidth / brandLogo.naturalHeight >= 1.8
  ) {
    return true;
  }
  const urlCandidate = brandLogo.sourceUrl || brandLogo.src || '';
  if (urlCandidate) {
    let pathname = urlCandidate;
    try {
      pathname = new URL(urlCandidate).pathname;
    } catch {
      // keep raw
    }
    const baseName = path.basename(pathname);
    if (WIDE_WORDMARK_LOGO_RE.test(baseName)) return true;
  }
  if (brandLogo.kind === 'inline-svg') {
    const svgs = Array.isArray(brandLogo.rawSvgs) && brandLogo.rawSvgs.length > 0
      ? brandLogo.rawSvgs
      : Array.isArray(brandLogo.jsxSvgs)
        ? brandLogo.jsxSvgs
        : [];
    if (svgs.length >= 2 || /wordmark/i.test(svgs.join(''))) return true;
    for (const s of svgs) {
      const ratio = extractSvgAspectRatio(s);
      if (ratio !== null && ratio >= 1.8) return true;
    }
  }
  return false;
}

function generateBrandLogoTsx(manifest, analysis = null) {
  const brandLogo = (analysis && analysis.brandLogo) || null;
  const safeName = escapeTs((brandLogo && brandLogo.brandText) || manifest.name || manifest.id);
  const initial = escapeTs((manifest.name || manifest.id || 'P').slice(0, 1).toUpperCase());

  if (brandLogo && brandLogo.kind === 'inline-svg' && Array.isArray(brandLogo.jsxSvgs) && brandLogo.jsxSvgs.length > 0) {
    const svgBlocks = brandLogo.jsxSvgs
      .map((jsx) => `      <span className="inline-flex shrink-0 items-center text-foreground" aria-hidden="true">${jsx}</span>`)
      .join('\n');
    const defaultShowLabel = isWideWordmarkLogo(brandLogo) ? 'false' : 'true';

    return `import * as React from "react";
import { cn } from "../../../workbench/src/lib/utils";

export interface ProductBrandLogoProps {
  label?: string;
  showLabel?: boolean;
  className?: string;
}

/**
 * 从源站导航区无损提取的真实矢量品牌 Logo（自动继承 currentColor 适配深/浅双主题）
 */
export function ProductBrandLogo({
  label = "${safeName}",
  showLabel = ${defaultShowLabel},
  className,
}: ProductBrandLogoProps) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2 text-foreground", className)}>
${svgBlocks}
      {showLabel && label && (
        <span className="truncate text-base font-medium tracking-tight text-foreground">{label}</span>
      )}
    </span>
  );
}
`;
  }

  if (brandLogo && brandLogo.kind === 'image' && brandLogo.src) {
    const defaultShowLabel = isWideWordmarkLogo(brandLogo) ? 'false' : 'true';
    return `import * as React from "react";
import { cn } from "../../../workbench/src/lib/utils";

export interface ProductBrandLogoProps {
  label?: string;
  showLabel?: boolean;
  className?: string;
}

export function ProductBrandLogo({
  label = "${safeName}",
  showLabel = ${defaultShowLabel},
  className,
}: ProductBrandLogoProps) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2 text-foreground", className)}>
      <img src="${escapeTs(brandLogo.src)}" alt="${escapeTs(brandLogo.alt || safeName)}" className="h-6 w-auto shrink-0 object-contain" />
      {showLabel && (
        <span className="truncate text-base font-medium tracking-tight text-foreground">{label}</span>
      )}
    </span>
  );
}
`;
  }

  return `import * as React from "react";
import { cn } from "../../../workbench/src/lib/utils";

export interface ProductBrandLogoProps {
  label?: string;
  showLabel?: boolean;
  className?: string;
}

export function ProductBrandLogo({
  label = "${safeName}",
  showLabel = true,
  className,
}: ProductBrandLogoProps) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2 text-foreground", className)}>
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-chip bg-primary font-mono text-micro text-primary-foreground">
        ${initial}
      </span>
      {showLabel && (
        <span className="truncate text-body font-medium tracking-tight text-foreground">{label}</span>
      )}
    </span>
  );
}
`;
}

function loadSvgAssetsForProduct(analysis = null, packDir = null) {
  if (analysis && Array.isArray(analysis.svgAssets) && analysis.svgAssets.length > 0) {
    return analysis.svgAssets;
  }
  if (packDir) {
    const idxPath = path.join(packDir, 'source', 'icons', 'index.json');
    if (fs.existsSync(idxPath)) {
      try {
        const idx = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
        const items = [];
        for (const entry of idx.icons || []) {
          const svgPath = path.join(packDir, entry.file || `source/icons/${entry.id}.svg`);
          if (!fs.existsSync(svgPath)) continue;
          items.push({
            id: entry.id,
            slug: entry.slug || entry.id,
            viewBox: entry.viewBox || '0 0 20 20',
            width: entry.width || 20,
            height: entry.height || 20,
            svgHtml: fs.readFileSync(svgPath, 'utf8').trim(),
          });
        }
        return items;
      } catch {
        return [];
      }
    }
  }
  return [];
}

function extractSvgInnerHtml(svgHtml) {
  const raw = String(svgHtml || '').trim();
  const openEnd = raw.indexOf('>');
  const closeStart = raw.lastIndexOf('</svg>');
  if (openEnd === -1 || closeStart === -1 || closeStart <= openEnd) return '';
  return raw.slice(openEnd + 1, closeStart).trim();
}

function extractSvgRootAttrs(svgHtml) {
  const raw = String(svgHtml || '').trim();
  const openEnd = raw.indexOf('>');
  if (openEnd === -1) return {};
  const openTag = raw.slice(0, openEnd + 1);
  const attrs = {};
  const readAttr = (name) => {
    const m = openTag.match(new RegExp(`\\b${name}="([^"]+)"`, 'i'));
    return m ? m[1] : null;
  };
  const fill = readAttr('fill');
  const stroke = readAttr('stroke');
  const strokeWidth = readAttr('stroke-width');
  const strokeLinecap = readAttr('stroke-linecap');
  const strokeLinejoin = readAttr('stroke-linejoin');
  if (fill) attrs.fill = fill;
  if (stroke) attrs.stroke = stroke;
  if (strokeWidth) attrs.strokeWidth = strokeWidth;
  if (strokeLinecap) attrs.strokeLinecap = strokeLinecap;
  if (strokeLinejoin) attrs.strokeLinejoin = strokeLinejoin;
  return attrs;
}

/**
 * 将 source/icons/ 去重 SVG 资产编译为高复用 React 图标组件 components/product-icons.tsx。
 */
function generateProductIconsTsx(manifest, analysis = null, packDir = null) {
  const safeName = escapeTs((manifest && (manifest.name || manifest.id)) || 'Product');
  const assets = loadSvgAssetsForProduct(analysis, packDir);
  const iconMap = {};
  for (const asset of assets) {
    if (!asset || !asset.id || !asset.svgHtml) continue;
    const innerHtml = extractSvgInnerHtml(asset.svgHtml);
    if (!innerHtml) continue;
    const rootAttrs = extractSvgRootAttrs(asset.svgHtml);
    iconMap[asset.id] = {
      viewBox: asset.viewBox || `0 0 ${asset.width || 20} ${asset.height || 20}`,
      width: asset.width || 20,
      height: asset.height || 20,
      ...rootAttrs,
      innerHtml,
    };
  }
  const iconsJson = JSON.stringify(iconMap, null, 2);

  return `import * as React from "react";
import { cn } from "../../../workbench/src/lib/utils";

export interface ProductIconAsset {
  viewBox: string;
  width: number;
  height: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: string;
  strokeLinecap?: React.SVGAttributes<SVGSVGElement>["strokeLinecap"];
  strokeLinejoin?: React.SVGAttributes<SVGSVGElement>["strokeLinejoin"];
  innerHtml: string;
}

/**
 * ${safeName} 源站实测去重 SVG 图标库（已按内容 hash 重写内部 defs/gradient/clipPath ID，杜绝同页冲突）
 */
export const PRODUCT_ICONS: Record<string, ProductIconAsset> = ${iconsJson};

export type ProductIconName = keyof typeof PRODUCT_ICONS | (string & {});

export interface ProductIconProps extends Omit<React.SVGProps<SVGSVGElement>, "name"> {
  name?: ProductIconName | null;
  size?: number | string;
}

export function ProductIcon({
  name,
  size,
  className,
  ...props
}: ProductIconProps) {
  if (!name) return null;
  const asset = PRODUCT_ICONS[String(name)];
  if (!asset) return null;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={asset.viewBox}
      width={size ?? asset.width}
      height={size ?? asset.height}
      fill={asset.fill}
      stroke={asset.stroke}
      strokeWidth={asset.strokeWidth}
      strokeLinecap={asset.strokeLinecap}
      strokeLinejoin={asset.strokeLinejoin}
      aria-hidden={props["aria-label"] ? undefined : true}
      className={cn("inline-block shrink-0", className)}
      {...props}
      dangerouslySetInnerHTML={{ __html: asset.innerHtml }}
    />
  );
}
`;
}

const TOKENS_DEFAULTS_PATH = path.resolve(__dirname, '..', 'core', 'defaults', 'tokens-defaults.json');

function parseCssLengthToPx(val) {
  if (typeof val === 'number') {
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  if (!val || typeof val !== 'string') return null;
  const s = val.trim().toLowerCase();
  if (!s || s === 'normal' || s === 'auto' || s === 'inherit') return null;
  const remMatch = s.match(/^([\d.]+)\s*rem$/);
  if (remMatch) {
    const n = parseFloat(remMatch[1]) * 16;
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  const pxMatch = s.match(/^([\d.]+)\s*(?:px)?$/);
  if (pxMatch) {
    const n = parseFloat(pxMatch[1]);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
}

/**
 * 读取当前产品生效的语义字号 Token 像素值映射（micro / caption / label / body / title）。
 */
function resolveTokenFontSizes(packDir = null, analysis = null, inlineTokens = null) {
  const sizes = { micro: 10, caption: 12, label: 13, body: 14, title: 16 };
  const keys = ['micro', 'caption', 'label', 'body', 'title'];
  const applyLayoutMap = (layoutMap) => {
    if (!layoutMap || typeof layoutMap !== 'object') return;
    for (const k of keys) {
      const raw = layoutMap[`--text-${k}`] ?? layoutMap[k];
      const px = parseCssLengthToPx(raw);
      if (px !== null) sizes[k] = px;
    }
  };

  if (fs.existsSync(TOKENS_DEFAULTS_PATH)) {
    try {
      const def = JSON.parse(fs.readFileSync(TOKENS_DEFAULTS_PATH, 'utf8'));
      applyLayoutMap(def && def.defaults && def.defaults.layout);
    } catch {
      // ignore malformed defaults
    }
  }

  if (packDir) {
    const tokensPath = path.join(packDir, 'tokens.json');
    if (fs.existsSync(tokensPath)) {
      try {
        const tok = JSON.parse(fs.readFileSync(tokensPath, 'utf8'));
        applyLayoutMap(tok && tok.defaults && tok.defaults.layout);
        applyLayoutMap(tok && tok.optional && tok.optional.layout);
        applyLayoutMap(tok && tok.extensions && tok.extensions.layout);
      } catch {
        // ignore malformed tokens.json
      }
    }
  }

  if (inlineTokens && typeof inlineTokens === 'object') {
    applyLayoutMap(inlineTokens.defaults && inlineTokens.defaults.layout);
    applyLayoutMap(inlineTokens.optional && inlineTokens.optional.layout);
    applyLayoutMap(inlineTokens.extensions && inlineTokens.extensions.layout);
  }

  if (analysis && analysis.tokenSizes) {
    applyLayoutMap(analysis.tokenSizes);
  }
  return sizes;
}

/**
 * 通用槽位排版类名解析器：
 * - 根据实测 fontSize（如 "14px" / 13）在当前产品的语义字号 Token 中匹配误差 <= 0.5px 的精确语义类名；
 * - 若无误差 <= 0.5px 的精确语义 Token，则使用精确 Tailwind 静态字号类名（text-xs / text-sm / text-base / text-[13px] 等）；
 * - 若提供了实测 lineHeight，则附带精确行高类名（leading-4 / leading-5 / leading-6 / leading-[18px] 等）。
 */
function resolveTypographyClass(measuredPx, tokenSizes = {}, options = {}) {
  const opts = typeof options === 'string' ? { lineHeight: options } : options || {};
  const fallback = opts.fallback !== undefined ? opts.fallback : '';
  const px = parseCssLengthToPx(measuredPx);
  if (px === null) return fallback;

  const semanticKeys = ['micro', 'caption', 'label', 'body', 'title'];
  let bestKey = null;
  let bestDiff = Infinity;
  for (const k of semanticKeys) {
    const raw = tokenSizes && (tokenSizes[k] ?? tokenSizes[`--text-${k}`]);
    const tPx = parseCssLengthToPx(raw);
    if (tPx === null) continue;
    const diff = Math.abs(tPx - px);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestKey = k;
    }
  }

  let fontSizeClass = '';
  if (bestKey && bestDiff <= 0.5) {
    fontSizeClass = `text-${bestKey}`;
  } else if (Math.abs(px - 12) <= 0.25) {
    fontSizeClass = 'text-xs';
  } else if (Math.abs(px - 14) <= 0.25) {
    fontSizeClass = 'text-sm';
  } else if (Math.abs(px - 16) <= 0.25) {
    fontSizeClass = 'text-base';
  } else if (Math.abs(px - 18) <= 0.25) {
    fontSizeClass = 'text-lg';
  } else if (Math.abs(px - 20) <= 0.25) {
    fontSizeClass = 'text-xl';
  } else {
    const rounded = Math.round(px * 2) / 2;
    fontSizeClass = `text-[${rounded}px]`;
  }

  const lhPx = parseCssLengthToPx(opts.lineHeight);
  let lineHeightClass = '';
  if (lhPx !== null && lhPx >= 8 && lhPx <= 64) {
    const roundedLh = Math.round(lhPx);
    if (roundedLh === 16) lineHeightClass = 'leading-4';
    else if (roundedLh === 20) lineHeightClass = 'leading-5';
    else if (roundedLh === 24) lineHeightClass = 'leading-6';
    else lineHeightClass = `leading-[${roundedLh}px]`;
  }

  return lineHeightClass ? `${fontSizeClass} ${lineHeightClass}` : fontSizeClass;
}

/**
 * 通用槽位图标尺寸类名解析器：将实测图标像素尺寸映射为精确 Tailwind 静态宽高类。
 */
function resolveIconSizeClass(iconSizePx, fallback = 'h-4 w-4') {
  const px = parseCssLengthToPx(iconSizePx);
  if (px === null) return fallback;
  const rounded = Math.round(px);
  if (rounded <= 12) return 'h-3 w-3';
  if (Math.abs(px - 14) <= 0.5) return 'h-3.5 w-3.5';
  if (Math.abs(px - 16) <= 0.5) return 'h-4 w-4';
  if (Math.abs(px - 18) <= 0.5) return 'h-[18px] w-[18px]';
  if (Math.abs(px - 20) <= 0.5) return 'h-5 w-5';
  if (Math.abs(px - 24) <= 0.5) return 'h-6 w-6';
  return `h-[${rounded}px] w-[${rounded}px]`;
}

function resolveAppShellSnapshot(analysis = null, packDir = null) {
  if (analysis && Array.isArray(analysis.snapshots)) {
    const found = analysis.snapshots.find((s) => s && s.id === 'app-shell');
    if (found) return found;
  }
  if (packDir) {
    const specPath = path.join(packDir, 'source', 'snapshots', 'app-shell', 'spec.json');
    if (fs.existsSync(specPath)) {
      try {
        return JSON.parse(fs.readFileSync(specPath, 'utf8'));
      } catch {
        return null;
      }
    }
  }
  return null;
}

function resolveFooterSnapshot(analysis = null, packDir = null) {
  if (analysis && Array.isArray(analysis.snapshots)) {
    const found = analysis.snapshots.find((s) => s && s.id === 'footer');
    if (found) return found;
  }
  if (packDir) {
    const specPath = path.join(packDir, 'source', 'snapshots', 'footer', 'spec.json');
    if (fs.existsSync(specPath)) {
      try {
        return JSON.parse(fs.readFileSync(specPath, 'utf8'));
      } catch {
        return null;
      }
    }
  }
  return null;
}

function hexLuminance(hex) {
  if (!hex || typeof hex !== 'string') return null;
  const m = hex.trim().match(/^#([0-9a-fA-F]{6})$/);
  if (!m) return null;
  const r = parseInt(m[1].slice(0, 2), 16) / 255;
  const g = parseInt(m[1].slice(2, 4), 16) / 255;
  const b = parseInt(m[1].slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function deriveFooterVisualProfile(footerSnapshot, footerGroups = [], tokenSizes = {}) {
  const profile = {
    surfaceClass: 'border-t border-border bg-surface-subtle text-foreground',
    gridColsClass: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6',
    headingClass: 'text-caption font-emphasis text-foreground',
    linkClass: 'text-caption text-muted-foreground transition-colors hover:text-foreground',
    hasPipeLegalDivider: false,
  };

  if (footerGroups.length > 0 && footerGroups.length <= 4) {
    profile.gridColsClass = `grid-cols-2 sm:grid-cols-2 lg:grid-cols-${footerGroups.length}`;
  } else if (footerGroups.length === 5) {
    profile.gridColsClass = 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5';
  }

  const rest = footerSnapshot && footerSnapshot.states && footerSnapshot.states.rest;
  if (!rest) return profile;

  const domBg = rest.dom && rest.dom.styles && rest.dom.styles.backgroundColor;
  if (domBg && (/rgba\(\s*0,\s*0,\s*0,\s*0\s*\)/.test(domBg) || /rgb\(\s*255,\s*255,\s*255\s*\)/.test(domBg))) {
    profile.surfaceClass = 'border-t border-border bg-background text-foreground';
  }

  const auditNodes = Array.isArray(rest.auditNodes) ? rest.auditNodes : [];
  if (auditNodes.length === 0) return profile;

  const groupTitles = new Set(footerGroups.map((g) => String(g.title || '').trim()).filter(Boolean));
  const linkLabels = new Set(
    footerGroups.flatMap((g) => (Array.isArray(g.links) ? g.links : []).map((l) => String(l.label || '').trim())).filter(Boolean)
  );

  const headingNodes = [];
  const linkNodes = [];
  for (const node of auditNodes) {
    if (!node || node.kind !== 'text') continue;
    const text = String(node.text || '').trim();
    if (!text) continue;
    if (text === '|') profile.hasPipeLegalDivider = true;
    if (groupTitles.has(text)) headingNodes.push(node);
    else if (linkLabels.has(text)) linkNodes.push(node);
  }

  const avgLum = (nodes) => {
    const vals = nodes.map((n) => hexLuminance(n.styles && n.styles.colorHex)).filter((v) => v !== null);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };
  const firstFontSize = (nodes) => {
    const found = nodes.find((n) => n.styles && n.styles.fontSize);
    return found ? found.styles.fontSize : null;
  };

  const headingLum = avgLum(headingNodes);
  const linkLum = avgLum(linkNodes);
  const invertedTone = headingLum !== null && linkLum !== null && headingLum - linkLum > 0.08;

  const headingSizeClass = resolveTypographyClass(firstFontSize(headingNodes), tokenSizes, { fallback: 'text-caption' });
  const linkSizeClass = resolveTypographyClass(firstFontSize(linkNodes), tokenSizes, { fallback: 'text-caption' });

  profile.headingClass = invertedTone
    ? `${headingSizeClass} font-medium text-muted-foreground`
    : `${headingSizeClass} font-emphasis text-foreground`;
  profile.linkClass = invertedTone
    ? `${linkSizeClass} text-foreground transition-colors duration-fast hover:text-primary`
    : `${linkSizeClass} text-muted-foreground transition-colors duration-fast hover:text-foreground`;

  // 根据实测组标题的水平 X 坐标聚类真实列数（例如 7 组在 4 列内垂直堆叠时，识别为 4 列而非硬写 6 列）
  if (headingNodes.length >= 2) {
    const xBuckets = new Set(
      headingNodes
        .map((n) => (n.relBox && typeof n.relBox.x === 'number' ? Math.round(n.relBox.x / 80) : null))
        .filter((v) => v !== null)
    );
    const colCount = xBuckets.size;
    if (colCount >= 2 && colCount <= 6) {
      profile.gridColsClass = `grid-cols-2 sm:grid-cols-${Math.min(colCount, 3)} lg:grid-cols-${colCount}`;
    }
  }

  return profile;
}

// ============================================================
// 2. BLOCKS 层（含精准 top-only / sidebar-only / inset-framed AppShell + 9 个核心业务区块）
// ============================================================
function generateAppShellTsx(manifest, navItems, navGroups, analysis = null, packDir = null, inlineTokens = null) {
  const layout = manifest.layout || {
    archetype: 'top-and-side',
    density: 'comfortable',
    sidebarWidth: '224px',
    headerHeight: '56px',
    navAlignment: 'left',
    hasHeaderSearch: false,
    hasCommandSearch: false,
    shellSurface: 'flush',
    mainMargin: '0px',
    mainRadius: '0px',
    sidebarDivider: true,
  };
  const isTopOnly = layout.archetype === 'top-only';
  const isSidebarOnly = layout.archetype === 'sidebar-only-compact';
  const isInsetFramed = layout.shellSurface === 'inset-framed';
  const appShellSnapshot = resolveAppShellSnapshot(analysis, packDir);
  const footerSnapshot = resolveFooterSnapshot(analysis, packDir);
  const tokenSizes = resolveTokenFontSizes(packDir, analysis, inlineTokens);
  const snapSlots = (appShellSnapshot && appShellSnapshot.slots) || {};
  const snapHeaderActions = Array.isArray(snapSlots.headerActions) ? snapSlots.headerActions : [];
  const snapHeaderSearch = snapSlots.headerSearch && typeof snapSlots.headerSearch === 'object' ? snapSlots.headerSearch : null;
  const snapNavTrigger = snapSlots.navTrigger || null;
  const snapSubmenuPanels = (snapSlots.submenuPanels && typeof snapSlots.submenuPanels === 'object') ? snapSlots.submenuPanels : {};
  const snapContainer = snapSlots.container || {};
  const hasSnapshotActions = snapHeaderActions.length > 0;
  const hasSnapshotSearch = Boolean(snapHeaderSearch && (snapHeaderSearch.placeholder || snapHeaderSearch.ariaLabel));
  const showCmd = !hasSnapshotSearch && Boolean(layout.hasCommandSearch || (layout.hasHeaderSearch && !hasSnapshotActions));
  const headerHeight = escapeTs(snapContainer.height || layout.headerHeight || '56px');
  const headerBorderless = snapContainer.borderBottom === 'none';
  const navAlignment = layout.navAlignment || 'left';
  const safeName = escapeTs(manifest.name || manifest.id);
  const navJson = JSON.stringify(navItems, null, 2);
  const groupsJson = JSON.stringify(navGroups, null, 2);

  // 归一化 Snapshot 下拉面板配置，供 TSX 静态渲染
  const normalizedSubmenuPanels = {};
  for (const [label, panel] of Object.entries(snapSubmenuPanels)) {
    if (!panel || !Array.isArray(panel.columns) || panel.columns.length === 0) continue;
    const ps = panel.panelStyles || {};
    const ihs = panel.itemHoverStyles || {};
    const typo = panel.itemTypography || {};
    const surfaceLayers = Array.isArray(panel.surfaceLayers) ? panel.surfaceLayers : [];
    const surfaceLayerCount = surfaceLayers.length > 0 ? surfaceLayers.length : ps.hasInnerFrame ? 2 : 1;
    const parsedW = ps.width ? parseFloat(ps.width) : NaN;
    const parsedMw = ps.maxWidth ? parseFloat(ps.maxWidth) : NaN;
    let resolvedMaxWidth = '780px';
    if (!Number.isNaN(parsedW) && !Number.isNaN(parsedMw)) {
      resolvedMaxWidth = `${Math.round(Math.min(parsedW, parsedMw))}px`;
    } else if (!Number.isNaN(parsedW)) {
      resolvedMaxWidth = `${Math.round(parsedW)}px`;
    } else if (!Number.isNaN(parsedMw)) {
      resolvedMaxWidth = `${Math.round(parsedMw)}px`;
    }
    const itemRadiusPx = ihs.borderRadius ? parseFloat(ihs.borderRadius) : NaN;
    let itemRadiusClass = 'rounded-popover';
    if (!Number.isNaN(itemRadiusPx)) {
      if (itemRadiusPx >= 999) itemRadiusClass = 'rounded-control';
      else if (itemRadiusPx >= 10) itemRadiusClass = 'rounded-card';
      else itemRadiusClass = 'rounded-popover';
    }
    const itemTitleClass = resolveTypographyClass(typo.titleFontSize, tokenSizes, {
      lineHeight: typo.titleLineHeight,
      fallback: 'text-sm leading-5',
    });
    const itemDescClass = resolveTypographyClass(typo.descFontSize, tokenSizes, {
      lineHeight: typo.descLineHeight,
      fallback: 'text-xs leading-4',
    });
    const itemIconClass = resolveIconSizeClass(typo.iconSize, 'h-4 w-4');
    const headingClass = resolveTypographyClass(typo.headingFontSize || typo.descFontSize, tokenSizes, {
      fallback: itemDescClass,
    });
    const parsedHeadingWeight = typo.headingFontWeight ? parseInt(String(typo.headingFontWeight), 10) : NaN;
    let headingWeightClass = 'font-normal';
    if (!Number.isNaN(parsedHeadingWeight)) {
      if (parsedHeadingWeight >= 600) headingWeightClass = 'font-semibold';
      else if (parsedHeadingWeight >= 500) headingWeightClass = 'font-medium';
      else headingWeightClass = 'font-normal';
    }
    const parsedTitleWeight = typo.titleFontWeight ? parseInt(String(typo.titleFontWeight), 10) : NaN;
    let itemTitleWeightClass = 'font-emphasis';
    if (!Number.isNaN(parsedTitleWeight)) {
      if (parsedTitleWeight >= 600) itemTitleWeightClass = 'font-semibold';
      else if (parsedTitleWeight >= 500) itemTitleWeightClass = 'font-medium';
      else itemTitleWeightClass = 'font-normal';
    }
    const rawFooter = panel.panelFooter || null;
    const normalizedFooter =
      rawFooter &&
      ((Array.isArray(rawFooter.leftItems) && rawFooter.leftItems.length > 0) ||
        (Array.isArray(rawFooter.rightItems) && rawFooter.rightItems.length > 0))
        ? {
            hasTopDivider: rawFooter.hasTopDivider !== false,
            leftItems: (rawFooter.leftItems || []).map((fi) => ({
              label: fi.label,
              href: fi.href || '#',
              ...(fi.iconRef ? { iconRef: fi.iconRef } : {}),
              colorRole: fi.colorRole === 'primary' || fi.colorRole === 'foreground' ? fi.colorRole : 'muted',
            })),
            rightItems: (rawFooter.rightItems || []).map((fi) => ({
              label: fi.label,
              href: fi.href || '#',
              ...(fi.iconRef ? { iconRef: fi.iconRef } : {}),
              colorRole: fi.colorRole === 'primary' || fi.colorRole === 'foreground' ? fi.colorRole : 'muted',
            })),
          }
        : null;
    normalizedSubmenuPanels[label] = {
      mode: panel.mode === 'floating-card' ? 'floating-card' : 'full-width',
      maxWidth: resolvedMaxWidth,
      surfaceLayerCount,
      hasInnerFrame: surfaceLayerCount >= 2 || Boolean(ps.hasInnerFrame),
      itemRadiusClass,
      itemTitleClass,
      itemTitleWeightClass,
      itemDescClass,
      itemIconClass,
      headingClass,
      headingWeightClass,
      titleColorChangedOnHover: ihs.titleColorChanged === true,
      ...(normalizedFooter ? { panelFooter: normalizedFooter } : {}),
      columns: panel.columns.map((col) => ({
        ...(col.heading ? { heading: col.heading } : {}),
        ...(col.headingHref ? { headingHref: col.headingHref } : {}),
        hasDividerRight: Boolean(col.hasDividerRight),
        items: (col.items || []).map((it) => ({
          label: it.label,
          ...(it.description ? { description: it.description } : {}),
          href: it.href || '#',
          ...(it.iconRef ? { iconRef: it.iconRef } : {}),
        })),
      })),
    };
  }
  const snapTransitions = (appShellSnapshot && appShellSnapshot.transitions) || {};
  const motionSpec = {
    enterDurationMs: (snapTransitions.enter && snapTransitions.enter.durationMs) || 200,
    exitDurationMs: (snapTransitions.exit && snapTransitions.exit.durationMs) || 150,
    easing: (snapTransitions.enter && snapTransitions.enter.easing) || 'cubic-bezier(0.19, 1, 0.22, 1)',
    exitEasing: (snapTransitions.exit && snapTransitions.exit.easing) || 'ease-out',
    switchDurationMs: (snapTransitions.switch && snapTransitions.switch.durationMs) || 220,
    switchEasing: (snapTransitions.switch && snapTransitions.switch.easing) || 'cubic-bezier(0.19, 1, 0.22, 1)',
    slideDistancePx: (snapTransitions.switch && snapTransitions.switch.slideDistancePx) || 24,
  };
  const motionSpecJson = JSON.stringify(motionSpec, null, 2);
  const normalizedHeaderSearch = hasSnapshotSearch
    ? {
        placeholder: snapHeaderSearch.placeholder || '搜索',
        ariaLabel: snapHeaderSearch.ariaLabel || snapHeaderSearch.placeholder || '搜索',
        width: snapHeaderSearch.width || '240px',
        height: snapHeaderSearch.height || '32px',
        iconPosition: snapHeaderSearch.iconPosition === 'right' ? 'right' : 'left',
      }
    : null;
  const isMutedActionColor = (colorStr) => {
    if (!colorStr) return false;
    const m = String(colorStr).match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (!m) return false;
    const r = Number(m[1]);
    const g = Number(m[2]);
    const b = Number(m[3]);
    const spread = Math.max(r, g, b) - Math.min(r, g, b);
    const avg = (r + g + b) / 3;
    return spread <= 28 && avg >= 110 && avg <= 200;
  };
  const normalizedHeaderActions = snapHeaderActions.map((act) => {
    const st = act.styles || {};
    const hasBorder = Boolean(st.borderWidth && parseFloat(st.borderWidth) >= 0.5 && st.borderColor && st.borderColor !== 'rgba(0, 0, 0, 0)');
    const isPill = Boolean(st.borderRadius && parseFloat(st.borderRadius) >= 18);
    const fontClass =
      act.kind !== 'icon-button' && act.variant !== 'icon' && st.fontSize
        ? resolveTypographyClass(st.fontSize, tokenSizes, { fallback: 'text-label' })
        : undefined;
    const colorRole =
      (act.variant || 'ghost') === 'ghost' && isMutedActionColor(st.color) ? 'muted' : undefined;
    return {
      kind: act.kind || 'link',
      label: act.label || 'Action',
      ...(act.ariaLabel ? { ariaLabel: act.ariaLabel } : {}),
      ...(act.href ? { href: act.href } : {}),
      variant: act.variant || 'ghost',
      ...(hasBorder ? { hasBorder: true } : {}),
      ...(isPill ? { isPill: true } : {}),
      ...(fontClass ? { fontClass } : {}),
      ...(colorRole ? { colorRole } : {}),
      ...(act.iconRef ? { iconRef: act.iconRef } : {}),
    };
  });
  const navTriggerFontClass = escapeTs(
    snapNavTrigger && snapNavTrigger.restStyles && snapNavTrigger.restStyles.fontSize
      ? resolveTypographyClass(snapNavTrigger.restStyles.fontSize, tokenSizes, { fallback: 'text-sm' })
      : 'text-sm'
  );
  const triggerIconRef = (snapNavTrigger && snapNavTrigger.iconRef) ? escapeTs(snapNavTrigger.iconRef) : '';
  const triggerActiveHasBorder = Boolean(
    snapNavTrigger &&
    snapNavTrigger.activeStyles &&
    snapNavTrigger.activeStyles.borderWidth &&
    parseFloat(snapNavTrigger.activeStyles.borderWidth) > 0
  );

  if (isTopOnly) {
    const isRightAligned = navAlignment === 'right';
    const isCenterAligned = navAlignment === 'center';
    const cmdImport = showCmd ? 'import { ProductCommandTrigger } from "../components/forms";\n' : '';
    const humanizeFooterText = (value) => {
      if (typeof value !== 'string' || !value.includes('[REDACTED_')) return value;
      return value
        .replace(/\[REDACTED_EMAIL\]/g, 'contact@example.com')
        .replace(/\[REDACTED_PHONE\]/g, '400-000-0000');
    };
    const humanizeFooterLink = (item) =>
      item && typeof item === 'object'
        ? {
            ...item,
            label: humanizeFooterText(item.label),
            ...(typeof item.href === 'string' ? { href: humanizeFooterText(item.href) } : {}),
          }
        : item;
    const rawFooter = (analysis && analysis.footer) || null;
    const footerGroups = rawFooter && Array.isArray(rawFooter.groups)
      ? rawFooter.groups.map((g) => ({
          ...g,
          title: humanizeFooterText(g.title),
          links: Array.isArray(g.links) ? g.links.map(humanizeFooterLink) : [],
        }))
      : [];
    const footerFlatLinks = rawFooter && Array.isArray(rawFooter.flatLinks)
      ? rawFooter.flatLinks.map(humanizeFooterLink)
      : [];
    const footerLegalLinks = rawFooter && Array.isArray(rawFooter.legalLinks)
      ? rawFooter.legalLinks.map(humanizeFooterLink)
      : [];
    const footerCopyright = humanizeFooterText(
      (rawFooter && rawFooter.copyright) || `© ${new Date().getFullYear()} ${safeName}. All rights reserved.`
    );
    const footerFilingBar =
      rawFooter && rawFooter.filingBar && Array.isArray(rawFooter.filingBar.items) && rawFooter.filingBar.items.length > 0
        ? {
            ...rawFooter.filingBar,
            items: rawFooter.filingBar.items.map(humanizeFooterLink),
          }
        : null;
    const hasMeasuredFooter = Boolean(
      rawFooter && (footerGroups.length > 0 || footerFlatLinks.length > 0 || footerLegalLinks.length > 0 || footerFilingBar)
    );
    const footerGroupsJson = JSON.stringify(footerGroups, null, 2);
    const footerFlatJson = JSON.stringify(footerFlatLinks, null, 2);
    const footerLegalJson = JSON.stringify(footerLegalLinks, null, 2);
    const footerFilingJson = JSON.stringify(footerFilingBar ? footerFilingBar.items : [], null, 2);
    const footerCopyrightSafe = escapeTs(footerCopyright);
    const footerProfile = deriveFooterVisualProfile(footerSnapshot, footerGroups, tokenSizes);
    const headerActionsJson = JSON.stringify(normalizedHeaderActions, null, 2);
    const headerSearchJson = JSON.stringify(normalizedHeaderSearch, null, 2);
    const submenuPanelsJson = JSON.stringify(normalizedSubmenuPanels, null, 2);
    const footerTsxBlock = hasMeasuredFooter ? `
export interface FooterLinkItem {
  label: string;
  href: string;
}

export interface FooterLinkGroup {
  title: string;
  untitled?: boolean;
  links: FooterLinkItem[];
}

export interface FooterFilingItem {
  label: string;
  href?: string | null;
}

export const DEFAULT_FOOTER_GROUPS: FooterLinkGroup[] = ${footerGroupsJson};
export const DEFAULT_FOOTER_FLAT_LINKS: FooterLinkItem[] = ${footerFlatJson};
export const DEFAULT_FOOTER_LEGAL_LINKS: FooterLinkItem[] = ${footerLegalJson};
export const DEFAULT_FOOTER_FILING_ITEMS: FooterFilingItem[] = ${footerFilingJson};

export function ProductFooter({
  groups = DEFAULT_FOOTER_GROUPS,
  flatLinks = DEFAULT_FOOTER_FLAT_LINKS,
  legalLinks = DEFAULT_FOOTER_LEGAL_LINKS,
  filingItems = DEFAULT_FOOTER_FILING_ITEMS,
  copyright = "${footerCopyrightSafe}",
  className,
}: {
  groups?: FooterLinkGroup[];
  flatLinks?: FooterLinkItem[];
  legalLinks?: FooterLinkItem[];
  filingItems?: FooterFilingItem[];
  copyright?: string;
  className?: string;
}) {
  return (
    <footer className={cn("${escapeTs(footerProfile.surfaceClass)}", className)}>
      <div className="mx-auto w-full max-w-container px-4 py-12 sm:px-6">
        {groups.length > 0 ? (
          <div className="grid ${escapeTs(footerProfile.gridColsClass)} gap-8">
            {groups.map((group, gIdx) => (
              <nav key={group.title || \`footer-col-\${gIdx}\`} aria-label={group.title || \`Footer links \${gIdx + 1}\`}>
                {group.title ? (
                  <h3 className="${escapeTs(footerProfile.headingClass)}">{group.title}</h3>
                ) : null}
                <ul className={group.title ? "mt-3 space-y-2" : "space-y-2"}>
                  {group.links.map((link) => (
                    <li key={link.label}>
                      <a
                        href={link.href}
                        className="${escapeTs(footerProfile.linkClass)}"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        ) : flatLinks.length > 0 ? (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {flatLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="${escapeTs(footerProfile.linkClass)}"
              >
                {link.label}
              </a>
            ))}
          </div>
        ) : null}
        {filingItems.length === 0 && (
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-caption text-muted-foreground">
            <div className="flex items-center gap-3">
              <ProductBrandLogo showLabel={false} />
              <span>{copyright}</span>
            </div>
            {legalLinks.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {legalLinks.map((link, idx) => (
                  <React.Fragment key={link.label}>
                    ${footerProfile.hasPipeLegalDivider ? '{idx > 0 && <span aria-hidden="true">|</span>}' : ''}
                    <a href={link.href} className="transition-colors hover:text-foreground">
                      {link.label}
                    </a>
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      {filingItems.length > 0 && (
        <div className="w-full bg-foreground text-background/80 text-caption">
          <div className="mx-auto flex w-full max-w-container flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {filingItems.map((item, idx) =>
                item.href ? (
                  <a
                    key={\`\${item.label}-\${idx}\`}
                    href={item.href}
                    className="transition-colors hover:text-background"
                  >
                    {item.label}
                  </a>
                ) : (
                  <span key={\`\${item.label}-\${idx}\`}>{item.label}</span>
                )
              )}
            </div>
            {legalLinks.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {legalLinks.map((link) => (
                  <a key={link.label} href={link.href} className="transition-colors hover:text-background">
                    {link.label}
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </footer>
  );
}
` : '';
    const footerRenderExpr = hasMeasuredFooter ? '\n      {showFooter && <ProductFooter />}' : '';
    const showFooterPropDecl = hasMeasuredFooter ? '\n  showFooter?: boolean;' : '';
    const showFooterParam = hasMeasuredFooter ? '\n  showFooter = true,' : '';
    return `import * as React from "react";
import { ChevronDown, Menu, Search, X } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import { ProductBrandLogo } from "../components/brand-logo";
import { ProductIcon } from "../components/product-icons";
import { AnimatedPresenceSurface, SharedViewportMorph } from "../components/motion";
${cmdImport}

export interface ShellNavSubItem {
  group?: string;
  label: string;
  description?: string;
  href: string;
  iconRef?: string;
}

export interface ShellNavItem {
  id: string;
  label: string;
  icon?: string;
  badge?: string;
  kbd?: string;
  children?: ShellNavSubItem[];
}

export interface ShellNavGroup {
  title?: string;
  collapsible?: boolean;
  items: ShellNavItem[];
}

export interface ShellHeaderAction {
  kind: "link" | "button" | "icon-button";
  label: string;
  ariaLabel?: string;
  href?: string;
  variant: "primary" | "outline" | "ghost" | "icon";
  hasBorder?: boolean;
  isPill?: boolean;
  fontClass?: string;
  colorRole?: "muted" | "foreground";
  iconRef?: string;
}

export interface ShellHeaderSearchSpec {
  placeholder: string;
  ariaLabel?: string;
  width?: string;
  height?: string;
  iconPosition?: "left" | "right";
}

export interface ShellSubmenuColumn {
  heading?: string;
  headingHref?: string;
  hasDividerRight?: boolean;
  items: ShellNavSubItem[];
}

export interface ShellSubmenuFooterItem {
  label: string;
  href: string;
  iconRef?: string;
  colorRole?: "primary" | "foreground" | "muted";
}

export interface ShellSubmenuFooter {
  hasTopDivider?: boolean;
  leftItems: ShellSubmenuFooterItem[];
  rightItems: ShellSubmenuFooterItem[];
}

export interface ShellSubmenuPanelSpec {
  mode: "floating-card" | "full-width";
  maxWidth?: string;
  surfaceLayerCount?: number;
  hasInnerFrame?: boolean;
  itemRadiusClass?: string;
  itemTitleClass?: string;
  itemTitleWeightClass?: string;
  itemDescClass?: string;
  itemIconClass?: string;
  headingClass?: string;
  headingWeightClass?: string;
  titleColorChangedOnHover?: boolean;
  panelFooter?: ShellSubmenuFooter;
  columns: ShellSubmenuColumn[];
}

const PANEL_GRID_COLS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 md:grid-cols-2",
  3: "grid-cols-1 md:grid-cols-3",
  4: "grid-cols-1 md:grid-cols-4",
  5: "grid-cols-1 md:grid-cols-3 lg:grid-cols-5",
  6: "grid-cols-1 md:grid-cols-3 lg:grid-cols-6",
};

const NAV_TRIGGER_ICON_REF = "${triggerIconRef}";
const NAV_TRIGGER_ACTIVE_BORDER = ${triggerActiveHasBorder ? 'true' : 'false'};
const HEADER_BORDERLESS_REST = ${headerBorderless ? 'true' : 'false'};
const MOTION_SPEC = ${motionSpecJson};

export const DEFAULT_NAV_ITEMS: ShellNavItem[] = ${navJson};
export const DEFAULT_NAV_GROUPS: ShellNavGroup[] = ${groupsJson};
export const DEFAULT_HEADER_ACTIONS: ShellHeaderAction[] = ${headerActionsJson};
export const DEFAULT_HEADER_SEARCH: ShellHeaderSearchSpec | null = ${headerSearchJson};
export const DEFAULT_SUBMENU_PANELS: Record<string, ShellSubmenuPanelSpec> = ${submenuPanelsJson};

export function ProductSideNav({
  groups = DEFAULT_NAV_GROUPS,
  activeNavId,
  onSelectNav,
}: {
  groups?: ShellNavGroup[];
  activeNavId?: string;
  collapsed?: boolean;
  onSelectNav?: (id: string) => void;
}) {
  const items = groups.flatMap((g) => g.items);
  return (
    <nav className="flex flex-col gap-1 p-2">
      {items.map((item) => {
        const active = item.id === activeNavId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectNav && onSelectNav(item.id)}
            className={cn(
              "flex h-control items-center rounded-control px-2.5 text-left text-label transition-colors duration-fast ease-smooth",
              active ? "bg-surface-panel font-emphasis text-foreground" : "text-muted-foreground hover:bg-surface-panel hover:text-foreground"
            )}
          >
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}

export interface ProductAppShellProps {
  workspaceName?: string;
  navItems?: ShellNavItem[];
  navGroups?: ShellNavGroup[];
  activeNavId?: string;
  defaultOpenMenuId?: string;
  onSelectNav?: (id: string) => void;
  onSearch?: (query: string) => void;
  headerActions?: React.ReactNode;
  defaultActions?: ShellHeaderAction[];
  headerSearch?: ShellHeaderSearchSpec | null;${showFooterPropDecl}
  children: React.ReactNode;
}

/**
 * 壳层范式: top-only | 顶栏高度: ${headerHeight} | 导航对齐: ${navAlignment}
 */
export function ProductAppShell({
  workspaceName = "${safeName}",
  navItems,
  navGroups = DEFAULT_NAV_GROUPS,
  activeNavId,
  defaultOpenMenuId,
  onSelectNav,
  onSearch,
  headerActions,
  defaultActions = DEFAULT_HEADER_ACTIONS,
  headerSearch = DEFAULT_HEADER_SEARCH,${showFooterParam}
  children,
}: ProductAppShellProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(defaultOpenMenuId || null);
  const [lastOpenMenuId, setLastOpenMenuId] = React.useState<string | null>(defaultOpenMenuId || null);
  const [switchDirection, setSwitchDirection] = React.useState<1 | -1>(1);
  const [mobileSubId, setMobileSubId] = React.useState<string | null>(null);
  const [scrolled, setScrolled] = React.useState(false);
  const closeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const openMenuIdRef = React.useRef<string | null>(openMenuId);
  openMenuIdRef.current = openMenuId;

  const resolvedItems = React.useMemo(
    () => navItems || navGroups.flatMap((g) => g.items),
    [navItems, navGroups]
  );
  const currentId = activeNavId || resolvedItems[0]?.id || "";

  React.useEffect(() => {
    if (openMenuId) setLastOpenMenuId(openMenuId);
  }, [openMenuId]);

  const activateMenu = (nextId: string) => {
    cancelClose();
    const prev = openMenuIdRef.current;
    if (prev && prev !== nextId) {
      const prevIdx = resolvedItems.findIndex((it) => it.id === prev);
      const nextIdx = resolvedItems.findIndex((it) => it.id === nextId);
      if (prevIdx >= 0 && nextIdx >= 0 && prevIdx !== nextIdx) {
        setSwitchDirection(nextIdx > prevIdx ? 1 : -1);
      }
    }
    openMenuIdRef.current = nextId;
    setOpenMenuId(nextId);
  };

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenuId(null);
        setMobileOpen(false);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKeyDown);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const cancelClose = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleClose = () => {
    cancelClose();
    closeTimerRef.current = setTimeout(() => setOpenMenuId(null), 150);
  };

  const handleSelect = (id: string) => {
    setMobileOpen(false);
    setOpenMenuId(null);
    if (onSelectNav) onSelectNav(id);
  };

  const firstMenuItem = resolvedItems.find((it) => (it.children && it.children.length > 0) || Boolean(DEFAULT_SUBMENU_PANELS[it.label])) || null;
  const activeMenuItem =
    resolvedItems.find(
      (it) =>
        it.id === (openMenuId || lastOpenMenuId) &&
        ((it.children && it.children.length > 0) || Boolean(DEFAULT_SUBMENU_PANELS[it.label]))
    ) || firstMenuItem;
  const isMenuVisible = Boolean(openMenuId && activeMenuItem && activeMenuItem.id === openMenuId);
  const activePanelSpec = activeMenuItem ? DEFAULT_SUBMENU_PANELS[activeMenuItem.label] || null : null;

  const renderHeaderSearch = () => {
    if (!headerSearch) return null;
    const isIconRight = headerSearch.iconPosition === "right";
    return (
      <form
        role="search"
        data-slot="header-search"
        onSubmit={(e) => {
          e.preventDefault();
          if (onSearch) onSearch(searchQuery.trim());
        }}
        style={{
          width: headerSearch.width || "240px",
          height: headerSearch.height || "32px",
        }}
        className="relative hidden items-center rounded-control border border-border bg-background transition-[border-color,box-shadow] duration-fast ease-smooth focus-within:outline-none focus-within:ring-offset-0 focus-within:[border-color:var(--focus-border-color)] focus-within:[box-shadow:var(--focus-input-shadow)] md:flex"
      >
        {!isIconRight && (
          <Search className="pointer-events-none ml-2.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        )}
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={headerSearch.placeholder}
          aria-label={headerSearch.ariaLabel || headerSearch.placeholder}
          className={cn(
            "h-full w-full min-w-0 bg-transparent text-label text-foreground placeholder:text-muted-foreground focus:outline-none",
            isIconRight ? "pl-3 pr-8" : "pl-2 pr-3"
          )}
        />
        {isIconRight && (
          <button
            type="submit"
            aria-label={headerSearch.ariaLabel || headerSearch.placeholder}
            className="absolute right-2.5 inline-flex h-5 w-5 items-center justify-center text-muted-foreground transition-colors duration-fast hover:text-foreground"
          >
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        )}
      </form>
    );
  };

  const renderHeaderActions = () => {
    if (headerActions !== undefined) return headerActions;
    if (!defaultActions || defaultActions.length === 0) return null;
    return (
      <div className="hidden items-center gap-2 lg:flex" data-slot="header-actions">
        {defaultActions.map((act, idx) => {
          if (act.kind === "icon-button" || act.variant === "icon") {
            return (
              <button
                key={act.label + idx}
                type="button"
                aria-label={act.ariaLabel || act.label}
                onClick={() => handleSelect(act.href || "#search")}
                className={cn(
                  "inline-flex h-9 w-9 shrink-0 items-center justify-center text-foreground transition-colors duration-fast ease-smooth hover:bg-surface-subtle focus-visible:outline focus-visible:[outline-width:var(--focus-ring-width)] focus-visible:[outline-color:var(--focus-border-color)] focus-visible:[outline-offset:var(--focus-ring-offset)]",
                  act.isPill ? "rounded-full" : "rounded-control",
                  act.hasBorder && "border border-border bg-background"
                )}
              >
                {act.iconRef ? (
                  <ProductIcon name={act.iconRef} className="h-4 w-4" />
                ) : (
                  <Search className="h-4 w-4 shrink-0" />
                )}
              </button>
            );
          }
          const actionClass = cn(
            "inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-control px-3.5 transition-colors duration-fast ease-smooth active:scale-[0.98] focus-visible:outline focus-visible:[outline-width:var(--focus-ring-width)] focus-visible:[outline-color:var(--focus-border-color)] focus-visible:[outline-offset:var(--focus-ring-offset)]",
            act.fontClass || "text-label",
            act.variant === "primary"
              ? "bg-primary font-medium text-primary-foreground hover:bg-primary-hover"
              : act.variant === "outline"
                ? "border border-border bg-background font-medium text-foreground hover:bg-surface-subtle"
                : act.colorRole === "muted"
                  ? "font-normal text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                  : "font-medium text-foreground hover:bg-surface-subtle"
          );
          if (act.href) {
            return (
              <a
                key={act.label + idx}
                href={act.href}
                onClick={(e) => {
                  if (onSelectNav && act.href && act.href.startsWith("/")) {
                    e.preventDefault();
                    handleSelect(act.href);
                  }
                }}
                className={actionClass}
              >
                {act.iconRef && <ProductIcon name={act.iconRef} className="h-4 w-4" />}
                <span>{act.label}</span>
              </a>
            );
          }
          return (
            <button
              key={act.label + idx}
              type="button"
              onClick={() => handleSelect(act.label)}
              className={actionClass}
            >
              {act.iconRef && <ProductIcon name={act.iconRef} className="h-4 w-4" />}
              <span>{act.label}</span>
            </button>
          );
        })}
      </div>
    );
  };

  const renderDesktopNav = (navClassName: string) => (
    <nav aria-label="Primary navigation" className={navClassName}>
      {resolvedItems.map((item) => {
        const active = item.id === currentId;
        const hasChildren = Boolean((item.children && item.children.length > 0) || DEFAULT_SUBMENU_PANELS[item.label]);
        const isOpen = openMenuId === item.id;
        return (
          <div
            key={item.id}
            className="relative flex items-center"
            onMouseEnter={() => {
              if (hasChildren) {
                activateMenu(item.id);
              } else {
                scheduleClose();
              }
            }}
            onMouseLeave={() => {
              if (hasChildren) scheduleClose();
            }}
          >
            <button
              type="button"
              aria-current={active ? "page" : undefined}
              aria-haspopup={hasChildren ? "menu" : undefined}
              aria-expanded={hasChildren ? isOpen : undefined}
              onClick={() => {
                if (hasChildren) {
                  if (openMenuId === item.id) {
                    setOpenMenuId(null);
                  } else {
                    activateMenu(item.id);
                  }
                } else {
                  handleSelect(item.id);
                }
              }}
              className={cn(
                "inline-flex items-center gap-1 whitespace-nowrap rounded-control border px-2.5 py-1.5 ${navTriggerFontClass} transition-all duration-fast ease-smooth active:scale-[0.98] focus-visible:outline focus-visible:[outline-width:var(--focus-ring-width)] focus-visible:[outline-color:var(--focus-border-color)] focus-visible:[outline-offset:var(--focus-ring-offset)]",
                isOpen
                  ? NAV_TRIGGER_ACTIVE_BORDER
                    ? "border-border bg-surface-subtle font-medium text-foreground"
                    : "border-transparent bg-surface-panel/80 font-medium text-foreground"
                  : active
                    ? "border-transparent font-medium text-foreground"
                    : "border-transparent text-foreground hover:bg-surface-subtle hover:text-foreground"
              )}
            >
              <span>{item.label}</span>
              {hasChildren &&
                (NAV_TRIGGER_ICON_REF ? (
                  <ProductIcon
                    name={NAV_TRIGGER_ICON_REF}
                    className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-colors duration-fast ease-smooth"
                  />
                ) : (
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-fast ease-smooth",
                      isOpen && "rotate-180"
                    )}
                  />
                ))}
            </button>
          </div>
        );
      })}
    </nav>
  );

  const renderPanelContent = () => {
    if (!activeMenuItem) return null;
    if (activePanelSpec && activePanelSpec.columns.length > 0) {
      const colCount = Math.min(6, Math.max(1, activePanelSpec.columns.length));
      const gridColsClass = PANEL_GRID_COLS[colCount] || "grid-cols-1 md:grid-cols-3";
      const itemRadiusClass = activePanelSpec.itemRadiusClass || "rounded-popover";
      const itemTitleClass = activePanelSpec.itemTitleClass || "text-sm leading-5";
      const itemTitleWeightClass = activePanelSpec.itemTitleWeightClass || "font-emphasis";
      const itemDescClass = activePanelSpec.itemDescClass || "text-xs leading-4";
      const itemIconClass = activePanelSpec.itemIconClass || "h-4 w-4";
      const headingClass = activePanelSpec.headingClass || itemDescClass;
      const headingWeightClass = activePanelSpec.headingWeightClass || "font-normal";
      const renderFooterItemClass = (role?: "primary" | "foreground" | "muted", isCta?: boolean) =>
        cn(
          "inline-flex items-center gap-1.5 rounded-popover px-2 py-1 transition-colors duration-fast ease-smooth hover:bg-surface-hover focus-visible:outline focus-visible:[outline-width:var(--focus-ring-width)] focus-visible:[outline-color:var(--focus-border-color)] focus-visible:[outline-offset:var(--focus-ring-offset)]",
          itemDescClass,
          isCta ? "font-medium" : "font-normal",
          role === "primary"
            ? "text-primary hover:text-primary-hover"
            : role === "foreground"
              ? "text-foreground"
              : "text-muted-foreground hover:text-foreground"
        );
      const gridBody = (
        <>
          <div className={cn("grid gap-4", gridColsClass)} data-slot="submenu-columns">
            {activePanelSpec.columns.map((col, colIdx) => (
              <div
                key={colIdx}
                className={cn(
                  "flex flex-col gap-1",
                  col.hasDividerRight && "md:border-r md:border-border/80 md:pr-4"
                )}
              >
                {col.heading &&
                  (col.headingHref ? (
                    <a
                      href={col.headingHref}
                      tabIndex={isMenuVisible ? 0 : -1}
                      onClick={(e) => {
                        if (onSelectNav && col.headingHref && col.headingHref.startsWith("/")) {
                          e.preventDefault();
                          handleSelect(col.headingHref);
                        }
                      }}
                      className={cn(
                        "inline-block px-2.5 pb-1 pt-0.5 text-muted-foreground transition-colors duration-fast hover:text-foreground",
                        headingClass,
                        headingWeightClass
                      )}
                    >
                      {col.heading}
                    </a>
                  ) : (
                    <div className={cn("px-2.5 pb-1 pt-0.5 text-muted-foreground", headingClass, headingWeightClass)}>
                      {col.heading}
                    </div>
                  ))}
                {col.items.map((sub) => (
                  <a
                    key={sub.label + sub.href}
                    href={sub.href}
                    role="menuitem"
                    tabIndex={isMenuVisible ? 0 : -1}
                    onClick={(e) => {
                      if (onSelectNav && sub.href.startsWith("/")) {
                        e.preventDefault();
                        handleSelect(sub.href);
                      }
                    }}
                    className={cn(
                      "group flex items-start gap-2.5 p-2.5 transition-colors duration-fast ease-smooth hover:bg-surface-hover focus-visible:outline focus-visible:[outline-width:var(--focus-ring-width)] focus-visible:[outline-color:var(--focus-border-color)] focus-visible:[outline-offset:var(--focus-ring-offset)]",
                      itemRadiusClass
                    )}
                  >
                    {sub.iconRef && (
                      <span className="mt-0.5 flex shrink-0 items-center justify-center text-foreground">
                        <ProductIcon name={sub.iconRef} className={itemIconClass} />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block text-foreground transition-colors duration-fast",
                          itemTitleClass,
                          itemTitleWeightClass,
                          activePanelSpec.titleColorChangedOnHover && "group-hover:text-primary"
                        )}
                      >
                        {sub.label}
                      </span>
                      {sub.description && (
                        <span className={cn("mt-0.5 block text-muted-foreground", itemDescClass)}>
                          {sub.description}
                        </span>
                      )}
                    </span>
                  </a>
                ))}
              </div>
            ))}
          </div>
          {activePanelSpec.panelFooter &&
            (activePanelSpec.panelFooter.leftItems.length > 0 || activePanelSpec.panelFooter.rightItems.length > 0) && (
              <div
                data-slot="submenu-footer"
                className={cn(
                  "mt-3 flex flex-wrap items-center justify-between gap-4 px-3 py-3",
                  activePanelSpec.panelFooter.hasTopDivider && "border-t border-border/80"
                )}
              >
                <div className="flex flex-wrap items-center gap-4">
                  {activePanelSpec.panelFooter.leftItems.map((fi) => (
                    <a
                      key={fi.label + fi.href}
                      href={fi.href}
                      role="menuitem"
                      tabIndex={isMenuVisible ? 0 : -1}
                      onClick={(e) => {
                        if (onSelectNav && fi.href.startsWith("/")) {
                          e.preventDefault();
                          handleSelect(fi.href);
                        }
                      }}
                      className={renderFooterItemClass(fi.colorRole, fi.colorRole === "primary")}
                    >
                      <span>{fi.label}</span>
                      {fi.iconRef && <ProductIcon name={fi.iconRef} className="h-3.5 w-3.5 shrink-0" />}
                    </a>
                  ))}
                </div>
                {activePanelSpec.panelFooter.rightItems.length > 0 && (
                  <div className="flex flex-wrap items-center gap-4">
                    {activePanelSpec.panelFooter.rightItems.map((fi) => (
                      <a
                        key={fi.label + fi.href}
                        href={fi.href}
                        role="menuitem"
                        tabIndex={isMenuVisible ? 0 : -1}
                        onClick={(e) => {
                          if (onSelectNav && fi.href.startsWith("/")) {
                            e.preventDefault();
                            handleSelect(fi.href);
                          }
                        }}
                        className={renderFooterItemClass(fi.colorRole, false)}
                      >
                        <span>{fi.label}</span>
                        {fi.iconRef && <ProductIcon name={fi.iconRef} className="h-3.5 w-3.5 shrink-0" />}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
        </>
      );

      if (activePanelSpec.mode === "floating-card") {
        const panelWidth = activePanelSpec.maxWidth || "780px";
        return (
          <div className="mx-auto flex w-full max-w-container justify-center px-4 pt-2 sm:px-6">
            <div
              data-slot="submenu-card"
              data-surface-layers={activePanelSpec.hasInnerFrame ? "2" : "1"}
              className={cn(
                "inline-block max-w-[calc(100vw-32px)] rounded-panel border border-border shadow-high",
                activePanelSpec.hasInnerFrame ? "bg-surface-subtle p-2" : "bg-popover p-2"
              )}
            >
              <SharedViewportMorph
                activeKey={activeMenuItem.id}
                direction={switchDirection}
                durationMs={MOTION_SPEC.switchDurationMs}
                easing={MOTION_SPEC.switchEasing}
                slideDistancePx={MOTION_SPEC.slideDistancePx}
                className={cn(
                  activePanelSpec.hasInnerFrame
                    ? "rounded-card border border-border/80 bg-background"
                    : "rounded-card"
                )}
              >
                <div
                  style={{ width: panelWidth }}
                  className={cn(
                    "max-w-[calc(100vw-48px)]",
                    activePanelSpec.hasInnerFrame ? "p-3" : "p-2"
                  )}
                >
                  {gridBody}
                </div>
              </SharedViewportMorph>
            </div>
          </div>
        );
      }

      return (
        <div className="mx-auto w-full max-w-container px-6 py-5">
          {gridBody}
        </div>
      );
    }

    // 无 Snapshot 时的安全降级渲染
    return (
      <div className="mx-auto grid w-full max-w-container grid-cols-2 gap-3 px-6 py-5 xl:grid-cols-3">
        {(activeMenuItem.children || []).map((sub) => (
          <a
            key={sub.label + sub.href}
            href={sub.href}
            role="menuitem"
            tabIndex={isMenuVisible ? 0 : -1}
            onClick={(e) => {
              if (onSelectNav && sub.href.startsWith("/")) {
                e.preventDefault();
                handleSelect(sub.href);
              }
            }}
            className="group rounded-popover border border-transparent p-3 transition-all duration-fast ease-smooth hover:border-border hover:bg-surface-hover active:scale-[0.99] focus-visible:outline focus-visible:[outline-width:var(--focus-ring-width)] focus-visible:[outline-color:var(--focus-border-color)] focus-visible:[outline-offset:var(--focus-ring-offset)]"
          >
            {sub.group && (
              <div className="mb-0.5 font-mono text-micro uppercase tracking-wider text-muted-foreground">
                {sub.group}
              </div>
            )}
            <div className="text-label font-emphasis text-foreground transition-colors duration-fast group-hover:text-primary">
              {sub.label}
            </div>
            {sub.description && (
              <p className="mt-1 line-clamp-2 text-caption text-muted-foreground">
                {sub.description}
              </p>
            )}
          </a>
        ))}
      </div>
    );
  };

  const isFloatingPanel = Boolean(activePanelSpec && activePanelSpec.mode === "floating-card");

  return (
    <div className="flex min-h-screen w-full flex-col bg-background text-foreground font-sans text-label">
      <header
        className={cn(
          "sticky top-0 z-40 bg-background/95 backdrop-blur-sm transition-all duration-normal ease-smooth",
          scrolled
            ? "border-b border-border shadow-low backdrop-blur-md"
            : HEADER_BORDERLESS_REST
              ? "border-b border-transparent"
              : "border-b border-border/60"
        )}
      >
        <div
          style={{ height: "${headerHeight}" }}
          className="relative mx-auto flex w-full max-w-container items-center justify-between gap-4 px-4 sm:px-6"
        >
          <div className="flex min-w-0 items-center gap-6">
            <a
              href="/"
              onClick={(e) => {
                if (onSelectNav) {
                  e.preventDefault();
                  handleSelect("/");
                }
              }}
              className="inline-flex shrink-0 items-center transition-opacity duration-fast ease-smooth hover:opacity-85 focus-visible:outline-none"
            >
              <ProductBrandLogo label={workspaceName} />
            </a>
            ${!isRightAligned && !isCenterAligned ? '{renderDesktopNav("hidden items-center gap-2 lg:flex")}' : ''}
          </div>
          ${isCenterAligned ? '{renderDesktopNav("absolute left-1/2 hidden -translate-x-1/2 items-center gap-2 lg:flex")}' : ''}
          <div className="flex items-center gap-3 lg:gap-4">
            ${isRightAligned ? '{renderDesktopNav("hidden items-center gap-2 lg:flex")}' : ''}
            {renderHeaderSearch()}
            ${showCmd ? '<div className="hidden w-52 sm:block"><ProductCommandTrigger /></div>' : ''}
            {renderHeaderActions()}
            <button
              type="button"
              aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((v) => !v)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control text-muted-foreground transition-colors duration-fast ease-smooth hover:bg-surface-panel hover:text-foreground lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {activeMenuItem && ((activeMenuItem.children && activeMenuItem.children.length > 0) || Boolean(activePanelSpec)) && (
          <AnimatedPresenceSurface
            open={isMenuVisible}
            durationEnterMs={MOTION_SPEC.enterDurationMs}
            durationExitMs={MOTION_SPEC.exitDurationMs}
            easing={MOTION_SPEC.easing}
            exitEasing={MOTION_SPEC.exitEasing}
            role="menu"
            aria-label={activeMenuItem.label}
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
            className={cn(
              "absolute left-0 right-0 top-full z-50 hidden lg:block",
              !isFloatingPanel && "border-b border-border bg-background shadow-med"
            )}
          >
            {renderPanelContent()}
          </AnimatedPresenceSurface>
        )}
        {mobileOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-border bg-background px-4 py-2 lg:hidden"
          >
            <div className="flex flex-col gap-1">
              {resolvedItems.map((item) => {
                const active = item.id === currentId;
                const hasChildren = Boolean(item.children && item.children.length > 0);
                const subOpen = mobileSubId === item.id;
                return (
                  <div key={item.id}>
                    <button
                      type="button"
                      aria-current={active ? "page" : undefined}
                      aria-expanded={hasChildren ? subOpen : undefined}
                      onClick={() => {
                        if (hasChildren) {
                          setMobileSubId((prev) => (prev === item.id ? null : item.id));
                        } else {
                          handleSelect(item.id);
                        }
                      }}
                      className={cn(
                        "flex h-10 w-full items-center justify-between rounded-control px-3 text-left text-sm transition-colors duration-fast ease-smooth",
                        active ? "bg-surface-panel font-medium text-foreground" : "text-muted-foreground hover:bg-surface-panel hover:text-foreground"
                      )}
                    >
                      <span>{item.label}</span>
                      {hasChildren && (
                        <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform duration-fast", subOpen && "rotate-180")} />
                      )}
                    </button>
                    {hasChildren && subOpen && item.children && (
                      <div className="ml-3 mt-1 space-y-1 border-l border-border pl-3">
                        {item.children.slice(0, 8).map((sub) => (
                          <a
                            key={sub.label + sub.href}
                            href={sub.href}
                            onClick={(e) => {
                              if (onSelectNav && sub.href.startsWith("/")) {
                                e.preventDefault();
                                handleSelect(sub.href);
                              }
                            }}
                            className="block rounded-control px-2.5 py-1.5 text-caption text-muted-foreground transition-colors duration-fast ease-smooth hover:bg-surface-panel hover:text-foreground focus-visible:outline focus-visible:[outline-width:var(--focus-ring-width)] focus-visible:[outline-color:var(--focus-border-color)] focus-visible:[outline-offset:var(--focus-ring-offset)]"
                          >
                            {sub.label}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </nav>
        )}
      </header>
      <main className="flex min-w-0 flex-1 flex-col bg-background">{children}</main>${footerRenderExpr}
    </div>
  );
}
${footerTsxBlock}`;
  }

  return `import * as React from "react";
import {
  PanelLeft,
  Menu,
  X,
  LayoutGrid,
  ChevronsUpDown,
  Sparkles,
  Home,
  Inbox,
  MessageSquare,
  Mail,
  Video,
  CheckSquare,
  StickyNote,
  Users,
  FileText,
  Receipt,
  Workflow,
  Settings,
  Folder,
  Wallet,
  CreditCard,
  Globe,
} from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import { ProductBrandLogo } from "../components/brand-logo";
import { ProductCollapsible } from "../components/actions-nav";
import { ProductCommandTrigger } from "../components/forms";
import { ProductKbd } from "../components/data-display";

export interface ShellNavItem {
  id: string;
  label: string;
  href?: string;
  icon?: string;
  badge?: string;
  kbd?: string;
}

export interface ShellNavGroup {
  title?: string;
  collapsible?: boolean;
  items: ShellNavItem[];
}

export const DEFAULT_NAV_ITEMS: ShellNavItem[] = ${navJson};
export const DEFAULT_NAV_GROUPS: ShellNavGroup[] = ${groupsJson};

/**
 * 侧边栏导航增量合并契约：
 * 在保留源站原有导航组的基础上追加 extraGroups / extraItems（按 id 去重，避免覆盖源站主导航）。
 */
export function mergeNavGroups(
  baseGroups: ShellNavGroup[],
  extraGroups?: ShellNavGroup[],
  extraItems?: ShellNavItem[]
): ShellNavGroup[] {
  const seenIds = new Set<string>();
  const merged: ShellNavGroup[] = baseGroups.map((group) => {
    const items: ShellNavItem[] = [];
    for (const item of group.items || []) {
      if (!item || !item.id || seenIds.has(item.id)) continue;
      seenIds.add(item.id);
      items.push(item);
    }
    return { ...group, items };
  });

  if (Array.isArray(extraGroups)) {
    for (const extraGroup of extraGroups) {
      if (!extraGroup || !Array.isArray(extraGroup.items) || extraGroup.items.length === 0) continue;
      const freshItems = extraGroup.items.filter((item) => {
        if (!item || !item.id || seenIds.has(item.id)) return false;
        seenIds.add(item.id);
        return true;
      });
      if (freshItems.length === 0) continue;
      const existing = extraGroup.title
        ? merged.find((g) => g.title && g.title === extraGroup.title)
        : undefined;
      if (existing) {
        existing.items = [...existing.items, ...freshItems];
      } else {
        merged.push({ ...extraGroup, items: freshItems });
      }
    }
  }

  if (Array.isArray(extraItems) && extraItems.length > 0) {
    const freshItems = extraItems.filter((item) => {
      if (!item || !item.id || seenIds.has(item.id)) return false;
      seenIds.add(item.id);
      return true;
    });
    if (freshItems.length > 0) {
      if (merged.length > 0) {
        merged[merged.length - 1] = {
          ...merged[merged.length - 1],
          items: [...merged[merged.length - 1].items, ...freshItems],
        };
      } else {
        merged.push({ collapsible: false, items: freshItems });
      }
    }
  }

  return merged;
}

function renderNavIcon(iconName?: string, id?: string) {
  const key = (iconName || id || "").toLowerCase();
  if (key.includes("sparkle") || key.includes("asterisk") || key.includes("agent") || key === "/") return <Sparkles className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("home") || key.includes("dashboard") || key.includes("monitor")) return <Home className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("inbox")) return <Inbox className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("message") || key.includes("chat")) return <MessageSquare className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("mail")) return <Mail className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("video") || key.includes("meeting") || key.includes("calendar")) return <Video className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("check") || key.includes("task")) return <CheckSquare className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("note") || key.includes("sticky") || key.includes("whiteboard")) return <StickyNote className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("user") || key.includes("customer") || key.includes("lead")) return <Users className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("contract") || key.includes("document") || key.includes("file")) return <FileText className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("invoice") || key.includes("receipt")) return <Receipt className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("balance") || key.includes("wallet")) return <Wallet className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("transaction") || key.includes("card")) return <CreditCard className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("workflow") || key.includes("git")) return <Workflow className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("network") || key.includes("globe")) return <Globe className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("setting")) return <Settings className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("folder")) return <Folder className="h-3.5 w-3.5 shrink-0" />;
  return <LayoutGrid className="h-3.5 w-3.5 shrink-0" />;
}

export function ProductSideNav({
  groups = DEFAULT_NAV_GROUPS,
  activeNavId,
  collapsed = false,
  onSelectNav,
}: {
  groups?: ShellNavGroup[];
  activeNavId?: string;
  collapsed?: boolean;
  onSelectNav?: (id: string, item?: ShellNavItem) => void;
}) {
  const renderItem = (item: ShellNavItem) => {
    const active = item.id === activeNavId;
    const itemClass = cn(
      "flex h-control w-full items-center gap-2 rounded-control px-2 text-label transition-colors duration-fast ease-smooth focus-visible:outline focus-visible:[outline-width:var(--focus-ring-width)] focus-visible:[outline-color:var(--focus-border-color)] focus-visible:[outline-offset:var(--focus-ring-offset)]",
      active
        ? "bg-sidebar-active text-foreground font-emphasis"
        : "text-muted-foreground hover:bg-sidebar-active hover:text-foreground",
      collapsed && "justify-center px-0"
    );
    const content = (
      <>
        {renderNavIcon(item.icon, item.id)}
        {!collapsed && (
          <>
            <span className="flex-1 truncate text-left">{item.label}</span>
            {item.badge && (
              <span className="rounded-full bg-surface-panel px-1.5 py-0.5 font-mono text-micro leading-none tabular-nums text-muted-foreground">
                {item.badge}
              </span>
            )}
            {item.kbd && (
              <span className="flex shrink-0 items-center gap-0.5">
                {item.kbd.split(" ").map((k) => (
                  <ProductKbd key={k}>{k}</ProductKbd>
                ))}
              </span>
            )}
          </>
        )}
      </>
    );

    if (item.href) {
      return (
        <a
          key={item.id}
          href={item.href}
          title={collapsed ? item.label : undefined}
          aria-current={active ? "page" : undefined}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            if (onSelectNav) {
              e.preventDefault();
              onSelectNav(item.id, item);
            }
          }}
          className={itemClass}
        >
          {content}
        </a>
      );
    }

    return (
      <button
        key={item.id}
        type="button"
        title={collapsed ? item.label : undefined}
        aria-current={active ? "page" : undefined}
        onClick={() => onSelectNav && onSelectNav(item.id, item)}
        className={itemClass}
      >
        {content}
      </button>
    );
  };

  return (
    <nav className="flex-1 space-y-3 overflow-y-auto px-1.5 py-1">
      {groups.map((group, idx) => {
        if (!collapsed && group.title && group.collapsible) {
          return (
            <ProductCollapsible key={group.title || idx} title={group.title} defaultOpen>
              {group.items.map(renderItem)}
            </ProductCollapsible>
          );
        }
        return (
          <div key={group.title || idx} className="space-y-0.5">
            {!collapsed && group.title && (
              <div className="px-2 pb-0.5 text-caption text-muted-foreground">{group.title}</div>
            )}
            {group.items.map(renderItem)}
          </div>
        );
      })}
    </nav>
  );
}

export interface ProductAppShellProps {
  workspaceName?: string;
  navItems?: ShellNavItem[];
  navGroups?: ShellNavGroup[];
  /** 在保留源站原有导航组基础上增量追加的导航项 */
  extraNavItems?: ShellNavItem[];
  /** 在保留源站原有导航组基础上增量追加的导航分组 */
  extraNavGroups?: ShellNavGroup[];
  activeNavId?: string;
  defaultCollapsed?: boolean;
  onSelectNav?: (id: string, item?: ShellNavItem) => void;
  children: React.ReactNode;
}

/**
 * 壳层范式: ${layout.archetype} | 画布贴合: ${layout.shellSurface || 'flush'} (margin: ${layout.mainMargin || '0px'}, radius: ${layout.mainRadius || '0px'})
 */
export function ProductAppShell({
  workspaceName = "${safeName}",
  navItems,
  navGroups = DEFAULT_NAV_GROUPS,
  extraNavItems,
  extraNavGroups,
  activeNavId,
  defaultCollapsed = false,
  onSelectNav,
  children,
}: ProductAppShellProps) {
  const [collapsed, setCollapsed] = React.useState(defaultCollapsed);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const resolvedGroups = React.useMemo(() => {
    const baseGroups = navItems ? [{ collapsible: false, items: navItems }] : navGroups;
    return mergeNavGroups(baseGroups, extraNavGroups, extraNavItems);
  }, [navItems, navGroups, extraNavGroups, extraNavItems]);

  const firstId = resolvedGroups[0]?.items[0]?.id || "";
  const [internalActiveId, setInternalActiveId] = React.useState<string>(activeNavId || firstId);
  const currentId = activeNavId !== undefined ? activeNavId : internalActiveId || firstId;

  React.useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const handleSelectNav = (id: string, item?: ShellNavItem) => {
    setInternalActiveId(id);
    setMobileOpen(false);
    if (onSelectNav) {
      onSelectNav(id, item);
    } else if (item?.href && typeof window !== "undefined") {
      if (item.href.startsWith("#")) {
        window.location.hash = item.href;
      } else {
        window.location.assign(item.href);
      }
    }
  };

  return (
    <div
      className={cn(
        "flex h-screen min-h-[640px] w-full flex-col overflow-hidden text-foreground font-sans text-label",
        ${isInsetFramed ? '"bg-sidebar-bg"' : '"bg-background"'}
      )}
    >
      ${
        isSidebarOnly
          ? `<header className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-background px-3 md:hidden">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="打开导航菜单"
            aria-expanded={mobileOpen}
            className="flex h-control w-control items-center justify-center rounded-control text-muted-foreground transition-colors duration-fast ease-smooth hover:bg-sidebar-active hover:text-foreground focus-visible:outline focus-visible:[outline-width:var(--focus-ring-width)] focus-visible:[outline-color:var(--focus-border-color)] focus-visible:[outline-offset:var(--focus-ring-offset)]"
          >
            <Menu className="h-4 w-4" />
          </button>
          <ProductBrandLogo label={workspaceName} />
        </div>
      </header>`
          : `<header className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-background px-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="打开导航菜单"
            aria-expanded={mobileOpen}
            className="flex h-control w-control items-center justify-center rounded-control text-muted-foreground transition-colors duration-fast ease-smooth hover:bg-sidebar-active hover:text-foreground focus-visible:outline focus-visible:[outline-width:var(--focus-ring-width)] focus-visible:[outline-color:var(--focus-border-color)] focus-visible:[outline-offset:var(--focus-ring-offset)] md:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>
          <ProductBrandLogo label={workspaceName} />
        </div>
        ${showCmd ? '<div className="w-56"><ProductCommandTrigger /></div>' : '<div />'}
      </header>`
      }
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside
          style={{ width: collapsed ? "52px" : "var(--sidebar-width, ${layout.sidebarWidth || '224px'})" }}
          className={cn(
            "hidden h-full shrink-0 flex-col bg-sidebar-bg transition-[width] duration-panel md:flex",
            ${isInsetFramed ? '"py-2 px-1"' : '"border-r border-border"'}
          )}
        >
          <div className="flex h-control shrink-0 items-center justify-between gap-1 px-1.5">
            {!collapsed && (
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-2 rounded-control px-1.5 py-1 text-left transition-colors duration-fast ease-smooth hover:bg-sidebar-active focus-visible:outline focus-visible:[outline-width:var(--focus-ring-width)] focus-visible:[outline-color:var(--focus-border-color)] focus-visible:[outline-offset:var(--focus-ring-offset)]"
              >
                <ProductBrandLogo label={workspaceName} className="min-w-0 flex-1" />
                <ChevronsUpDown className="ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label="切换侧边栏"
              aria-expanded={!collapsed}
              className="flex h-control w-7 shrink-0 items-center justify-center rounded-control text-muted-foreground transition-colors duration-fast ease-smooth hover:bg-sidebar-active hover:text-foreground focus-visible:outline focus-visible:[outline-width:var(--focus-ring-width)] focus-visible:[outline-color:var(--focus-border-color)] focus-visible:[outline-offset:var(--focus-ring-offset)]"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
          </div>
          ${
            showCmd
              ? `{!collapsed && (
            <div className="px-1.5 pb-2 pt-1">
              <ProductCommandTrigger />
            </div>
          )}`
              : ''
          }
          <ProductSideNav
            groups={resolvedGroups}
            activeNavId={currentId}
            collapsed={collapsed}
            onSelectNav={handleSelectNav}
          />
        </aside>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="侧边导航">
            <button
              type="button"
              aria-label="关闭导航遮罩"
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-foreground/40 transition-opacity duration-fast ease-smooth"
            />
            <aside
              style={{ width: "var(--sidebar-width, ${layout.sidebarWidth || '248px'})" }}
              className="relative z-10 flex h-full max-w-[82vw] flex-col border-r border-border bg-sidebar-bg shadow-high"
            >
              <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-3">
                <ProductBrandLogo label={workspaceName} />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="关闭导航菜单"
                  className="flex h-control w-control items-center justify-center rounded-control text-muted-foreground transition-colors duration-fast ease-smooth hover:bg-sidebar-active hover:text-foreground focus-visible:outline focus-visible:[outline-width:var(--focus-ring-width)] focus-visible:[outline-color:var(--focus-border-color)] focus-visible:[outline-offset:var(--focus-ring-offset)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              ${
                showCmd
                  ? `<div className="px-2 pb-2 pt-2">
                <ProductCommandTrigger />
              </div>`
                  : ''
              }
              <ProductSideNav
                groups={resolvedGroups}
                activeNavId={currentId}
                collapsed={false}
                onSelectNav={handleSelectNav}
              />
            </aside>
          </div>
        )}
        <main
          style={${isInsetFramed ? `{ margin: "${escapeTs(layout.mainMargin || '8px 8px 8px 0')}", borderRadius: "${escapeTs(layout.mainRadius || '8px')}" }` : '{}'}}
          className={cn(
            "flex min-w-0 flex-1 flex-col overflow-hidden bg-background",
            ${isInsetFramed ? '"border border-border shadow-low"' : '""'}
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
`;
}

function generateCoreBlocksTsx(manifest = {}) {
  const isEn = /^en\b/i.test(manifest.defaultLocale || '');
  const t = isEn
    ? {
        more: 'More',
        searchPlaceholder: 'Search records...',
        active: 'Active',
        review: 'In Review',
        pending: 'Pending',
        emptyTitle: 'No matching records found',
        emptyDesc: 'Try adjusting filters or clearing your search query.',
        resetFilter: 'Reset filters',
        colCode: 'ID',
        colName: 'Name & Route',
        colStatus: 'Status',
        colAmount: 'Amount',
        colOwner: 'Owner',
        colUpdated: 'Updated',
        chatPlaceholder: 'Ask the assistant or run a workflow...',
        chatHint: 'Focus the input to preview elevation transition',
        send: 'Send',
        wsNameLabel: 'Workspace Name',
        wsNameHint: 'Displayed in the workspace header and notifications',
        autoSyncTitle: 'Enable automated sync & alerts',
        autoSyncDesc: 'Notify owners automatically before upcoming milestones',
        switchEmpty: 'Switch to Empty',
        switchSkeleton: 'Switch to Skeleton',
        emptyBlockTitle: 'No data in this view',
        emptyBlockDesc: 'Empty states expose a secondary action rather than a primary CTA.',
        refresh: 'Refresh',
      }
    : {
        more: '更多',
        searchPlaceholder: '搜索记录...',
        active: '生效中',
        review: '审批中',
        pending: '待处理',
        emptyTitle: '未找到匹配的业务记录',
        emptyDesc: '请尝试调整状态筛选或清空检索词后重试。',
        resetFilter: '重置筛选',
        colCode: '编号',
        colName: '名称与路由',
        colStatus: '状态',
        colAmount: '金额',
        colOwner: '负责人',
        colUpdated: '更新日期',
        chatPlaceholder: '向 AI Agent 提问或下达工作流指令...',
        chatHint: '点击输入框体验真实 Focus 阴影抬升动效',
        send: '发送',
        wsNameLabel: '工作区名称',
        wsNameHint: '将显示在工作区顶部与通知抬头中',
        autoSyncTitle: '启用自动同步与提醒',
        autoSyncDesc: '关键节点到期前 7 天自动推送通知给负责人',
        switchEmpty: '切换为空态',
        switchSkeleton: '切换为骨架屏',
        emptyBlockTitle: '当前视图暂无数据',
        emptyBlockDesc: '符合 B 端规范：空状态仅提供次级操作按钮，不放置 Primary 主按钮。',
        refresh: '刷新视图',
      };
  return `import * as React from "react";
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
            <button type="button" aria-label="${t.more}" className="flex h-full items-center border-l border-border px-1.5 text-muted-foreground hover:bg-surface-panel">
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
          <ProductTextInput value={query} onChange={(e) => onQueryChange(e.target.value)} placeholder="${t.searchPlaceholder}" className="pl-8" />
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
  active: { label: "${t.active}", tone: "success" },
  review: { label: "${t.review}", tone: "info" },
  pending: { label: "${t.pending}", tone: "warning" },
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
          title="${t.emptyTitle}"
          description="${t.emptyDesc}"
          actionLabel={onReset ? "${t.resetFilter}" : undefined}
          onAction={onReset}
        />
      </div>
    );
  }
  return (
    <table className="w-full table-fixed border-collapse text-label">
      <thead>
        <tr className="h-control border-b border-border bg-sidebar-bg text-caption text-muted-foreground">
          <th className="w-[100px] px-3.5 text-left font-normal">${t.colCode}</th>
          <th className="px-2 text-left font-normal">${t.colName}</th>
          <th className="w-[96px] px-2 text-left font-normal">${t.colStatus}</th>
          <th className="w-[120px] px-2 text-right font-normal">${t.colAmount}</th>
          <th className="w-[124px] px-2 text-left font-normal">${t.colOwner}</th>
          <th className="w-[104px] px-3.5 text-right font-normal">${t.colUpdated}</th>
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
                \${r.amount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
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
  placeholder = "${t.chatPlaceholder}",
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
        <span className="text-caption text-muted-foreground">${t.chatHint}</span>
        <ProductButton variant="primary" size="sm" disabled={disabled || text.trim().length === 0} onClick={() => setText("")}>
          <Send className="h-3 w-3" />
          <span>${t.send}</span>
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
      <ProductField label="${t.wsNameLabel}" hint="${t.wsNameHint}">
        <ProductTextInput value={workspaceName} onChange={(e) => onWorkspaceNameChange(e.target.value)} />
      </ProductField>
      <div className="flex items-center justify-between border-t border-border pt-3">
        <div>
          <div className="text-label font-emphasis text-foreground">${t.autoSyncTitle}</div>
          <div className="text-caption text-muted-foreground">${t.autoSyncDesc}</div>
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
          {loading ? "${t.switchEmpty}" : "${t.switchSkeleton}"}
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
          title="${t.emptyBlockTitle}"
          description="${t.emptyBlockDesc}"
          actionLabel="${t.refresh}"
          onAction={() => setLoading(true)}
        />
      )}
    </div>
  );
}
`;
}

// ============================================================
// 3. TEMPLATES 层（5 大标准页面模板，全部内置真实壳层与四态）
// ============================================================
function generateTemplatesFiles(manifest, routeRows) {
  const safeName = escapeTs(manifest.name || manifest.id);
  const rowsJson = JSON.stringify(routeRows, null, 2);
  const isEn = /^en\b/i.test(manifest.defaultLocale || '');
  const t = isEn
    ? {
        dashTitle: `${safeName} · Dashboard Overview`,
        restore: 'Restore',
        skeleton: 'Skeleton',
        newItem: 'New Item',
        metric1: 'Total Volume',
        metric1Hint: 'Rolling 30 days',
        metric2: 'Active Records',
        metric2Hint: 'Scanned site baseline',
        metric3: 'Pending Review',
        metric3Delta: 'Due today',
        metric3Hint: 'Pre-checked',
        metric4: 'Automation Rate',
        metric4Hint: 'Workflow efficiency',
        recentActivity: 'Recent Activity',
        ev1Actor: 'Operations Bot',
        ev1Time: '10m ago',
        ev1Summary: 'Completed automated verification for 3 recent workspace records.',
        ev2Actor: 'Review Assistant',
        ev2Time: '2h ago',
        ev2Summary: 'Prepared summary report for upcoming quarterly review.',
        ledgerTitle: `${safeName} · Records Ledger`,
        newRecord: 'New Record',
        ledgerTotal: 'Ledger Total',
        vsPrevQ: 'vs. last quarter',
        active: 'Active',
        activeHint: 'Healthy',
        review: 'In Review',
        reviewHint: 'Needs check',
        pending: 'Pending',
        pendingHint: 'Follow up',
        all: 'All',
        sortDesc: 'Amount: High to Low',
        sortAsc: 'Amount: Low to High',
        detailTitle: 'REC-1021 · Record Detail',
        confirmArchive: 'Archive Record',
        recordsCrumb: 'Records',
        timelineHeading: 'Activity Timeline',
        detailEv1Actor: 'Audit Bot',
        detailEv1Summary: 'Completed standard validation with no blocking issues found.',
        detailEv2Summary: 'Updated annual allocation to $128,400.00 and submitted for approval.',
        metaTitle: 'Record Properties',
        metaCode: 'Record ID',
        metaStatus: 'Status',
        metaAmount: 'Annual Value',
        metaOwner: 'Owner',
        metaExpiry: 'Target Date',
        aiTitle: `${safeName} · AI Workspace`,
        aiTime: 'Just now',
        aiSummary: `Summarized 5 active records and 3 pending items in ${safeName}. Ask me to draft a summary or export a report.`,
        settingsTitle: 'Workspace Settings · General',
        saveChanges: 'Save Changes',
        settingsSecTitle: 'General & Automation',
        settingsSecDesc: 'Changes apply immediately to all workspace members.',
      }
    : {
        dashTitle: `${safeName} · Dashboard 总览`,
        restore: '恢复',
        skeleton: '骨架屏',
        newItem: '新建条目',
        metric1: '核心业务总额',
        metric1Hint: '近 30 天滚动',
        metric2: '活跃记录数',
        metric2Hint: '整站扫描基线',
        metric3: '待审批事项',
        metric3Delta: '今日到期',
        metric3Hint: '已预检',
        metric4: '自动完成率',
        metric4Hint: '协同效率',
        recentActivity: '最新处理动态',
        ev1Actor: 'Operations Bot',
        ev1Time: '10 分钟前',
        ev1Summary: '已完成近期 3 笔核心记录自动核验并归档。',
        ev2Actor: 'Review Assistant',
        ev2Time: '2 小时前',
        ev2Summary: '已整理本周期复核摘要，等待负责人确认。',
        ledgerTitle: `${safeName} · 核心台账列表`,
        newRecord: '新建记录',
        ledgerTotal: '台账总额',
        vsPrevQ: '较上季度',
        active: '生效中',
        activeHint: '正常运行',
        review: '审批中',
        reviewHint: '待复核',
        pending: '待处理',
        pendingHint: '需跟进',
        all: '全部',
        sortDesc: '金额由高到低',
        sortAsc: '金额由低到高',
        detailTitle: 'REC-1021 · 详情审阅',
        confirmArchive: '确认归档',
        recordsCrumb: '台账列表',
        timelineHeading: '处理记录与时间线',
        detailEv1Actor: 'Audit Bot',
        detailEv1Summary: '已完成标准项核对，未发现异常风险项。',
        detailEv2Summary: '更新年度额度为 $128,400.00 并提交终审。',
        metaTitle: '基础属性',
        metaCode: '记录编号',
        metaStatus: '当前状态',
        metaAmount: '年度金额',
        metaOwner: '负责人',
        metaExpiry: '目标日期',
        aiTitle: `${safeName} · AI 协同工作台`,
        aiTime: '刚刚',
        aiSummary: `已汇总 ${safeName} 本周 5 条活跃记录与 3 项待复核任务，可直接让我生成摘要或导出报表。`,
        settingsTitle: 'Workspace Settings · 常规设置',
        saveChanges: '保存更改',
        settingsSecTitle: '基础信息与自动化',
        settingsSecDesc: '修改后立即对当前工作区全部成员生效。',
      };

  const dashboardTsx = `import * as React from "react";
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

const ROWS: DataTableRecord[] = ${rowsJson};

export function DashboardOverviewPage() {
  const [activeNav, setActiveNav] = React.useState((DEFAULT_NAV_ITEMS[0] && DEFAULT_NAV_ITEMS[0].id) || "/home");
  const [loading, setLoading] = React.useState(false);

  return (
    <ProductAppShell workspaceName="${safeName}" activeNavId={activeNav} onSelectNav={setActiveNav}>
      <ProductPageToolbar
        title="${t.dashTitle}"
        countLabel={String(ROWS.length)}
        actions={
          <div className="flex items-center gap-1.5">
            <ProductButton variant="ghost" size="sm" onClick={() => setLoading((v) => !v)}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{loading ? "${t.restore}" : "${t.skeleton}"}</span>
            </ProductButton>
            <ProductButton variant="primary">
              <Plus className="h-3.5 w-3.5" />
              <span>${t.newItem}</span>
            </ProductButton>
          </div>
        }
      />
      <ProductMetricStrip
        loading={loading}
        items={[
          { label: "${t.metric1}", value: "$216,400.00", delta: "+12.4%", hint: "${t.metric1Hint}" },
          { label: "${t.metric2}", value: String(ROWS.length), delta: "+3", hint: "${t.metric2Hint}" },
          { label: "${t.metric3}", value: "2", delta: "${t.metric3Delta}", hint: "${t.metric3Hint}" },
          { label: "${t.metric4}", value: "94.2%", delta: "+1.8%", hint: "${t.metric4Hint}" },
        ]}
      />
      <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-3">
        <div className="overflow-hidden rounded-card border border-border lg:col-span-2">
          <ProductDataTableBlock rows={ROWS.slice(0, 5)} loading={loading} />
        </div>
        <div className="space-y-2.5">
          <div className="text-label font-emphasis text-foreground">${t.recentActivity}</div>
          <ProductActivityTimeline
            events={[
              { id: "1", actor: "${t.ev1Actor}", time: "${t.ev1Time}", summary: "${t.ev1Summary}" },
              { id: "2", actor: "${t.ev2Actor}", time: "${t.ev2Time}", summary: "${t.ev2Summary}" },
            ]}
          />
        </div>
      </div>
    </ProductAppShell>
  );
}
export default DashboardOverviewPage;
`;

  const ledgerTsx = `import * as React from "react";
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

const INITIAL_ROWS: DataTableRecord[] = ${rowsJson};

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
    <ProductAppShell workspaceName="${safeName}" activeNavId={activeNav} onSelectNav={setActiveNav}>
      <ProductPageToolbar
        title="${t.ledgerTitle}"
        countLabel={String(filtered.length)}
        actions={
          <div className="flex items-center gap-1.5">
            <ProductButton variant="ghost" size="sm" onClick={() => setLoading((v) => !v)}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{loading ? "${t.restore}" : "${t.skeleton}"}</span>
            </ProductButton>
            <ProductButton variant="primary">
              <Plus className="h-3.5 w-3.5" />
              <span>${t.newRecord}</span>
            </ProductButton>
          </div>
        }
      />
      <ProductMetricStrip
        loading={loading}
        items={[
          { label: "${t.ledgerTotal}", value: "$193,200.00", delta: "+14.2%", hint: "${t.vsPrevQ}" },
          { label: "${t.active}", value: String(INITIAL_ROWS.filter((r) => r.status === "active").length), hint: "${t.activeHint}" },
          { label: "${t.review}", value: String(INITIAL_ROWS.filter((r) => r.status === "review").length), hint: "${t.reviewHint}" },
          { label: "${t.pending}", value: String(INITIAL_ROWS.filter((r) => r.status === "pending").length), hint: "${t.pendingHint}" },
        ]}
      />
      <ProductFilterToolbar
        filters={[
          { id: "all", label: "${t.all}", count: INITIAL_ROWS.length },
          { id: "active", label: "${t.active}", count: INITIAL_ROWS.filter((r) => r.status === "active").length },
          { id: "review", label: "${t.review}", count: INITIAL_ROWS.filter((r) => r.status === "review").length },
          { id: "pending", label: "${t.pending}", count: INITIAL_ROWS.filter((r) => r.status === "pending").length },
        ]}
        activeFilter={filter}
        onFilterChange={setFilter}
        query={query}
        onQueryChange={setQuery}
        sortLabel={desc ? "${t.sortDesc}" : "${t.sortAsc}"}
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
`;

  const detailTsx = `import * as React from "react";
import { Check } from "lucide-react";
import { ProductButton, ProductBreadcrumbs } from "../components/actions-nav";
import { ProductBadge } from "../components/data-display";
import { ProductAppShell, DEFAULT_NAV_ITEMS } from "../blocks/app-shell";
import { ProductPageToolbar, ProductDetailMetadataPanel, ProductActivityTimeline } from "../blocks/core-blocks";

export function RecordDetailPage() {
  const [activeNav, setActiveNav] = React.useState((DEFAULT_NAV_ITEMS[1] && DEFAULT_NAV_ITEMS[1].id) || "/records");
  return (
    <ProductAppShell workspaceName="${safeName}" activeNavId={activeNav} onSelectNav={setActiveNav}>
      <ProductPageToolbar
        title="${t.detailTitle}"
        actions={
          <ProductButton variant="primary">
            <Check className="h-3.5 w-3.5" />
            <span>${t.confirmArchive}</span>
          </ProductButton>
        }
      />
      <div className="border-b border-border px-4 py-2">
        <ProductBreadcrumbs items={[{ label: "${safeName}" }, { label: "${t.recordsCrumb}" }, { label: "REC-1021" }]} />
      </div>
      <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-4 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <div className="text-body font-emphasis text-foreground">${t.timelineHeading}</div>
          <ProductActivityTimeline
            events={[
              { id: "e1", actor: "${t.detailEv1Actor}", time: "2026-11-24 14:20", summary: "${t.detailEv1Summary}" },
              { id: "e2", actor: "Elena Vance", time: "2026-11-23 09:15", summary: "${t.detailEv2Summary}" },
            ]}
          />
        </div>
        <ProductDetailMetadataPanel
          title="${t.metaTitle}"
          items={[
            { key: "${t.metaCode}", value: "REC-1021" },
            { key: "${t.metaStatus}", value: <ProductBadge tone="success" withDot>${t.active}</ProductBadge> },
            { key: "${t.metaAmount}", value: "$128,400.00" },
            { key: "${t.metaOwner}", value: "Elena Vance" },
            { key: "${t.metaExpiry}", value: "2027-03-15" },
          ]}
        />
      </div>
    </ProductAppShell>
  );
}
export default RecordDetailPage;
`;

  const aiWorkspaceTsx = `import * as React from "react";
import { ProductAppShell, DEFAULT_NAV_ITEMS } from "../blocks/app-shell";
import { ProductPageToolbar, ProductActivityTimeline, ProductChatComposerBlock } from "../blocks/core-blocks";

export function AiWorkspacePage() {
  const [activeNav, setActiveNav] = React.useState((DEFAULT_NAV_ITEMS[0] && DEFAULT_NAV_ITEMS[0].id) || "/");
  return (
    <ProductAppShell workspaceName="${safeName}" activeNavId={activeNav} onSelectNav={setActiveNav}>
      <ProductPageToolbar title="${t.aiTitle}" showQuickChat={false} />
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-between gap-4 overflow-y-auto p-6">
        <ProductActivityTimeline
          events={[
            { id: "m1", actor: "${safeName} Assistant", time: "${t.aiTime}", summary: "${t.aiSummary}" },
          ]}
        />
        <ProductChatComposerBlock />
      </div>
    </ProductAppShell>
  );
}
export default AiWorkspacePage;
`;

  const settingsTsx = `import * as React from "react";
import { Save } from "lucide-react";
import { ProductButton } from "../components/actions-nav";
import { ProductAppShell, DEFAULT_NAV_ITEMS } from "../blocks/app-shell";
import { ProductPageToolbar, ProductSettingsFormSection } from "../blocks/core-blocks";

export function WorkspaceSettingsPage() {
  const [activeNav, setActiveNav] = React.useState(
    (DEFAULT_NAV_ITEMS[DEFAULT_NAV_ITEMS.length - 1] && DEFAULT_NAV_ITEMS[DEFAULT_NAV_ITEMS.length - 1].id) || "/settings"
  );
  const [wsName, setWsName] = React.useState("${safeName}");
  const [autoSync, setAutoSync] = React.useState(true);

  return (
    <ProductAppShell workspaceName={wsName} activeNavId={activeNav} onSelectNav={setActiveNav}>
      <ProductPageToolbar
        title="${t.settingsTitle}"
        actions={
          <ProductButton variant="primary">
            <Save className="h-3.5 w-3.5" />
            <span>${t.saveChanges}</span>
          </ProductButton>
        }
      />
      <div className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto p-6">
        <ProductSettingsFormSection
          title="${t.settingsSecTitle}"
          description="${t.settingsSecDesc}"
          workspaceName={wsName}
          onWorkspaceNameChange={setWsName}
          autoSync={autoSync}
          onAutoSyncChange={setAutoSync}
        />
      </div>
    </ProductAppShell>
  );
}
export default WorkspaceSettingsPage;
`;

  return {
    'templates/dashboard-overview.tsx': dashboardTsx,
    'templates/records-ledger.tsx': ledgerTsx,
    'templates/record-detail.tsx': detailTsx,
    'templates/ai-workspace.tsx': aiWorkspaceTsx,
    'templates/workspace-settings.tsx': settingsTsx,
    'templates/starter-workspace.tsx': `export { RecordsLedgerPage as StarterWorkspacePage, default } from "./records-ledger";\n`,
  };
}

// ============================================================
// 4. STORIES 层（22 Components + 10 Blocks + 5 Templates 独立条目，全部显式 import React）
// ============================================================
function generateAllStories(catalogAudit, manifest = {}) {
  const compAudit = getAuditMap(catalogAudit, 'components');
  const blockAudit = getAuditMap(catalogAudit, 'blocks');
  const tplAudit = getAuditMap(catalogAudit, 'templates');
  const safeName = escapeTs(manifest.name || manifest.id || 'Workspace');
  const isEn = /^en\b/i.test(manifest.defaultLocale || '');
  const bt = isEn
    ? {
        shellPreview: 'AppShell Preview',
        shellBody: 'Main canvas area reflecting measured shell geometry and spacing.',
        toolbarTitle: 'Records',
        newRecord: 'New Record',
        m1: 'Active Volume',
        m2: 'Pending Review',
        m2Delta: '1 item',
        m3: 'In Progress',
        m4: 'Retention',
        all: 'All',
        active: 'Active',
        sortDesc: 'Amount Desc',
        metaTitle: 'Record Properties',
        metaId: 'Record ID',
        metaStatus: 'Status',
        metaVal: 'Annual Value',
        evActor: 'Operations Bot',
        evTime: '5m ago',
        evSummary: 'Automatically verified and archived record REC-1021.',
        chatInteractive: 'Interactive (hover/focus to preview elevation; type to enable Send)',
        chatDisabled: 'Disabled State',
        chatDisabledPlaceholder: 'This thread is archived and read-only...',
        settingsTitle: 'Workspace General Settings',
        settingsDesc: 'Configure workspace name and automation rules',
      }
    : {
        shellPreview: 'AppShell 壳层预览',
        shellBody: '主画布内容区（精准还原原站壳层几何与留白）。',
        toolbarTitle: 'Records',
        newRecord: '新建记录',
        m1: '活跃总额',
        m2: '待复核',
        m2Delta: '1 项',
        m3: '审批中',
        m4: '留存率',
        all: '全部',
        active: '生效中',
        sortDesc: '金额降序',
        metaTitle: '记录属性',
        metaId: '编号',
        metaStatus: '状态',
        metaVal: '年度额度',
        evActor: 'Operations Bot',
        evTime: '5 分钟前',
        evSummary: '已自动核验并归档记录 REC-1021。',
        chatInteractive: 'Interactive（悬停 / 点击聚焦体验实测 Focus 阴影抬升，输入文字激活发送按钮）',
        chatDisabled: 'Disabled 禁用态',
        chatDisabledPlaceholder: '当前对话已归档，无法继续输入...',
        settingsTitle: '工作区常规设置',
        settingsDesc: '配置名称与自动化规则',
      };

  const wrapCompStory = (title, id, imports, body) => `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
${imports}

const meta: Meta = {
  title: "Components/${title}",
  parameters: { layout: "centered" },
};
export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => {
    ${body.startsWith('const ') ? body : `return (\n      <div className="w-[460px] rounded-card border border-border bg-background p-5">\n        ${provenanceBannerJsx(compAudit[id])}\n        ${body}\n      </div>\n    );`}
  },
};
`;

  const stories = {
    'stories/components/Button.stories.tsx': wrapCompStory(
      'Button',
      'button',
      `import { Plus, Download } from "lucide-react";\nimport { ProductButton } from "../../components/actions-nav";`,
      `<div className="space-y-3"><div className="space-y-1.5"><div className="text-caption text-muted-foreground">Default / Hover / Active (点击体验微缩与平滑过渡)</div><div className="flex flex-wrap items-center gap-2"><ProductButton variant="primary"><Plus className="h-3.5 w-3.5" />主按钮</ProductButton><ProductButton variant="secondary"><Download className="h-3.5 w-3.5" />次按钮</ProductButton><ProductButton variant="ghost">轻量按钮</ProductButton><ProductButton variant="destructive">删除</ProductButton></div></div><div className="space-y-1.5"><div className="text-caption text-muted-foreground">Disabled / Loading 状态</div><div className="flex flex-wrap items-center gap-2"><ProductButton variant="primary" disabled>主按钮禁用</ProductButton><ProductButton variant="secondary" disabled>次按钮禁用</ProductButton><ProductButton variant="primary" loading>提交中...</ProductButton></div></div></div>`
    ),
    'stories/components/ButtonGroup.stories.tsx': wrapCompStory(
      'ButtonGroup',
      'button-group',
      `import { ProductButtonGroup } from "../../components/actions-nav";`,
      `<ProductButtonGroup><button type="button" className="h-control px-2.5 text-label hover:bg-surface-panel">Quick Chat</button><button type="button" className="h-control px-2 text-label text-muted-foreground hover:bg-surface-panel">▾</button></ProductButtonGroup>`
    ),
    'stories/components/Breadcrumbs.stories.tsx': wrapCompStory(
      'Breadcrumbs',
      'breadcrumbs',
      `import { ProductBreadcrumbs } from "../../components/actions-nav";`,
      `<ProductBreadcrumbs items={[{ label: "Workspace" }, { label: "Contracts" }, { label: "CT-1021" }]} />`
    ),
    'stories/components/Tabs.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductTabs } from "../../components/actions-nav";
const meta: Meta = { title: "Components/Tabs", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => {
    const [val, setVal] = React.useState("overview");
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5">
        ${provenanceBannerJsx(compAudit['tabs'])}
        <ProductTabs value={val} onChange={setVal} tabs={[{ id: "overview", label: "概览" }, { id: "billing", label: "账单", count: 3 }, { id: "activity", label: "动态" }]} />
      </div>
    );
  },
};
`,
    'stories/components/SegmentedControl.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductSegmentedControl } from "../../components/actions-nav";
const meta: Meta = { title: "Components/SegmentedControl", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => {
    const [val, setVal] = React.useState("list");
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5">
        ${provenanceBannerJsx(compAudit['segmented-control'])}
        <ProductSegmentedControl value={val} onChange={setVal} options={[{ id: "list", label: "列表" }, { id: "board", label: "看板" }, { id: "calendar", label: "日历" }]} />
      </div>
    );
  },
};
`,
    'stories/components/Pagination.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductPagination } from "../../components/actions-nav";
const meta: Meta = { title: "Components/Pagination", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => {
    const [p, setP] = React.useState(2);
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5">
        ${provenanceBannerJsx(compAudit['pagination'])}
        <ProductPagination page={p} totalPages={8} onChange={setP} />
      </div>
    );
  },
};
`,
    'stories/components/TextInput.stories.tsx': wrapCompStory(
      'TextInput',
      'text-input',
      `import { ProductTextInput } from "../../components/forms";`,
      `<div className="space-y-2.5"><ProductTextInput placeholder="Default · 悬停与聚焦平滑过渡" /><ProductTextInput aria-invalid="true" defaultValue="非法格式输入 (Error 态)" /><ProductTextInput disabled defaultValue="Disabled 禁用态只读内容" /></div>`
    ),
    'stories/components/TextArea.stories.tsx': wrapCompStory(
      'TextArea',
      'text-area',
      `import { ProductTextArea } from "../../components/forms";`,
      `<ProductTextArea placeholder="输入补充说明或 AI Agent 指令..." />`
    ),
    'stories/components/Select.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductSelect } from "../../components/forms";
const meta: Meta = { title: "Components/Select", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => {
    const [v, setV] = React.useState("annual");
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5">
        ${provenanceBannerJsx(compAudit['select'])}
        <ProductSelect value={v} onChange={setV} options={[{ value: "annual", label: "年付 (Annual)" }, { value: "quarterly", label: "季付 (Quarterly)" }]} />
      </div>
    );
  },
};
`,
    'stories/components/Checkbox.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductCheckbox } from "../../components/forms";
const meta: Meta = { title: "Components/Checkbox", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => {
    const [c, setC] = React.useState(true);
    return (
      <div className="w-[460px] space-y-3 rounded-card border border-border bg-background p-5">
        ${provenanceBannerJsx(compAudit['checkbox'])}
        <div className="flex flex-col gap-2.5">
          <ProductCheckbox checked={c} onChange={setC} label="开启自动续约提醒 (Interactive)" />
          <ProductCheckbox checked={true} onChange={() => {}} disabled label="已锁定策略 (Disabled Checked)" />
          <ProductCheckbox checked={false} onChange={() => {}} disabled label="无权限配置 (Disabled Unchecked)" />
        </div>
      </div>
    );
  },
};
`,
    'stories/components/Switch.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductSwitch } from "../../components/forms";
const meta: Meta = { title: "Components/Switch", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => {
    const [c, setC] = React.useState(true);
    return (
      <div className="w-[460px] space-y-3 rounded-card border border-border bg-background p-5">
        ${provenanceBannerJsx(compAudit['switch'])}
        <div className="flex flex-col gap-2.5">
          <ProductSwitch checked={c} onChange={setC} label="允许 AI Agent 自动对账 (点击体验滑块动效)" />
          <ProductSwitch checked={true} onChange={() => {}} disabled label="强制开启审计日志 (Disabled On)" />
          <ProductSwitch checked={false} onChange={() => {}} disabled label="未开通企业特性 (Disabled Off)" />
        </div>
      </div>
    );
  },
};
`,
    'stories/components/RadioGroup.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductRadioGroup } from "../../components/forms";
const meta: Meta = { title: "Components/RadioGroup", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => {
    const [v, setV] = React.useState("modern");
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5">
        ${provenanceBannerJsx(compAudit['radio-group'])}
        <ProductRadioGroup value={v} onChange={setV} options={[{ value: "modern", label: "Modern Inset", desc: "悬浮圆角白画布" }, { value: "classic", label: "Classic Flush", desc: "传统贴边平铺" }]} />
      </div>
    );
  },
};
`,
    'stories/components/Field.stories.tsx': wrapCompStory(
      'Field',
      'field',
      `import { ProductField, ProductTextInput } from "../../components/forms";`,
      `<ProductField label="客户名称" hint="请填写工商注册全称"><ProductTextInput defaultValue="Northstar Logistics Inc." /></ProductField>`
    ),
    'stories/components/CommandSearch.stories.tsx': wrapCompStory(
      'CommandSearch',
      'command-search',
      `import { ProductCommandTrigger } from "../../components/forms";`,
      `<div className="w-56"><ProductCommandTrigger /></div>`
    ),
    'stories/components/Badge.stories.tsx': wrapCompStory(
      'Badge',
      'badge',
      ``,
      `<div className="flex flex-wrap gap-1.5"><ProductBadge tone="success" withDot>生效中</ProductBadge><ProductBadge tone="warning" withDot>待续约</ProductBadge><ProductBadge tone="info" withDot>审批中</ProductBadge><ProductBadge tone="neutral">草稿</ProductBadge><ProductBadge tone="danger" withDot>已逾期</ProductBadge></div>`
    ),
    'stories/components/Avatar.stories.tsx': wrapCompStory(
      'Avatar',
      'avatar',
      `import { ProductAvatar } from "../../components/data-display";`,
      `<div className="flex items-center gap-3"><ProductAvatar initials="EV" size="xs" /><ProductAvatar initials="SL" size="sm" /><ProductAvatar initials="MC" size="md" /></div>`
    ),
    'stories/components/Card.stories.tsx': wrapCompStory(
      'Card',
      'card',
      `import { ProductCard } from "../../components/data-display";`,
      `<ProductCard title="订阅概览" description="Enterprise AI Suite · 250 Seats"><div className="font-mono text-heading tabular-nums">$128,400.00</div></ProductCard>`
    ),
    'stories/components/Table.stories.tsx': wrapCompStory(
      'Table',
      'table',
      `import { ProductTable } from "../../components/data-display";`,
      `<ProductTable headers={[{ label: "编号" }, { label: "客户" }, { label: "金额", align: "right" }]} rows={[["CT-1021", "Northstar Logistics", "$128,400.00"], ["CT-1029", "Vanguard Robotics", "$96,000.00"]]} />`
    ),
    'stories/components/MetadataList.stories.tsx': wrapCompStory(
      'MetadataList',
      'metadata-list',
      `import { ProductMetadataList } from "../../components/data-display";`,
      `<ProductMetadataList items={[{ key: "合同编号", value: "CT-1021" }, { key: "周期", value: "Annual" }, { key: "金额", value: "$128,400.00" }]} />`
    ),
    'stories/components/CodeAndKbd.stories.tsx': wrapCompStory(
      'CodeAndKbd',
      'code-and-kbd',
      `import { ProductKbd, ProductCodeBlock } from "../../components/data-display";`,
      `<div className="space-y-3"><div className="flex items-center gap-1.5 text-label">快捷键：<ProductKbd>⌘</ProductKbd><ProductKbd>K</ProductKbd></div><ProductCodeBlock label="tokens.json" code='{"--primary": "240 10% 4%"}' /></div>`
    ),
    'stories/components/BannerAndAlert.stories.tsx': wrapCompStory(
      'BannerAndAlert',
      'banner-and-alert',
      `import { ProductBanner } from "../../components/feedback";`,
      `<div className="space-y-2"><ProductBanner tone="info" title="自动对账已开启" description="系统将在每日 02:00 同步银行流水。" /><ProductBanner tone="warning" title="1 份合同将在 30 天内到期" /></div>`
    ),
    'stories/components/DialogAndDrawer.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
import { ProductButton } from "../../components/actions-nav";
import { ProductDialog, ProductProgress } from "../../components/feedback";
const meta: Meta = { title: "Components/DialogAndDrawer", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => {
    const [open, setOpen] = React.useState(false);
    return (
      <div className="w-[460px] space-y-4 rounded-card border border-border bg-background p-5">
        ${provenanceBannerJsx(compAudit['dialog-and-drawer'])}
        <ProductProgress value={72} label="年度续约完成度" />
        <ProductButton variant="secondary" onClick={() => setOpen(true)}>打开确认弹窗</ProductButton>
        <ProductDialog open={open} title="确认归档合同" description="归档后仍可在历史台账中检索。" onClose={() => setOpen(false)} footer={<><ProductButton variant="secondary" onClick={() => setOpen(false)}>取消</ProductButton><ProductButton variant="primary" onClick={() => setOpen(false)}>确认</ProductButton></>}>
          是否立即归档合同 <span className="font-mono">CT-1021</span>？
        </ProductDialog>
      </div>
    );
  },
};
`,

    'stories/components/Collapsible.stories.tsx': wrapCompStory(
      'Collapsible',
      'collapsible',
      `import { ProductCollapsible } from "../../components/actions-nav";`,
      `<div className="space-y-2"><ProductCollapsible title="Company"><div className="rounded-control px-2 py-1 text-label hover:bg-surface-panel">Leads</div><div className="rounded-control px-2 py-1 text-label hover:bg-surface-panel">Customers</div><div className="rounded-control px-2 py-1 text-label hover:bg-surface-panel">Contracts</div></ProductCollapsible><ProductCollapsible title="Locked Section (Disabled)" disabled><div className="px-2 py-1 text-caption text-muted-foreground">不可展开</div></ProductCollapsible></div>`
    ),
    'stories/components/DropdownMenu.stories.tsx': wrapCompStory(
      'DropdownMenu',
      'dropdown-menu',
      `import { ProductDropdownMenu } from "../../components/feedback";`,
      `<ProductDropdownMenu triggerLabel="更多操作 ▾" items={[{ id: "edit", label: "编辑记录" }, { id: "dup", label: "复制一份" }, { id: "del", label: "删除（无权限）", disabled: true }]} />`
    ),
    'stories/components/Tooltip.stories.tsx': wrapCompStory(
      'Tooltip',
      'tooltip',
      `import { ProductTooltip } from "../../components/feedback";\nimport { ProductButton } from "../../components/actions-nav";`,
      `<div className="py-4"><ProductTooltip content="快捷键 ⌘ K 快速检索全站"><ProductButton variant="secondary">悬停查看提示</ProductButton></ProductTooltip></div>`
    ),

    // 11 Blocks Stories
    'stories/blocks/SideNav.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductSideNav, DEFAULT_NAV_GROUPS } from "../../blocks/app-shell";
const meta: Meta = { title: "Blocks/SideNav", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => {
    const [active, setActive] = React.useState(DEFAULT_NAV_GROUPS[0]?.items[0]?.id || "");
    return (
      <div className="flex h-[560px] w-[212px] flex-col rounded-card border border-border bg-sidebar-bg p-1.5 shadow-low">
        <ProductSideNav groups={DEFAULT_NAV_GROUPS} activeNavId={active} onSelectNav={setActive} />
      </div>
    );
  },
};
`,
    'stories/blocks/AppShell.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductAppShell, DEFAULT_NAV_ITEMS } from "../../blocks/app-shell";
const meta: Meta = { title: "Blocks/AppShell", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <ProductAppShell>
      <div className="mx-auto w-full max-w-container px-6 py-8">
        <div className="rounded-card border border-border bg-surface-subtle p-6">
          <h1 className="text-heading font-emphasis text-foreground">${bt.shellPreview}</h1>
          <p className="mt-2 text-label text-muted-foreground">${bt.shellBody}</p>
        </div>
      </div>
    </ProductAppShell>
  ),
};
export const MenuOpen: StoryObj = {
  render: () => {
    const firstMenu = DEFAULT_NAV_ITEMS.find((it) => it.children && it.children.length > 0);
    return (
      <ProductAppShell defaultOpenMenuId={firstMenu ? firstMenu.id : undefined}>
        <div className="mx-auto w-full max-w-container px-6 py-8">
          <div className="rounded-card border border-border bg-surface-subtle p-6">
            <h1 className="text-heading font-emphasis text-foreground">${bt.shellPreview}</h1>
            <p className="mt-2 text-label text-muted-foreground">${bt.shellBody}</p>
          </div>
        </div>
      </ProductAppShell>
    );
  },
};
`,
    'stories/blocks/PageToolbar.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Plus } from "lucide-react";
import { ProductPageToolbar } from "../../blocks/core-blocks";
import { ProductButton } from "../../components/actions-nav";
const meta: Meta = { title: "Blocks/PageToolbar", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <ProductPageToolbar title="${bt.toolbarTitle}" countLabel="5" actions={<ProductButton variant="primary"><Plus className="h-3.5 w-3.5" />${bt.newRecord}</ProductButton>} />
  ),
};
`,
    'stories/blocks/MetricStrip.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductMetricStrip } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/MetricStrip", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <ProductMetricStrip items={[{ label: "${bt.m1}", value: "$193,200.00", delta: "+14.2%" }, { label: "${bt.m2}", value: "$64,800.00", delta: "${bt.m2Delta}" }, { label: "${bt.m3}", value: "$96,000.00" }, { label: "${bt.m4}", value: "112.5%", delta: "+3.1%" }]} />
  ),
};
`,
    'stories/blocks/FilterToolbar.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductFilterToolbar } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/FilterToolbar", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = {
  render: () => {
    const [f, setF] = React.useState("all");
    const [q, setQ] = React.useState("");
    return <ProductFilterToolbar filters={[{ id: "all", label: "${bt.all}", count: 5 }, { id: "active", label: "${bt.active}", count: 3 }]} activeFilter={f} onFilterChange={setF} query={q} onQueryChange={setQ} sortLabel="${bt.sortDesc}" onToggleSort={() => {}} />;
  },
};
`,
    'stories/blocks/DataTableBlock.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductDataTableBlock } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/DataTableBlock", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <ProductDataTableBlock rows={[{ code: "REC-1021", route: "/records/REC-1021", title: "Northstar Logistics Inc.", category: "list", status: "active", amount: 128400, owner: "Elena Vance", updatedAt: "2026-11-20" }]} />
  ),
};
`,
    'stories/blocks/DetailMetadataPanel.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductDetailMetadataPanel } from "../../blocks/core-blocks";
import { ProductBadge } from "../../components/data-display";
const meta: Meta = { title: "Blocks/DetailMetadataPanel", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <div className="w-[360px]"><ProductDetailMetadataPanel title="${bt.metaTitle}" items={[{ key: "${bt.metaId}", value: "REC-1021" }, { key: "${bt.metaStatus}", value: <ProductBadge tone="success" withDot>${bt.active}</ProductBadge> }, { key: "${bt.metaVal}", value: "$128,400.00" }]} /></div>
  ),
};
`,
    'stories/blocks/ActivityTimeline.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductActivityTimeline } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/ActivityTimeline", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <div className="w-[460px]"><ProductActivityTimeline events={[{ id: "1", actor: "${bt.evActor}", time: "${bt.evTime}", summary: "${bt.evSummary}" }]} /></div>
  ),
};
`,
    'stories/blocks/ChatComposerBlock.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductChatComposerBlock } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/ChatComposerBlock", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <div className="w-[540px] space-y-5">
      <div className="space-y-1.5">
        <div className="text-caption text-muted-foreground">${bt.chatInteractive}</div>
        <ProductChatComposerBlock />
      </div>
      <div className="space-y-1.5">
        <div className="text-caption text-muted-foreground">${bt.chatDisabled}</div>
        <ProductChatComposerBlock disabled placeholder="${bt.chatDisabledPlaceholder}" />
      </div>
    </div>
  ),
};
`,
    'stories/blocks/SettingsFormSection.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductSettingsFormSection } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/SettingsFormSection", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => {
    const [n, setN] = React.useState("${safeName}");
    const [s, setS] = React.useState(true);
    return <div className="w-[520px]"><ProductSettingsFormSection title="${bt.settingsTitle}" description="${bt.settingsDesc}" workspaceName={n} onWorkspaceNameChange={setN} autoSync={s} onAutoSyncChange={setS} /></div>;
  },
};
`,
    'stories/blocks/EmptyAndLoadingBlock.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductEmptyAndLoadingBlock } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/EmptyAndLoadingBlock", parameters: { layout: "centered" } };
export default meta;
export const Default: StoryObj = {
  render: () => <div className="w-[460px]"><ProductEmptyAndLoadingBlock /></div>,
};
`,

    // 5 Templates Stories
    'stories/templates/DashboardOverview.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { DashboardOverviewPage } from "../../templates/dashboard-overview";
const meta: Meta<typeof DashboardOverviewPage> = { title: "Templates/DashboardOverview", component: DashboardOverviewPage, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof DashboardOverviewPage> = {};
`,
    'stories/templates/RecordsLedger.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { RecordsLedgerPage } from "../../templates/records-ledger";
const meta: Meta<typeof RecordsLedgerPage> = { title: "Templates/RecordsLedger", component: RecordsLedgerPage, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof RecordsLedgerPage> = {};
`,
    'stories/templates/RecordDetail.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { RecordDetailPage } from "../../templates/record-detail";
const meta: Meta<typeof RecordDetailPage> = { title: "Templates/RecordDetail", component: RecordDetailPage, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof RecordDetailPage> = {};
`,
    'stories/templates/AiWorkspace.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { AiWorkspacePage } from "../../templates/ai-workspace";
const meta: Meta<typeof AiWorkspacePage> = { title: "Templates/AiWorkspace", component: AiWorkspacePage, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof AiWorkspacePage> = {};
`,
    'stories/templates/WorkspaceSettings.stories.tsx': `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { WorkspaceSettingsPage } from "../../templates/workspace-settings";
const meta: Meta<typeof WorkspaceSettingsPage> = { title: "Templates/WorkspaceSettings", component: WorkspaceSettingsPage, parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj<typeof WorkspaceSettingsPage> = {};
`,
  };

  // suppress unused warning in template audit usage if needed
  void tplAudit;
  return stories;
}

function localizeComponentKitSource(code, defaultLocale = 'zh-CN') {
  if (!/^en\b/i.test(defaultLocale || '')) return code;
  const pairs = [
    ['"已完成"', '"Done"'],
    ['"执行中"', '"Running"'],
    ['aria-label={`移除 ${label}`}', 'aria-label={`Remove ${label}`}'],
    ['aria-label={`移除 ${lbl}`}', 'aria-label={`Remove ${lbl}`}'],
    ['+{hidden} 更多', '+{hidden} more'],
    ['>至<', '>to<'],
    ['monthLabel = "2026 年 11 月"', 'monthLabel = "November 2026"'],
    ['["日", "一", "二", "三", "四", "五", "六"]', '["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]'],
    ['aria-label="关闭通知"', 'aria-label="Close notification"'],
    ['aria-label="关闭抽屉"', 'aria-label="Close drawer"'],
    ['aria-label="关闭"', 'aria-label="Close"'],
    ['confirmLabel = "确认删除"', 'confirmLabel = "Confirm delete"'],
    ['>取消<', '>Cancel<'],
    ['placeholder = "请选择..."', 'placeholder = "Select..."'],
    ['请选择一项或多项...', 'Select options...'],
    ['placeholder = "输入关键词筛选..."', 'placeholder = "Filter..."'],
    ['>无匹配项<', '>No matches<'],
    ['"点击或拖拽文件到此处上传"', '"Click or drag file to upload"'],
    ['支持 PDF / CSV / XLSX，单文件不超过 20MB', 'Supports PDF / CSV / XLSX up to 20MB'],
    ['\n        上一页\n', '\n        Previous\n'],
    ['\n        下一页\n', '\n        Next\n'],
    ['{ label: "加粗",', '{ label: "Bold",'],
    ['{ label: "斜体",', '{ label: "Italic",'],
    ['{ label: "代码",', '{ label: "Code",'],
  ];
  let out = code;
  for (const [from, to] of pairs) {
    out = out.split(from).join(to);
  }
  return out;
}

function scaffoldProductLayers(
  packDir,
  manifest,
  analysis = null,
  { force = false, catalogAudit = null, includeGenericBlocksAndTemplates = true, tokens = null } = {}
) {
  const navItems = buildNavItemsFromAnalysis(analysis);
  const navGroups = buildNavGroupsFromAnalysis(analysis, navItems);
  const routeRows = buildRouteRowsFromAnalysis(manifest, analysis);

  // 从 core/components-kit/ 同步完整 68 个 Astryx 对标核心组件源码（100% 绑定 Foundations 语义令牌，并按 defaultLocale 本地化默认文案）
  const kitFiles = {};
  if (fs.existsSync(COMPONENTS_KIT_DIR)) {
    for (const file of fs.readdirSync(COMPONENTS_KIT_DIR).filter((f) => f.endsWith('.tsx') || f.endsWith('.ts'))) {
      const raw = fs.readFileSync(path.join(COMPONENTS_KIT_DIR, file), 'utf8');
      kitFiles[`components/${file}`] = localizeComponentKitSource(raw, manifest.defaultLocale);
    }
  }

  const hasMeasuredFooter = Boolean(
    analysis &&
    analysis.footer &&
    ((analysis.footer.groups && analysis.footer.groups.length > 0) ||
      (analysis.footer.flatLinks && analysis.footer.flatLinks.length > 0) ||
      (analysis.footer.legalLinks && analysis.footer.legalLinks.length > 0))
  );

  // 仅保留 Blocks 与 Templates Stories，Components Stories 全部由 68 项生成器产出
  const allExtraStories = generateAllStories(catalogAudit, manifest);
  const blockAndTemplateStories = {};
  const hasSidebar = (manifest.layout && manifest.layout.archetype) !== 'top-only';
  for (const [k, v] of Object.entries(allExtraStories)) {
    if (k.startsWith('stories/components/')) continue;
    if (!includeGenericBlocksAndTemplates) {
      if (k === 'stories/blocks/AppShell.stories.tsx' || (hasSidebar && k === 'stories/blocks/SideNav.stories.tsx')) {
        blockAndTemplateStories[k] = v;
      }
      continue;
    }
    blockAndTemplateStories[k] = v;
  }
  if (hasMeasuredFooter && !hasSidebar) {
    blockAndTemplateStories['stories/blocks/Footer.stories.tsx'] = `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductFooter } from "../../blocks/app-shell";
const meta: Meta = { title: "Blocks/Footer", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = {
  render: () => <ProductFooter />,
};
`;
  }

  const files = {
    ...kitFiles,
    'components/brand-logo.tsx': generateBrandLogoTsx(manifest, analysis),
    'components/product-icons.tsx': generateProductIconsTsx(manifest, analysis, packDir),
    'blocks/app-shell.tsx': generateAppShellTsx(manifest, navItems, navGroups, analysis, packDir, tokens),
    ...(includeGenericBlocksAndTemplates ? { 'blocks/core-blocks.tsx': generateCoreBlocksTsx(manifest) } : {}),
    ...(includeGenericBlocksAndTemplates ? generateTemplatesFiles(manifest, routeRows) : {}),
    ...generateFoundationsStories(manifest, analysis),
    ...generateAllComponentStories(catalogAudit, manifest),
    ...blockAndTemplateStories,
  };

  const created = [];
  for (const [relPath, content] of Object.entries(files)) {
    if (writeIfMissing(path.join(packDir, relPath), content, force)) {
      created.push(relPath);
    }
  }

  return {
    created,
    navCount: navItems.length,
    routeCount: routeRows.length,
    includeGenericBlocksAndTemplates,
  };
}

module.exports = {
  scaffoldProductLayers,
  isWideWordmarkLogo,
  generateBrandLogoTsx,
  generateProductIconsTsx,
  generateAppShellTsx,
  resolveTokenFontSizes,
  resolveTypographyClass,
  resolveIconSizeClass,
};
