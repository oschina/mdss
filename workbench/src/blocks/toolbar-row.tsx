import { Search, LayoutGrid, List } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export type ViewMode = "grid" | "list";

export interface ToolbarRowProps {
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  sortValue?: string;
  onSortChange?: (val: string) => void;
  viewMode?: ViewMode;
  onViewModeChange?: (mode: ViewMode) => void;
  totalCount?: number;
}

export function ToolbarRow({
  searchValue = "",
  onSearchChange,
  sortValue = "popular",
  onSortChange,
  viewMode = "grid",
  onViewModeChange,
  totalCount,
}: ToolbarRowProps) {
  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 select-none">
      {/* 左侧搜索与计数 (高度严格 36px / h-9) */}
      <div className="flex items-center gap-3 flex-1 max-w-md">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            placeholder="搜索模型名称、作者或技术标签..."
            value={searchValue}
            onChange={(e) => onSearchChange?.(e.target.value)}
            className="pl-9 h-9 text-xs"
          />
        </div>
        {typeof totalCount === "number" && (
          <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
            共 <strong className="text-foreground font-mono">{totalCount}</strong> 个模型
          </span>
        )}
      </div>

      {/* 右侧排序下拉与视图切换 (高度严格 36px / h-9) */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="w-36">
          <Select value={sortValue} onValueChange={onSortChange}>
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="排序方式" />
            </SelectTrigger>
            <SelectContent align="end">
              <SelectItem value="popular">最受欢迎</SelectItem>
              <SelectItem value="newest">最新上线</SelectItem>
              <SelectItem value="price-asc">价格由低到高</SelectItem>
              <SelectItem value="price-desc">价格由高到低</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* 网格/列表切换 */}
        <ToggleGroup
          type="single"
          value={viewMode}
          onValueChange={(val) => val && onViewModeChange?.(val as ViewMode)}
          variant="outline"
          className="h-9"
        >
          <ToggleGroupItem value="grid" aria-label="Grid view" className="h-9 px-2.5">
            <LayoutGrid className="h-3.5 w-3.5" />
          </ToggleGroupItem>
          <ToggleGroupItem value="list" aria-label="List view" className="h-9 px-2.5">
            <List className="h-3.5 w-3.5" />
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
    </div>
  );
}
