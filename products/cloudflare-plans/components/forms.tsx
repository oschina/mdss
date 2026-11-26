import * as React from "react";
import { Search, Check, Upload, X } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";

export const ProductTextInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "h-control w-full rounded-control border border-border bg-background px-2.5 text-label text-foreground placeholder:text-muted-foreground transition-[border-color,box-shadow,background-color] duration-fast ease-smooth hover:border-foreground/30 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-ring/20 aria-[invalid=true]:border-destructive disabled:cursor-not-allowed disabled:bg-surface-panel disabled:opacity-55",
        className
      )}
      {...props}
    />
  )
);
ProductTextInput.displayName = "ProductTextInput";

export const ProductTextArea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        "min-h-[76px] w-full rounded-card border border-border bg-background px-2.5 py-2 text-label text-foreground placeholder:text-muted-foreground transition-[border-color,box-shadow] duration-fast ease-smooth hover:border-foreground/30 focus:border-foreground focus:outline-none focus:ring-2 focus:ring-ring/20 aria-[invalid=true]:border-destructive disabled:cursor-not-allowed disabled:bg-surface-panel disabled:opacity-55",
        className
      )}
      {...props}
    />
  )
);
ProductTextArea.displayName = "ProductTextArea";

export function ProductNumberInput({
  value,
  onChange,
  min = 0,
  max = 999999,
  step = 1,
  disabled = false,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
}) {
  return (
    <div className="inline-flex h-control items-center overflow-hidden rounded-control border border-border bg-background">
      <button
        type="button"
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
        className="h-full px-2 text-label text-muted-foreground hover:bg-surface-panel hover:text-foreground disabled:opacity-40"
      >
        -
      </button>
      <input
        type="number"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-16 bg-transparent text-center font-mono text-label tabular-nums text-foreground focus:outline-none"
      />
      <button
        type="button"
        disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
        className="h-full px-2 text-label text-muted-foreground hover:bg-surface-panel hover:text-foreground disabled:opacity-40"
      >
        +
      </button>
    </div>
  );
}

export function ProductInputGroup({
  prefix,
  suffix,
  children,
}: {
  prefix?: string;
  suffix?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-control items-center overflow-hidden rounded-control border border-border bg-background focus-within:border-foreground focus-within:ring-2 focus-within:ring-ring/20">
      {prefix && <span className="flex h-full items-center border-r border-border bg-sidebar-bg px-2 text-caption text-muted-foreground">{prefix}</span>}
      <div className="min-w-0 flex-1">{children}</div>
      {suffix && <span className="flex h-full items-center border-l border-border bg-sidebar-bg px-2 text-caption text-muted-foreground">{suffix}</span>}
    </div>
  );
}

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

export function ProductMultiSelector({
  options,
  values,
  onChange,
}: {
  options: { value: string; label: string }[];
  values: string[];
  onChange: (next: string[]) => void;
}) {
  const toggle = (v: string) =>
    onChange(values.includes(v) ? values.filter((x) => x !== v) : [...values, v]);
  return (
    <div className="space-y-2">
      <div className="flex min-h-control flex-wrap items-center gap-1 rounded-control border border-border bg-background p-1.5">
        {values.length === 0 && <span className="px-1 text-caption text-muted-foreground">Select options...</span>}
        {values.map((v) => {
          const lbl = options.find((o) => o.value === v)?.label || v;
          return (
            <span key={v} className="inline-flex items-center gap-1 rounded-chip bg-surface-panel px-1.5 py-0.5 text-caption text-foreground">
              {lbl}
              <button type="button" onClick={() => toggle(v)} aria-label={`Remove ${lbl}`} className="text-muted-foreground hover:text-foreground">
                <X className="h-3 w-3" />
              </button>
            </span>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const active = values.includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => toggle(o.value)}
              className={cn(
                "rounded-chip border px-2 py-0.5 text-caption transition-colors duration-fast",
                active ? "border-foreground bg-surface-panel text-foreground font-emphasis" : "border-border text-muted-foreground hover:text-foreground"
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ProductCombobox({
  options,
  value,
  onChange,
  placeholder = "Filter...",
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
}) {
  const [query, setQuery] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const filtered = options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div className="relative">
      <ProductTextInput
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        value={open ? query : options.find((o) => o.value === value)?.label || query}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
      />
      {open && (
        <div className="absolute z-40 mt-1 max-h-44 w-full overflow-y-auto rounded-popover border border-border bg-popover p-1 shadow-med">
          {filtered.length === 0 ? (
            <div className="px-2 py-1.5 text-caption text-muted-foreground">No matches</div>
          ) : (
            filtered.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => {
                  onChange(o.value);
                  setQuery("");
                  setOpen(false);
                }}
                className={cn(
                  "flex h-control w-full items-center justify-between rounded-chip px-2 text-left text-label hover:bg-surface-panel",
                  o.value === value && "bg-surface-panel font-emphasis"
                )}
              >
                <span>{o.label}</span>
                {o.value === value && <Check className="h-3.5 w-3.5" />}
              </button>
            ))
          )}
        </div>
      )}
    </div>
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
      className="inline-flex items-center gap-2 rounded-chip text-label text-foreground transition-opacity duration-fast ease-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45"
    >
      <span
        className={cn(
          "flex h-4 w-4 items-center justify-center rounded-chip border transition-all duration-fast ease-smooth",
          checked ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-foreground/40"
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
      className="inline-flex items-center gap-2 rounded-full text-label text-foreground transition-opacity duration-fast ease-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45"
    >
      <span
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-border transition-colors duration-panel ease-smooth",
          checked ? "border-primary bg-primary" : "bg-surface-panel hover:border-foreground/30"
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
              "flex w-full items-start gap-2.5 rounded-card border p-2.5 text-left transition-colors duration-fast",
              active ? "border-foreground bg-surface-panel/50" : "border-border bg-background hover:bg-sidebar-bg"
            )}
          >
            <span className={cn("mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border", active ? "border-primary" : "border-border")}>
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

export function ProductSlider({
  value,
  onChange,
  min = 0,
  max = 100,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  label?: string;
}) {
  return (
    <div className="space-y-1.5">
      {label && (
        <div className="flex items-center justify-between text-caption">
          <span className="text-muted-foreground">{label}</span>
          <span className="font-mono tabular-nums text-foreground">{value}</span>
        </div>
      )}
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-primary cursor-pointer"
      />
    </div>
  );
}

export function ProductFileInput({
  accept,
  onSelectFile,
}: {
  accept?: string;
  onSelectFile?: (fileName: string) => void;
}) {
  const [name, setName] = React.useState<string | null>(null);
  return (
    <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-card border border-dashed border-border bg-sidebar-bg px-4 py-5 text-center transition-colors duration-fast hover:border-foreground/40 hover:bg-surface-panel/60">
      <Upload className="h-4 w-4 text-muted-foreground" />
      <span className="text-label font-emphasis text-foreground">{name || "Click or drag file to upload"}</span>
      <span className="text-caption text-muted-foreground">Supports PDF / CSV / XLSX up to 20MB</span>
      <input
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]?.name || null;
          setName(f);
          if (f && onSelectFile) onSelectFile(f);
        }}
      />
    </label>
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
        "flex h-control w-full items-center gap-2 rounded-control border border-border bg-background px-2 text-label text-muted-foreground transition-colors duration-fast ease-smooth hover:bg-sidebar-active hover:text-foreground",
        className
      )}
    >
      <Search className="h-3.5 w-3.5 shrink-0" />
      <span className="flex-1 truncate text-left">{placeholder}</span>
      <kbd className="rounded-chip bg-surface-panel px-1 font-mono text-micro text-muted-foreground">⌘K</kbd>
    </button>
  );
}
