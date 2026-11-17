import * as React from "react";
import { cn } from "@/lib/utils";

const Empty = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "flex min-h-[260px] flex-col items-center justify-center rounded-lg border border-dashed border-border p-8 text-center",
      className
    )}
    {...props}
  />
));
Empty.displayName = "Empty";

const EmptyIcon = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex h-12 w-12 items-center justify-center rounded-full bg-muted mb-4 text-muted-foreground",
      className
    )}
    {...props}
  />
);
EmptyIcon.displayName = "EmptyIcon";

const EmptyTitle = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) => (
  <h4
    className={cn("text-base font-medium text-foreground", className)}
    {...props}
  />
);
EmptyTitle.displayName = "EmptyTitle";

const EmptyDescription = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) => (
  <p
    className={cn(
      "text-sm text-muted-foreground max-w-sm mt-1 mb-4 leading-relaxed",
      className
    )}
    {...props}
  />
);
EmptyDescription.displayName = "EmptyDescription";

const EmptyAction = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex items-center gap-2", className)} {...props} />
);
EmptyAction.displayName = "EmptyAction";

export { Empty, EmptyIcon, EmptyTitle, EmptyDescription, EmptyAction };
