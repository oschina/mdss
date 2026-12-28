import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Search, Check, ChevronDown, Upload, X } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import {
  ACTION_FOCUS_RING,
  CONTROL_FOCUS_RING,
  CONTROL_FOCUS_WITHIN_RING,
  CONTROL_OPEN_RING,
  OVERLAY_SURFACE_CLASS,
} from "./focus-ring";

export const ProductTextInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "h-control w-full rounded-control border border-border bg-background px-2.5 text-label text-foreground placeholder:text-muted-foreground transition-[border-color,box-shadow,background-color] duration-fast ease-smooth hover:border-foreground/30 aria-[invalid=true]:border-destructive aria-[invalid=true]:focus:[border-color:hsl(var(--destructive))] aria-[invalid=true]:focus:[box-shadow:0_0_0_2px_hsl(var(--destructive)/0.16)] disabled:cursor-not-allowed disabled:bg-surface-panel disabled:opacity-55",
        CONTROL_FOCUS_RING,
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
        "min-h-[76px] w-full rounded-card border border-border bg-background px-2.5 py-2 text-label text-foreground placeholder:text-muted-foreground transition-[border-color,box-shadow] duration-fast ease-smooth hover:border-foreground/30 aria-[invalid=true]:border-destructive aria-[invalid=true]:focus:[border-color:hsl(var(--destructive))] aria-[invalid=true]:focus:[box-shadow:0_0_0_2px_hsl(var(--destructive)/0.16)] disabled:cursor-not-allowed disabled:bg-surface-panel disabled:opacity-55",
        CONTROL_FOCUS_RING,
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
  "data-force-focus": dataForceFocus,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  "data-force-focus"?: boolean | "true" | "false";
}) {
  return (
    <div
      data-force-focus={dataForceFocus}
      className={cn(
        "inline-flex h-control items-center overflow-hidden rounded-control border border-border bg-background transition-[border-color,box-shadow] duration-fast ease-smooth",
        CONTROL_FOCUS_WITHIN_RING
      )}
    >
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
  "data-force-focus": dataForceFocus,
}: {
  prefix?: string;
  suffix?: string;
  children: React.ReactNode;
  "data-force-focus"?: boolean | "true" | "false";
}) {
  return (
    <div
      data-force-focus={dataForceFocus}
      className={cn(
        "flex h-control items-center overflow-hidden rounded-control border border-border bg-background transition-[border-color,box-shadow] duration-fast ease-smooth",
        CONTROL_FOCUS_WITHIN_RING
      )}
    >
      {prefix && <span className="flex h-full items-center border-r border-border bg-sidebar-bg px-2 text-caption text-muted-foreground">{prefix}</span>}
      <div className="min-w-0 flex-1">{children}</div>
      {suffix && <span className="flex h-full items-center border-l border-border bg-sidebar-bg px-2 text-caption text-muted-foreground">{suffix}</span>}
    </div>
  );
}

export interface ProductSelectProps {
  options: { value: string; label: string; disabled?: boolean }[];
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  defaultOpen?: boolean;
  id?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "data-force-focus"?: boolean | "true" | "false";
}

export function ProductSelect({
  options,
  value,
  onChange,
  disabled = false,
  className,
  placeholder = "请选择...",
  defaultOpen,
  id,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
  "data-force-focus": dataForceFocus,
}: ProductSelectProps) {
  return (
    <SelectPrimitive.Root
      value={value || undefined}
      onValueChange={onChange}
      disabled={disabled}
      defaultOpen={defaultOpen}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        data-force-focus={dataForceFocus}
        className={cn(
          "group inline-flex h-control w-full items-center justify-between gap-2 rounded-control border border-border bg-background px-2.5 text-label text-foreground transition-[border-color,box-shadow,background-color] duration-fast ease-smooth hover:border-foreground/30 aria-[invalid=true]:border-destructive disabled:cursor-not-allowed disabled:bg-surface-panel disabled:opacity-55 data-[placeholder]:text-muted-foreground",
          CONTROL_FOCUS_RING,
          CONTROL_OPEN_RING,
          className
        )}
      >
        <SelectPrimitive.Value placeholder={placeholder} />
        <SelectPrimitive.Icon asChild>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-fast ease-smooth group-data-[state=open]:rotate-180" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={4}
          className={cn(
            OVERLAY_SURFACE_CLASS,
            "min-w-[var(--radix-select-trigger-width)] max-h-60"
          )}
        >
          <SelectPrimitive.Viewport className="p-0.5">
            {options.map((o) => (
              <SelectPrimitive.Item
                key={o.value}
                value={o.value}
                disabled={o.disabled}
                className="relative flex h-control w-full cursor-pointer select-none items-center justify-between gap-2 rounded-popover px-2.5 text-label text-foreground outline-none transition-colors duration-fast data-[highlighted]:bg-surface-hover data-[highlighted]:text-foreground data-[state=checked]:font-emphasis data-[disabled]:pointer-events-none data-[disabled]:opacity-45"
              >
                <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="inline-flex items-center text-foreground">
                  <Check className="h-3.5 w-3.5 shrink-0" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}

export function ProductMultiSelector({
  options,
  values,
  onChange,
  "data-force-focus": dataForceFocus,
}: {
  options: { value: string; label: string }[];
  values: string[];
  onChange: (next: string[]) => void;
  "data-force-focus"?: boolean | "true" | "false";
}) {
  const toggle = (v: string) =>
    onChange(values.includes(v) ? values.filter((x) => x !== v) : [...values, v]);
  return (
    <div className="space-y-2">
      <div
        data-force-focus={dataForceFocus}
        className={cn(
          "flex min-h-control flex-wrap items-center gap-1 rounded-control border border-border bg-background p-1.5 transition-[border-color,box-shadow] duration-fast ease-smooth",
          CONTROL_FOCUS_WITHIN_RING
        )}
      >
        {values.length === 0 && <span className="px-1 text-caption text-muted-foreground">请选择一项或多项...</span>}
        {values.map((v) => {
          const lbl = options.find((o) => o.value === v)?.label || v;
          return (
            <span key={v} className="inline-flex items-center gap-1 rounded-chip bg-surface-panel px-1.5 py-0.5 text-caption text-foreground">
              {lbl}
              <button
                type="button"
                onClick={() => toggle(v)}
                aria-label={`移除 ${lbl}`}
                className={cn("rounded-chip text-muted-foreground hover:text-foreground", ACTION_FOCUS_RING)}
              >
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
                ACTION_FOCUS_RING,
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
  placeholder = "输入关键词筛选...",
  defaultOpen = false,
  disabled = false,
  "data-force-focus": dataForceFocus,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  defaultOpen?: boolean;
  disabled?: boolean;
  "data-force-focus"?: boolean | "true" | "false";
}) {
  const [query, setQuery] = React.useState("");
  const [open, setOpen] = React.useState(defaultOpen);
  const filtered = options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div className="relative">
      <ProductTextInput
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        disabled={disabled}
        data-force-focus={dataForceFocus}
        value={open ? query : options.find((o) => o.value === value)?.label || query}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
      />
      {open && !disabled && (
        <div className={cn(OVERLAY_SURFACE_CLASS, "absolute mt-1 max-h-44 w-full overflow-y-auto")}>
          {filtered.length === 0 ? (
            <div className="px-2 py-1.5 text-caption text-muted-foreground">无匹配项</div>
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
                  "flex h-control w-full items-center justify-between rounded-popover px-2 text-left text-label transition-colors duration-fast hover:bg-surface-hover",
                  o.value === value && "bg-surface-hover font-emphasis"
                )}
              >
                <span>{o.label}</span>
                {o.value === value && <Check className="h-3.5 w-3.5 shrink-0" />}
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
      className={cn(
        "inline-flex items-center gap-2 rounded-chip text-label text-foreground transition-opacity duration-fast ease-smooth disabled:cursor-not-allowed disabled:opacity-45",
        ACTION_FOCUS_RING
      )}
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
      className={cn(
        "inline-flex items-center gap-2 rounded-full text-label text-foreground transition-opacity duration-fast ease-smooth disabled:cursor-not-allowed disabled:opacity-45",
        ACTION_FOCUS_RING
      )}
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
              ACTION_FOCUS_RING,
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
      <span className="text-label font-emphasis text-foreground">{name || "点击或拖拽文件到此处上传"}</span>
      <span className="text-caption text-muted-foreground">支持 PDF / CSV / XLSX，单文件不超过 20MB</span>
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
        CONTROL_FOCUS_RING,
        className
      )}
    >
      <Search className="h-3.5 w-3.5 shrink-0" />
      <span className="flex-1 truncate text-left">{placeholder}</span>
      <kbd className="rounded-chip bg-surface-panel px-1 font-mono text-micro text-muted-foreground">⌘K</kbd>
    </button>
  );
}
