import * as React from "react";
import { Bot, CheckCircle2, Wrench } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import { ProductAvatar, ProductBadge } from "./data-display";

export function ProductChatMessage({
  role,
  author,
  content,
  time,
}: {
  role: "user" | "assistant";
  author: string;
  content: string;
  time?: string;
}) {
  const isUser = role === "user";
  return (
    <div className={cn("flex items-start gap-2.5", isUser && "flex-row-reverse")}>
      {isUser ? (
        <ProductAvatar initials={author.slice(0, 2).toUpperCase()} size="sm" />
      ) : (
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-surface-panel text-foreground">
          <Bot className="h-3.5 w-3.5" />
        </span>
      )}
      <div className={cn("max-w-[82%] rounded-card border border-border px-3 py-2 text-label", isUser ? "bg-surface-panel text-foreground" : "bg-background text-foreground")}>
        <div className="mb-0.5 flex items-center justify-between gap-3 text-micro text-muted-foreground">
          <span className="font-emphasis text-foreground">{author}</span>
          {time && <span className="font-mono">{time}</span>}
        </div>
        <div className="leading-relaxed text-muted-foreground">{content}</div>
      </div>
    </div>
  );
}

export function ProductChatMessageList({
  messages,
}: {
  messages: { id: string; role: "user" | "assistant"; author: string; content: string; time?: string }[];
}) {
  return (
    <div className="space-y-3">
      {messages.map((m) => (
        <ProductChatMessage key={m.id} role={m.role} author={m.author} content={m.content} time={m.time} />
      ))}
    </div>
  );
}

export function ProductChatToolCalls({
  calls,
}: {
  calls: { id: string; tool: string; status: "done" | "running"; detail: string }[];
}) {
  return (
    <div className="space-y-1.5">
      {calls.map((c) => (
        <div key={c.id} className="flex items-center justify-between gap-2 rounded-card border border-border bg-sidebar-bg px-2.5 py-1.5 text-caption">
          <span className="flex items-center gap-1.5 text-foreground">
            {c.status === "done" ? <CheckCircle2 className="h-3.5 w-3.5 text-status-success-fg" /> : <Wrench className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
            <span className="font-mono font-emphasis">{c.tool}</span>
            <span className="text-muted-foreground">{c.detail}</span>
          </span>
          <ProductBadge tone={c.status === "done" ? "success" : "info"}>{c.status === "done" ? "Done" : "Running"}</ProductBadge>
        </div>
      ))}
    </div>
  );
}

export function ProductCitation({ index, source }: { index: number; source: string }) {
  return (
    <span title={source} className="inline-flex items-center gap-1 rounded-chip border border-border bg-surface-panel px-1.5 py-0.5 font-mono text-micro text-foreground">
      <span>[{index}]</span>
      <span className="max-w-[160px] truncate text-muted-foreground">{source}</span>
    </span>
  );
}
