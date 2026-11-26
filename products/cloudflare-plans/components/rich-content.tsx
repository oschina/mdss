import * as React from "react";
import { Bold, Italic, Code as CodeIcon } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";

export function ProductCode({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded-chip bg-surface-panel px-1.5 py-0.5 font-mono text-caption text-foreground">
      {children}
    </code>
  );
}

export function ProductCodeBlock({ code, label }: { code: string; label?: string }) {
  return (
    <div className="overflow-hidden rounded-card border border-border bg-surface-code text-surface-code-foreground">
      {label && <div className="border-b border-surface-code-border px-3 py-1 text-micro text-muted-foreground">{label}</div>}
      <pre className="overflow-x-auto p-3 font-mono text-caption leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function ProductBlockquote({ children, cite }: { children: React.ReactNode; cite?: string }) {
  return (
    <blockquote className="rounded-r-control border-l-2 border-foreground bg-sidebar-bg px-3.5 py-2.5 text-label text-muted-foreground">
      <div>{children}</div>
      {cite && <footer className="mt-1 text-caption text-foreground">— {cite}</footer>}
    </blockquote>
  );
}

export function ProductMarkdown({ title, paragraphs }: { title: string; paragraphs: string[] }) {
  return (
    <article className="space-y-2.5 rounded-card border border-border bg-background p-4 text-body text-foreground">
      <h3 className="text-title font-emphasis">{title}</h3>
      {paragraphs.map((p, idx) => (
        <p key={idx} className="text-label leading-relaxed text-muted-foreground">{p}</p>
      ))}
    </article>
  );
}

export function ProductRichTextEditor({
  initialValue = "Write notes or draft content...",
}: {
  initialValue?: string;
}) {
  const [val, setVal] = React.useState(initialValue);
  return (
    <div className="overflow-hidden rounded-card border border-border bg-background focus-within:border-foreground/40">
      <div className="flex items-center gap-1 border-b border-border bg-sidebar-bg px-2 py-1">
        {[
          { label: "Bold", icon: <Bold className="h-3.5 w-3.5" /> },
          { label: "Italic", icon: <Italic className="h-3.5 w-3.5" /> },
          { label: "Code", icon: <CodeIcon className="h-3.5 w-3.5" /> },
        ].map((btn) => (
          <button
            key={btn.label}
            type="button"
            aria-label={btn.label}
            className="flex h-6 w-6 items-center justify-center rounded-chip text-muted-foreground hover:bg-surface-panel hover:text-foreground"
          >
            {btn.icon}
          </button>
        ))}
      </div>
      <textarea
        rows={3}
        value={val}
        onChange={(e) => setVal(e.target.value)}
        className="w-full resize-none bg-transparent p-3 text-label text-foreground focus:outline-none"
      />
    </div>
  );
}

export function ProductAspectRatio({
  ratio = "16 / 9",
  children,
  className,
}: {
  ratio?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div style={{ aspectRatio: ratio }} className={cn("flex w-full items-center justify-center overflow-hidden rounded-card border border-border bg-surface-panel", className)}>
      {children}
    </div>
  );
}

export function ProductThumbnail({ label, meta }: { label: string; meta?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-card border border-border bg-background p-2">
      <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-control bg-surface-panel font-mono text-micro text-muted-foreground">
        IMG
      </div>
      <div className="min-w-0">
        <div className="truncate text-label font-emphasis text-foreground">{label}</div>
        {meta && <div className="truncate text-caption text-muted-foreground">{meta}</div>}
      </div>
    </div>
  );
}
