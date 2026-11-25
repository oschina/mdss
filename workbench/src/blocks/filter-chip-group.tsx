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
        "flex flex-wrap items-center gap-2 py-1 select-none",
        className
      )}
    >
      {items.map((item) => {
        const isSelected = item.id === selectedId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            className={cn(
              "inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-xs font-medium border transition-colors shrink-0 whitespace-nowrap",
              isSelected
                ? "bg-primary/10 text-primary border-primary shadow-sm"
                : "bg-muted/70 text-muted-foreground border-border hover:bg-muted hover:text-foreground"
            )}
          >
            <span>{item.label}</span>
            {typeof item.count === "number" && (
              <span
                className={cn(
                  "text-xs px-1.5 rounded-full font-mono leading-4",
                  isSelected
                    ? "bg-primary/15 text-primary"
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
