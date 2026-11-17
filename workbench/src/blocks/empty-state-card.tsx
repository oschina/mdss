import React from "react";
import {
  Empty,
  EmptyIcon,
  EmptyTitle,
  EmptyDescription,
  EmptyAction,
} from "@/components/ui/empty";
import { Button } from "@/components/ui/button";
import { SearchX } from "lucide-react";
import { cn } from "@/lib/utils";

export interface EmptyStateCardProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionText?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyStateCard({
  icon = <SearchX className="h-6 w-6" />,
  title,
  description,
  actionText,
  actionLabel = "重置筛选条件",
  onAction,
  className,
}: EmptyStateCardProps) {
  const effectiveActionText = actionText || actionLabel;

  return (
    <Empty className={cn("w-full bg-card/50", className)}>
      <EmptyIcon>{icon}</EmptyIcon>
      <EmptyTitle>{title}</EmptyTitle>
      <EmptyDescription>{description}</EmptyDescription>
      {effectiveActionText && (
        <EmptyAction>
          {/* 遵守 AGENTS.md 强制规则: 仅使用 outline 次要变体，严禁使用 Primary */}
          <Button variant="outline" size="sm" onClick={onAction}>
            {effectiveActionText}
          </Button>
        </EmptyAction>
      )}
    </Empty>
  );
}
