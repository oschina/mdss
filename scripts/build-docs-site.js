#!/usr/bin/env node

/**
 * MDSS Docs Site Builder — 系统级通用文档静态网页生成器
 * ============================================================
 * 纯原生 Node.js（零第三方依赖）。
 * 将 MDSS/docs/01-*.md ~ 05-*.md（自动扫描所有两位数字前缀的通用文档）编译生成单一独立静态网页 MDSS/docs/index.html：
 *   - 左侧目录导航 + 实时关键词过滤
 *   - 亮 / 暗双色主题切换
 *   - 优雅的 Markdown 渲染（标题锚点、表格、代码块、Callout 引用块、列表）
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
    if (/^\d{2}-[a-z0-9-]+\.md$/i.test(safeHref)) {
      const slug = safeHref.replace(/\.md$/i, '');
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

    // 围栏代码块
    const fenceMatch = line.match(/^```([a-zA-Z0-9_-]*)\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || 'text';
      const buf = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        buf.push(lines[i]);
        i++;
      }
      i++; // skip closing fence
      out.push(
        `<div class="code-block"><div class="code-lang">${escapeHtml(lang)}</div><pre><code>${escapeHtml(buf.join('\n'))}</code></pre></div>`
      );
      continue;
    }

    // 空行
    if (line.trim() === '') {
      i++;
      continue;
    }

    // 分隔线
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line.trim())) {
      out.push('<hr />');
      i++;
      continue;
    }

    // 标题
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

    // 引用块
    if (line.startsWith('>')) {
      const buf = [];
      while (i < lines.length && lines[i].startsWith('>')) {
        buf.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      out.push(`<blockquote>${buf.map((l) => renderInline(l)).join('<br />')}</blockquote>`);
      continue;
    }

    // Markdown 表格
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
      const thead = `<thead><tr>${headers.map((h) => `<th>${renderInline(h)}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map((r) => `<tr>${r.map((c) => `<td>${renderInline(c)}</td>`).join('')}</tr>`)
        .join('')}</tbody>`;
      out.push(`<div class="table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    // 无序 / 有序列表
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const isOrdered = /^\s*\d+\.\s+/.test(line);
      const tag = isOrdered ? 'ol' : 'ul';
      const items = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        const content = lines[i].replace(/^\s*([-*]|\d+\.)\s+/, '');
        items.push(`<li>${renderInline(content)}</li>`);
        i++;
      }
      out.push(`<${tag}>${items.join('')}</${tag}>`);
      continue;
    }

    // 普通段落
    const para = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,4}\s+|```|>|---|\*\*\*|\s*[-*]\s+|\s*\d+\.\s+)/.test(lines[i])
    ) {
      para.push(lines[i]);
      i++;
    }
    out.push(`<p>${para.map((l) => renderInline(l)).join('<br />')}</p>`);
  }

  return out.join('\n');
}

function collectDocs(docsDir = DOCS_DIR) {
  const files = fs
    .readdirSync(docsDir)
    .filter((f) => /^\d{2}-.*\.md$/.test(f))
    .sort();

  return files.map((file) => {
    const raw = fs.readFileSync(path.join(docsDir, file), 'utf8');
    const titleMatch = raw.match(/^#\s+(.+)$/m);
    const title = titleMatch ? titleMatch[1].trim() : file.replace(/\.md$/, '');
    const slug = file.replace(/\.md$/, '');
    return {
      slug,
      file,
      title,
      html: renderMarkdown(raw),
      searchText: raw.replace(/[#*`>|_-]/g, ' ').replace(/\s+/g, ' ').trim(),
    };
  });
}

function buildHtml(docs) {
  const safeJson = JSON.stringify(docs).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>MDSS 系统文档 · MoArk Design System and Skills</title>
  <style>
    :root {
      --bg: #ffffff;
      --sidebar-bg: #fafafa;
      --panel-bg: #f4f4f5;
      --text: #09090b;
      --text-secondary: #52525b;
      --text-muted: #71717a;
      --border: #e4e4e7;
      --accent: #09090b;
      --accent-fg: #ffffff;
      --code-bg: #f4f4f5;
      --pre-bg: #18181b;
      --pre-text: #f4f4f5;
      --link: #2563eb;
    }
    .dark {
      --bg: #0a0a0a;
      --sidebar-bg: #0f0f10;
      --panel-bg: #171717;
      --text: #fafafa;
      --text-secondary: #a1a1aa;
      --text-muted: #71717a;
      --border: #27272a;
      --accent: #fafafa;
      --accent-fg: #09090b;
      --code-bg: #27272a;
      --pre-bg: #111113;
      --pre-text: #f4f4f5;
      --link: #60a5fa;
    }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; height: 100%; background: var(--bg); color: var(--text); font-family: Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Segoe UI", sans-serif; font-size: 14px; line-height: 1.65; }
    .layout { display: flex; min-height: 100vh; }
    .sidebar { width: 272px; flex-shrink: 0; background: var(--sidebar-bg); border-right: 1px solid var(--border); display: flex; flex-direction: column; position: sticky; top: 0; height: 100vh; }
    .brand { padding: 16px 18px 12px; border-bottom: 1px solid var(--border); display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .brand-title { font-weight: 600; font-size: 14px; letter-spacing: -0.01em; }
    .brand-sub { font-size: 11px; color: var(--text-muted); margin-top: 2px; }
    .theme-btn { border: 1px solid var(--border); background: var(--bg); color: var(--text); border-radius: 6px; padding: 4px 8px; font-size: 12px; cursor: pointer; }
    .theme-btn:hover { background: var(--panel-bg); }
    .search-box { padding: 12px 14px 8px; }
    .search-box input { width: 100%; height: 32px; padding: 0 10px; border-radius: 6px; border: 1px solid var(--border); background: var(--bg); color: var(--text); font-size: 12.5px; outline: none; }
    .search-box input:focus { border-color: var(--accent); }
    .nav { flex: 1; overflow-y: auto; padding: 6px 10px 24px; }
    .nav-item { display: block; width: 100%; text-align: left; border: none; background: transparent; color: var(--text-secondary); padding: 7px 10px; border-radius: 6px; font-size: 13px; cursor: pointer; margin-bottom: 2px; line-height: 1.4; }
    .nav-item:hover { background: var(--panel-bg); color: var(--text); }
    .nav-item.active { background: var(--panel-bg); color: var(--text); font-weight: 600; }
    .main { flex: 1; min-width: 0; display: flex; justify-content: center; padding: 36px 40px 80px; }
    .article { width: 100%; max-width: 800px; }
    .article h1 { font-size: 26px; font-weight: 600; letter-spacing: -0.02em; margin: 0 0 16px; line-height: 1.3; }
    .article h2 { font-size: 18px; font-weight: 600; margin: 32px 0 12px; padding-bottom: 6px; border-bottom: 1px solid var(--border); }
    .article h3 { font-size: 15px; font-weight: 600; margin: 22px 0 8px; }
    .article p { margin: 0 0 14px; color: var(--text); }
    .article ul, .article ol { margin: 0 0 16px; padding-left: 22px; }
    .article li { margin-bottom: 6px; }
    .article blockquote { margin: 0 0 16px; padding: 10px 14px; border-left: 3px solid var(--accent); background: var(--sidebar-bg); border-radius: 0 6px 6px 0; color: var(--text-secondary); font-size: 13.5px; }
    .article hr { border: none; border-top: 1px solid var(--border); margin: 28px 0; }
    .article code { font-family: "SFMono-Regular", Menlo, Monaco, Consolas, monospace; font-size: 12.5px; background: var(--code-bg); padding: 2px 5px; border-radius: 4px; }
    .article a { color: var(--link); text-decoration: none; }
    .article a:hover { text-decoration: underline; }
    .code-block { margin: 0 0 16px; border-radius: 8px; overflow: hidden; border: 1px solid var(--border); background: var(--pre-bg); }
    .code-lang { padding: 4px 12px; font-size: 11px; color: #a1a1aa; border-bottom: 1px solid rgba(255,255,255,0.08); text-transform: uppercase; letter-spacing: 0.04em; }
    .code-block pre { margin: 0; padding: 12px 14px; overflow-x: auto; color: var(--pre-text); font-size: 12.5px; line-height: 1.55; }
    .code-block pre code { background: transparent; padding: 0; color: inherit; }
    .table-wrap { width: 100%; overflow-x: auto; margin: 0 0 18px; border: 1px solid var(--border); border-radius: 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { padding: 8px 12px; text-align: left; border-bottom: 1px solid var(--border); }
    th { background: var(--sidebar-bg); font-weight: 600; color: var(--text-secondary); }
    tr:last-child td { border-bottom: none; }
    .pager { display: flex; justify-content: space-between; gap: 12px; margin-top: 40px; padding-top: 20px; border-top: 1px solid var(--border); }
    .pager button { border: 1px solid var(--border); background: var(--bg); color: var(--text); border-radius: 8px; padding: 8px 14px; font-size: 13px; cursor: pointer; }
    .pager button:hover { background: var(--panel-bg); }
    .pager button:disabled { opacity: 0.4; cursor: not-allowed; }
    @media (max-width: 860px) {
      .layout { flex-direction: column; }
      .sidebar { width: 100%; height: auto; position: static; }
      .main { padding: 24px 18px 60px; }
    }
  </style>
</head>
<body>
  <div class="layout">
    <aside class="sidebar">
      <div class="brand">
        <div>
          <div class="brand-title">MDSS 系统文档</div>
          <div class="brand-sub">MoArk Design System &amp; Skills</div>
        </div>
        <button class="theme-btn" id="themeToggle" type="button">深色</button>
      </div>
      <div class="search-box">
        <input id="searchInput" type="search" placeholder="搜索文档标题或关键词..." />
      </div>
      <nav class="nav" id="docNav"></nav>
    </aside>
    <main class="main">
      <article class="article" id="docContent"></article>
    </main>
  </div>
  <script>
    const DOCS = ${safeJson};
    const navEl = document.getElementById('docNav');
    const contentEl = document.getElementById('docContent');
    const searchEl = document.getElementById('searchInput');
    const themeBtn = document.getElementById('themeToggle');

    let currentSlug = (location.hash.replace(/^#doc\\//, '') || (DOCS[0] && DOCS[0].slug) || '');
    if (!DOCS.some(d => d.slug === currentSlug) && DOCS.length > 0) {
      currentSlug = DOCS[0].slug;
    }

    function renderNav(filterText = '') {
      const kw = filterText.trim().toLowerCase();
      navEl.innerHTML = '';
      DOCS.forEach(doc => {
        if (kw && !doc.title.toLowerCase().includes(kw) && !doc.searchText.toLowerCase().includes(kw)) {
          return;
        }
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'nav-item' + (doc.slug === currentSlug ? ' active' : '');
        btn.textContent = doc.title;
        btn.onclick = () => selectDoc(doc.slug);
        navEl.appendChild(btn);
      });
    }

    function selectDoc(slug) {
      const idx = DOCS.findIndex(d => d.slug === slug);
      if (idx === -1) return;
      currentSlug = slug;
      history.replaceState(null, '', '#doc/' + slug);
      const doc = DOCS[idx];
      const prev = idx > 0 ? DOCS[idx - 1] : null;
      const next = idx < DOCS.length - 1 ? DOCS[idx + 1] : null;
      contentEl.innerHTML = doc.html +
        '<div class="pager">' +
        '<button type="button" id="prevBtn"' + (prev ? '' : ' disabled') + '>' + (prev ? '← ' + prev.title : '已是第一篇') + '</button>' +
        '<button type="button" id="nextBtn"' + (next ? '' : ' disabled') + '>' + (next ? next.title + ' →' : '已是最后一篇') + '</button>' +
        '</div>';
      const prevBtn = document.getElementById('prevBtn');
      const nextBtn = document.getElementById('nextBtn');
      if (prev && prevBtn) prevBtn.onclick = () => selectDoc(prev.slug);
      if (next && nextBtn) nextBtn.onclick = () => selectDoc(next.slug);
      contentEl.querySelectorAll('[data-doc-link]').forEach(a => {
        a.addEventListener('click', (e) => {
          e.preventDefault();
          selectDoc(a.getAttribute('data-doc-link'));
        });
      });
      renderNav(searchEl.value);
      window.scrollTo({ top: 0, behavior: 'instant' });
    }

    searchEl.addEventListener('input', () => renderNav(searchEl.value));
    themeBtn.addEventListener('click', () => {
      const isDark = document.documentElement.classList.toggle('dark');
      themeBtn.textContent = isDark ? '浅色' : '深色';
    });
    window.addEventListener('hashchange', () => {
      const slug = location.hash.replace(/^#doc\\//, '');
      if (DOCS.some(d => d.slug === slug)) selectDoc(slug);
    });

    selectDoc(currentSlug);
  </script>
</body>
</html>
`;
}

function main() {
  const isCheck = process.argv.includes('--check');
  const docs = collectDocs(DOCS_DIR);
  const expectedHtml = buildHtml(docs);

  if (isCheck) {
    if (!fs.existsSync(OUTPUT_HTML)) {
      console.error('❌ 缺少静态文档页 docs/index.html，请运行: node MDSS/scripts/build-docs-site.js');
      process.exit(1);
    }
    const actual = fs.readFileSync(OUTPUT_HTML, 'utf8');
    if (actual !== expectedHtml) {
      console.error('❌ docs/index.html 与 docs/*.md 不同步，请重新运行: node MDSS/scripts/build-docs-site.js');
      process.exit(1);
    }
    console.log(`✅ [SYNCED] docs/index.html 与 ${docs.length} 篇通用 Markdown 文档 100% 同步一致。`);
    return;
  }

  fs.writeFileSync(OUTPUT_HTML, expectedHtml, 'utf8');
  console.log(`✅ 已生成普通静态网页文档站: ${path.relative(REPO_ROOT, OUTPUT_HTML)}（共收录 ${docs.length} 篇通用文档）`);
}

if (require.main === module) {
  main();
}

module.exports = { collectDocs, buildHtml };
