import * as React from "react";
import { Menu, X } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import { ProductBrandLogo } from "../components/brand-logo";
import { ProductCommandTrigger } from "../components/forms";

export interface ShellNavItem {
  id: string;
  label: string;
  icon?: string;
  badge?: string;
  kbd?: string;
}

export interface ShellNavGroup {
  title?: string;
  collapsible?: boolean;
  items: ShellNavItem[];
}

export const DEFAULT_NAV_ITEMS: ShellNavItem[] = [
  {
    "id": "/packs",
    "label": "Packs"
  },
  {
    "id": "/topic",
    "label": "Topics"
  },
  {
    "id": "/official",
    "label": "Official"
  },
  {
    "id": "/audits",
    "label": "Audits"
  },
  {
    "id": "/docs",
    "label": "Docs"
  }
];
export const DEFAULT_NAV_GROUPS: ShellNavGroup[] = [
  {
    "collapsible": false,
    "items": [
      {
        "id": "/packs",
        "label": "Packs"
      },
      {
        "id": "/topic",
        "label": "Topics"
      },
      {
        "id": "/official",
        "label": "Official"
      },
      {
        "id": "/audits",
        "label": "Audits"
      },
      {
        "id": "/docs",
        "label": "Docs"
      }
    ]
  }
];

export function ProductSideNav({
  groups = DEFAULT_NAV_GROUPS,
  activeNavId,
  onSelectNav,
}: {
  groups?: ShellNavGroup[];
  activeNavId?: string;
  collapsed?: boolean;
  onSelectNav?: (id: string) => void;
}) {
  const items = groups.flatMap((g) => g.items);
  return (
    <nav className="flex flex-col gap-1 p-2">
      {items.map((item) => {
        const active = item.id === activeNavId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectNav && onSelectNav(item.id)}
            className={cn(
              "flex h-control items-center rounded-control px-2.5 text-left text-label transition-colors",
              active ? "bg-surface-panel font-emphasis text-foreground" : "text-muted-foreground hover:bg-surface-panel hover:text-foreground"
            )}
          >
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}

export interface ProductAppShellProps {
  workspaceName?: string;
  navItems?: ShellNavItem[];
  navGroups?: ShellNavGroup[];
  activeNavId?: string;
  onSelectNav?: (id: string) => void;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * 壳层范式: top-only | 顶栏高度: 56px | 导航对齐: right
 */
export function ProductAppShell({
  workspaceName = "Skills.sh",
  navItems,
  navGroups = DEFAULT_NAV_GROUPS,
  activeNavId,
  onSelectNav,
  headerActions,
  children,
}: ProductAppShellProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const resolvedItems = React.useMemo(
    () => navItems || navGroups.flatMap((g) => g.items),
    [navItems, navGroups]
  );
  const currentId = activeNavId || resolvedItems[0]?.id || "";

  const handleSelect = (id: string) => {
    setMobileOpen(false);
    if (onSelectNav) onSelectNav(id);
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-background text-foreground font-sans text-label">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/95 backdrop-blur-sm">
        <div
          style={{ height: "56px" }}
          className="relative mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6"
        >
          <div className="flex min-w-0 items-center gap-6">
            <a
              href="/"
              onClick={(e) => {
                if (onSelectNav) {
                  e.preventDefault();
                  handleSelect("/");
                }
              }}
              className="inline-flex shrink-0 items-center focus-visible:outline-none"
            >
              <ProductBrandLogo label={workspaceName} />
            </a>
            
          </div>
          
          <div className="flex items-center gap-4 lg:gap-6">
            <nav aria-label="Primary navigation" className="hidden items-center gap-6 lg:flex">
              {resolvedItems.map((item) => {
                const active = item.id === currentId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => handleSelect(item.id)}
                    className={cn(
                      "whitespace-nowrap text-sm transition-colors duration-fast",
                      active ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
            
            {headerActions}
            <button
              type="button"
              aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((v) => !v)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control text-muted-foreground transition-colors hover:bg-surface-panel hover:text-foreground lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {mobileOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-border bg-background px-4 py-2 lg:hidden"
          >
            <div className="flex flex-col gap-1">
              {resolvedItems.map((item) => {
                const active = item.id === currentId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => handleSelect(item.id)}
                    className={cn(
                      "flex h-10 items-center rounded-control px-3 text-left text-sm transition-colors",
                      active ? "bg-surface-panel font-medium text-foreground" : "text-muted-foreground hover:bg-surface-panel hover:text-foreground"
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </header>
      <main className="flex min-w-0 flex-1 flex-col bg-background">{children}</main>
    </div>
  );
}
