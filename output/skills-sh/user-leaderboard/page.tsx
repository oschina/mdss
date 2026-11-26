import * as React from "react";
import { ArrowDown, ArrowUp, ExternalLink, Search } from "lucide-react";
import { ProductAppShell, DEFAULT_NAV_GROUPS, type ShellNavGroup } from "../../../products/skills-sh/blocks/app-shell";
import { ProductAvatar } from "../../../products/skills-sh/components/data-display";
import { ProductButton } from "../../../products/skills-sh/components/actions";
import { ProductEmptyState, ProductSkeleton } from "../../../products/skills-sh/components/feedback";
import { ProductSelect, ProductTextInput } from "../../../products/skills-sh/components/forms";

type Creator = {
  handle: string;
  skillCount: number;
  installs: number;
  skills: string[];
};

// Aggregated from the five skill rows present in the captured Skills.sh homepage snapshot.
const CREATOR_SNAPSHOT: Creator[] = [
  { handle: "vercel-labs", skillCount: 2, installs: 6_200_000, skills: ["find-skills", "agent-browser"] },
  { handle: "heygen-com", skillCount: 2, installs: 3_400_000, skills: ["hyperframes-cli", "hyperframes"] },
  { handle: "designed-by-ai", skillCount: 1, installs: 1_600_000, skills: ["design-mobile-apps"] },
];

const NAV_GROUPS: ShellNavGroup[] = DEFAULT_NAV_GROUPS.map((group, index) =>
  index === 0
    ? { ...group, items: [...group.items, { id: "/users", label: "Users" }] }
    : group
);

type LoadState = "loading" | "ready" | "error";
type SortMode = "installs" | "name";

function formatInstalls(value: number) {
  return `${(value / 1_000_000).toFixed(1)}M`;
}

function CreatorTableSkeleton() {
  return (
    <div role="status" aria-label="Loading creator rankings" className="divide-y divide-border">
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="grid h-16 grid-cols-[56px_minmax(220px,1fr)_120px_140px] items-center gap-4 px-4">
          <ProductSkeleton className="h-4 w-6" />
          <div className="flex items-center gap-3"><ProductSkeleton className="h-9 w-9 rounded-full" /><ProductSkeleton className="h-4 w-36" /></div>
          <ProductSkeleton className="ml-auto h-4 w-8" />
          <ProductSkeleton className="ml-auto h-4 w-16" />
        </div>
      ))}
      <span className="sr-only">Creator rankings loading</span>
    </div>
  );
}

export function UserLeaderboardPage() {
  const [activeNav, setActiveNav] = React.useState("/users");
  const [query, setQuery] = React.useState("");
  const [sortMode, setSortMode] = React.useState<SortMode>("installs");
  const [loadState, setLoadState] = React.useState<LoadState>("loading");
  const [creators, setCreators] = React.useState<Creator[]>([]);

  const loadSnapshot = React.useCallback(async () => {
    setLoadState("loading");
    try {
      // The static handoff uses the captured source snapshot; this boundary is ready for a live API.
      const rows = await Promise.resolve(CREATOR_SNAPSHOT);
      setCreators(rows);
      setLoadState("ready");
    } catch {
      setLoadState("error");
    }
  }, []);

  React.useEffect(() => {
    const timer = window.setTimeout(() => void loadSnapshot(), 320);
    return () => window.clearTimeout(timer);
  }, [loadSnapshot]);

  const rows = React.useMemo(() => {
    const keyword = query.trim().toLocaleLowerCase();
    const filtered = creators.filter((creator) =>
      `${creator.handle} ${creator.skills.join(" ")}`.toLocaleLowerCase().includes(keyword)
    );
    return [...filtered].sort((a, b) =>
      sortMode === "installs" ? b.installs - a.installs : a.handle.localeCompare(b.handle)
    );
  }, [creators, query, sortMode]);

  return (
    <ProductAppShell navGroups={NAV_GROUPS} activeNavId={activeNav} onSelectNav={setActiveNav}>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <header className="border-b border-border">
          <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
            <div className="text-caption text-muted-foreground">Community / Rankings</div>
            <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl font-emphasis tracking-tight text-foreground">Top creators</h1>
                <p className="mt-2 max-w-2xl text-label text-muted-foreground">
                  Creators ranked by combined installs across their skills.
                </p>
              </div>
              <div className="flex items-center gap-2 text-caption text-muted-foreground" aria-label="Snapshot coverage">
                <span className="font-mono tabular-nums text-foreground">3</span> creators
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-foreground">5</span> skills sampled
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
          <section aria-label="Creator ranking controls" className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <label className="relative block w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <ProductTextInput
                aria-label="Search creators or skills"
                placeholder="Search creators or skills..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="pl-9"
              />
            </label>
            <div className="flex items-center gap-2">
              <span className="text-caption text-muted-foreground">Sort by</span>
              <ProductSelect
                aria-label="Sort creators"
                value={sortMode}
                onChange={(value) => setSortMode(value as SortMode)}
                className="w-40"
                options={[{ value: "installs", label: "Most installs" }, { value: "name", label: "Creator name" }]}
              />
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-2 py-4 text-caption text-muted-foreground">
            <span>{rows.length} {rows.length === 1 ? "creator" : "creators"}</span>
            <span>All time · Homepage snapshot sample</span>
          </div>

          {loadState === "loading" ? (
            <div className="overflow-hidden"><CreatorTableSkeleton /></div>
          ) : loadState === "error" ? (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 border-y border-border text-center">
              <p className="text-label font-medium text-foreground">Creator rankings could not be loaded</p>
              <p className="max-w-sm text-caption text-muted-foreground">Your search is still here. Try loading the snapshot again.</p>
              <ProductButton variant="secondary" size="sm" onClick={() => void loadSnapshot()}>Retry</ProductButton>
            </div>
          ) : rows.length === 0 ? (
            <div className="py-4">
              <ProductEmptyState
                title="No creators found"
                description="Try another creator name or skill, or clear your search."
                actionLabel="Clear search"
                onAction={() => setQuery("")}
              />
            </div>
          ) : (
            <div className="w-full overflow-x-auto" role="region" aria-label="Creator rankings table" tabIndex={0}>
              <table className="w-full min-w-[680px] border-collapse text-label">
                <thead>
                  <tr className="h-10 border-b border-border text-caption text-muted-foreground">
                    <th scope="col" className="w-20 px-4 text-left font-normal">Rank</th>
                    <th scope="col" className="px-3 text-left font-normal">Creator</th>
                    <th scope="col" className="w-36 px-3 text-right font-normal">Skills</th>
                    <th scope="col" className="w-40 px-4 text-right font-normal">Installs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((creator, index) => (
                    <tr key={creator.handle} className="h-16 transition-colors hover:bg-surface-subtle">
                      <td className="whitespace-nowrap px-4 font-mono text-caption tabular-nums text-muted-foreground">{String(index + 1).padStart(2, "0")}</td>
                      <td className="whitespace-nowrap px-3">
                        <a className="group inline-flex items-center gap-3 text-foreground" href={`https://github.com/${creator.handle}`} target="_blank" rel="noreferrer">
                          <ProductAvatar initials={creator.handle.slice(0, 2).toUpperCase()} title={creator.handle} size="md" />
                          <span className="font-medium">{creator.handle}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
                          <span className="sr-only">Open GitHub profile</span>
                        </a>
                      </td>
                      <td className="whitespace-nowrap px-3 text-right font-mono tabular-nums text-muted-foreground">{creator.skillCount}</td>
                      <td className="whitespace-nowrap px-4 text-right font-mono tabular-nums text-foreground">
                        <span className="inline-flex items-center justify-end gap-1.5">
                          {index === 0 ? <ArrowUp className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="Highest ranked" /> : <ArrowDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />}
                          {formatInstalls(creator.installs)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-3 text-caption text-muted-foreground">
                <span>Rankings are aggregated from the five skill rows captured in the homepage snapshot.</span>
                <span className="font-mono tabular-nums">{rows.length} of 3</span>
              </div>
            </div>
          )}
          <p className="mt-6 max-w-3xl text-micro leading-relaxed text-muted-foreground">
            Install totals represent the captured sample only, not each creator’s full catalog. Live creator totals require an upstream aggregation source.
          </p>
        </main>
      </div>
    </ProductAppShell>
  );
}

export default UserLeaderboardPage;
