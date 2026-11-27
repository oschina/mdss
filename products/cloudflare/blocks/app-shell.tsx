import * as React from "react";
import { ChevronDown, Menu, X } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import { ProductBrandLogo } from "../components/brand-logo";


export interface ShellNavSubItem {
  group?: string;
  label: string;
  description?: string;
  href: string;
}

export interface ShellNavItem {
  id: string;
  label: string;
  icon?: string;
  badge?: string;
  kbd?: string;
  children?: ShellNavSubItem[];
}

export interface ShellNavGroup {
  title?: string;
  collapsible?: boolean;
  items: ShellNavItem[];
}

export const DEFAULT_NAV_ITEMS: ShellNavItem[] = [
  {
    "id": "/products/",
    "label": "Products",
    "children": [
      {
        "label": "Compute",
        "href": "/products#compute"
      },
      {
        "label": "Browser RunAutomated browsers",
        "href": "/products/browser-run/"
      },
      {
        "label": "ContainersAny language, anywhere",
        "href": "/products/containers/"
      },
      {
        "label": "Durable ObjectsStateful compute",
        "href": "/products/durable-objects/"
      },
      {
        "label": "SandboxesSecure code execution",
        "href": "/products/sandboxes/"
      },
      {
        "label": "WorkersGlobal serverless functions",
        "href": "/products/workers/"
      },
      {
        "label": "Workers for PlatformsProgrammable Platform Solutions",
        "href": "/products/workers-for-platforms/"
      },
      {
        "label": "WorkflowsProcess orchestration",
        "href": "/products/workflows/"
      },
      {
        "label": "Storage",
        "href": "/products#storage"
      },
      {
        "label": "ArtifactsGit-native versioned storage",
        "href": "/products/artifacts/"
      },
      {
        "label": "D1Serverless SQL",
        "href": "/products/d1/"
      },
      {
        "label": "BasinIngest, catalog & query data",
        "href": "/products/data-platform/"
      },
      {
        "label": "HyperdriveGlobal databases",
        "href": "/products/hyperdrive/"
      },
      {
        "label": "QueuesMessage processing",
        "href": "/products/queues/"
      },
      {
        "label": "R2Egress-free storage",
        "href": "/products/r2/"
      },
      {
        "label": "KVUltra-fast key-value storage",
        "href": "/products/kv/"
      }
    ]
  },
  {
    "id": "/solutions/",
    "label": "Solutions",
    "children": [
      {
        "label": "AIBuild intelligent applications with AI at the edge",
        "href": "/solutions/ai/"
      },
      {
        "label": "WorkflowsOrchestrate complex multi-step processes",
        "href": "/solutions/workflows/"
      },
      {
        "label": "PlatformsBuild platforms on Cloudflare's infrastructure",
        "href": "/solutions/platforms/"
      },
      {
        "label": "SecurityProtect your applications from threats",
        "href": "/solutions/security/"
      }
    ]
  },
  {
    "id": "/resource-hub/",
    "label": "Resources",
    "children": [
      {
        "label": "BlogNews, product updates, and announcements",
        "href": "/blog/"
      },
      {
        "label": "CommunityConnect with other developers and experts",
        "href": "/community/"
      },
      {
        "label": "Cloudflare RadarInternet traffic and security trends",
        "href": "https://radar.cloudflare.com/"
      },
      {
        "label": "Developer DocsGuides, references, and tutorials",
        "href": "https://developers.cloudflare.com/"
      },
      {
        "label": "API ReferenceCloudflare API documentation",
        "href": "https://developers.cloudflare.com/api/"
      },
      {
        "label": "Case StudiesCustomer success stories and results",
        "href": "/case-studies/"
      },
      {
        "label": "Learning CenterLearn about web technology concepts",
        "href": "/learning/"
      },
      {
        "label": "PressLatest news, media resources, and coverage",
        "href": "/press/"
      }
    ]
  },
  {
    "id": "/plans/",
    "label": "Pricing"
  }
];
export const DEFAULT_NAV_GROUPS: ShellNavGroup[] = [
  {
    "collapsible": false,
    "items": [
      {
        "id": "/products/",
        "label": "Products",
        "children": [
          {
            "label": "Compute",
            "href": "/products#compute"
          },
          {
            "label": "Browser RunAutomated browsers",
            "href": "/products/browser-run/"
          },
          {
            "label": "ContainersAny language, anywhere",
            "href": "/products/containers/"
          },
          {
            "label": "Durable ObjectsStateful compute",
            "href": "/products/durable-objects/"
          },
          {
            "label": "SandboxesSecure code execution",
            "href": "/products/sandboxes/"
          },
          {
            "label": "WorkersGlobal serverless functions",
            "href": "/products/workers/"
          },
          {
            "label": "Workers for PlatformsProgrammable Platform Solutions",
            "href": "/products/workers-for-platforms/"
          },
          {
            "label": "WorkflowsProcess orchestration",
            "href": "/products/workflows/"
          },
          {
            "label": "Storage",
            "href": "/products#storage"
          },
          {
            "label": "ArtifactsGit-native versioned storage",
            "href": "/products/artifacts/"
          },
          {
            "label": "D1Serverless SQL",
            "href": "/products/d1/"
          },
          {
            "label": "BasinIngest, catalog & query data",
            "href": "/products/data-platform/"
          },
          {
            "label": "HyperdriveGlobal databases",
            "href": "/products/hyperdrive/"
          },
          {
            "label": "QueuesMessage processing",
            "href": "/products/queues/"
          },
          {
            "label": "R2Egress-free storage",
            "href": "/products/r2/"
          },
          {
            "label": "KVUltra-fast key-value storage",
            "href": "/products/kv/"
          }
        ]
      },
      {
        "id": "/solutions/",
        "label": "Solutions",
        "children": [
          {
            "label": "AIBuild intelligent applications with AI at the edge",
            "href": "/solutions/ai/"
          },
          {
            "label": "WorkflowsOrchestrate complex multi-step processes",
            "href": "/solutions/workflows/"
          },
          {
            "label": "PlatformsBuild platforms on Cloudflare's infrastructure",
            "href": "/solutions/platforms/"
          },
          {
            "label": "SecurityProtect your applications from threats",
            "href": "/solutions/security/"
          }
        ]
      },
      {
        "id": "/resource-hub/",
        "label": "Resources",
        "children": [
          {
            "label": "BlogNews, product updates, and announcements",
            "href": "/blog/"
          },
          {
            "label": "CommunityConnect with other developers and experts",
            "href": "/community/"
          },
          {
            "label": "Cloudflare RadarInternet traffic and security trends",
            "href": "https://radar.cloudflare.com/"
          },
          {
            "label": "Developer DocsGuides, references, and tutorials",
            "href": "https://developers.cloudflare.com/"
          },
          {
            "label": "API ReferenceCloudflare API documentation",
            "href": "https://developers.cloudflare.com/api/"
          },
          {
            "label": "Case StudiesCustomer success stories and results",
            "href": "/case-studies/"
          },
          {
            "label": "Learning CenterLearn about web technology concepts",
            "href": "/learning/"
          },
          {
            "label": "PressLatest news, media resources, and coverage",
            "href": "/press/"
          }
        ]
      },
      {
        "id": "/plans/",
        "label": "Pricing"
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
              "flex h-control items-center rounded-control px-2.5 text-left text-label transition-colors duration-fast ease-smooth",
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
  showFooter?: boolean;
  children: React.ReactNode;
}

/**
 * 壳层范式: top-only | 顶栏高度: 72px | 导航对齐: center
 */
export function ProductAppShell({
  workspaceName = "Cloudflare",
  navItems,
  navGroups = DEFAULT_NAV_GROUPS,
  activeNavId,
  onSelectNav,
  headerActions,
  showFooter = true,
  children,
}: ProductAppShellProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null);
  const [lastOpenMenuId, setLastOpenMenuId] = React.useState<string | null>(null);
  const [mobileSubId, setMobileSubId] = React.useState<string | null>(null);
  const [scrolled, setScrolled] = React.useState(false);
  const closeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const resolvedItems = React.useMemo(
    () => navItems || navGroups.flatMap((g) => g.items),
    [navItems, navGroups]
  );
  const currentId = activeNavId || resolvedItems[0]?.id || "";

  React.useEffect(() => {
    if (openMenuId) setLastOpenMenuId(openMenuId);
  }, [openMenuId]);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenuId(null);
        setMobileOpen(false);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKeyDown);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const cancelClose = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleClose = () => {
    cancelClose();
    closeTimerRef.current = setTimeout(() => setOpenMenuId(null), 150);
  };

  const handleSelect = (id: string) => {
    setMobileOpen(false);
    setOpenMenuId(null);
    if (onSelectNav) onSelectNav(id);
  };

  const firstMenuItem = resolvedItems.find((it) => it.children && it.children.length > 0) || null;
  const activeMenuItem =
    resolvedItems.find((it) => it.id === (openMenuId || lastOpenMenuId) && it.children && it.children.length > 0) || firstMenuItem;
  const isMenuVisible = Boolean(openMenuId && activeMenuItem && activeMenuItem.id === openMenuId);

  const renderDesktopNav = (navClassName: string) => (
    <nav aria-label="Primary navigation" className={navClassName}>
      {resolvedItems.map((item) => {
        const active = item.id === currentId;
        const hasChildren = Boolean(item.children && item.children.length > 0);
        const isOpen = openMenuId === item.id;
        return (
          <div
            key={item.id}
            className="relative flex items-center"
            onMouseEnter={() => {
              if (hasChildren) {
                cancelClose();
                setOpenMenuId(item.id);
              } else {
                scheduleClose();
              }
            }}
            onMouseLeave={() => {
              if (hasChildren) scheduleClose();
            }}
          >
            <button
              type="button"
              aria-current={active ? "page" : undefined}
              aria-haspopup={hasChildren ? "menu" : undefined}
              aria-expanded={hasChildren ? isOpen : undefined}
              onClick={() => {
                if (hasChildren) {
                  setOpenMenuId((prev) => (prev === item.id ? null : item.id));
                } else {
                  handleSelect(item.id);
                }
              }}
              className={cn(
                "inline-flex items-center gap-1 whitespace-nowrap rounded-control px-2.5 py-1.5 text-sm transition-all duration-fast ease-smooth active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
                active || isOpen
                  ? "bg-surface-panel/80 font-medium text-foreground"
                  : "text-muted-foreground hover:bg-surface-panel/60 hover:text-foreground"
              )}
            >
              <span>{item.label}</span>
              {hasChildren && (
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-fast ease-smooth",
                    isOpen && "rotate-180 text-primary"
                  )}
                />
              )}
            </button>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen w-full flex-col bg-background text-foreground font-sans text-label">
      <header
        className={cn(
          "sticky top-0 z-40 border-b bg-background/95 backdrop-blur-sm transition-all duration-normal ease-smooth",
          scrolled ? "border-border shadow-low backdrop-blur-md" : "border-border/60"
        )}
      >
        <div
          style={{ height: "72px" }}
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
              className="inline-flex shrink-0 items-center transition-opacity duration-fast ease-smooth hover:opacity-85 focus-visible:outline-none"
            >
              <ProductBrandLogo label={workspaceName} />
            </a>
            
          </div>
          {renderDesktopNav("absolute left-1/2 hidden -translate-x-1/2 items-center gap-2 lg:flex")}
          <div className="flex items-center gap-4 lg:gap-6">
            
            
            {headerActions}
            <button
              type="button"
              aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((v) => !v)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control text-muted-foreground transition-colors duration-fast ease-smooth hover:bg-surface-panel hover:text-foreground lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {activeMenuItem && activeMenuItem.children && (
          <div
            role="menu"
            aria-label={activeMenuItem.label}
            aria-hidden={!isMenuVisible}
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
            className={cn(
              "absolute left-0 right-0 top-full z-50 hidden border-b border-border bg-background/95 shadow-med backdrop-blur-md transition-all duration-normal ease-smooth lg:block",
              isMenuVisible
                ? "pointer-events-auto translate-y-0 opacity-100"
                : "pointer-events-none -translate-y-1.5 opacity-0"
            )}
          >
            <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-3 px-6 py-5 xl:grid-cols-3">
              {activeMenuItem.children.map((sub) => (
                <a
                  key={sub.label + sub.href}
                  href={sub.href}
                  role="menuitem"
                  tabIndex={isMenuVisible ? 0 : -1}
                  onClick={(e) => {
                    if (onSelectNav && sub.href.startsWith("/")) {
                      e.preventDefault();
                      handleSelect(sub.href);
                    }
                  }}
                  className="group rounded-card border border-transparent p-3 transition-all duration-fast ease-smooth hover:border-border hover:bg-surface-subtle active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {sub.group && (
                    <div className="mb-0.5 font-mono text-micro uppercase tracking-wider text-muted-foreground">
                      {sub.group}
                    </div>
                  )}
                  <div className="text-label font-emphasis text-foreground transition-colors duration-fast group-hover:text-primary">
                    {sub.label}
                  </div>
                  {sub.description && (
                    <p className="mt-1 line-clamp-2 text-caption text-muted-foreground">
                      {sub.description}
                    </p>
                  )}
                </a>
              ))}
            </div>
          </div>
        )}
        {mobileOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-border bg-background px-4 py-2 lg:hidden"
          >
            <div className="flex flex-col gap-1">
              {resolvedItems.map((item) => {
                const active = item.id === currentId;
                const hasChildren = Boolean(item.children && item.children.length > 0);
                const subOpen = mobileSubId === item.id;
                return (
                  <div key={item.id}>
                    <button
                      type="button"
                      aria-current={active ? "page" : undefined}
                      aria-expanded={hasChildren ? subOpen : undefined}
                      onClick={() => {
                        if (hasChildren) {
                          setMobileSubId((prev) => (prev === item.id ? null : item.id));
                        } else {
                          handleSelect(item.id);
                        }
                      }}
                      className={cn(
                        "flex h-10 w-full items-center justify-between rounded-control px-3 text-left text-sm transition-colors duration-fast ease-smooth",
                        active ? "bg-surface-panel font-medium text-foreground" : "text-muted-foreground hover:bg-surface-panel hover:text-foreground"
                      )}
                    >
                      <span>{item.label}</span>
                      {hasChildren && (
                        <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform duration-fast", subOpen && "rotate-180")} />
                      )}
                    </button>
                    {hasChildren && subOpen && item.children && (
                      <div className="ml-3 mt-1 space-y-1 border-l border-border pl-3">
                        {item.children.slice(0, 8).map((sub) => (
                          <a
                            key={sub.label + sub.href}
                            href={sub.href}
                            onClick={(e) => {
                              if (onSelectNav && sub.href.startsWith("/")) {
                                e.preventDefault();
                                handleSelect(sub.href);
                              }
                            }}
                            className="block rounded-control px-2.5 py-1.5 text-caption text-muted-foreground transition-colors duration-fast ease-smooth hover:bg-surface-panel hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {sub.label}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </nav>
        )}
      </header>
      <main className="flex min-w-0 flex-1 flex-col bg-background">{children}</main>
      {showFooter && <ProductFooter />}
    </div>
  );
}

export interface FooterLinkItem {
  label: string;
  href: string;
}

export interface FooterLinkGroup {
  title: string;
  links: FooterLinkItem[];
}

export const DEFAULT_FOOTER_GROUPS: FooterLinkGroup[] = [
  {
    "title": "Getting started",
    "links": [
      {
        "label": "Plans",
        "href": "/plans/"
      },
      {
        "label": "Contact sales",
        "href": "/resource/contact-enterprise-sales/"
      },
      {
        "label": "Partners",
        "href": "/partners/"
      },
      {
        "label": "Find a partner",
        "href": "https://partnerlocator.cloudflare.com/dashboard"
      },
      {
        "label": "Startups",
        "href": "/startups/"
      },
      {
        "label": "Under attack?",
        "href": "/under-attack-hotline/"
      },
      {
        "label": "Domain name search",
        "href": "/domains/"
      }
    ]
  },
  {
    "title": "Company",
    "links": [
      {
        "label": "About",
        "href": "/about/"
      },
      {
        "label": "Careers",
        "href": "/careers/"
      },
      {
        "label": "Investors",
        "href": "https://cloudflare.net/"
      },
      {
        "label": "Press",
        "href": "/press/"
      },
      {
        "label": "Press kit",
        "href": "/press/press-kit/"
      },
      {
        "label": "Global network",
        "href": "/network/"
      }
    ]
  },
  {
    "title": "Public interest",
    "links": [
      {
        "label": "Project Galileo",
        "href": "/galileo/"
      },
      {
        "label": "Athenian Project",
        "href": "/athenian/"
      },
      {
        "label": "Cloudflare for Campaigns",
        "href": "/campaigns/"
      },
      {
        "label": "Project Fairshot",
        "href": "/fair-shot/"
      },
      {
        "label": "Impact",
        "href": "/impact/"
      }
    ]
  },
  {
    "title": "Compliance",
    "links": [
      {
        "label": "Compliance resources",
        "href": "/trust-hub/compliance-resources/"
      },
      {
        "label": "Trust Hub",
        "href": "/trust-hub/"
      },
      {
        "label": "Data Protection",
        "href": "/trust-hub/gdpr/"
      },
      {
        "label": "Responsible AI",
        "href": "/trust-hub/responsible-ai/"
      },
      {
        "label": "Transparency report",
        "href": "/transparency/"
      },
      {
        "label": "Report abuse",
        "href": "/trust-hub/abuse-approach/"
      }
    ]
  },
  {
    "title": "Resources",
    "links": [
      {
        "label": "App innovation report",
        "href": "/resource/app-innovation-report/"
      },
      {
        "label": "Cloudflare Radar",
        "href": "https://radar.cloudflare.com/"
      },
      {
        "label": "Case studies",
        "href": "/case-studies/"
      },
      {
        "label": "Status",
        "href": "https://www.cloudflarestatus.com/"
      },
      {
        "label": "Support",
        "href": "https://support.cloudflare.com/"
      },
      {
        "label": "Events",
        "href": "/events/"
      },
      {
        "label": "Blog",
        "href": "https://blog.cloudflare.com/"
      }
    ]
  },
  {
    "title": "Developers",
    "links": [
      {
        "label": "Documentation",
        "href": "https://developers.cloudflare.com/"
      },
      {
        "label": "Learning center",
        "href": "/learning/"
      },
      {
        "label": "Community",
        "href": "/community/"
      }
    ]
  },
  {
    "title": "Solutions",
    "links": [
      {
        "label": "SSE and SASE platform",
        "href": "/sase/"
      },
      {
        "label": "Cloudflare AI Cloud",
        "href": "/solutions/ai/"
      },
      {
        "label": "AI Security",
        "href": "/solutions/ai-security/"
      },
      {
        "label": "Frontend Development Platform",
        "href": "/solutions/frontends/"
      },
      {
        "label": "Multi-Tenant Platform Development",
        "href": "/solutions/platforms/"
      },
      {
        "label": "Web Security Platform",
        "href": "/solutions/security/"
      }
    ]
  },
  {
    "title": "|",
    "links": [
      {
        "label": "Privacy policy",
        "href": "/policies/privacy/"
      },
      {
        "label": "Report security issues",
        "href": "https://www.cloudflare.com/disclosure/"
      },
      {
        "label": "Terms of use",
        "href": "/policies/terms/"
      },
      {
        "label": "Trademark",
        "href": "https://www.cloudflare.com/trademark/"
      }
    ]
  }
];
export const DEFAULT_FOOTER_FLAT_LINKS: FooterLinkItem[] = [];
export const DEFAULT_FOOTER_LEGAL_LINKS: FooterLinkItem[] = [
  {
    "label": "Trust Hub",
    "href": "/trust-hub/"
  },
  {
    "label": "Status",
    "href": "https://www.cloudflarestatus.com/"
  },
  {
    "label": "AI Security",
    "href": "/solutions/ai-security/"
  },
  {
    "label": "Web Security Platform",
    "href": "/solutions/security/"
  },
  {
    "label": "Privacy policy",
    "href": "/policies/privacy/"
  },
  {
    "label": "Report security issues",
    "href": "https://www.cloudflare.com/disclosure/"
  },
  {
    "label": "Terms of use",
    "href": "/policies/terms/"
  }
];

export function ProductFooter({
  groups = DEFAULT_FOOTER_GROUPS,
  flatLinks = DEFAULT_FOOTER_FLAT_LINKS,
  legalLinks = DEFAULT_FOOTER_LEGAL_LINKS,
  copyright = "© 2026 Cloudflare, Inc.",
  className,
}: {
  groups?: FooterLinkGroup[];
  flatLinks?: FooterLinkItem[];
  legalLinks?: FooterLinkItem[];
  copyright?: string;
  className?: string;
}) {
  return (
    <footer className={cn("border-t border-border bg-surface-subtle text-foreground", className)}>
      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
        {groups.length > 0 ? (
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-6">
            {groups.map((group) => (
              <div key={group.title}>
                <h3 className="text-caption font-emphasis text-foreground">{group.title}</h3>
                <ul className="mt-3 space-y-2">
                  {group.links.map((link) => (
                    <li key={link.label}>
                      <a
                        href={link.href}
                        className="text-caption text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : flatLinks.length > 0 ? (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {flatLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="text-caption text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.label}
              </a>
            ))}
          </div>
        ) : null}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-caption text-muted-foreground">
          <div className="flex items-center gap-3">
            <ProductBrandLogo showLabel={false} />
            <span>{copyright}</span>
          </div>
          {legalLinks.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {legalLinks.map((link) => (
                <a key={link.label} href={link.href} className="transition-colors hover:text-foreground">
                  {link.label}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
