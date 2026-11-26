import * as React from "react";
import {
  PanelLeft,
  LayoutGrid,
  ChevronsUpDown,
  Sparkles,
  Home,
  Inbox,
  MessageSquare,
  Mail,
  Video,
  CheckSquare,
  StickyNote,
  Users,
  FileText,
  Receipt,
  Workflow,
  Settings,
  Folder,
  Wallet,
  CreditCard,
  Globe,
} from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import { ProductCollapsible } from "../components/actions-nav";
import { ProductCommandTrigger } from "../components/forms";
import { ProductKbd } from "../components/data-display";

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
    "id": "/",
    "label": "Agents",
    "kbd": "⌘ Y"
  },
  {
    "id": "/home",
    "label": "Dashboard",
    "icon": "monitor"
  },
  {
    "id": "/inbox",
    "label": "Inbox",
    "icon": "inbox",
    "badge": "34"
  },
  {
    "id": "/messages",
    "label": "Messages",
    "icon": "message-square-more",
    "badge": "17"
  },
  {
    "id": "/emails",
    "label": "Emails",
    "icon": "mail",
    "badge": "6"
  },
  {
    "id": "/meetings",
    "label": "Meetings",
    "icon": "video"
  },
  {
    "id": "/tasks",
    "label": "Tasks",
    "icon": "square-check",
    "badge": "15"
  },
  {
    "id": "/notes",
    "label": "Notes",
    "icon": "square-text"
  },
  {
    "id": "/whiteboards",
    "label": "Whiteboards",
    "icon": "presentation"
  },
  {
    "id": "/leads",
    "label": "Leads",
    "icon": "target",
    "badge": "8"
  },
  {
    "id": "/customers",
    "label": "Customers",
    "icon": "users"
  },
  {
    "id": "/contracts",
    "label": "Contracts",
    "icon": "sticky-note-check"
  },
  {
    "id": "/network",
    "label": "Network",
    "icon": "waypoints"
  },
  {
    "id": "/documents",
    "label": "Documents",
    "icon": "file-text"
  },
  {
    "id": "/workflows",
    "label": "Workflows",
    "icon": "network"
  },
  {
    "id": "/invoices",
    "label": "Invoices",
    "icon": "receipt",
    "badge": "17"
  },
  {
    "id": "/balances",
    "label": "Balances",
    "icon": "archive"
  },
  {
    "id": "/transactions",
    "label": "Transactions",
    "icon": "arrow-left-right"
  },
  {
    "id": "/reconciliations",
    "label": "对账审批",
    "icon": "list-check"
  },
  {
    "id": "/apps",
    "label": "App Library",
    "icon": "layout-grid"
  },
  {
    "id": "/settings/general",
    "label": "Settings",
    "icon": "settings"
  }
];
export const DEFAULT_NAV_GROUPS: ShellNavGroup[] = [
  {
    "collapsible": false,
    "items": [
      {
        "id": "/",
        "label": "Agents",
        "kbd": "⌘ Y"
      },
      {
        "id": "/home",
        "label": "Dashboard",
        "icon": "monitor"
      },
      {
        "id": "/inbox",
        "label": "Inbox",
        "icon": "inbox",
        "badge": "34"
      },
      {
        "id": "/messages",
        "label": "Messages",
        "icon": "message-square-more",
        "badge": "17"
      }
    ]
  },
  {
    "title": "Your Space",
    "collapsible": true,
    "items": [
      {
        "id": "/emails",
        "label": "Emails",
        "icon": "mail",
        "badge": "6"
      },
      {
        "id": "/meetings",
        "label": "Meetings",
        "icon": "video"
      },
      {
        "id": "/tasks",
        "label": "Tasks",
        "icon": "square-check",
        "badge": "15"
      },
      {
        "id": "/notes",
        "label": "Notes",
        "icon": "square-text"
      },
      {
        "id": "/whiteboards",
        "label": "Whiteboards",
        "icon": "presentation"
      }
    ]
  },
  {
    "title": "Company",
    "collapsible": true,
    "items": [
      {
        "id": "/leads",
        "label": "Leads",
        "icon": "target",
        "badge": "8"
      },
      {
        "id": "/customers",
        "label": "Customers",
        "icon": "users"
      },
      {
        "id": "/contracts",
        "label": "Contracts",
        "icon": "sticky-note-check"
      },
      {
        "id": "/network",
        "label": "Network",
        "icon": "waypoints"
      },
      {
        "id": "/documents",
        "label": "Documents",
        "icon": "file-text"
      },
      {
        "id": "/workflows",
        "label": "Workflows",
        "icon": "network"
      }
    ]
  },
  {
    "title": "Finance",
    "collapsible": true,
    "items": [
      {
        "id": "/invoices",
        "label": "Invoices",
        "icon": "receipt",
        "badge": "17"
      },
      {
        "id": "/balances",
        "label": "Balances",
        "icon": "archive"
      },
      {
        "id": "/transactions",
        "label": "Transactions",
        "icon": "arrow-left-right"
      },
      {
        "id": "/reconciliations",
        "label": "对账审批",
        "icon": "list-check"
      },
      {
        "id": "/apps",
        "label": "App Library",
        "icon": "layout-grid"
      }
    ]
  },
  {
    "title": "Themes",
    "collapsible": true,
    "items": [
      {
        "id": "/settings/general",
        "label": "Settings",
        "icon": "settings"
      }
    ]
  }
];

function renderNavIcon(iconName?: string, id?: string) {
  const key = (iconName || id || "").toLowerCase();
  if (key.includes("sparkle") || key.includes("asterisk") || key.includes("agent") || key === "/") return <Sparkles className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("home") || key.includes("dashboard") || key.includes("monitor")) return <Home className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("inbox")) return <Inbox className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("message") || key.includes("chat")) return <MessageSquare className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("mail")) return <Mail className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("video") || key.includes("meeting") || key.includes("calendar")) return <Video className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("check") || key.includes("task")) return <CheckSquare className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("note") || key.includes("sticky") || key.includes("whiteboard")) return <StickyNote className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("user") || key.includes("customer") || key.includes("lead")) return <Users className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("contract") || key.includes("document") || key.includes("file")) return <FileText className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("invoice") || key.includes("receipt")) return <Receipt className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("balance") || key.includes("wallet")) return <Wallet className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("transaction") || key.includes("card")) return <CreditCard className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("workflow") || key.includes("git")) return <Workflow className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("network") || key.includes("globe")) return <Globe className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("setting")) return <Settings className="h-3.5 w-3.5 shrink-0" />;
  if (key.includes("folder")) return <Folder className="h-3.5 w-3.5 shrink-0" />;
  return <LayoutGrid className="h-3.5 w-3.5 shrink-0" />;
}

export function ProductSideNav({
  groups = DEFAULT_NAV_GROUPS,
  activeNavId,
  collapsed = false,
  onSelectNav,
}: {
  groups?: ShellNavGroup[];
  activeNavId?: string;
  collapsed?: boolean;
  onSelectNav?: (id: string) => void;
}) {
  const renderItem = (item: ShellNavItem) => {
    const active = item.id === activeNavId;
    return (
      <button
        key={item.id}
        type="button"
        title={collapsed ? item.label : undefined}
        onClick={() => onSelectNav && onSelectNav(item.id)}
        className={cn(
          "flex h-control w-full items-center gap-2 rounded-control px-2 text-label transition-colors duration-fast ease-smooth",
          active
            ? "bg-sidebar-active text-foreground font-emphasis"
            : "text-muted-foreground hover:bg-sidebar-active hover:text-foreground",
          collapsed && "justify-center px-0"
        )}
      >
        {renderNavIcon(item.icon, item.id)}
        {!collapsed && (
          <>
            <span className="flex-1 truncate text-left">{item.label}</span>
            {item.badge && (
              <span className="rounded-full bg-surface-panel px-1.5 py-0.5 font-mono text-micro leading-none tabular-nums text-muted-foreground">
                {item.badge}
              </span>
            )}
            {item.kbd && (
              <span className="flex shrink-0 items-center gap-0.5">
                {item.kbd.split(" ").map((k) => (
                  <ProductKbd key={k}>{k}</ProductKbd>
                ))}
              </span>
            )}
          </>
        )}
      </button>
    );
  };

  return (
    <nav className="flex-1 space-y-3 overflow-y-auto px-1.5 py-1">
      {groups.map((group, idx) => {
        if (!collapsed && group.title && group.collapsible) {
          return (
            <ProductCollapsible key={group.title || idx} title={group.title} defaultOpen>
              {group.items.map(renderItem)}
            </ProductCollapsible>
          );
        }
        return (
          <div key={group.title || idx} className="space-y-0.5">
            {!collapsed && group.title && (
              <div className="px-2 pb-0.5 text-caption text-muted-foreground">{group.title}</div>
            )}
            {group.items.map(renderItem)}
          </div>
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
  children: React.ReactNode;
}

/**
 * 壳层范式: sidebar-only-compact | 画布贴合: inset-framed (margin: 8px 8px 8px 0, radius: 8px)
 */
export function ProductAppShell({
  workspaceName = "Accordee",
  navItems,
  navGroups = DEFAULT_NAV_GROUPS,
  activeNavId,
  onSelectNav,
  children,
}: ProductAppShellProps) {
  const [collapsed, setCollapsed] = React.useState(false);
  React.useEffect(() => {
    const media = window.matchMedia("(max-width: 1023px)");
    const syncCollapsed = () => setCollapsed(media.matches);
    syncCollapsed();
    media.addEventListener("change", syncCollapsed);
    return () => media.removeEventListener("change", syncCollapsed);
  }, []);
  const resolvedGroups = navItems ? [{ collapsible: false, items: navItems }] : navGroups;
  const firstId = resolvedGroups[0]?.items[0]?.id || "";
  const currentId = activeNavId || firstId;

  return (
    <div
      className={cn(
        "flex h-screen min-h-[640px] w-full flex-col overflow-hidden text-foreground font-sans text-label",
        "bg-sidebar-bg"
      )}
    >
      
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside
          style={{ width: collapsed ? "52px" : "var(--sidebar-width, 196px)" }}
          className={cn(
            "flex h-full shrink-0 flex-col bg-sidebar-bg transition-[width] duration-panel",
            "py-2 px-1"
          )}
        >
          <div className="flex h-control shrink-0 items-center justify-between gap-1 px-1.5">
            {!collapsed && (
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-2 rounded-control px-1.5 py-1 text-left transition-colors hover:bg-sidebar-active"
              >
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-chip bg-primary font-mono text-micro text-primary-foreground">
                  A
                </span>
                <span className="truncate text-label font-emphasis text-foreground">
                  {workspaceName}
                </span>
                <ChevronsUpDown className="ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label="切换侧边栏"
              className="flex h-control w-7 shrink-0 items-center justify-center rounded-control text-muted-foreground hover:bg-sidebar-active hover:text-foreground"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
          </div>
          {!collapsed && (
            <div className="px-1.5 pb-2 pt-1">
              <ProductCommandTrigger />
            </div>
          )}
          <ProductSideNav
            groups={resolvedGroups}
            activeNavId={currentId}
            collapsed={collapsed}
            onSelectNav={onSelectNav}
          />
        </aside>
        <main
          style={{ margin: "8px 8px 8px 0", borderRadius: "8px" }}
          className={cn(
            "flex min-w-0 flex-1 flex-col overflow-hidden bg-background",
            "border border-border shadow-low"
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
