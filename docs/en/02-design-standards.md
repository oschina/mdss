# 02. Why MDSS? (4-Layer Architecture & Comparison)

> **Stop prompting pixels. Ship on-brand UI with AI.**  
> Traditional design systems are reference manuals for humans. MDSS is an executable "design brain + visual QA inspector" for AI Agents.

---

## 1. 4-Layer Composable Asset Architecture

MDSS cleanly decouples universal UI craftsmanship from product-specific styling across **4 executable layers**:

<!-- layers-cards:en -->

```text
Tokens (Primitives & Semantic Variables)
  └──► Components (Custom Controllable Primitives: Select / Input / Button / Motion)
         └──► Blocks (Reusable Product Sections: AppShell / Footer / Hero / Pricing / DataTable)
                └──► Pages (Official Templates & Isolated Deliveries)
```

---

## 2. 5 Core Capabilities

1. **One-URL Onboarding**: No Figma files or long specs required upfront — live browser measurement captures colors, typography, SVG icons, double-layer frames, hover states, and motion.
2. **4-Layer Reuse, Multi-Page Consistency**: Every subsequent page automatically reuses the same AppShell, custom controls, and source locale instead of reinventing the brand every time.
3. **Onboard Once, Save More Every Time (Proven Token & Time Savings)**:
   - **>95% Input Context Compression**: ~**435 KB (~124K Tokens)** of full rules are deterministically indexed via `mdss-build.js --dense` down to **20 lines (~1.6 KB / ~480 Tokens)** per page;
   - **Direct Block `import` Reuse**: A multi-column animated `ProductAppShell` block is ~**69 KB (~2,000 lines)**. Later pages reuse it with one `import` instead of rewriting from scratch, cutting output tokens and rework dramatically.
4. **Automated Visual Loop, Zero Manual Pixel-Polishing**: Static rules + 6D full-node audit + 3×3 foreground diff heatmap + side-by-side Auto-Repair Loop catch and fix regressions before you even open the preview.
5. **Zero Platform Lock-In, Continuously Smarter**: Plain local files compatible with Codex / Claude Code / Cursor. Every correction becomes a permanent rule, and approved pages promote into official templates in one sentence.

---

## 3. Comparison (MDSS vs Alternatives)

| Alternative | Positioning / Common Pain Points | **MDSS Advantage** |
| :--- | :--- | :--- |
| **Bare AI Agent** | Guessing pixels via long prompts; drifting styles and generic AI feel; redrawing navbars & components every page burns tokens | **Measured Truth + 4-Layer Block Reuse**: ~1.6 KB on-demand context & direct Block imports — faster, cheaper, and more consistent over time |
| **Open Design** | Open-source local multi-media AI canvas (web/slides/images) focused on preset big-tech style packs (Apple/Stripe/Linear) for creative prototypes | **Faithful to Your Own Product DNA**: Never applies generic external skins; extracts 4-layer assets from your live URL with 6D visual regression |
| **Traditional UI Kits / Figma** | Specs written for humans; AI cannot reliably read or follow them, still requiring manual coding and visual QA | **Executable Design for AI**: Non-engineers ship clickable previews and production-grade code with zero CLI |
| **Hosted Prototype Tools (v0 / Bolt / Google Stitch)** | Generic templates that miss product details; even partially open-source tools bind you to platform accounts & cloud APIs | **100% Local & Open Assets**: No account or API lock-in, works with any Agent, all code and design assets remain private to your team |
