import * as React from "react";
import { ProductAppShell } from "../blocks/app-shell";
import { MarketingHero, FeatureGrid, ClosingCta } from "../blocks/marketing-blocks";
export function ResourcesPage() { return <ProductAppShell activeNavId="/resource-hub/"><MarketingHero title="Cloudflare Resources" description="Find the docs, guides, and learning materials to design, ship, and scale on Cloudflare." /><FeatureGrid title="Developer Documentation" columns={3} items={["Documentation","Guides","Learning materials"].map(title=>({title}))} /><ClosingCta title="Build without boundaries" description="Join thousands of developers who've eliminated infrastructure complexity and deployed globally with Cloudflare. Start building for free — no credit card required." /></ProductAppShell>; }
