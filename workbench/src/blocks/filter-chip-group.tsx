import { cn } from "@/lib/utils";

export interface FilterChipItem {
  id: string;
  label: string;
  count?: number;
}

export interface FilterChipGroupProps {
  items: FilterChipItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  className?: string;
}

export function FilterChipGroup({
  items,
  selectedId,
  onSelect,
  className,
}: FilterChipGroupProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-1.5 overflow-x-auto py-1 scrollbar-none select-none",
        className
      )}
    >
      {items.map((item) => {
        const isSelected = item.id === selectedId;
        return (
          <button
            key={item.id}
            onClick={() => onSelect(item.id)}
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors shrink-0 whitespace-nowrap",
              isSelected
                ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-xs"
                : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <span>{item.label}</span>
            {typeof item.count === "number" && (
              <span
                className={cn(
                  "text-[10px] px-1.5 py-0.2 rounded-full font-mono",
                  isSelected
                    ? "bg-slate-800 text-slate-200 dark:bg-slate-200 dark:text-slate-800"
                    : "bg-background/80 text-muted-foreground"
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
