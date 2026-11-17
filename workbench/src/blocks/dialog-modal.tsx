import React from "react";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export interface DialogModalProps {
  trigger?: React.ReactNode;
  title: string;
  description?: string;
  children: React.ReactNode;
  primaryActionText?: string;
  onPrimaryAction?: () => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function DialogModal({
  trigger,
  title,
  description,
  children,
  primaryActionText = "确认提交",
  onPrimaryAction,
  open,
  onOpenChange,
}: DialogModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        <div className="py-2">{children}</div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => onOpenChange?.(false)}
          >
            取消
          </Button>
          <Button onClick={onPrimaryAction}>
            {primaryActionText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
