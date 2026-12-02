#!/usr/bin/env node

/**
 * MDSS Docs & Landing Site Builder — 高颜值单文件产品官网 + 交互式文档站生成器
 * ============================================================
 * 纯原生 Node.js（零第三方依赖）。
 * 将 MDSS/docs/01-*.md ~ 05-*.md 自动编译为单一自包含静态网页 MDSS/docs/index.html：
 *   - Linear / Vercel 极简现代设计工具风（默认浅色，支持亮/暗双主题）
 *   - 产品首页（Hero + 积木棱镜 Logo + 4 层架构与实测数据 + 交互式一键 Prompt 生成器 + 5 大特点 + 4 维对比矩阵 + 三栏路线图 + 内测反馈一键复制）
 *   - 精致文档中心（5 篇精简文档 + 实时搜索 + 代码块一键复制 + 上下篇导航）
 *   - 支持 --check 校验 index.html 是否与 Markdown 源文档同步
 */

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..');
const DOCS_DIR = path.join(REPO_ROOT, 'docs');
const OUTPUT_HTML = path.join(DOCS_DIR, 'index.html');

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderInline(text) {
  const codeSlots = [];
  let s = text.replace(/`([^`]+)`/g, (_, code) => {
    const idx = codeSlots.length;
    codeSlots.push(`<code>${escapeHtml(code)}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  s = escapeHtml(s);
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
    const safeHref = href.trim();
    if (/^\.\/?\d{2}-[a-z0-9-]+\.md$/i.test(safeHref) || /^\d{2}-[a-z0-9-]+\.md$/i.test(safeHref)) {
      const slug = safeHref.replace(/^\.\//, '').replace(/\.md$/i, '');
      return `<a href="#doc/${slug}" data-doc-link="${slug}">${label}</a>`;
    }
    const target = /^https?:\/\//i.test(safeHref) ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${safeHref}"${target}>${label}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');

  s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeSlots[Number(idx)]);
  return s;
}

function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    const fenceMatch = line.match(/^```([a-zA-Z0-9_-]*)\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || 'text';
      const buf = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        buf.push(lines[i]);
        i++;
      }
      i++;
      const rawCode = buf.join('\n');
      out.push(
        `<div class="code-block"><div class="code-head"><span class="code-lang">${escapeHtml(lang)}</span><button type="button" class="copy-code-btn" data-copy-code="${escapeHtml(rawCode)}">复制</button></div><pre><code>${escapeHtml(rawCode)}</code></pre></div>`
      );
      continue;
    }

    if (line.trim() === '') {
      i++;
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line.trim())) {
      out.push('<hr />');
      i++;
      continue;
    }

    const hMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const rawTitle = hMatch[2].trim();
      const id = rawTitle
        .toLowerCase()
        .replace(/[^\w\u4e00-\u9fa5-]+/g, '-')
        .replace(/^-+|-+$/g, '');
      out.push(`<h${level} id="${escapeHtml(id)}">${renderInline(rawTitle)}</h${level}>`);
      i++;
      continue;
    }

    if (line.startsWith('>')) {
      const buf = [];
      while (i < lines.length && lines[i].startsWith('>')) {
        buf.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      out.push(`<blockquote>${buf.map((l) => renderInline(l)).join('<br />')}</blockquote>`);
      continue;
    }

    if (line.includes('|') && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])) {
      const splitRow = (r) =>
        r
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const headers = splitRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        rows.push(splitRow(lines[i]));
        i++;
      }
      out.push(
        `<div class="table-wrap"><table><thead><tr>${headers
          .map((h) => `<th>${renderInline(h)}</th>`)
          .join('')}</tr></thead><tbody>${rows
          .map((r) => `<tr>${r.map((c) => `<td>${renderInline(c)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table></div>`
      );
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ''));
        i++;
      }
      out.push(`<ul>${items.map((it) => `<li>${renderInline(it)}</li>`).join('')}</ul>`);
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i++;
      }
      out.push(`<ol>${items.map((it) => `<li>${renderInline(it)}</li>`).join('')}</ol>`);
      continue;
    }

    const para = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,4}\s+|```|>|-{3,}$|\s*[-*]\s+|\s*\d+\.\s+)/.test(lines[i])
    ) {
      para.push(lines[i].trim());
      i++;
    }
    out.push(`<p>${renderInline(para.join(' '))}</p>`);
  }

  return out.join('\n');
}

function loadDocs() {
  if (!fs.existsSync(DOCS_DIR)) return [];
  const files = fs
    .readdirSync(DOCS_DIR)
    .filter((f) => /^\d{2}-[a-z0-9-]+\.md$/i.test(f))
    .sort();

  return files.map((file) => {
    const slug = file.replace(/\.md$/i, '');
    const raw = fs.readFileSync(path.join(DOCS_DIR, file), 'utf8');
    const titleMatch = raw.match(/^#\s+(.+)$/m);
    const title = titleMatch ? titleMatch[1].trim() : slug;
    const html = renderMarkdown(raw);
    const plainText = raw.replace(/[`#*>\-|]/g, ' ').replace(/\s+/g, ' ').trim();
    return { slug, file, title, html, plainText };
  });
}

function buildHtml(docs) {
  const docsJson = JSON.stringify(docs).replace(/</g, '\\u003c');
  const logoSvg = `<svg viewBox="0 0 40 40" width="28" height="28" fill="none" aria-hidden="true"><rect x="2" y="2" width="36" height="36" rx="9" fill="currentColor"/><rect x="8" y="25" width="10" height="6" rx="2" fill="var(--bg)" fill-opacity="0.32"/><rect x="20" y="25" width="12" height="6" rx="2" fill="var(--bg)" fill-opacity="0.52"/><rect x="8" y="17" width="10" height="6" rx="2" fill="var(--bg)" fill-opacity="0.72"/><rect x="20" y="17" width="12" height="6" rx="2" fill="var(--bg)" fill-opacity="0.92"/><rect x="8" y="9" width="15" height="6" rx="2" fill="var(--bg)"/><rect x="25" y="9" width="7" height="6" rx="2" fill="var(--accent)"/></svg>`;

  return `<!DOCTYPE html>
<html lang="zh-CN" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>MDSS — Stop prompting pixels. Ship on-brand UI with AI.</title>
  <style>
    :root {
      --bg: #ffffff;
      --bg-subtle: #fafafa;
      --bg-card: #ffffff;
      --fg: #09090b;
      --fg-muted: #52525b;
      --fg-subtle: #71717a;
      --border: #e4e4e7;
      --border-strong: #d4d4d8;
      --accent: #2563eb;
      --accent-soft: #eff6ff;
      --accent-fg: #1d4ed8;
      --code-bg: #f4f4f5;
      --shadow-sm: 0 1px 2px rgba(9, 9, 11, 0.04);
      --shadow-md: 0 12px 32px -12px rgba(9, 9, 11, 0.08), 0 2px 6px rgba(9, 9, 11, 0.03);
      --ok: #15803d;
      --ok-soft: #f0fdf4;
      --warn: #b45309;
      --warn-soft: #fffbeb;
    }
    html.dark {
      --bg: #09090b;
      --bg-subtle: #111113;
      --bg-card: #141417;
      --fg: #fafafa;
      --fg-muted: #a1a1aa;
      --fg-subtle: #71717a;
      --border: #27272a;
      --border-strong: #3f3f46;
      --accent: #3b82f6;
      --accent-soft: rgba(59, 130, 246, 0.14);
      --accent-fg: #93c5fd;
      --code-bg: #18181b;
      --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.35);
      --shadow-md: 0 16px 40px -12px rgba(0, 0, 0, 0.55);
      --ok: #4ade80;
      --ok-soft: rgba(34, 197, 94, 0.12);
      --warn: #fbbf24;
      --warn-soft: rgba(245, 158, 11, 0.12);
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: var(--bg);
      color: var(--fg);
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", "Segoe UI", sans-serif;
      font-size: 15px;
      line-height: 1.65;
      -webkit-font-smoothing: antialiased;
    }
    a { color: inherit; text-decoration: none; }
    button, input { font-family: inherit; }

    /* Sticky Top Header */
    .topbar {
      position: sticky;
      top: 0;
      z-index: 40;
      height: 60px;
      border-bottom: 1px solid var(--border);
      background: color-mix(in srgb, var(--bg) 88%, transparent);
      backdrop-filter: blur(12px);
    }
    .topbar-inner {
      max-width: 1160px;
      height: 100%;
      margin: 0 auto;
      padding: 0 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-weight: 700;
      font-size: 16px;
      letter-spacing: -0.02em;
      cursor: pointer;
    }
    .beta-pill {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
      background: var(--accent-soft);
      color: var(--accent-fg);
      border: 1px solid color-mix(in srgb, var(--accent) 25%, transparent);
    }
    .nav-links {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .nav-btn {
      border: 0;
      background: transparent;
      color: var(--fg-muted);
      font-size: 13.5px;
      font-weight: 500;
      padding: 6px 12px;
      border-radius: 8px;
      cursor: pointer;
      transition: background 150ms ease, color 150ms ease;
    }
    .nav-btn:hover { background: var(--bg-subtle); color: var(--fg); }
    .nav-btn.active { background: var(--code-bg); color: var(--fg); }
    .top-actions { display: flex; align-items: center; gap: 8px; }
    .icon-btn {
      width: 34px;
      height: 34px;
      padding: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--bg-card);
      color: var(--fg-muted);
      cursor: pointer;
      transition: border-color 150ms ease, color 150ms ease, background 150ms ease;
    }
    .icon-btn:hover { border-color: var(--border-strong); color: var(--fg); background: var(--bg-subtle); }

    /* Shared Container */
    .container { max-width: 1120px; margin: 0 auto; padding: 0 24px; }
    .hidden { display: none !important; }

    /* Landing Hero */
    .hero {
      padding: 72px 0 52px;
      border-bottom: 1px solid var(--border);
      background-image: radial-gradient(color-mix(in srgb, var(--border) 85%, transparent) 1px, transparent 1px);
      background-size: 24px 24px;
    }
    .hero-eyebrow {
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px;
      color: var(--fg-muted);
      background: var(--bg-card);
      border: 1px solid var(--border);
      padding: 6px 14px;
      border-radius: 999px;
      box-shadow: var(--shadow-sm);
    }
    .agent-chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      color: var(--fg);
      font-weight: 500;
    }
    .agent-chip svg { width: 14px; height: 14px; flex-shrink: 0; }
    .agent-sep { color: var(--border-strong); user-select: none; }
    .hero-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); }
    .hero h1 {
      margin: 20px 0 16px;
      font-size: clamp(32px, 5vw, 52px);
      line-height: 1.1;
      letter-spacing: -0.035em;
      font-weight: 700;
      max-width: 820px;
    }
    .hero-sub {
      margin: 0;
      max-width: 720px;
      font-size: 17px;
      line-height: 1.65;
      color: var(--fg-muted);
    }
    .hero-cta {
      margin-top: 28px;
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    .btn-primary {
      height: 42px;
      padding: 0 20px;
      border-radius: 10px;
      border: 1px solid var(--accent);
      background: var(--accent);
      color: #ffffff;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      transition: opacity 150ms ease, transform 150ms ease;
    }
    .btn-primary:hover { opacity: 0.92; }
    .btn-primary:active { transform: scale(0.985); }
    .btn-secondary {
      height: 42px;
      padding: 0 20px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--bg-card);
      color: var(--fg);
      font-size: 14px;
      font-weight: 500;
      cursor: pointer;
      transition: border-color 150ms ease, background 150ms ease;
    }
    .btn-secondary:hover { border-color: var(--border-strong); background: var(--bg-subtle); }

    /* 4-Layer Strip & Metrics */
    .layers-strip {
      margin-top: 40px;
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
    }
    .layer-card {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 14px 16px;
      box-shadow: var(--shadow-sm);
    }
    .layer-step {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      color: var(--accent-fg);
      font-weight: 600;
    }
    .layer-name { font-size: 15px; font-weight: 600; margin: 4px 0 2px; }
    .layer-desc { font-size: 12.5px; color: var(--fg-muted); margin: 0; }

    /* Sections */
    .section { padding: 64px 0; border-bottom: 1px solid var(--border); }
    .section:last-child { border-bottom: 0; }
    .section-head { max-width: 680px; margin-bottom: 32px; }
    .section-head-row {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 20px;
      flex-wrap: wrap;
      margin-bottom: 28px;
    }
    .section-head-row .section-head { margin-bottom: 0; }
    .pro-link-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 36px;
      padding: 0 14px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--bg-card);
      color: var(--fg-muted);
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      white-space: nowrap;
      transition: border-color 150ms ease, color 150ms ease, background 150ms ease;
    }
    .pro-link-btn:hover {
      border-color: var(--border-strong);
      color: var(--fg);
      background: var(--bg-subtle);
    }
    .section-kicker {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px;
      font-weight: 600;
      color: var(--accent-fg);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .section-head h2 {
      margin: 8px 0 8px;
      font-size: 28px;
      letter-spacing: -0.025em;
      line-height: 1.25;
    }
    .section-head p { margin: 0; color: var(--fg-muted); font-size: 15px; }

    /* Interactive Prompt Builder */
    .wizard-box {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 24px;
      box-shadow: var(--shadow-md);
    }
    .wizard-tabs {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 8px;
      margin-bottom: 16px;
    }
    .wizard-tab {
      border: 1px solid var(--border);
      background: var(--bg-subtle);
      color: var(--fg-muted);
      padding: 7px 14px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      transition: all 150ms ease;
    }
    .wizard-tab.active {
      background: var(--fg);
      color: var(--bg);
      border-color: var(--fg);
    }
    .wizard-inputs {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
      margin-bottom: 18px;
    }
    .field label {
      display: block;
      font-size: 12.5px;
      font-weight: 500;
      color: var(--fg-muted);
      margin-bottom: 6px;
    }
    .field input {
      width: 100%;
      height: 38px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--bg);
      color: var(--fg);
      padding: 0 12px;
      font-size: 13.5px;
      outline: none;
      transition: border-color 150ms ease, box-shadow 150ms ease;
    }
    .field input:focus {
      border-color: var(--accent);
      box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 20%, transparent);
    }
    .prompt-output {
      background: var(--bg-subtle);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 16px 18px;
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
    }
    .prompt-text {
      margin: 0;
      font-size: 14.5px;
      line-height: 1.65;
      color: var(--fg);
      word-break: break-word;
    }
    .copy-pill {
      shrink: 0;
      flex-shrink: 0;
      height: 34px;
      padding: 0 14px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--bg-card);
      color: var(--fg);
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
    }
    .copy-pill:hover { border-color: var(--border-strong); }

    /* 5 Features Grid */
    .features-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
    }
    .feature-card {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 20px;
      transition: border-color 160ms ease;
    }
    .feature-card:hover { border-color: var(--border-strong); }
    .feature-card.wide { grid-column: span 2; }
    .feature-num {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px;
      color: var(--accent-fg);
      font-weight: 600;
    }
    .feature-card h3 { margin: 8px 0 8px; font-size: 16.5px; letter-spacing: -0.015em; }
    .feature-card p { margin: 0; font-size: 13.5px; color: var(--fg-muted); line-height: 1.65; }
    .stat-row {
      margin-top: 14px;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .stat-chip {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px;
      padding: 4px 10px;
      border-radius: 6px;
      background: var(--accent-soft);
      color: var(--accent-fg);
      font-weight: 600;
    }

    /* Comparison Table */
    .cmp-wrap {
      overflow-x: auto;
      border: 1px solid var(--border);
      border-radius: 14px;
      background: var(--bg-card);
    }
    .cmp-table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
    .cmp-table th, .cmp-table td {
      padding: 14px 16px;
      text-align: left;
      border-bottom: 1px solid var(--border);
      vertical-align: top;
    }
    .cmp-table tr:last-child td { border-bottom: 0; }
    .cmp-table th {
      background: var(--bg-subtle);
      font-weight: 600;
      color: var(--fg-muted);
      font-size: 12.5px;
    }
    .cmp-table td.mdss-col, .cmp-table th.mdss-col {
      background: color-mix(in srgb, var(--accent-soft) 55%, var(--bg-card));
      color: var(--fg);
    }
    .cmp-table th.mdss-col { color: var(--accent-fg); }

    /* Benchmark Showcase */
    .bench-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 20px;
    }
    .bench-tag {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px;
      padding: 4px 10px;
      border-radius: 6px;
      border: 1px solid var(--border);
      background: var(--bg-subtle);
      color: var(--fg-muted);
    }
    .bench-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 20px;
    }
    .bench-card {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 22px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .bench-card.mdss-win {
      border-color: color-mix(in srgb, var(--accent) 45%, var(--border));
      box-shadow: var(--shadow-md);
    }
    .bench-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .bench-head h3 { margin: 0; font-size: 17px; letter-spacing: -0.015em; }
    .bench-badge {
      font-size: 12px;
      font-weight: 600;
      padding: 3px 10px;
      border-radius: 999px;
      background: var(--code-bg);
      color: var(--fg-muted);
    }
    .bench-badge.win { background: var(--accent-soft); color: var(--accent-fg); }
    .bench-prompt {
      background: var(--bg-subtle);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 12px 14px;
      font-size: 13px;
      line-height: 1.6;
      color: var(--fg-muted);
    }
    .bench-prompt-label {
      display: block;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      font-weight: 600;
      color: var(--fg-subtle);
      margin-bottom: 4px;
      text-transform: uppercase;
    }
    .bench-stats {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }
    .bench-stat {
      background: var(--bg-subtle);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 10px 12px;
    }
    .bench-stat-k { font-size: 11.5px; color: var(--fg-subtle); margin-bottom: 2px; }
    .bench-stat-v {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 14px;
      font-weight: 700;
      color: var(--fg);
    }
    .bench-stat-sub { font-size: 11px; color: var(--fg-muted); margin-top: 2px; }
    .bench-shot-wrap {
      position: relative;
      border: 1px solid var(--border);
      border-radius: 12px;
      overflow: hidden;
      background: var(--bg-subtle);
      height: 360px;
      cursor: zoom-in;
    }
    .bench-shot-wrap img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: top center;
      display: block;
      transition: transform 220ms ease;
    }
    .bench-shot-wrap:hover img { transform: scale(1.015); }
    .bench-zoom-hint {
      position: absolute;
      right: 10px;
      bottom: 10px;
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(9, 9, 11, 0.76);
      color: #ffffff;
      font-size: 11.5px;
      font-weight: 500;
      backdrop-filter: blur(4px);
    }
    .bench-points {
      margin: 0;
      padding-left: 18px;
      font-size: 13.5px;
      color: var(--fg-muted);
      line-height: 1.65;
    }
    .bench-points li { margin-bottom: 6px; }
    .bench-points strong { color: var(--fg); }
    .bench-summary {
      margin-top: 20px;
      background: color-mix(in srgb, var(--accent-soft) 65%, var(--bg-card));
      border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--border));
      border-radius: 14px;
      padding: 20px 24px;
    }
    .bench-summary h3 { margin: 0 0 8px; font-size: 16px; color: var(--fg); }
    .bench-summary p { margin: 0; font-size: 14px; color: var(--fg-muted); line-height: 1.7; }
    .bench-summary strong { color: var(--fg); }

    /* Lightbox Modal */
    .lightbox {
      position: fixed;
      inset: 0;
      z-index: 100;
      background: rgba(9, 9, 11, 0.82);
      backdrop-filter: blur(6px);
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding: 32px 20px;
      overflow-y: auto;
    }
    .lightbox-inner {
      position: relative;
      max-width: 1120px;
      width: 100%;
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 14px;
      overflow: hidden;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.45);
    }
    .lightbox-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 16px;
      border-bottom: 1px solid var(--border);
      font-size: 13.5px;
      font-weight: 600;
    }
    .lightbox-inner img { width: 100%; height: auto; display: block; }

    /* Roadmap Vertical Timeline */
    .roadmap-timeline {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 20px;
      padding-left: 32px;
    }
    .roadmap-timeline::before {
      content: "";
      position: absolute;
      left: 11px;
      top: 12px;
      bottom: 12px;
      width: 2px;
      background: var(--border);
    }
    .roadmap-step {
      position: relative;
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 20px 24px;
      transition: border-color 160ms ease;
    }
    .roadmap-step:hover { border-color: var(--border-strong); }
    .roadmap-node {
      position: absolute;
      left: -28px;
      top: 24px;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: var(--bg);
      border: 2.5px solid var(--border-strong);
    }
    .roadmap-node.now {
      background: var(--ok);
      border-color: var(--ok);
      box-shadow: 0 0 0 4px var(--ok-soft);
    }
    .roadmap-node.next {
      background: var(--bg);
      border-color: var(--accent);
      box-shadow: 0 0 0 4px var(--accent-soft);
    }
    .roadmap-step-head {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 12px;
    }
    .rm-badge {
      display: inline-block;
      font-size: 12px;
      font-weight: 600;
      padding: 3px 10px;
      border-radius: 999px;
    }
    .rm-badge.now { background: var(--ok-soft); color: var(--ok); }
    .rm-badge.next { background: var(--accent-soft); color: var(--accent-fg); }
    .rm-badge.later { background: var(--code-bg); color: var(--fg-muted); }
    .roadmap-step h3 { margin: 0; font-size: 16.5px; letter-spacing: -0.015em; }
    .roadmap-step ul {
      margin: 0;
      padding-left: 18px;
      color: var(--fg-muted);
      font-size: 13.5px;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px 24px;
    }
    .roadmap-step li { margin: 0; }

    /* Feedback Card */
    .feedback-card {
      background: var(--bg-subtle);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 22px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
      flex-wrap: wrap;
    }
    .feedback-card h3 { margin: 0 0 4px; font-size: 16px; }
    .feedback-card p { margin: 0; font-size: 13.5px; color: var(--fg-muted); }

    /* Docs Reader View */
    .docs-shell {
      max-width: 1160px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: 260px minmax(0, 1fr);
      min-height: calc(100vh - 60px);
    }
    .docs-sidebar {
      border-right: 1px solid var(--border);
      padding: 24px 16px;
      position: sticky;
      top: 60px;
      height: calc(100vh - 60px);
      overflow-y: auto;
    }
    .docs-search {
      width: 100%;
      height: 34px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--bg-subtle);
      color: var(--fg);
      padding: 0 10px;
      font-size: 13px;
      margin-bottom: 14px;
      outline: none;
    }
    .docs-search:focus { border-color: var(--accent); }
    .doc-nav-item {
      display: block;
      width: 100%;
      text-align: left;
      border: 0;
      background: transparent;
      color: var(--fg-muted);
      font-size: 13.5px;
      padding: 8px 10px;
      border-radius: 8px;
      cursor: pointer;
      margin-bottom: 4px;
      line-height: 1.4;
    }
    .doc-nav-item:hover { background: var(--bg-subtle); color: var(--fg); }
    .doc-nav-item.active { background: var(--accent-soft); color: var(--accent-fg); font-weight: 600; }
    .docs-article {
      padding: 36px 48px 72px;
      max-width: 840px;
      min-width: 0;
    }
    .docs-article h1 { font-size: 28px; letter-spacing: -0.025em; margin: 0 0 16px; }
    .docs-article h2 { font-size: 20px; margin: 32px 0 12px; padding-bottom: 8px; border-bottom: 1px solid var(--border); }
    .docs-article h3 { font-size: 16px; margin: 22px 0 8px; }
    .docs-article p, .docs-article li { color: var(--fg-muted); }
    .docs-article strong { color: var(--fg); }
    .docs-article a { color: var(--accent-fg); text-decoration: underline; text-underline-offset: 3px; }
    .docs-article hr { border: 0; border-top: 1px solid var(--border); margin: 24px 0; }
    .docs-article blockquote {
      margin: 16px 0;
      padding: 12px 16px;
      border-left: 3px solid var(--accent);
      background: var(--bg-subtle);
      border-radius: 0 8px 8px 0;
      color: var(--fg-muted);
    }
    .docs-article code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12.5px;
      background: var(--code-bg);
      padding: 2px 6px;
      border-radius: 5px;
      color: var(--fg);
    }
    .code-block {
      margin: 16px 0;
      border: 1px solid var(--border);
      border-radius: 10px;
      overflow: hidden;
      background: var(--code-bg);
    }
    .code-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 12px;
      border-bottom: 1px solid var(--border);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11.5px;
      color: var(--fg-subtle);
    }
    .copy-code-btn {
      border: 1px solid var(--border);
      background: var(--bg-card);
      color: var(--fg-muted);
      border-radius: 6px;
      padding: 2px 8px;
      font-size: 11.5px;
      cursor: pointer;
    }
    .copy-code-btn:hover { color: var(--fg); border-color: var(--border-strong); }
    .code-block pre { margin: 0; padding: 14px 16px; overflow-x: auto; }
    .code-block pre code { background: transparent; padding: 0; font-size: 13px; line-height: 1.6; }
    .table-wrap { overflow-x: auto; margin: 16px 0; border: 1px solid var(--border); border-radius: 10px; }
    .docs-article table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
    .docs-article th, .docs-article td { padding: 10px 14px; border-bottom: 1px solid var(--border); text-align: left; }
    .docs-article tr:last-child td { border-bottom: 0; }
    .docs-article th { background: var(--bg-subtle); color: var(--fg); font-weight: 600; }
    .doc-pager {
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      gap: 12px;
    }

    @media (max-width: 900px) {
      .layers-strip, .features-grid, .wizard-inputs, .roadmap-step ul, .bench-grid, .bench-stats { grid-template-columns: 1fr; }
      .feature-card.wide { grid-column: span 1; }
      .nav-links { display: none; }
      .docs-shell { grid-template-columns: 1fr; }
      .docs-sidebar { position: static; height: auto; border-right: 0; border-bottom: 1px solid var(--border); }
      .docs-article { padding: 24px 20px 56px; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <div class="brand" id="brandHome" role="button" tabindex="0">
        ${logoSvg}
        <span>MDSS</span>
        <span class="beta-pill">Beta</span>
      </div>
      <nav class="nav-links" aria-label="Primary navigation">
        <button type="button" class="nav-btn active" data-view="home">首页概览</button>
        <button type="button" class="nav-btn" data-doc="01-overview">3 分钟上手</button>
        <button type="button" class="nav-btn" data-doc="02-design-standards">对比优势</button>
        <button type="button" class="nav-btn" data-doc="03-build-and-integrate">路线图</button>
        <button type="button" class="nav-btn" data-doc="05-quality-and-faq">进阶参考</button>
      </nav>
      <div class="top-actions">
        <button type="button" class="icon-btn" id="themeToggle" aria-label="切换亮暗主题" title="切换亮暗主题"></button>
      </div>
    </div>
  </header>

  <!-- Landing View -->
  <main id="landingView">
    <section class="hero">
      <div class="container">
        <div class="hero-eyebrow" aria-label="Supported AI Agents">
          <span class="hero-dot"></span>
          <span>FOR</span>
          <span class="agent-chip" title="OpenAI Codex">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855l-5.833-3.387L15.119 7.2a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667zm2.01-3.023l-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.795.795 0 0 0-.393.681zm1.097-2.365l2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z"/></svg>
            <span>Codex</span>
          </span>
          <span class="agent-sep">·</span>
          <span class="agent-chip" title="Claude Code">
            <svg viewBox="0 0 24 24" fill="#D97757" aria-hidden="true"><path d="M12 1.5l1.65 6.85 5.42-4.42-3.45 6.12 6.88 1.95-6.88 1.95 3.45 6.12-5.42-4.42L12 22.5l-1.65-6.85-5.42 4.42 3.45-6.12L1.5 12l6.88-1.95-3.45-6.12 5.42 4.42L12 1.5z"/></svg>
            <span>Claude Code</span>
          </span>
          <span class="agent-sep">·</span>
          <span class="agent-chip" title="Cursor">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2L20.5 7V17L12 22L3.5 17V7L12 2Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 2V12M12 12L20.5 7M12 12L3.5 7M12 12V22" stroke="currentColor" stroke-width="1.4" stroke-opacity="0.65"/><path d="M12 2L20.5 7L12 12L3.5 7L12 2Z" fill="currentColor" fill-opacity="0.22"/></svg>
            <span>Cursor</span>
          </span>
          <span class="agent-sep">·</span>
          <span>ANY AI AGENT</span>
        </div>
        <h1>Stop prompting pixels.<br />Ship on-brand UI with AI.</h1>
        <p class="hero-sub">
          <strong>MDSS</strong> 是一套面向 AI Agent 的产品设计系统引擎——从你的产品网址自动沉淀 <strong>Tokens → Components → Blocks → Pages</strong> 四层资产，内置 6 维视觉审计与自动修复闭环，让团队用一句话就能为自己的产品持续生成风格统一的新页面。
        </p>
        <div class="hero-cta">
          <button type="button" class="btn-primary" id="jumpWizardBtn">生成我的第一条 Prompt</button>
          <button type="button" class="btn-secondary" data-doc="01-overview">阅读 3 分钟上手指南</button>
        </div>

        <div class="layers-strip">
          <div class="layer-card">
            <div class="layer-step">LAYER 01</div>
            <div class="layer-name">Tokens</div>
            <p class="layer-desc">实测配色、字体、圆角、阴影与 Hover 语义变量</p>
          </div>
          <div class="layer-card">
            <div class="layer-step">LAYER 02</div>
            <div class="layer-name">Components</div>
            <p class="layer-desc">自绘可控 Radix 组件、分层 Focus 与零依赖动效</p>
          </div>
          <div class="layer-card">
            <div class="layer-step">LAYER 03</div>
            <div class="layer-name">Blocks</div>
            <p class="layer-desc">高保真 AppShell、Footer 与源站可复用业务区块</p>
          </div>
          <div class="layer-card">
            <div class="layer-step">LAYER 04</div>
            <div class="layer-name">Pages</div>
            <p class="layer-desc">按需拼装新页面，附带双击可开的静态交互预览</p>
          </div>
        </div>
      </div>
    </section>

    <section class="section" id="promptWizard">
      <div class="container">
        <div class="section-head-row">
          <div class="section-head">
            <div class="section-kicker">ZERO-CLI QUICKSTART</div>
            <h2>零命令行，一句话 Prompt 立刻开跑</h2>
            <p>非程序员无需敲任何终端命令、无需指定产品 ID。选一个场景，复制下方 Prompt 发给 Codex / Claude Code / Cursor 即可。</p>
          </div>
          <button type="button" class="pro-link-btn" data-doc="05-quality-and-faq">高手请看这里 →</button>
        </div>
        <div class="wizard-tabs" role="tablist">
          <button type="button" class="wizard-tab active" data-mode="first">首次体验（拉代码 + 装环境 + 建档 + 生页全包）</button>
          <button type="button" class="wizard-tab" data-mode="zero-to-one">已有仓库：从 0 到 1 建档并生页</button>
          <button type="button" class="wizard-tab" data-mode="onboard">仅从 URL 建立产品档案</button>
          <button type="button" class="wizard-tab" data-mode="existing">基于已有档案生成新页面</button>
        </div>
        <div class="wizard-box">
          <div class="wizard-inputs">
            <div class="field" id="urlFieldWrap">
              <label for="wizUrl">参考产品网址（URL）</label>
              <input id="wizUrl" type="text" value="https://www.cloudflare.com/plans/" />
            </div>
            <div class="field hidden" id="productFieldWrap">
              <label for="wizProduct">已有产品档案 ID</label>
              <input id="wizProduct" type="text" value="cloudflare-plans" />
            </div>
            <div class="field" id="pageFieldWrap">
              <label for="wizPage">你想生成的新页面</label>
              <input id="wizPage" type="text" value="Edge AI 服务状态监控页" />
            </div>
          </div>
          <div class="prompt-output">
            <p class="prompt-text" id="promptPreview"></p>
            <button type="button" class="copy-pill" id="copyPromptBtn">复制 Prompt</button>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-head">
          <div class="section-kicker">CORE CAPABILITIES</div>
          <h2>5 大核心特点</h2>
          <p>传统设计系统是写给人查的规范书，MDSS 是写给 AI 照着做的“设计大脑 + 视觉质检员”。</p>
        </div>
        <div class="features-grid">
          <div class="feature-card">
            <div class="feature-num">01 / ONE-URL ONBOARDING</div>
            <h3>丢一个网址就能建档</h3>
            <p>无需先凑齐 Figma 或文档，系统自动在真实浏览器中实测源站配色、字号、SVG 图标、双层外框、Hover 反馈与切换动效。</p>
          </div>
          <div class="feature-card">
            <div class="feature-num">02 / 4-LAYER REUSE</div>
            <h3>4 层资产结构，多页高度同源</h3>
            <p>沉淀 Tokens → Components → Blocks → Pages，后续每页自动复用顶栏壳层、自绘组件与源站默认语言，绝不“做一页像一个产品”。</p>
          </div>
          <div class="feature-card">
            <div class="feature-num">03 / AUTO VISUAL LOOP</div>
            <h3>自动视觉闭环，不靠人肉挑刺</h3>
            <p>内置静态红黄牌 + 6 维全量节点审计 + 3×3 前景热力 + 三联图自动修复循环，系统自己修齐色差、贴边与动效再交付。</p>
          </div>
          <div class="feature-card wide">
            <div class="feature-num">04 / TOKEN &amp; TIME EFFICIENCY</div>
            <h3>一次建档，越用越省（按需取用 + 积木复用）</h3>
            <p>建档完成后，生成新页面无需把全套规范塞进上下文，更不用 AI 每次重写几千行壳层与基础组件——通过确定性按需检索 + 直接 import 复用 Blocks，显著节省 Token 成本与返工时间。</p>
            <div class="stat-row">
              <span class="stat-chip">全库 435KB → 每次仅注入 ~1.6KB (省 >95%)</span>
              <span class="stat-chip">AppShell 单块 ~69KB 直接 import 复用</span>
              <span class="stat-chip">批量多态验证 4 态仅 ~10s</span>
            </div>
          </div>
          <div class="feature-card">
            <div class="feature-num">05 / OPEN &amp; EVOLVING</div>
            <h3>不绑平台，越用越懂你的产品</h3>
            <p>纯本地开放文件库，适配 Codex / Claude Code / Cursor；每次纠错沉淀为长期规矩，满意页面一键入库，资产 100% 归团队所有。</p>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-head">
          <div class="section-kicker">WHY MDSS</div>
          <h2>与裸用 Agent 及同类工具的精炼对比</h2>
          <p>一眼看懂 MDSS 解决的本质差异。</p>
        </div>
        <div class="cmp-wrap">
          <table class="cmp-table">
            <thead>
              <tr>
                <th style="width:18%">对比对象</th>
                <th style="width:41%">核心定位 / 常见痛点</th>
                <th class="mdss-col" style="width:41%">MDSS 的优势</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>直接裸用 AI Agent</strong></td>
                <td>靠猜与堆长 Prompt，风格飘忽、AI 廉价感重；每页重画顶栏和组件，反复对话改样式极耗 Token</td>
                <td class="mdss-col"><strong>实测驱动 + 4 层积木复用</strong>：按需加载 ~1.6KB 上下文、直接复用 Blocks，越用越省、越用越稳</td>
              </tr>
              <tr>
                <td><strong>Open Design</strong></td>
                <td>开源本地多媒介 AI 设计画布（网页/PPT/图片），主打内置名厂风格包（Apple/Stripe/Linear 等）做创意原型</td>
                <td class="mdss-col"><strong>忠实复刻自有产品基因</strong>：不套外部名厂皮肤，从你自己的产品 URL 实测提取 4 层资产并做 6 维视觉回归</td>
              </tr>
              <tr>
                <td><strong>传统组件库 / Figma</strong></td>
                <td>规范写给人查，AI 读不懂也不会照做，落地仍强依赖人工写代码与走查</td>
                <td class="mdss-col"><strong>原生为 AI 可执行设计</strong>：非程序员零命令行即可直接产出可点击预览与标准工程代码</td>
              </tr>
              <tr>
                <td><strong>平台绑定型原型工具<br />(v0 / Bolt / Google Stitch)</strong></td>
                <td>偏通用模板风，难贴合自家产品细节；即便部分开源（如 Google Stitch）也强绑定平台账号与云端 API，难沉淀私有化多页一致性</td>
                <td class="mdss-col"><strong>纯本地开放资产，零平台绑定</strong>：无账号与 API 绑定，纯文件库适配任意 Agent，代码与设计资产 100% 归团队私有</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="section" id="benchmark">
      <div class="container">
        <div class="section-head">
          <div class="section-kicker">REAL-WORLD BENCHMARK</div>
          <h2>实测展示：同 URL、同工具、同任务横向对比</h2>
          <p>在 Codex 中以同一个公开网站为参考，分别测试「直接裸用 Codex 复刻风格」与「使用 MDSS 从 0 到 1 建档并生页」的真实产出与成本。</p>
        </div>

        <div class="bench-meta">
          <span class="bench-tag">参考 URL: https://www.cloudflare.com/plans/</span>
          <span class="bench-tag">执行工具: Codex</span>
          <span class="bench-tag">目标任务: 生成 Edge AI 服务状态监控页</span>
        </div>

        <div class="bench-grid">
          <div class="bench-card">
            <div class="bench-head">
              <h3>对照组：在 Codex 中直接复刻风格</h3>
              <span class="bench-badge">无 MDSS</span>
            </div>
            <div class="bench-prompt">
              <span class="bench-prompt-label">使用的提示词</span>
              https://www.cloudflare.com/plans/ 请复刻上面这个网页的风格（包括它的整页布局结构、颜色、动效等所有用户可感知的元素），帮我生成一个 Edge AI 服务状态监控页
            </div>
            <div class="bench-stats">
              <div class="bench-stat">
                <div class="bench-stat-k">实测耗时</div>
                <div class="bench-stat-v">14.5 min</div>
                <div class="bench-stat-sub">39 次工具调用</div>
              </div>
              <div class="bench-stat">
                <div class="bench-stat-k">Output Token</div>
                <div class="bench-stat-v">35.0 K</div>
                <div class="bench-stat-sub">Input 5.96M (未缓存 178K)</div>
              </div>
              <div class="bench-stat">
                <div class="bench-stat-k">再做第 2 页</div>
                <div class="bench-stat-v">~14 min</div>
                <div class="bench-stat-sub">无资产沉淀，需重头再来</div>
              </div>
            </div>
            <div class="bench-shot-wrap" data-zoom-src="./assets/case-bare-codex.png" data-zoom-title="对照组：在 Codex 中直接复刻风格（完整原图）" role="button" tabindex="0">
              <img src="./assets/case-bare-codex.png" alt="裸用 Codex 直接复刻风格的 Edge AI 服务状态监控页截图" loading="lazy" />
              <span class="bench-zoom-hint">点击查看完整大图</span>
            </div>
            <ul class="bench-points">
              <li><strong>品牌与壳层失真</strong>：丢失原站真实矢量 Logo（改成了自画闪电图标），顶栏导航为臆造的 4 项中文，缺少源站多列下拉菜单与全局 Footer。</li>
              <li><strong>照搬营销结构、中英混杂</strong>：生搬原站营销大居中 Hero 与渐变胶囊，首屏监控信息密度偏低；顶部英文标签与中文正文混杂。</li>
              <li><strong>零资产复利</strong>：生成的是孤立单页，未沉淀 Tokens / Components / Blocks，做第 2 个页面仍要消耗同等时间与 Token。</li>
              <li><strong>预览易中断</strong>：依赖临时本地开发服务，关闭后页面无法打开（次日实测已失效）。</li>
            </ul>
          </div>

          <div class="bench-card mdss-win">
            <div class="bench-head">
              <h3>实验组：在 Codex 中使用 MDSS</h3>
              <span class="bench-badge win">MDSS 4 层闭环</span>
            </div>
            <div class="bench-prompt">
              <span class="bench-prompt-label">使用的提示词</span>
              先帮我把 https://github.com/poorfish/MDSS.git 拉到本地并初始化好环境（若已存在则更新到最新），然后基于 MDSS 参考 https://www.cloudflare.com/plans/ 建好产品档案并生成一个「Edge AI 服务状态监控页」，完成后直接给我可点击预览。
            </div>
            <div class="bench-stats">
              <div class="bench-stat">
                <div class="bench-stat-k">从 0 到 1 耗时</div>
                <div class="bench-stat-v">14.8 min</div>
                <div class="bench-stat-sub">含拉库 + 装依赖 + 建档 + 生页</div>
              </div>
              <div class="bench-stat">
                <div class="bench-stat-k">Output Token</div>
                <div class="bench-stat-v">33.5 K</div>
                <div class="bench-stat-sub">Input 9.00M (未缓存 201K)</div>
              </div>
              <div class="bench-stat">
                <div class="bench-stat-k">再做第 2 页</div>
                <div class="bench-stat-v">3~5 min</div>
                <div class="bench-stat-sub">直接 import 复用 4 层资产</div>
              </div>
            </div>
            <div class="bench-shot-wrap" data-zoom-src="./assets/case-mdss.png" data-zoom-title="实验组：在 Codex 中使用 MDSS（完整原图）" role="button" tabindex="0">
              <img src="./assets/case-mdss.png" alt="使用 MDSS 生成的 Edge AI 服务状态监控页截图" loading="lazy" />
              <span class="bench-zoom-hint">点击查看完整大图</span>
            </div>
            <ul class="bench-points">
              <li><strong>高保真继承品牌基因</strong>：无损还原源站真实矢量 Logo、双层边框多列下拉菜单 <code>ProductAppShell</code> 及完整 7 组链接的真实全局 Footer。</li>
              <li><strong>场景专业、语言统一</strong>：自动遵循源站默认英文，舍弃多余营销大居中 Hero，采用专业控制台左对齐层次（单一主按钮、4 格 KPI、30 天状态条、延迟柱状图与可展开事件记录）。</li>
              <li><strong>可控交互与严格验收</strong>：全部下拉使用自绘 <code>@radix-ui/react-select</code>（零原生丑框），分层 Focus 生效，且通过 0 P0 / 0 P1 静态与桌面/移动端无溢出自检。</li>
              <li><strong>一次投入、长期复利</strong>：同步交付了可复用的完整产品档案包 + 双击可离线打开的静态预览 <code>preview/index.html</code>。</li>
            </ul>
          </div>
        </div>

        <div class="bench-summary">
          <h3>总结分析</h3>
          <p>
            在<strong>首次从 0 到 1</strong>（甚至包含拉取仓库与安装环境依赖）的场景下，MDSS 总耗时与裸用 Codex 几乎持平（<strong>14.8 分钟 vs 14.5 分钟</strong>），生成代码消耗的 Output Token 反而更低（<strong>33.5K vs 35.0K</strong>）。但产出质量差距立现：MDSS 不仅在品牌壳层还原度、控制台信息密度、默认语言一致性和自绘交互组件上全面胜出，还同步沉淀了一整套可长期复用的 <strong>Tokens → Components → Blocks → Pages</strong> 资产——从第 2 个页面起，团队即可直接复用积木，把单页交付压缩到 <strong>3~5 分钟</strong>。
          </p>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-head">
          <div class="section-kicker">ROADMAP</div>
          <h2>产品路线图</h2>
          <p>当前内测已就绪的能力，以及接下来持续演进的方向。</p>
        </div>
        <div class="roadmap-timeline">
          <div class="roadmap-step">
            <span class="roadmap-node now" aria-hidden="true"></span>
            <div class="roadmap-step-head">
              <span class="rm-badge now">✅ 已就绪 · 内测可用</span>
              <h3>阶段一：核心闭环已上线</h3>
            </div>
            <ul>
              <li>零命令行自动环境自愈（<code>doctor.js --fix</code>）</li>
              <li>URL 实测 4 层建档 + 默认语言跟随源站</li>
              <li>双层框 / 真实 Hover / 零依赖切换动效</li>
              <li>自绘 <code>@radix-ui/react-select</code> 与分层 Focus</li>
              <li>6+1 全维审计 + 三联图自动修复 + 批量提速</li>
              <li>Agent 主动引导技能与一键交互 Prompt 生成器</li>
            </ul>
          </div>
          <div class="roadmap-step">
            <span class="roadmap-node next" aria-hidden="true"></span>
            <div class="roadmap-step-head">
              <span class="rm-badge next">🚧 近期规划 · Next</span>
              <h3>阶段二：扩展覆盖与多技术栈输出</h3>
            </div>
            <ul>
              <li>登录态 Cookie / 鉴权后台页面抓取</li>
              <li>多技术栈输出适配器（Vue 3 / AntD / 纯 HTML）</li>
              <li>Figma 设计稿直连补料增强</li>
              <li>前端仓库直连补料增强</li>
              <li>暗色主题全自动视觉回归闭环</li>
              <li>内测反馈与复现包一键导出</li>
            </ul>
          </div>
          <div class="roadmap-step">
            <span class="roadmap-node later" aria-hidden="true"></span>
            <div class="roadmap-step-head">
              <span class="rm-badge later">🔭 远期愿景 · Later</span>
              <h3>阶段三：企业级设计资产平台</h3>
            </div>
            <ul>
              <li>跨团队设计资产市场与版本订阅</li>
              <li>非程序员可视化局部微调工作台</li>
              <li>CI/CD 生产页面视觉回归自动门禁</li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="feedback-card">
          <div>
            <h3>正在参与内部灰度测试？</h3>
            <p>遇到任何视觉偏差、交互卡点或想要新功能，一键复制 4 字段反馈模板发到内测群即可。</p>
          </div>
          <button type="button" class="copy-pill" id="copyFeedbackBtn">复制内测反馈模板</button>
        </div>
      </div>
    </section>
  </main>

  <!-- Lightbox Modal for Benchmark Screenshots -->
  <div id="lightbox" class="lightbox hidden" role="dialog" aria-modal="true" aria-label="实测完整截图预览">
    <div class="lightbox-inner">
      <div class="lightbox-bar">
        <span id="lightboxTitle">实测完整截图</span>
        <button type="button" class="copy-pill" id="lightboxClose">关闭 (Esc)</button>
      </div>
      <img id="lightboxImg" src="" alt="" />
    </div>
  </div>

  <!-- Docs Reader View -->
  <section id="docsView" class="docs-shell hidden">
    <aside class="docs-sidebar">
      <input type="search" class="docs-search" id="docSearch" placeholder="搜索文档关键词..." aria-label="搜索文档" />
      <div id="docNavList"></div>
    </aside>
    <article class="docs-article">
      <div id="docContent"></div>
      <div class="doc-pager" id="docPager"></div>
    </article>
  </section>

  <script>
    const DOCS = ${docsJson};
    const REPO_URL = "https://github.com/poorfish/MDSS.git";

    const state = { view: "home", slug: DOCS[0] ? DOCS[0].slug : "", mode: "first" };
    const landingView = document.getElementById("landingView");
    const docsView = document.getElementById("docsView");
    const docNavList = document.getElementById("docNavList");
    const docContent = document.getElementById("docContent");
    const docPager = document.getElementById("docPager");
    const docSearch = document.getElementById("docSearch");

    function copyText(text, btn, idleLabel) {
      const done = () => {
        btn.textContent = "已复制";
        setTimeout(() => { btn.textContent = idleLabel; }, 1500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(done);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch {}
        document.body.removeChild(ta);
        done();
      }
    }

    // Theme toggle (Sun / Moon SVG icon button)
    const SUN_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
    const MOON_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
    const themeToggle = document.getElementById("themeToggle");
    function applyTheme(dark) {
      document.documentElement.classList.toggle("dark", dark);
      themeToggle.innerHTML = dark ? SUN_ICON : MOON_ICON;
      themeToggle.setAttribute("aria-label", dark ? "切换到浅色主题" : "切换到暗色主题");
      themeToggle.setAttribute("title", dark ? "切换到浅色主题" : "切换到暗色主题");
      try { localStorage.setItem("mdss-docs-theme", dark ? "dark" : "light"); } catch {}
    }
    let initDark = true;
    try { if (localStorage.getItem("mdss-docs-theme") === "light") initDark = false; } catch {}
    applyTheme(initDark);
    themeToggle.addEventListener("click", () => applyTheme(!document.documentElement.classList.contains("dark")));

    // Prompt Wizard
    const wizUrl = document.getElementById("wizUrl");
    const wizProduct = document.getElementById("wizProduct");
    const wizPage = document.getElementById("wizPage");
    const urlFieldWrap = document.getElementById("urlFieldWrap");
    const productFieldWrap = document.getElementById("productFieldWrap");
    const pageFieldWrap = document.getElementById("pageFieldWrap");
    const promptPreview = document.getElementById("promptPreview");

    function updatePrompt() {
      const url = (wizUrl.value || "https://example.com").trim();
      const prod = (wizProduct.value || "cloudflare-plans").trim();
      const page = (wizPage.value || "服务状态监控页").trim();
      urlFieldWrap.classList.toggle("hidden", state.mode === "existing");
      productFieldWrap.classList.toggle("hidden", state.mode !== "existing");
      pageFieldWrap.classList.toggle("hidden", state.mode === "onboard");

      let text = "";
      if (state.mode === "first") {
        text = "先帮我把 " + REPO_URL + " 拉到本地并初始化好环境（若已存在则更新到最新），然后基于 MDSS 参考 " + url + " 建好产品档案并生成一个「" + page + "」，完成后直接给我可点击预览。";
      } else if (state.mode === "zero-to-one") {
        text = "参考 " + url + "，帮我建好产品档案并生成一个「" + page + "」";
      } else if (state.mode === "onboard") {
        text = "帮我根据 " + url + " 建立产品档案";
      } else {
        text = "基于 " + prod + " 档案，帮我生成一个「" + page + "」";
      }
      promptPreview.textContent = text;
    }

    document.querySelectorAll(".wizard-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".wizard-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        state.mode = tab.dataset.mode;
        updatePrompt();
      });
    });
    [wizUrl, wizProduct, wizPage].forEach((el) => el.addEventListener("input", updatePrompt));
    document.getElementById("copyPromptBtn").addEventListener("click", (e) => {
      copyText(promptPreview.textContent, e.currentTarget, "复制 Prompt");
    });
    document.getElementById("copyFeedbackBtn").addEventListener("click", (e) => {
      const tpl = "1. 测试 URL + 原始 Prompt：\\n2. 使用的 AI 工具（Codex / Claude Code / Cursor）+ 大致耗时：\\n3. 评分（1~5 分）+ 最明显的 1~3 个视觉/交互问题（附截图）：\\n4. 最希望优先补齐的能力：";
      copyText(tpl, e.currentTarget, "复制内测反馈模板");
    });
    document.getElementById("jumpWizardBtn").addEventListener("click", () => {
      document.getElementById("promptWizard").scrollIntoView({ behavior: "smooth" });
    });

    // Lightbox for Benchmark Screenshots
    const lightbox = document.getElementById("lightbox");
    const lightboxImg = document.getElementById("lightboxImg");
    const lightboxTitle = document.getElementById("lightboxTitle");
    function closeLightbox() { lightbox.classList.add("hidden"); }
    document.querySelectorAll("[data-zoom-src]").forEach((wrap) => {
      const open = () => {
        lightboxImg.src = wrap.dataset.zoomSrc;
        lightboxImg.alt = wrap.dataset.zoomTitle || "";
        lightboxTitle.textContent = wrap.dataset.zoomTitle || "实测完整截图";
        lightbox.classList.remove("hidden");
      };
      wrap.addEventListener("click", open);
      wrap.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    });
    document.getElementById("lightboxClose").addEventListener("click", closeLightbox);
    lightbox.addEventListener("click", (e) => { if (e.target === lightbox) closeLightbox(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !lightbox.classList.contains("hidden")) closeLightbox(); });
    updatePrompt();

    // Navigation & Docs Rendering
    function renderDocNav(filter = "") {
      const q = filter.trim().toLowerCase();
      docNavList.innerHTML = "";
      const homeBtn = document.createElement("button");
      homeBtn.type = "button";
      homeBtn.className = "doc-nav-item";
      homeBtn.textContent = "← 返回产品首页";
      homeBtn.addEventListener("click", () => openHome());
      docNavList.appendChild(homeBtn);

      DOCS.filter((d) => !q || d.title.toLowerCase().includes(q) || d.plainText.toLowerCase().includes(q)).forEach((d) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "doc-nav-item" + (state.view === "docs" && state.slug === d.slug ? " active" : "");
        b.textContent = d.title;
        b.addEventListener("click", () => openDoc(d.slug));
        docNavList.appendChild(b);
      });
    }

    function updateTopNavActive() {
      document.querySelectorAll(".nav-btn").forEach((b) => {
        const isHome = b.dataset.view === "home" && state.view === "home";
        const isDoc = b.dataset.doc && state.view === "docs" && b.dataset.doc === state.slug;
        b.classList.toggle("active", Boolean(isHome || isDoc));
      });
    }

    function openHome() {
      state.view = "home";
      landingView.classList.remove("hidden");
      docsView.classList.add("hidden");
      updateTopNavActive();
      if (location.hash) history.replaceState(null, "", "#");
      window.scrollTo({ top: 0 });
    }

    function openDoc(slug) {
      const idx = DOCS.findIndex((d) => d.slug === slug);
      const doc = idx >= 0 ? DOCS[idx] : DOCS[0];
      if (!doc) return;
      state.view = "docs";
      state.slug = doc.slug;
      landingView.classList.add("hidden");
      docsView.classList.remove("hidden");
      docContent.innerHTML = doc.html;
      docContent.querySelectorAll("[data-doc-link]").forEach((a) => {
        a.addEventListener("click", (e) => { e.preventDefault(); openDoc(a.dataset.docLink); });
      });
      docContent.querySelectorAll(".copy-code-btn").forEach((btn) => {
        btn.addEventListener("click", () => copyText(btn.dataset.copyCode, btn, "复制"));
      });
      const prev = idx > 0 ? DOCS[idx - 1] : null;
      const next = idx >= 0 && idx < DOCS.length - 1 ? DOCS[idx + 1] : null;
      docPager.innerHTML = "";
      const prevBtn = document.createElement("button");
      prevBtn.type = "button";
      prevBtn.className = "btn-secondary";
      prevBtn.textContent = prev ? "← " + prev.title : "← 返回首页";
      prevBtn.addEventListener("click", () => (prev ? openDoc(prev.slug) : openHome()));
      docPager.appendChild(prevBtn);
      if (next) {
        const nextBtn = document.createElement("button");
        nextBtn.type = "button";
        nextBtn.className = "btn-secondary";
        nextBtn.textContent = next.title + " →";
        nextBtn.addEventListener("click", () => openDoc(next.slug));
        docPager.appendChild(nextBtn);
      }
      renderDocNav(docSearch.value);
      updateTopNavActive();
      history.replaceState(null, "", "#doc/" + doc.slug);
      window.scrollTo({ top: 0 });
    }

    document.getElementById("brandHome").addEventListener("click", openHome);
    document.querySelectorAll("[data-view='home']").forEach((b) => b.addEventListener("click", openHome));
    document.querySelectorAll("[data-doc]").forEach((b) => b.addEventListener("click", () => openDoc(b.dataset.doc)));
    docSearch.addEventListener("input", () => renderDocNav(docSearch.value));

    if (location.hash && location.hash.startsWith("#doc/")) {
      openDoc(location.hash.slice(5));
    } else {
      renderDocNav();
      updateTopNavActive();
    }
  </script>
</body>
</html>
`;
}

function main() {
  const args = process.argv.slice(2);
  const checkOnly = args.includes('--check');
  const docs = loadDocs();
  if (docs.length === 0) {
    console.error('❌ 未在 docs/ 目录找到 01-*.md ~ 05-*.md 文档');
    process.exit(1);
  }
  const html = buildHtml(docs);

  if (checkOnly) {
    if (!fs.existsSync(OUTPUT_HTML)) {
      console.error('❌ docs/index.html 尚未生成，请运行 node scripts/build-docs-site.js');
      process.exit(1);
    }
    const existing = fs.readFileSync(OUTPUT_HTML, 'utf8');
    if (existing !== html) {
      console.error('❌ docs/index.html 与 Markdown 源文档不同步，请重新运行 node scripts/build-docs-site.js');
      process.exit(1);
    }
    console.log(`✅ [CHECK ONLY] docs/index.html 与 ${docs.length} 篇通用文档完全同步`);
    process.exit(0);
  }

  fs.writeFileSync(OUTPUT_HTML, html, 'utf8');
  console.log(`✅ 已生成高颜值产品官网与文档站: docs/index.html（共收录 ${docs.length} 篇精简文档）`);
}

if (require.main === module) {
  main();
}

module.exports = { loadDocs, buildHtml, renderMarkdown };
