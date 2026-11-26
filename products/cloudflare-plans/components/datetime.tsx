import * as React from "react";
import { Calendar as CalendarIcon, Clock } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import { ProductTextInput } from "./forms";

export function ProductDateInput({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="relative flex items-center">
      <CalendarIcon className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
      <ProductTextInput type="date" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className="pl-8 font-mono" />
    </div>
  );
}

export function ProductDateRangeInput({
  start,
  end,
  onStartChange,
  onEndChange,
}: {
  start: string;
  end: string;
  onStartChange: (v: string) => void;
  onEndChange: (v: string) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <ProductDateInput value={start} onChange={onStartChange} />
      <span className="text-caption text-muted-foreground">to</span>
      <ProductDateInput value={end} onChange={onEndChange} />
    </div>
  );
}

export function ProductTimeInput({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="relative flex items-center">
      <Clock className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
      <ProductTextInput type="time" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className="pl-8 font-mono" />
    </div>
  );
}

export function ProductCalendar({
  selectedDay,
  onSelectDay,
  monthLabel = "November 2026",
}: {
  selectedDay: number;
  onSelectDay: (day: number) => void;
  monthLabel?: string;
}) {
  const days = Array.from({ length: 30 }, (_, i) => i + 1);
  return (
    <div role="grid" className="w-64 rounded-card border border-border bg-background p-3">
      <div className="mb-2 text-center text-label font-emphasis text-foreground">{monthLabel}</div>
      <div className="mb-1 grid grid-cols-7 text-center text-micro text-muted-foreground">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
          <span key={d} className="py-1">{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center font-mono text-caption">
        {days.map((d) => {
          const active = d === selectedDay;
          return (
            <button
              key={d}
              type="button"
              onClick={() => onSelectDay(d)}
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-control transition-colors duration-fast",
                active ? "bg-primary text-primary-foreground font-emphasis" : "text-foreground hover:bg-surface-panel"
              )}
            >
              {d}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ProductTimestamp({ iso, relative }: { iso: string; relative?: string }) {
  return (
    <time dateTime={iso} title={iso} className="font-mono text-caption tabular-nums text-muted-foreground">
      {relative || iso}
    </time>
  );
}
