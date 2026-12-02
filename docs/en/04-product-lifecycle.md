# 04. Team Collaboration & Continuous Evolution

> MDSS is not a one-off screenshot generator — it is a living design asset library that **learns your product better every day**.

---

## 1. How Each Role Uses MDSS

| Role | What You Do | What You Get Immediately |
| :--- | :--- | :--- |
| **Product Manager (PM)** | Share a reference URL + describe the new page in one sentence | An on-brand, clickable static prototype (`preview/index.html`) ready for design & stakeholder review |
| **UI / UX Designer** | Review Tokens, AppShell, and component state matrices in Storybook; give plain-language feedback on anything off | Feedback becomes permanent rules; edit `tokens.json` once to re-theme everything without worrying about AI repeating mistakes |
| **Operations** | Describe a campaign landing page, promo hub, or metrics view in plain language | Ship on-brand clickable previews right away without waiting in design or engineering queues |
| **Frontend Engineer** | Reuse clean React + Tailwind code from `output/`, or bundle templates & dependencies with `--bundle` | Eliminates repetitive boilerplate for shells, custom selects, focus rings, and 4-state skeletons |

---

## 2. Four Virtuous Loops That Compound Value

1. **Isolated Output Sandbox**: Daily page generations always write to `output/<product-id>/<page-name>/` and never pollute official assets in `products/<product-id>/`.
2. **One-Sentence Promotion to Official Library**: Once approved, tell your Agent *"This page looks great, promote it to our product template library"* — MDSS runs strict QA and promotes it into official `templates/` or `blocks/`.
3. **Every Correction Becomes a Permanent Rule**: Spot a detail that doesn't match team conventions (e.g., currency formatting or button order)? Tell the Agent *"Save this as a product rule"* and every future page obeys it automatically.
4. **4-Tier Authority + One-Click Rollback**: Styling strictly follows `human > official (Figma/Docs) > measured (Browser) > inferred (Defaults)` so human decisions are never silently overwritten; local snapshots are taken before every promotion for instant rollback.

---

## 3. Minimal Beta Feedback Template (4 Fields)

Encountered an issue or want a new capability during Beta? Copy these 4 lines:

```text
1. Test URL + Original Prompt:
2. Agent Used (Codex / Claude Code / Cursor) + Approximate Duration:
3. Rating (1–5) + Top 1–3 Visual/Interaction Issues (with screenshots):
4. Top Capability You Want Prioritized Next:
```
