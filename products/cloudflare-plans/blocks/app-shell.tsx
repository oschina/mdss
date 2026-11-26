import * as React from "react";
import { Menu, X } from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import { ProductBrandLogo } from "../components/brand-logo";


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
    "id": "/products/",
    "label": "Products"
  },
  {
    "id": "/solutions/",
    "label": "Solutions"
  },
  {
    "id": "/resource-hub/",
    "label": "Resources"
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
        "label": "Products"
      },
      {
        "id": "/solutions/",
        "label": "Solutions"
      },
      {
        "id": "/resource-hub/",
        "label": "Resources"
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
  showFooter?: boolean;
  children: React.ReactNode;
}

/**
 * 壳层范式: top-only | 顶栏高度: 72px | 导航对齐: center
 */
export function ProductAppShell({
  workspaceName = "Cloudflare Plans",
  navItems,
  navGroups = DEFAULT_NAV_GROUPS,
  activeNavId,
  onSelectNav,
  headerActions,
  showFooter = true,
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
              className="inline-flex shrink-0 items-center focus-visible:outline-none"
            >
              <ProductBrandLogo label={workspaceName} />
            </a>
            
          </div>
          <nav aria-label="Primary navigation" className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-6 lg:flex">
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
          <div className="flex items-center gap-4 lg:gap-6">
            
            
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
