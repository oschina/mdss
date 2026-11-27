import * as React from "react";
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
        size === "sm" ? "h-control px-3" : "h-button px-4",
        variant === "primary" && "bg-primary text-primary-foreground hover:bg-primary-hover hover:opacity-95 font-emphasis shadow-low",
        variant === "secondary" && "border border-border bg-background text-foreground hover:bg-surface-panel hover:border-primary/60 hover:text-primary font-emphasis",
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

export interface ProductIconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: "secondary" | "ghost";
}

export const ProductIconButton = React.forwardRef<HTMLButtonElement, ProductIconButtonProps>(
  ({ className, label, variant = "ghost", type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-control w-7 shrink-0 items-center justify-center rounded-control text-muted-foreground transition-all duration-fast ease-smooth active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45",
        variant === "secondary" ? "border border-border bg-background hover:bg-surface-panel hover:text-foreground" : "hover:bg-surface-panel hover:text-foreground",
        className
      )}
      {...props}
    />
  )
);
ProductIconButton.displayName = "ProductIconButton";

export function ProductButtonGroup({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("inline-flex items-center overflow-hidden rounded-control border border-border bg-background divide-x divide-border", className)}>
      {children}
    </div>
  );
}

export function ProductToggleButton({
  pressed,
  onPressedChange,
  disabled = false,
  children,
}: {
  pressed: boolean;
  onPressedChange: (next: boolean) => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={() => onPressedChange(!pressed)}
      className={cn(
        "inline-flex h-control items-center gap-1.5 rounded-control border px-2.5 text-label transition-all duration-fast ease-smooth active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45",
        pressed ? "border-foreground bg-surface-panel text-foreground font-emphasis" : "border-border bg-background text-muted-foreground hover:bg-surface-panel hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}

export function ProductToggleButtonGroup({
  options,
  value,
  onChange,
}: {
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div role="group" className="inline-flex overflow-hidden rounded-control border border-border bg-background divide-x divide-border">
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.id)}
            className={cn(
              "h-control px-2.5 text-label transition-colors duration-fast ease-smooth",
              active ? "bg-surface-panel text-foreground font-emphasis" : "text-muted-foreground hover:bg-surface-panel/60 hover:text-foreground"
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
