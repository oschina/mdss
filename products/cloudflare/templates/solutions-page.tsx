import * as React from "react";
import { ProductAppShell } from "../blocks/app-shell";
import { MarketingHero, FeatureGrid, ClosingCta } from "../blocks/marketing-blocks";
export function SolutionsPage() { return <ProductAppShell activeNavId="/solutions/"><MarketingHero title="Cloudflare Solutions" description="Explore solution blueprints tailored to the workloads you are building on Cloudflare." /><FeatureGrid title="Solutions" columns={3} items={["Agentic Commerce"].map(title=>({title}))} /><ClosingCta title="Build without boundaries" description="Join thousands of developers who've eliminated infrastructure complexity and deployed globally with Cloudflare. Start building for free — no credit card required." /></ProductAppShell>; }
