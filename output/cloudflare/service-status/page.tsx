import * as React from "react";
import { ArrowRight, CheckCircle2, CircleHelp, ExternalLink, Search, ShieldAlert, Wifi } from "lucide-react";
import { ProductAppShell, DEFAULT_NAV_GROUPS, type ShellNavGroup } from "../../../products/cloudflare/blocks/app-shell";
import { ProductBadge, type ProductBadgeTone } from "../../../products/cloudflare/components/data-display";
import { ProductEmptyState, ProductSkeleton } from "../../../products/cloudflare/components/feedback";
import { ProductTextInput } from "../../../products/cloudflare/components/forms";

const NAV_GROUPS: ShellNavGroup[] = DEFAULT_NAV_GROUPS.map((group, index) =>
  index === 0 ? { ...group, items: [...group.items, { id: "/status/", label: "Status" }] } : group
);

type ServiceStatus = "Operational" | "Degraded performance" | "Under maintenance";
type Service = { name: string; category: string; status: ServiceStatus; detail: string };
type FilterKey = "all" | "operational" | "issues";

// Static illustrative rows for the review preview. Replace with live status API data before production use.
const SERVICE_SNAPSHOT: Service[] = [
  { name: "Cloudflare DNS", category: "Network & CDN", status: "Operational", detail: "No known issues" },
  { name: "Content Delivery Network", category: "Network & CDN", status: "Operational", detail: "No known issues" },
  { name: "Web Application Firewall", category: "Security", status: "Operational", detail: "No known issues" },
  { name: "Workers", category: "Compute", status: "Operational", detail: "No known issues" },
  { name: "Durable Objects", category: "Compute", status: "Operational", detail: "No known issues" },
  { name: "R2 Storage", category: "Storage", status: "Operational", detail: "No known issues" },
  { name: "Basin", category: "Data", status: "Operational", detail: "No known issues" },
  { name: "Cloudflare One", category: "SASE / Zero Trust", status: "Operational", detail: "No known issues" },
];

const toneByStatus: Record<ServiceStatus, ProductBadgeTone> = {
  Operational: "success",
  "Degraded performance": "warning",
  "Under maintenance": "info",
};

function ServiceRowsSkeleton() {
  return (
    <div role="status" aria-label="Loading service statuses" className="divide-y divide-border">
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="grid h-16 grid-cols-[minmax(180px,1fr)_160px_220px] items-center gap-4 px-4">
          <ProductSkeleton className="h-4 w-40" />
          <ProductSkeleton className="h-4 w-24" />
          <ProductSkeleton className="h-6 w-36" />
        </div>
      ))}
      <span className="sr-only">Service status loading</span>
    </div>
  );
}

export function ServiceStatusPage() {
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState<FilterKey>("all");
  const rows = React.useMemo(() => {
    const keyword = query.trim().toLocaleLowerCase();
    return SERVICE_SNAPSHOT.filter((service) => {
      const matchesQuery = `${service.name} ${service.category}`.toLocaleLowerCase().includes(keyword);
      const matchesFilter = filter === "all" || (filter === "operational" ? service.status === "Operational" : service.status !== "Operational");
      return matchesQuery && matchesFilter;
    });
  }, [query, filter]);

  const clearFilters = () => { setQuery(""); setFilter("all"); };

  return (
    <ProductAppShell navGroups={NAV_GROUPS} activeNavId="/status/">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <header className="border-b border-border bg-surface-subtle">
          <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
            <div className="text-caption text-muted-foreground">Cloudflare / Operations</div>
            <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl font-emphasis tracking-tight text-foreground">Service status</h1>
                <p className="mt-2 max-w-2xl text-label text-muted-foreground">Review the health of Cloudflare services and find help if something is unavailable.</p>
              </div>
              <ProductBadge tone="neutral" withDot>Illustrative preview data</ProductBadge>
            </div>
          </div>
        </header>

        <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
          <section aria-labelledby="health-heading">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 id="health-heading" className="text-lg font-emphasis text-foreground">Current service health</h2>
                <p className="mt-1 text-caption text-muted-foreground">Static sample statuses for preview; this page is not connected to live telemetry.</p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-card border border-border bg-background px-3 py-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-status-success-fg" aria-hidden="true" />
                <span className="text-label font-emphasis text-foreground">All listed services operational</span>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter services by status">
                {([{ id: "all", label: "All services" }, { id: "operational", label: "Operational" }, { id: "issues", label: "Issues" }] as const).map((option) => (
                  <button key={option.id} type="button" aria-pressed={filter === option.id} onClick={() => setFilter(option.id)} className={filter === option.id ? "inline-flex h-7 items-center rounded-full border border-foreground bg-surface-panel px-3 text-caption font-emphasis text-foreground transition-all duration-fast ease-smooth hover:bg-surface-panel active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" : "inline-flex h-7 items-center rounded-full border border-border px-3 text-caption text-muted-foreground transition-all duration-fast ease-smooth hover:bg-surface-panel hover:text-foreground active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"}>{option.label}</button>
                ))}
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <ProductTextInput value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search services" placeholder="Search services" className="h-9 pl-9" />
              </div>
            </div>

            <div className="mt-4 overflow-x-auto border-y border-border">
              <table className="w-full min-w-[680px] border-collapse text-label">
                <thead>
                  <tr className="h-control border-b border-border text-caption text-muted-foreground">
                    <th scope="col" className="px-4 text-left font-normal">Service</th>
                    <th scope="col" className="px-4 text-left font-normal">Category</th>
                    <th scope="col" className="px-4 text-left font-normal">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((service) => (
                    <tr key={service.name} className="h-16">
                      <th scope="row" className="px-4 text-left font-medium text-foreground whitespace-nowrap">{service.name}</th>
                      <td className="px-4 text-muted-foreground whitespace-nowrap">{service.category}</td>
                      <td className="px-4">
                        <div className="flex items-center gap-3 whitespace-nowrap">
                          <ProductBadge tone={toneByStatus[service.status]} withDot>{service.status}</ProductBadge>
                          <span className="text-caption text-muted-foreground">{service.detail}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length === 0 && (
                <div className="py-8">
                  <ProductEmptyState title="No services found" description="Try another service name or clear the status filter." actionLabel="Clear filters" onAction={clearFilters} />
                </div>
              )}
            </div>
          </section>

          <section aria-labelledby="help-heading" className="border-t border-border pt-6">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"><CircleHelp className="h-4 w-4" aria-hidden="true" /></div>
              <div className="min-w-0">
                <h2 id="help-heading" className="text-lg font-emphasis text-foreground">If a service is unavailable</h2>
                <p className="mt-1 max-w-3xl text-label text-muted-foreground">Check the service status and follow these steps to narrow down the issue.</p>
              </div>
            </div>
            <ol className="mt-5 grid gap-4 md:grid-cols-3">
              <li className="border-l-2 border-border pl-4"><p className="text-label font-emphasis text-foreground">1. Check for an incident</p><p className="mt-1 text-caption leading-5 text-muted-foreground">Review current incidents and maintenance on the official Cloudflare status page.</p><a href="https://www.cloudflarestatus.com/" className="mt-2 inline-flex items-center gap-1 text-caption font-medium text-foreground underline underline-offset-4">Open status page <ExternalLink className="h-3 w-3" aria-hidden="true" /></a></li>
              <li className="border-l-2 border-border pl-4"><p className="text-label font-emphasis text-foreground">2. Verify your configuration</p><p className="mt-1 text-caption leading-5 text-muted-foreground">Check DNS records, routing, and recent configuration changes for the affected service.</p><a href="https://developers.cloudflare.com/" className="mt-2 inline-flex items-center gap-1 text-caption font-medium text-foreground underline underline-offset-4">Browse developer docs <ExternalLink className="h-3 w-3" aria-hidden="true" /></a></li>
              <li className="border-l-2 border-border pl-4"><p className="text-label font-emphasis text-foreground">3. Contact support</p><p className="mt-1 text-caption leading-5 text-muted-foreground">When the issue persists, share the affected service, time, and any Ray ID with your support contact.</p><a href="https://www.cloudflare.com/resource/contact-enterprise-sales/" className="mt-2 inline-flex items-center gap-1 text-caption font-medium text-foreground underline underline-offset-4">Contact Cloudflare <ExternalLink className="h-3 w-3" aria-hidden="true" /></a></li>
            </ol>
          </section>

          <section aria-labelledby="advanced-heading" className="overflow-hidden rounded-card bg-primary text-primary-foreground">
            <div className="grid gap-6 px-6 py-8 md:grid-cols-[1fr_auto] md:items-center md:px-8 md:py-10">
              <div className="max-w-3xl">
                <div className="mb-3 inline-flex items-center gap-2 text-caption font-medium text-primary-foreground/80"><Wifi className="h-4 w-4 shrink-0" aria-hidden="true" /> ADVANCED SERVICES</div>
                <h2 id="advanced-heading" className="text-2xl font-emphasis tracking-tight sm:text-3xl">A more resilient service experience</h2>
                <p className="mt-3 max-w-2xl text-label leading-6 text-primary-foreground/85">Upgrade to Advanced Services for a more stable, capable Cloudflare experience tailored to your team.</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <a href="https://www.cloudflare.com/plans/" className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary-foreground px-5 text-label font-emphasis text-primary transition-all duration-fast ease-smooth hover:opacity-90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground">Explore Advanced Services <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" /></a>
                <a href="https://www.cloudflare.com/resource/contact-enterprise-sales/" className="inline-flex h-11 items-center justify-center rounded-full border border-primary-foreground/40 px-5 text-label font-medium text-primary-foreground transition-all duration-fast ease-smooth hover:bg-primary-foreground/10 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground">Talk to an expert</a>
              </div>
            </div>
          </section>

          <div className="flex items-center gap-2 border-t border-border pt-4 text-caption text-muted-foreground"><ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />Preview only — connect a verified status feed before using these statuses operationally.</div>
        </div>
      </div>
    </ProductAppShell>
  );
}

export default ServiceStatusPage;
