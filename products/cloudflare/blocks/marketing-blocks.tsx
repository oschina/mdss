import * as React from "react";

export interface MarketingHeroProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: { label: string; href?: string }[];
  tabs?: string[];
  activeTab?: string;
  onTabChange?: (tab: string) => void;
}

export function MarketingHero({
  eyebrow,
  title,
  description,
  actions = [],
  tabs = [],
  activeTab,
  onTabChange,
}: MarketingHeroProps) {
  const [internalTab, setInternalTab] = React.useState(tabs[0] || "");
  const tabRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const selectedTab = activeTab ?? internalTab;

  const selectTab = (tab: string, index?: number) => {
    if (activeTab === undefined) setInternalTab(tab);
    if (onTabChange) onTabChange(tab);
    if (typeof index === "number") {
      tabRefs.current[index]?.focus();
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (tabs.length <= 1) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = (idx + 1) % tabs.length;
      selectTab(tabs[next], next);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const prev = (idx - 1 + tabs.length) % tabs.length;
      selectTab(tabs[prev], prev);
    } else if (e.key === "Home") {
      e.preventDefault();
      selectTab(tabs[0], 0);
    } else if (e.key === "End") {
      e.preventDefault();
      selectTab(tabs[tabs.length - 1], tabs.length - 1);
    }
  };

  return (
    <section className="border-b border-border bg-background px-6 py-16 text-center md:py-24">
      <div className="mx-auto max-w-4xl">
        {eyebrow && <p className="mb-3 text-sm font-medium text-muted-foreground">{eyebrow}</p>}
        <h1 className="text-4xl font-semibold tracking-tight text-foreground md:text-6xl">{title}</h1>
        {description && <p className="mx-auto mt-5 max-w-3xl text-lg text-muted-foreground">{description}</p>}
        {actions.length > 0 && (
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {actions.map((a) => (
              <a
                key={a.label}
                href={a.href || "#"}
                className="inline-flex h-11 items-center justify-center rounded-full border border-border px-6 text-sm font-medium text-foreground transition-all duration-fast ease-smooth hover:border-foreground/40 hover:bg-muted active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                {a.label}
              </a>
            ))}
          </div>
        )}
        {tabs.length > 0 && (
          <div
            role="tablist"
            aria-label="Pricing categories"
            className="mx-auto mt-9 flex w-fit flex-wrap justify-center gap-1 rounded-full border border-border bg-surface-subtle p-1"
          >
            {tabs.map((tab, i) => {
              const isSelected = tab === selectedTab;
              return (
                <button
                  key={tab}
                  ref={(el) => {
                    tabRefs.current[i] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => selectTab(tab)}
                  onKeyDown={(e) => handleTabKeyDown(e, i)}
                  className={
                    isSelected
                      ? "rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-low transition-all duration-fast ease-smooth hover:bg-primary-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      : "rounded-full px-5 py-2.5 text-sm text-foreground transition-all duration-fast ease-smooth hover:bg-muted active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  }
                >
                  {tab}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export interface Plan {
  name: string;
  description: string;
  price: string;
  billing: string;
  action: string;
  href?: string;
}

export function PricingPlanGrid({ plans }: { plans: Plan[] }) {
  return (
    <section
      aria-label="Plans"
      className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-3 px-6 py-8 md:grid-cols-2 xl:grid-cols-4"
    >
      {plans.map((plan) => (
        <article
          key={plan.name}
          className="group flex min-h-60 flex-col rounded-card border border-border bg-background p-5 transition-all duration-normal ease-smooth hover:border-primary/70 hover:shadow-low"
        >
          <h2 className="text-lg font-medium text-foreground transition-colors duration-fast group-hover:text-primary">
            {plan.name}
          </h2>
          <p className="mt-1 min-h-12 text-sm text-muted-foreground">{plan.description}</p>
          <p className="mt-4 text-xl font-medium text-foreground">{plan.price}</p>
          <p className="text-sm text-muted-foreground">{plan.billing}</p>
          <a
            href={plan.href || "#"}
            className="mt-auto inline-flex h-10 items-center justify-center rounded-full border border-border px-4 text-sm font-medium text-foreground transition-all duration-fast ease-smooth group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground hover:bg-primary-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {plan.action}
          </a>
        </article>
      ))}
    </section>
  );
}

export interface Feature {
  title: string;
  description?: string;
  href?: string;
}

export function FeatureGrid({
  title,
  description,
  items,
  columns = 3,
}: {
  title?: string;
  description?: string;
  items: Feature[];
  columns?: 2 | 3 | 4;
}) {
  const cols =
    columns === 2
      ? "md:grid-cols-2"
      : columns === 4
        ? "md:grid-cols-2 xl:grid-cols-4"
        : "md:grid-cols-2 xl:grid-cols-3";
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-16">
      {title && <h2 className="text-3xl font-semibold tracking-tight text-foreground">{title}</h2>}
      {description && <p className="mt-3 max-w-3xl text-base text-muted-foreground">{description}</p>}
      <div className={`mt-8 grid grid-cols-1 gap-4 ${cols}`}>
        {items.map((item) => (
          <article
            key={item.title}
            className="group rounded-card border border-border bg-background p-6 transition-all duration-normal ease-smooth hover:border-primary/50 hover:shadow-low"
          >
            <h3 className="text-lg font-medium text-foreground">
              {item.href ? (
                <a
                  href={item.href}
                  className="inline-flex items-center transition-colors duration-fast ease-smooth hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {item.title}
                </a>
              ) : (
                item.title
              )}
            </h3>
            {item.description && <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.description}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}

export function ComparisonTable({
  title,
  description,
  items,
}: {
  title: string;
  description?: string;
  items: { name: string; detail: string }[];
}) {
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-16">
      <div className="mb-6">
        <h2 className="text-3xl font-semibold tracking-tight text-foreground">{title}</h2>
        {description && <p className="mt-2 text-muted-foreground">{description}</p>}
      </div>
      <div className="overflow-x-auto rounded-card border border-border">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-muted text-foreground">
            <tr>
              <th scope="col" className="px-5 py-3 font-medium">Product</th>
              <th scope="col" className="px-5 py-3 font-medium">Included usage</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.name} className="border-t border-border transition-colors duration-fast hover:bg-surface-subtle">
                <th scope="row" className="px-5 py-4 font-medium text-foreground">{item.name}</th>
                <td className="px-5 py-4 text-muted-foreground">{item.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function Testimonial({ quote, attribution, role }: { quote: string; attribution: string; role: string }) {
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-16">
      <figure className="grid gap-8 rounded-card border border-border bg-muted p-8 md:grid-cols-[1fr_auto] md:items-end">
        <blockquote className="text-2xl font-medium leading-relaxed text-foreground">{quote}</blockquote>
        <figcaption className="text-sm text-muted-foreground">
          <span className="block font-medium text-foreground">{attribution}</span>
          <span>{role}</span>
        </figcaption>
      </figure>
    </section>
  );
}

export function StatBand({
  title,
  description,
  stat,
  caption,
}: {
  title: string;
  description?: string;
  stat: string;
  caption?: string;
}) {
  return (
    <section className="border-y border-border bg-muted px-6 py-16">
      <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-[1fr_auto] md:items-center">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight text-foreground">{title}</h2>
          {description && <p className="mt-3 max-w-2xl text-muted-foreground">{description}</p>}
        </div>
        <div className="md:min-w-56 md:text-right">
          <p className="text-5xl font-semibold tracking-tight text-foreground">{stat}</p>
          {caption && <p className="mt-1 text-sm text-muted-foreground">{caption}</p>}
        </div>
      </div>
    </section>
  );
}

export function ClosingCta({
  title,
  description,
  actions = ["Start building for free", "View docs"],
}: {
  title: string;
  description?: string;
  actions?: string[];
}) {
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-16">
      <div className="rounded-card border border-border bg-muted px-6 py-14 text-center md:px-12">
        <h2 className="text-3xl font-semibold tracking-tight text-foreground">{title}</h2>
        {description && <p className="mx-auto mt-4 max-w-3xl text-muted-foreground">{description}</p>}
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          {actions.map((action, i) => (
            <a
              key={action}
              href="#"
              className={
                i === 0
                  ? "inline-flex h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground transition-all duration-fast ease-smooth hover:bg-primary-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  : "inline-flex h-11 items-center justify-center rounded-full border border-border bg-background px-6 text-sm font-medium text-foreground transition-all duration-fast ease-smooth hover:border-foreground/40 hover:bg-surface-panel active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              }
            >
              {action}
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
