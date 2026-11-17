import React from "react";
import { Pagination, PaginationContent, PaginationItem, PaginationPrevious, PaginationNext, PaginationLink } from "@/components/ui/pagination";
import { cn } from "@/lib/utils";

export interface DataTableShellProps {
  toolbar?: React.ReactNode;
  children: React.ReactNode;
  currentPage?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  className?: string;
}

export function DataTableShell({
  toolbar,
  children,
  currentPage = 1,
  totalPages = 10,
  onPageChange,
  className,
}: DataTableShellProps) {
  return (
    <div className={cn("space-y-4 select-none", className)}>
      {/* 顶部过滤工具栏 */}
      {toolbar && <div>{toolbar}</div>}

      {/* 主数据表格区 */}
      <div className="w-full">{children}</div>

      {/* 底部标准分页器 */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
        <span className="text-xs text-muted-foreground">
          显示第 <strong className="text-foreground font-mono">1-10</strong> 条，共 <strong className="text-foreground font-mono">98</strong> 条记录
        </span>

        <div className="w-auto">
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    if (currentPage > 1) onPageChange?.(currentPage - 1);
                  }}
                />
              </PaginationItem>
              <PaginationItem>
                <PaginationLink href="#" isActive>
                  {currentPage}
                </PaginationLink>
              </PaginationItem>
              <PaginationItem>
                <PaginationNext
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    if (currentPage < totalPages) onPageChange?.(currentPage + 1);
                  }}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      </div>
    </div>
  );
}
