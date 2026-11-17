import * as React from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

export interface ComboboxOption {
  value: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  disabled?: boolean;
  keywords?: string[];
}

export interface ComboboxProps {
  options?: ComboboxOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  clearable?: boolean;
  size?: "default" | "sm" | "lg";
  className?: string;
  popoverClassName?: string;
  id?: string;
  name?: string;
}

const Combobox = React.forwardRef<HTMLButtonElement, ComboboxProps>(
  (
    {
      options = [],
      value: controlledValue,
      defaultValue = "",
      onValueChange,
      placeholder = "请选择...",
      searchPlaceholder = "搜索选项...",
      emptyText = "未找到匹配项",
      disabled = false,
      clearable = false,
      size = "default",
      className,
      popoverClassName,
      id,
      name,
    },
    ref
  ) => {
    const [open, setOpen] = React.useState(false);
    const [internalValue, setInternalValue] = React.useState(defaultValue);

    const isControlled = controlledValue !== undefined;
    const selectedValue = isControlled ? controlledValue : internalValue;

    const selectedOption = React.useMemo(
      () => options.find((opt) => opt.value === selectedValue),
      [options, selectedValue]
    );

    const handleSelect = React.useCallback(
      (currentValue: string) => {
        const nextValue = currentValue === selectedValue ? "" : currentValue;
        if (!isControlled) {
          setInternalValue(nextValue);
        }
        onValueChange?.(nextValue);
        setOpen(false);
      },
      [selectedValue, isControlled, onValueChange]
    );

    const handleClear = React.useCallback(
      (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!isControlled) {
          setInternalValue("");
        }
        onValueChange?.("");
      },
      [isControlled, onValueChange]
    );

    const sizeStyles = {
      sm: "h-8 px-2.5 text-xs",
      default: "h-9 px-3 text-sm",
      lg: "h-10 px-3.5 text-sm",
    };

    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            ref={ref}
            id={id}
            name={name}
            type="button"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className={cn(
              "flex w-full items-center justify-between rounded-md border border-input bg-background font-medium shadow-sm transition-colors",
              "hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              "disabled:cursor-not-allowed disabled:opacity-50",
              sizeStyles[size],
              !selectedOption && "text-muted-foreground",
              className
            )}
          >
            <div className="flex items-center gap-2 overflow-hidden truncate">
              {selectedOption?.icon && (
                <span className="shrink-0 flex items-center justify-center">
                  {selectedOption.icon}
                </span>
              )}
              <span className="truncate">
                {selectedOption ? selectedOption.label : placeholder}
              </span>
              {selectedOption?.badge && (
                <span className="shrink-0 inline-flex items-center">
                  {selectedOption.badge}
                </span>
              )}
            </div>

            <div className="ml-2 flex items-center gap-1 shrink-0 text-muted-foreground">
              {clearable && selectedOption && !disabled && (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={handleClear}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      handleClear(e as any);
                    }
                  }}
                  className="rounded-sm p-0.5 hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                  title="清除选择"
                >
                  <X className="h-3.5 w-3.5" />
                </span>
              )}
              <ChevronsUpDown className="h-4 w-4 opacity-50" />
            </div>
          </button>
        </PopoverTrigger>
        <PopoverContent
          className={cn("w-[var(--radix-popover-trigger-width)] min-w-[220px] p-0 shadow-md", popoverClassName)}
          align="start"
        >
          <Command>
            <CommandInput placeholder={searchPlaceholder} className="h-9" />
            <CommandList className="max-h-60 overflow-y-auto p-1">
              <CommandEmpty>{emptyText}</CommandEmpty>
              <CommandGroup>
                {options.map((option) => {
                  const isSelected = option.value === selectedValue;
                  return (
                    <CommandItem
                      key={option.value}
                      value={`${option.label} ${option.value} ${option.keywords?.join(" ") || ""}`}
                      disabled={option.disabled}
                      onSelect={() => handleSelect(option.value)}
                      className="flex items-center gap-2 px-2 py-1.5 cursor-pointer rounded-sm"
                    >
                      {option.icon && (
                        <span className="shrink-0 flex items-center justify-center">
                          {option.icon}
                        </span>
                      )}
                      <div className="flex flex-col flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "truncate text-sm font-normal",
                              isSelected && "font-medium text-foreground"
                            )}
                          >
                            {option.label}
                          </span>
                          {option.badge && (
                            <span className="shrink-0 inline-flex items-center">
                              {option.badge}
                            </span>
                          )}
                        </div>
                        {option.description && (
                          <span className="text-xs text-muted-foreground truncate">
                            {option.description}
                          </span>
                        )}
                      </div>
                      <Check
                        className={cn(
                          "ml-auto h-4 w-4 shrink-0 transition-opacity",
                          isSelected ? "opacity-100 text-primary" : "opacity-0"
                        )}
                      />
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    );
  }
);
Combobox.displayName = "Combobox";

export { Combobox };
