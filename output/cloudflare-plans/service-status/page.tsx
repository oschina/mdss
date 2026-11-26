import * as React from "react";
import {
  ArrowUpRight,
  Check,
  CircleHelp,
  ExternalLink,
  Search,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { ProductAppShell, DEFAULT_NAV_GROUPS, type ShellNavGroup } from "../../../products/cloudflare-plans/blocks/app-shell";
import { ProductBadge } from "../../../products/cloudflare-plans/components/data-display";
import { ProductEmptyState, ProductSkeleton } from "../../../products/cloudflare-plans/components/feedback";
import { ProductTextInput } from "../../../products/cloudflare-plans/components/forms";

type ServiceCategory = "Network" | "Security" | "Developer platform";
type Service = { name: string; category: ServiceCategory; description: string };

// The service names come from the Cloudflare Plans archive. Health labels are illustrative preview data.
const SERVICES: Service[] = [
  { name: "DNS", category: "Network", description: "Authoritative DNS and domain resolution" },
  { name: "CDN", category: "Network", description: "Content delivery and caching" },
  { name: "DDoS Protection", category: "Security", description: "Network and application layer protection" },
  { name: "Universal SSL", category: "Security", description: "SSL certificates for proxied domains" },
  { name: "Cloudflare One", category: "Security", description: "Zero Trust access and network services" },
  { name: "Workers", category: "Developer platform", description: "Serverless application platform" },
  { name: "R2", category: "Developer platform", description: "Object storage" },
  { name: "Workers AI", category: "Developer platform", description: "AI inference on the Workers platform" },
];

const CATEGORIES = ["All services", "Network", "Security", "Developer platform"] as const;
type CategoryFilter = (typeof CATEGORIES)[number];

const NAV_GROUPS: ShellNavGroup[] = DEFAULT_NAV_GROUPS.map((group) => ({
  ...group,
  items: [...group.items, { id: "/status", label: "Status" }],
}));

function ServiceSkeletonList() {
  return (
    <div className="divide-y divide-border" role="status" aria-label="Loading service status">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="grid min-h-[72px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_160px_150px]">
          <div className="space-y-2">
            <ProductSkeleton className="h-4 w-32" />
            <ProductSkeleton className="h-3 w-56 max-w-full" />
          </div>
          <ProductSkeleton className="h-5 w-24 justify-self-end sm:order-3" />
          <ProductSkeleton className="hidden h-3 w-28 sm:block sm:justify-self-end" />
        </div>
      ))}
      <span className="sr-only">Loading service status</span>
    </div>
  );
}

export function CloudflareServiceStatusPage() {
  const [activeNav, setActiveNav] = React.useState("/status");
  const [category, setCategory] = React.useState<CategoryFilter>("All services");
  const [query, setQuery] = React.useState("");
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 420);
    return () => window.clearTimeout(timer);
  }, []);

  const visibleServices = React.useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return SERVICES.filter((service) => {
      const categoryMatches = category === "All services" || service.category === category;
      const queryMatches = !normalizedQuery || `${service.name} ${service.category} ${service.description}`.toLowerCase().includes(normalizedQuery);
      return categoryMatches && queryMatches;
    });
  }, [category, query]);

  const resetFilters = () => {
    setCategory("All services");
    setQuery("");
  };

  return (
    <ProductAppShell navGroups={NAV_GROUPS} activeNavId={activeNav} onSelectNav={setActiveNav}>
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pb-10 sm:px-6">
        <header className="flex flex-col gap-4 border-b border-border py-6 sm:flex-row sm:items-end sm:justify-between sm:py-8">
          <div className="min-w-0">
            <div className="mb-2 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="text-caption text-muted-foreground">CLOUDFLARE / STATUS</span>
            </div>
            <h1 className="text-display font-emphasis tracking-tight text-foreground">Service status</h1>
            <p className="mt-2 max-w-2xl text-body text-muted-foreground">View health information for Cloudflare services and find help if something is unavailable.</p>
          </div>
          <div className="inline-flex w-fit items-center gap-2 rounded-control border border-border bg-surface-panel px-3 py-2 text-caption text-muted-foreground">
            <span className="h-2 w-2 shrink-0 rounded-full bg-status-success-fg" aria-hidden="true" />
            <span>Preview data · Live status feed not connected</span>
          </div>
        </header>

        <div className="min-w-0 flex-1">
          <section className="border-b border-border py-6" aria-labelledby="service-health-heading">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="service-health-heading" className="text-heading font-emphasis text-foreground">Service health</h2>
                <p className="mt-1 text-caption text-muted-foreground">Illustrative status labels for this static preview.</p>
              </div>
              <ProductBadge tone="success" withDot>Operational in preview</ProductBadge>
            </div>

            <div className="mt-5 flex flex-col gap-3 border-y border-border py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-1" role="group" aria-label="Filter services by category">
                {CATEGORIES.map((item) => {
                  const selected = category === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setCategory(item)}
                      className={`inline-flex h-control items-center rounded-control px-3 text-caption transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selected ? "bg-surface-panel font-emphasis text-foreground" : "text-muted-foreground hover:bg-surface-panel hover:text-foreground"}`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
              <label className="relative flex h-control w-full sm:max-w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <span className="sr-only">Search services</span>
                <ProductTextInput value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search services" aria-label="Search services" className="pl-9" />
              </label>
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-border py-2.5 text-caption text-muted-foreground sm:grid-cols-[minmax(0,1fr)_160px_150px]">
              <span>Service</span><span className="hidden sm:block">Category</span><span className="text-right">Status</span>
            </div>

            {loading ? (
              <ServiceSkeletonList />
            ) : visibleServices.length === 0 ? (
              <div className="py-5">
                <ProductEmptyState title="No services match these filters" description="Try another service name or reset the category filter." actionLabel="Reset filters" onAction={resetFilters} />
              </div>
            ) : (
              <div className="divide-y divide-border" aria-live="polite">
                {visibleServices.map((service) => (
                  <div key={service.name} className="grid min-h-[72px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_160px_150px]">
                    <div className="min-w-0">
                      <div className="font-emphasis text-label text-foreground">{service.name}</div>
                      <p className="mt-1 truncate text-caption text-muted-foreground">{service.description}</p>
                    </div>
                    <span className="hidden text-caption text-muted-foreground sm:block">{service.category}</span>
                    <span className="justify-self-end"><ProductBadge tone="success" withDot>Operational</ProductBadge></span>
                  </div>
                ))}
              </div>
            )}
            <p className="mt-3 text-micro text-muted-foreground">Service names are based on the Cloudflare Plans archive. Statuses above are sample UI data, not a live availability report.</p>
          </section>

          <section className="grid gap-4 border-b border-border py-6 md:grid-cols-2 md:gap-6" aria-label="Help when a service is unavailable">
            <article className="rounded-card border border-border bg-background p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-panel text-foreground"><CircleHelp className="h-4 w-4" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-title font-emphasis text-foreground">If a service is unavailable</h2>
                  <p className="mt-1 text-caption leading-5 text-muted-foreground">Check whether the issue is already being investigated, then narrow down the affected service and location.</p>
                </div>
              </div>
              <ol className="mt-4 space-y-3 border-t border-border pt-4 text-caption text-foreground">
                <li className="flex gap-2"><span className="font-mono text-muted-foreground">01</span><span>Review the official Cloudflare status page for active incidents and maintenance.</span></li>
                <li className="flex gap-2"><span className="font-mono text-muted-foreground">02</span><span>Note the affected product, data center or region, and when the issue began.</span></li>
                <li className="flex gap-2"><span className="font-mono text-muted-foreground">03</span><span>If the issue persists, open a support request with the details and any relevant Ray ID.</span></li>
              </ol>
              <a href="https://www.cloudflarestatus.com/" target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-caption font-emphasis text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Check official status <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            </article>

            <article className="rounded-card border border-border bg-surface-panel p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background text-muted-foreground"><TriangleAlert className="h-4 w-4" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-title font-emphasis text-foreground">Can’t load status information?</h2>
                  <p className="mt-1 text-caption leading-5 text-muted-foreground">This preview is not connected to a live status feed. For current service availability, use Cloudflare’s official status page.</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
                <a href="https://www.cloudflarestatus.com/" target="_blank" rel="noreferrer" className="inline-flex h-control items-center gap-1.5 rounded-control border border-border bg-background px-3 text-caption font-emphasis text-foreground transition-colors hover:bg-surface-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  Open status page <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
                <a href="https://dash.cloudflare.com/" target="_blank" rel="noreferrer" className="inline-flex h-control items-center gap-1.5 rounded-control px-3 text-caption text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  Go to dashboard <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              </div>
            </article>
          </section>

          <section className="mt-6 overflow-hidden rounded-card bg-primary text-primary-foreground" aria-labelledby="enterprise-heading">
            <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:p-8">
              <div className="max-w-2xl">
                <div className="mb-3 inline-flex items-center gap-2 rounded-control border border-primary-foreground/30 px-2.5 py-1 text-micro font-emphasis uppercase tracking-wide">
                  <Check className="h-3 w-3 shrink-0" aria-hidden="true" /> For mission-critical applications
                </div>
                <h2 id="enterprise-heading" className="text-heading font-emphasis sm:text-display">Need a more robust service plan?</h2>
                <p className="mt-2 max-w-xl text-label leading-6 text-primary-foreground/90 sm:text-body">Explore Cloudflare Enterprise for tailored plans and support options designed for business-critical applications.</p>
              </div>
              <a href="https://www.cloudflare.com/plans/enterprise/" target="_blank" rel="noreferrer" className="inline-flex h-button w-fit items-center justify-center gap-2 rounded-control bg-primary-foreground px-4 text-label font-emphasis text-primary transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-primary">
                Explore Enterprise plans <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </section>
        </div>
      </div>
    </ProductAppShell>
  );
}

export default CloudflareServiceStatusPage;
