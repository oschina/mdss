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
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-control text-label leading-none transition-all duration-fast ease-smooth active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45",
        size === "sm" ? "h-control px-2" : "h-button px-2.5",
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
        className="flex w-full items-center gap-1 rounded-control px-2 py-1 text-caption font-emphasis text-muted-foreground transition-colors duration-fast ease-smooth hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45"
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
      "h-control w-full rounded-control border border-border bg-background px-2.5 text-label text-foreground placeholder:text-muted-foreground transition-[border-color,box-shadow,background-color] duration-fast ease-smooth hover:border-foreground/30 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-ring/20 aria-[invalid=true]:border-destructive aria-[invalid=true]:focus:ring-destructive/20 disabled:cursor-not-allowed disabled:bg-surface-panel disabled:opacity-55",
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
      "min-h-[76px] w-full rounded-control border border-border bg-background px-2.5 py-2 text-label text-foreground placeholder:text-muted-foreground transition-[border-color,box-shadow] duration-fast ease-smooth hover:border-foreground/30 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-ring/20 aria-[invalid=true]:border-destructive disabled:cursor-not-allowed disabled:bg-surface-panel disabled:opacity-55",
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
        "h-control w-full rounded-control border border-border bg-background px-2 text-label text-foreground transition-[border-color,box-shadow] duration-fast ease-smooth hover:border-foreground/30 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-ring/20 disabled:cursor-not-allowed disabled:bg-surface-panel disabled:opacity-55",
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
      className="inline-flex items-center gap-2 text-label text-foreground transition-opacity duration-fast ease-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-chip disabled:cursor-not-allowed disabled:opacity-45"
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
      className="inline-flex items-center gap-2 text-label text-foreground transition-opacity duration-fast ease-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full disabled:cursor-not-allowed disabled:opacity-45"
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
              "flex w-full items-start gap-2.5 rounded-control border p-2.5 text-left transition-colors",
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
    <div className={cn("rounded-card border border-border bg-card p-4 text-card-foreground", className)}>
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
    <div className="overflow-hidden rounded-control border border-border bg-background">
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
    <dl className="divide-y divide-border rounded-control border border-border bg-background text-label">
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
    <div className="overflow-hidden rounded-control border border-border bg-surface-code text-surface-code-foreground">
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
    <div role="alert" className={cn("flex items-start gap-2.5 rounded-control border px-3 py-2.5 text-label", map.cls)}>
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
  if (!open) return null;
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/20 p-4">
      <div className="w-full max-w-md rounded-card border border-border bg-background shadow-high">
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
    <div className="flex flex-col items-center justify-center rounded-control border border-border bg-background px-6 py-12 text-center">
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
// 2. BLOCKS 层（含精准 inset-framed AppShell + 9 个核心业务区块）
// ============================================================
function generateAppShellTsx(manifest, navItems, navGroups) {
  const layout = manifest.layout || {
    archetype: 'top-and-side',
    density: 'comfortable',
    sidebarWidth: '224px',
    hasCommandSearch: false,
    shellSurface: 'flush',
    mainMargin: '0px',
    mainRadius: '0px',
    sidebarDivider: true,
  };
  const isSidebarOnly = layout.archetype === 'sidebar-only-compact';
  const isInsetFramed = layout.shellSurface === 'inset-framed';
  const showCmd = Boolean(layout.hasCommandSearch);
  const safeName = escapeTs(manifest.name || manifest.id);
  const initial = escapeTs((manifest.name || manifest.id || 'P').slice(0, 1).toUpperCase());
  const navJson = JSON.stringify(navItems, null, 2);
  const groupsJson = JSON.stringify(navGroups, null, 2);

  return `import * as React from "react";
import {
  PanelLeft,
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
import { ProductCollapsible } from "../components/actions-nav";
import { ProductCommandTrigger } from "../components/forms";
import { ProductKbd } from "../components/data-display";

export interface ShellNavItem {
  id: string;
  label: string;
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
  onSelectNav?: (id: string) => void;
}) {
  const renderItem = (item: ShellNavItem) => {
    const active = item.id === activeNavId;
    return (
      <button
        key={item.id}
        type="button"
        title={collapsed ? item.label : undefined}
        onClick={() => onSelectNav && onSelectNav(item.id)}
        className={cn(
          "flex h-control w-full items-center gap-2 rounded-control px-2 text-label transition-colors duration-fast ease-smooth",
          active
            ? "bg-sidebar-active text-foreground font-emphasis"
            : "text-muted-foreground hover:bg-sidebar-active hover:text-foreground",
          collapsed && "justify-center px-0"
        )}
      >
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
  activeNavId?: string;
  onSelectNav?: (id: string) => void;
  children: React.ReactNode;
}

/**
 * 壳层范式: ${layout.archetype} | 画布贴合: ${layout.shellSurface || 'flush'} (margin: ${layout.mainMargin || '0px'}, radius: ${layout.mainRadius || '0px'})
 */
export function ProductAppShell({
  workspaceName = "${safeName}",
  navItems,
  navGroups = DEFAULT_NAV_GROUPS,
  activeNavId,
  onSelectNav,
  children,
}: ProductAppShellProps) {
  const [collapsed, setCollapsed] = React.useState(false);
  const resolvedGroups = navItems ? [{ collapsible: false, items: navItems }] : navGroups;
  const firstId = resolvedGroups[0]?.items[0]?.id || "";
  const currentId = activeNavId || firstId;

  return (
    <div
      className={cn(
        "flex h-screen min-h-[640px] w-full flex-col overflow-hidden text-foreground font-sans text-label",
        ${isInsetFramed ? '"bg-sidebar-bg"' : '"bg-background"'}
      )}
    >
      ${
        isSidebarOnly
          ? ''
          : `<header className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-background px-4">
        <div className="flex items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded bg-primary font-mono text-micro text-primary-foreground">
            ${initial}
          </span>
          <span className="text-body font-medium text-foreground">{workspaceName}</span>
        </div>
        <div className="w-56">
          <ProductCommandTrigger />
        </div>
      </header>`
      }
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside
          style={{ width: collapsed ? "52px" : "var(--sidebar-width, ${layout.sidebarWidth || '224px'})" }}
          className={cn(
            "flex h-full shrink-0 flex-col bg-sidebar-bg transition-[width] duration-panel",
            ${isInsetFramed ? '"py-2 px-1"' : '"border-r border-border"'}
          )}
        >
          <div className="flex h-control shrink-0 items-center justify-between gap-1 px-1.5">
            {!collapsed && (
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-2 rounded-control px-1.5 py-1 text-left transition-colors hover:bg-sidebar-active"
              >
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-chip bg-primary font-mono text-micro text-primary-foreground">
                  ${initial}
                </span>
                <span className="truncate text-label font-emphasis text-foreground">
                  {workspaceName}
                </span>
                <ChevronsUpDown className="ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label="切换侧边栏"
              className="flex h-control w-7 shrink-0 items-center justify-center rounded-control text-muted-foreground hover:bg-sidebar-active hover:text-foreground"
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
            onSelectNav={onSelectNav}
          />
        </aside>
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

function generateCoreBlocksTsx() {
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
            <button type="button" aria-label="更多" className="flex h-full items-center border-l border-border px-1.5 text-muted-foreground hover:bg-surface-panel">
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
          <Search className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-muted-foreground" />
          <ProductTextInput value={query} onChange={(e) => onQueryChange(e.target.value)} placeholder="搜索记录..." className="pl-7" />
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
  active: { label: "生效中", tone: "success" },
  review: { label: "审批中", tone: "info" },
  pending: { label: "待处理", tone: "warning" },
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
          title="未找到匹配的业务记录"
          description="请尝试调整状态筛选或清空检索词后重试。"
          actionLabel={onReset ? "重置筛选" : undefined}
          onAction={onReset}
        />
      </div>
    );
  }
  return (
    <table className="w-full table-fixed border-collapse text-label">
      <thead>
        <tr className="h-control border-b border-border bg-sidebar-bg text-caption text-muted-foreground">
          <th className="w-[100px] px-3.5 text-left font-normal">编号</th>
          <th className="px-2 text-left font-normal">名称与路由</th>
          <th className="w-[96px] px-2 text-left font-normal">状态</th>
          <th className="w-[120px] px-2 text-right font-normal">金额</th>
          <th className="w-[124px] px-2 text-left font-normal">负责人</th>
          <th className="w-[104px] px-3.5 text-right font-normal">更新日期</th>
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
        <div key={ev.id} className="flex items-start gap-2.5 rounded-control border border-border bg-background p-3 text-label">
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
  placeholder = "向 AI Agent 提问或下达工作流指令...",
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
        <span className="text-caption text-muted-foreground">点击输入框体验真实 Focus 阴影抬升动效</span>
        <ProductButton variant="primary" size="sm" disabled={disabled || text.trim().length === 0} onClick={() => setText("")}>
          <Send className="h-3 w-3" />
          <span>发送</span>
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
      <ProductField label="工作区名称" hint="将显示在左侧侧边栏顶部与邮件通知抬头中">
        <ProductTextInput value={workspaceName} onChange={(e) => onWorkspaceNameChange(e.target.value)} />
      </ProductField>
      <div className="flex items-center justify-between border-t border-border pt-3">
        <div>
          <div className="text-label font-emphasis text-foreground">启用自动对账与提醒</div>
          <div className="text-caption text-muted-foreground">到期前 7 天自动推送通知给客户经理</div>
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
          {loading ? "切换为空态" : "切换为骨架屏"}
        </ProductButton>
      </div>
      {loading ? (
        <div className="space-y-2 rounded-control border border-border p-4">
          <ProductSkeleton className="h-4 w-40" />
          <ProductSkeleton className="h-4 w-full" />
          <ProductSkeleton className="h-4 w-3/4" />
        </div>
      ) : (
        <ProductEmptyState
          title="当前视图暂无数据"
          description="符合 B 端规范：空状态仅提供次级操作按钮，不放置 Primary 主按钮。"
          actionLabel="刷新视图"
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
        title="${safeName} · Dashboard 总览"
        countLabel={String(ROWS.length)}
        actions={
          <div className="flex items-center gap-1.5">
            <ProductButton variant="ghost" size="sm" onClick={() => setLoading((v) => !v)}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{loading ? "恢复" : "骨架屏"}</span>
            </ProductButton>
            <ProductButton variant="primary">
              <Plus className="h-3.5 w-3.5" />
              <span>新建条目</span>
            </ProductButton>
          </div>
        }
      />
      <ProductMetricStrip
        loading={loading}
        items={[
          { label: "核心业务总额", value: "$216,400.00", delta: "+12.4%", hint: "近 30 天滚动" },
          { label: "活跃记录数", value: String(ROWS.length), delta: "+3", hint: "整站扫描基线" },
          { label: "待审批事项", value: "2", delta: "今日到期", hint: "Agent 已预检" },
          { label: "自动完成率", value: "94.2%", delta: "+1.8%", hint: "AI 协同效率" },
        ]}
      />
      <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-3">
        <div className="overflow-hidden rounded-control border border-border lg:col-span-2">
          <ProductDataTableBlock rows={ROWS.slice(0, 5)} loading={loading} />
        </div>
        <div className="space-y-2.5">
          <div className="text-label font-emphasis text-foreground">AI Agent 最新跟进</div>
          <ProductActivityTimeline
            events={[
              { id: "1", actor: "Billing Agent", time: "10 分钟前", summary: "已完成本月 3 笔核心客户自动对账并归档回单。" },
              { id: "2", actor: "Renewal Agent", time: "2 小时前", summary: "已起草下月到期合同续约报价单，等待客户经理确认。" },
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
        title="${safeName} · 核心台账列表"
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
        title="REC-1021 · 详情审阅"
        actions={
          <ProductButton variant="primary">
            <Check className="h-3.5 w-3.5" />
            <span>确认归档</span>
          </ProductButton>
        }
      />
      <div className="border-b border-border px-4 py-2">
        <ProductBreadcrumbs items={[{ label: "${safeName}" }, { label: "台账列表" }, { label: "REC-1021" }]} />
      </div>
      <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-4 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <div className="text-body font-emphasis text-foreground">处理记录与时间线</div>
          <ProductActivityTimeline
            events={[
              { id: "e1", actor: "Legal Agent", time: "2026-11-24 14:20", summary: "已完成标准条款核对，未发现异常风险项。" },
              { id: "e2", actor: "Elena Vance", time: "2026-11-23 09:15", summary: "更新年度订阅金额为 $128,400.00 并提交终审。" },
            ]}
          />
        </div>
        <ProductDetailMetadataPanel
          title="基础属性"
          items={[
            { key: "记录编号", value: "REC-1021" },
            { key: "当前状态", value: <ProductBadge tone="success" withDot>生效中</ProductBadge> },
            { key: "年度金额", value: "$128,400.00" },
            { key: "负责人", value: "Elena Vance" },
            { key: "到期日期", value: "2027-03-15" },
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
      <ProductPageToolbar title="${safeName} · AI 协同工作台" showQuickChat={false} />
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-between gap-4 overflow-y-auto p-6">
        <ProductActivityTimeline
          events={[
            { id: "m1", actor: "${safeName} Agent", time: "刚刚", summary: "已汇总本周 5 份重点合同与 3 笔待对账账单，可直接让我生成续约提醒或导出对账表。" },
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
        title="Workspace Settings · 常规设置"
        actions={
          <ProductButton variant="primary">
            <Save className="h-3.5 w-3.5" />
            <span>保存更改</span>
          </ProductButton>
        }
      />
      <div className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto p-6">
        <ProductSettingsFormSection
          title="基础信息与自动化"
          description="修改后立即对当前工作区全部成员生效。"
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
function generateAllStories(catalogAudit) {
  const compAudit = getAuditMap(catalogAudit, 'components');
  const blockAudit = getAuditMap(catalogAudit, 'blocks');
  const tplAudit = getAuditMap(catalogAudit, 'templates');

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
import { ProductAppShell } from "../../blocks/app-shell";
import { ProductPageToolbar } from "../../blocks/core-blocks";
const meta: Meta = { title: "Blocks/AppShell", parameters: { layout: "fullscreen" } };
export default meta;
export const Default: StoryObj = {
  render: () => (
    <ProductAppShell>
      <ProductPageToolbar title="AppShell 壳层预览 (${escapeTs((blockAudit['app-shell'] && blockAudit['app-shell'].status) || 'extracted')})" />
      <div className="p-6 text-label text-muted-foreground">主画布内容区（精准还原原站壳层几何与留白）。</div>
    </ProductAppShell>
  ),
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
    <ProductPageToolbar title="Contracts" countLabel="5" actions={<ProductButton variant="primary"><Plus className="h-3.5 w-3.5" />新建合同</ProductButton>} />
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
    <ProductMetricStrip items={[{ label: "生效中 ARR", value: "$193,200.00", delta: "+14.2%" }, { label: "待续约", value: "$64,800.00", delta: "1 份" }, { label: "审批中", value: "$96,000.00" }, { label: "NDR", value: "112.5%", delta: "+3.1%" }]} />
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
    return <ProductFilterToolbar filters={[{ id: "all", label: "全部", count: 5 }, { id: "active", label: "生效中", count: 3 }]} activeFilter={f} onFilterChange={setF} query={q} onQueryChange={setQ} sortLabel="金额降序" onToggleSort={() => {}} />;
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
    <ProductDataTableBlock rows={[{ code: "REC-1021", route: "/contracts/CT-1021", title: "Northstar Logistics Inc.", category: "list", status: "active", amount: 128400, owner: "Elena Vance", updatedAt: "2026-11-20" }]} />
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
    <div className="w-[360px]"><ProductDetailMetadataPanel title="合同属性" items={[{ key: "编号", value: "CT-1021" }, { key: "状态", value: <ProductBadge tone="success" withDot>生效中</ProductBadge> }, { key: "ARR", value: "$128,400.00" }]} /></div>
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
    <div className="w-[460px]"><ProductActivityTimeline events={[{ id: "1", actor: "Billing Agent", time: "5 分钟前", summary: "已自动核销电汇回单 INV-8812。" }]} /></div>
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
        <div className="text-caption text-muted-foreground">Interactive（悬停 / 点击聚焦体验实测 Focus 阴影抬升，输入文字激活发送按钮）</div>
        <ProductChatComposerBlock />
      </div>
      <div className="space-y-1.5">
        <div className="text-caption text-muted-foreground">Disabled 禁用态</div>
        <ProductChatComposerBlock disabled placeholder="当前对话已归档，无法继续输入..." />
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
    const [n, setN] = React.useState("Locally inc.");
    const [s, setS] = React.useState(true);
    return <div className="w-[520px]"><ProductSettingsFormSection title="工作区常规设置" description="配置名称与自动化规则" workspaceName={n} onWorkspaceNameChange={setN} autoSync={s} onAutoSyncChange={setS} /></div>;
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

function scaffoldProductLayers(packDir, manifest, analysis = null, { force = false, catalogAudit = null } = {}) {
  const navItems = buildNavItemsFromAnalysis(analysis);
  const navGroups = buildNavGroupsFromAnalysis(analysis, navItems);
  const routeRows = buildRouteRowsFromAnalysis(manifest, analysis);

  // 从 core/components-kit/ 同步完整 68 个 Astryx 对标核心组件源码（100% 绑定 Foundations 语义令牌）
  const kitFiles = {};
  if (fs.existsSync(COMPONENTS_KIT_DIR)) {
    for (const file of fs.readdirSync(COMPONENTS_KIT_DIR).filter((f) => f.endsWith('.tsx') || f.endsWith('.ts'))) {
      kitFiles[`components/${file}`] = fs.readFileSync(path.join(COMPONENTS_KIT_DIR, file), 'utf8');
    }
  }

  // 仅保留 Blocks 与 Templates Stories，Components Stories 全部由 68 项生成器产出
  const blockAndTemplateStories = {};
  for (const [k, v] of Object.entries(generateAllStories(catalogAudit))) {
    if (!k.startsWith('stories/components/')) {
      blockAndTemplateStories[k] = v;
    }
  }

  const files = {
    ...kitFiles,
    'blocks/app-shell.tsx': generateAppShellTsx(manifest, navItems, navGroups),
    'blocks/core-blocks.tsx': generateCoreBlocksTsx(),
    ...generateTemplatesFiles(manifest, routeRows),
    ...generateFoundationsStories(manifest, analysis),
    ...generateAllComponentStories(catalogAudit),
    ...blockAndTemplateStories,
  };

  const created = [];
  for (const [relPath, content] of Object.entries(files)) {
    if (writeIfMissing(path.join(packDir, relPath), content, force)) {
      created.push(relPath);
    }
  }

  return { created, navCount: navItems.length, routeCount: routeRows.length };
}

module.exports = { scaffoldProductLayers };
