# 01. 3-Min Quickstart (Zero CLI)

> **No terminal windows, no commands to memorize, no product IDs to type.**  
> Whether you are a **designer, product manager, operations specialist, or engineer**, all you need is **Codex / Claude Code / Cursor** — speak in plain English to clone, set up, onboard, and preview clickable pages end-to-end.

---

## 1. Copy One of These 4 Minimal Prompts

### Scenario 1: First-Time Use (Clone + Setup + Onboard + Page, All-in-One)
Open Codex / Claude Code / Cursor in any empty folder and send:
```text
Clone https://github.com/oschina/mdss.git locally and initialize the environment (or pull latest if it already exists), then use MDSS to onboard https://www.cloudflare.com/plans/ and generate an "Edge AI Service Status Monitor" page with a clickable preview.
```
*The Agent automatically clones the repo, runs `doctor.js --fix` to inspect and repair local dependencies, onboards the product pack, runs the visual auto-repair loop, and delivers a clickable preview. (China mainland mirror: replace the URL with `https://gitee.com/oschina/mdss.git`.)*

### Scenario 2: Repo Already Cloned — 0 to 1 Onboard + Page
```text
Reference https://example.com, onboard the product pack and generate a "Customer Billing & Invoices" page.
```

### Scenario 3: Onboard a Product Design Pack Only
```text
Create a product design pack from https://example.com.
```
*Once finished, the Agent reports the generated product ID and Storybook showcase entry.*

### Scenario 4: Generate a New Page from an Existing Pack (Fastest & Cheapest)
```text
Using the <product-id> pack, generate an "API Keys Management" page.
```

> **Not sure what to type?** Just say `I want to try MDSS`, and the Agent will guide you through a 3-step interactive walkthrough.

---

## 2. How to Review & Iterate?

1. **Open the Clickable Preview**: Every delivery includes `output/<product-id>/<page-name>/preview/index.html`. Double-click it to test full interactions and transitions in your browser.
2. **Iterate in Plain Language**:
   - Switch language: `Translate this page into Chinese` / `Keep this page in English`
   - Adjust layout or copy: `Replace the right chart with a line chart and add a filter bar at the top`
   - Promote to library: `This page looks great — promote it into our official product templates`
3. **Default Locale Behavior**: New pages automatically match the reference URL's source language (e.g., an English site generates an English page so the navbar and body never clash). Just mention a target language in your prompt whenever you want to override it.

---

## 3. Current Beta Boundaries (Good to Know)

| Dimension | Current Status |
| :--- | :--- |
| **Best-Fit Sites** | Public marketing sites, SaaS product pages, developer portals, and public consoles (light/dark themes, EN/ZH) |
| **Login / CAPTCHA Portals** | Natively supports authenticated capture via `--cdp-url` (reuse a logged-in Chrome session), `--storage-state` (import Cookies / Storage State), or `--interactive-login` (human login/CAPTCHA handoff), with automatic PII & secret redaction before saving artifacts |
| **Recommended AI Models** | Because MDSS relies on multi-step tool calls and visual inspection of side-by-side diff screenshots, pair Codex / Claude Code / Cursor with a **frontier multimodal Coding model** (e.g., Claude / GPT / Gemini flagship models) |
| **Commercial Paid Fonts** | Never pirates commercial font binaries; local previews use metric-calibrated open-source fallbacks |
| **Default Output Stack** | **React 18 + Tailwind CSS v3** (bundled with a standalone clickable HTML preview) |
| **Typical Duration** | First-time 0→1 (onboard + page): **10–15 min**; subsequent pages reusing the pack: **3–5 min** |
