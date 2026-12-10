# 05. Advanced Reference: CLI, MCP & FAQ

> Non-engineers can skip this page — plain natural language is all you need day to day. This page is a quick reference for frontend engineers and CI/CD integration.

---

## 1. Frequently Used CLI Commands (Pure Node.js)

```bash
# 1. One-command environment health check & auto-repair (Node / Chrome / workbench deps)
node scripts/doctor.js --fix

# 2. Onboard or incrementally update a product pack from URL (supports auth: --cdp-url / --storage-state / --interactive-login)
node scripts/onboard-product.js --id acme --name "Acme" --url "https://example.com"
node scripts/onboard-product.js --id acme --name "Acme" --url "https://console.example.com" --storage-state /tmp/auth.json
node scripts/onboard-product.js --id acme --update --url "https://example.com" --force-override

# 3. Deterministic on-demand context retrieval (--dense recommended: ~1.6 KB / 20 lines)
node scripts/mdss-build.js "Billing reconciliation list" --product finledger --dense

# 4. Strict static QA + 6+1 batch render & motion verification
node scripts/verify-page.js output/acme/status/page.tsx --product acme --strict
node scripts/verify-render.js products/acme/blocks/app-shell.tsx --product acme --snapshot app-shell --all-states --verify-motion

# 5. Build standalone preview + desktop/mobile multi-state self-check
node scripts/preview-page.js output/acme/status/page.tsx --product acme --build --verify-states

# 6. Launch product Storybook / promote official template / rollback
node scripts/storybook-product.js dev acme
node scripts/evolve-pack.js promote-template --product acme --name status --file output/acme/status/page.tsx --desc "Status Monitor"
node scripts/evolve-pack.js rollback --product acme
```

---

## 2. Standard MCP Server Integration

Add to your Cursor / Claude Code / Codex / Antigravity MCP config:

```json
{
  "mcpServers": {
    "mdss-design-engine": {
      "command": "node",
      "args": ["/your/local/path/MDSS/scripts/mcp-server.js"]
    }
  }
}
```

This immediately exposes 5 standard tools: `mdss_list_products`, `mdss_plan_page`, `mdss_verify_page`, `mdss_evolve_rule`, and `mdss_scan_repo`.

---

## 3. Frequently Asked Questions (FAQ)

**Q1: The reference site is in English, I prompted in Chinese, why was an English page generated?**  
By design: to avoid jarring mixed-language UI (English navbar + Chinese body), MDSS defaults to `manifest.defaultLocale` (the source site's language). To generate a Chinese version, simply say *"Make it in Chinese"* in your prompt (pass `--locale zh-CN` during QA).

**Q2: Why does first-time onboarding take 10–15 minutes while later pages take only a few minutes?**  
First-time onboarding launches a live browser to measure Tokens, SVG icons, nested frames, hover states, and motion, then runs the side-by-side auto-repair loop (a one-time investment). After that, new pages load ~1.6 KB of context and reuse thousands of lines of Blocks via `import`, slashing both time and token cost.

**Q3: What if the source site requires login or has CAPTCHAs?**  
MDSS natively supports three authenticated capture modes for deterministic Phase 1 onboarding: pass `--cdp-url http://127.0.0.1:9222` to reuse an already logged-in Chrome session, `--storage-state /path/to/state.json` to import Cookies / LocalStorage, or `--interactive-login` to complete login/CAPTCHA manually before automatic handoff. All saved text, HTML, CSS, URLs, and JSON artifacts pass through an automatic PII & secret redaction guard (visually review screenshots before committing private console packs).

**Q4: What AI models are recommended?**  
Because MDSS relies on multi-step tool calls and visual inspection of side-by-side diff screenshots, pair Codex / Claude Code / Cursor with a **frontier multimodal Coding model** (e.g., Claude / GPT / Gemini flagship models).

**Q5: How are commercial paid fonts handled?**  
MDSS never copies commercial font binaries. Local previews use open-source fallback stacks with `size-adjust` metric calibration. If your team owns a license, drop the `.woff2` files into `products/<id>/source/fonts/` and rebuild for seamless rendering.
