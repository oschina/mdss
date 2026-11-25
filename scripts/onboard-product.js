#!/usr/bin/env node

/**
 * MDSS Onboard Product — 任意产品建档与 4 级可信度增量更新工具
 * ============================================================
 * 纯原生 Node.js（零第三方依赖）。
 * 核心能力：
 *   1. 支持多源残缺输入（预设 / 单 URL 实测抓取 / Figma / 主色 / 文档 / 一句话简介）；
 *   2. 单 URL 实测抓取：抓取真实 HTML & 外链 CSS，统计颜色频次、字体与 Logo 候选，写入 source/evidence.md；
 *   3. 4 级可信度增量合并：human(4) > official(3) > measured(2) > inferred(1)；
 *      - 空缺或低权项自动升级；
 *      - 与人工拍板(human)项冲突时绝不偷偷覆盖，自动生成 CONFLICT-REVIEW.md 对比确认单；
 *   4. 完成后自动调用 compile-pack.js 编译生成 semantic.css 与校验清单。
 */

const fs = require('fs');
const path = require('path');
const { compileProductPack } = require('./compile-pack.js');

const REPO_ROOT = path.resolve(__dirname, '..');
const PRODUCTS_DIR = path.join(REPO_ROOT, 'products');
const PRESETS_DIR = path.join(REPO_ROOT, 'core', 'presets');

const TRUST_RANK = {
  inferred: 1,
  measured: 2,
  official: 3,
  human: 4,
};

const VALID_CATEGORIES = new Set(['b2b-console', 'saas', 'ai-tool', 'dev-platform', 'data-platform', 'other']);

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function listPresets(presetsDir = PRESETS_DIR) {
  if (!fs.existsSync(presetsDir)) return [];
  return fs
    .readdirSync(presetsDir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(presetsDir, f), 'utf8')))
    .sort((a, b) => a.id.localeCompare(b.id));
}

function loadPreset(presetId, presetsDir = PRESETS_DIR) {
  const filePath = path.join(presetsDir, `${presetId}.json`);
  if (!fs.existsSync(filePath)) {
    const available = listPresets(presetsDir).map((p) => p.id).join(', ');
    throw new Error(`未找到视觉预设 "${presetId}"（可用预设: ${available}）`);
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

/**
 * 将 #RGB / #RRGGBB / #RRGGBBAA 转换为 Tailwind HSL 三元组字符串 ("H S% L%" 或 "H S% L% / A")
 */
function hexToHslTriplet(hexInput) {
  if (typeof hexInput !== 'string') return null;
  const trimmed = hexInput.trim();
  // 如果本身就是 HSL 三元组（如 "221 83% 53%"），原样返回
  if (/^\d+(?:\.\d+)?\s+\d+(?:\.\d+)?%\s+\d+(?:\.\d+)?%(?:\s*\/\s*[\d.]+)?$/.test(trimmed)) {
    return trimmed;
  }
  const m = trimmed.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/);
  if (!m) return null;

  let hex = m[1];
  let alpha = null;
  if (hex.length === 3) {
    hex = hex.split('').map((c) => c + c).join('');
  } else if (hex.length === 8) {
    alpha = parseInt(hex.slice(6, 8), 16) / 255;
    hex = hex.slice(0, 6);
  }
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  const base = `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
  if (alpha !== null && alpha < 0.995) {
    return `${base} / ${Number(alpha.toFixed(2))}`;
  }
  return base;
}

function getHslMetrics(triplet) {
  const m = String(triplet || '').match(/^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%/);
  if (!m) return { h: 0, s: 0, l: 50 };
  return { h: parseFloat(m[1]), s: parseFloat(m[2]), l: parseFloat(m[3]) };
}

function pickContrastForeground(hslTriplet) {
  const { l } = getHslMetrics(hslTriplet);
  return l > 60 ? '222 47% 11%' : '0 0% 100%';
}

/**
 * 解析 CSS 中指定选择器块（如 :root 或 .dark）内的所有自定义属性 (--*)，并支持多级 var(--alias) 求值
 */
function parseCssCustomProps(cssText, blockType = 'root') {
  const vars = new Map();
  const blockRe =
    blockType === 'dark'
      ? /(?:^|[}\s])\.dark\s*\{([^}]+)\}/g
      : /(?:^|[}\s]):root(?:\s*,\s*:host)?\s*\{([^}]+)\}/g;

  let bm;
  while ((bm = blockRe.exec(cssText)) !== null) {
    const body = bm[1];
    for (const dm of body.matchAll(/(--[a-zA-Z0-9_-]+)\s*:\s*([^;]+)/g)) {
      const k = dm[1].trim();
      const v = dm[2].trim();
      if (k && v) vars.set(k, v);
    }
  }
  return vars;
}

function resolveCssVarValue(name, primaryMap, fallbackMap = null, depth = 0) {
  if (depth > 8) return null;
  let val = primaryMap.get(name);
  if (val === undefined && fallbackMap) val = fallbackMap.get(name);
  if (val === undefined) return null;

  const varMatch = val.match(/^var\(\s*(--[a-zA-Z0-9_-]+)(?:\s*,\s*([^)]+))?\s*\)$/);
  if (varMatch) {
    const resolved = resolveCssVarValue(varMatch[1], primaryMap, fallbackMap, depth + 1);
    return resolved !== null ? resolved : (varMatch[2] ? varMatch[2].trim() : null);
  }
  return val;
}

function normalizeColorToHex(val, allowAlpha = false) {
  if (!val || typeof val !== 'string') return null;
  const trimmed = val.trim().toLowerCase();
  const re = allowAlpha ? /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/ : /^#([0-9a-f]{3}|[0-9a-f]{6})$/;
  const m = trimmed.match(re);
  if (!m) return null;
  let hex = m[1];
  if (hex.length === 3) {
    hex = hex.split('').map((c) => c + c).join('');
  }
  return `#${hex}`;
}

/**
 * 将同源 URL 路径中的动态 ID（如 /contracts/CT-1021、/users/42）聚类为参数路由模板 (/contracts/:id)
 */
function clusterRoutePath(pathname) {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  const parts = clean.split('/').filter(Boolean);
  const clustered = parts.map((seg) => {
    if (
      /^\d+$/.test(seg) ||
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(seg) ||
      /^[A-Z]{2,5}-\d{2,}$/.test(seg) ||
      /^[a-z0-9]{16,}$/i.test(seg)
    ) {
      return ':id';
    }
    return seg;
  });
  return '/' + clustered.join('/');
}

/**
 * 提取单个 HTML 页面中的同源路由、标题、布局壳层与页面组件特征
 */
function inspectPageStructure(html, pageUrl) {
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const title = titleMatch ? titleMatch[1].trim() : null;

  const hasAside = /<aside\b/i.test(html);
  const asideWidthMatch = html.match(/<aside[^>]+style=["'][^"']*width\s*:\s*(\d+px)/i);
  const sidebarWidth = asideWidthMatch ? asideWidthMatch[1] : null;
  const hasGlobalHeader = /<header\b[^>]*class=["'][^"']*(?:top|global|navbar|nav-bar|h-14|h-16)/i.test(html);
  const hasCommandSearch = /⌘\s*K|Ctrl\s*\+\s*K|title=["'][^"']*Search\s*\(⌘K\)/i.test(html);

  const features = {
    hasSidebar: hasAside,
    hasGlobalHeader,
    hasCommandSearch,
    hasTable: /<table\b|role=["']table["']|data-slot=["']table["']/i.test(html),
    hasTabs: /role=["']tablist["']|data-slot=["']tabs["']/i.test(html),
    hasForm: /<form\b|<input\b[^>]+type=["'](?:text|email|search)["']/i.test(html),
    hasDialogOrPopover: /aria-haspopup=["']dialog["']|data-slot=["']popover/i.test(html),
    hasAvatar: /avatar/i.test(html),
    hasBadge: /badge|chip|status/i.test(html),
    hasKbd: /⌘|kbdBg|<kbd\b/i.test(html),
  };

  // 提取导航文字标签（取前 20 条短文本）
  const navItems = [];
  const navBlock = html.match(/<aside[\s\S]*?<\/aside>/i)?.[0] || html.match(/<nav[\s\S]*?<\/nav>/i)?.[0] || '';
  if (navBlock) {
    for (const m of navBlock.matchAll(/<a[^>]+href=["'](\/[^"'#?]*)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
      const href = m[1];
      const text = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (text && text.length <= 40 && !navItems.some((n) => n.href === href)) {
        navItems.push({ href, label: text });
      }
      if (navItems.length >= 24) break;
    }
  }

  // 提取同源子路由链接
  const sameOriginPaths = [];
  let originUrl = null;
  try {
    originUrl = new URL(pageUrl);
  } catch {
    // ignore
  }
  for (const m of html.matchAll(/href=["'](\/[a-zA-Z0-9/_-]*)["']/g)) {
    const p = m[1].replace(/\/+$/, '') || '/';
    if (
      p.startsWith('/_next') ||
      p.startsWith('/api/') ||
      /\.(?:png|jpg|jpeg|svg|ico|css|js|woff2?|json|xml|txt)$/i.test(p)
    ) {
      continue;
    }
    if (!sameOriginPaths.includes(p)) sameOriginPaths.push(p);
  }

  // 推断页面模板类别
  const pathname = originUrl ? originUrl.pathname : '/';
  const cluster = clusterRoutePath(pathname);
  let pageType = 'workspace';
  if (cluster === '/' || /\/(?:home|dashboard|overview)$/i.test(cluster)) pageType = 'dashboard';
  else if (cluster.includes(':id')) pageType = 'detail';
  else if (/settings|preferences|profile|workspace/i.test(cluster)) pageType = 'settings';
  else if (features.hasTable || /contracts|customers|leads|invoices|transactions|tasks|documents/i.test(cluster)) pageType = 'list';

  return {
    route: pathname,
    cluster,
    title,
    pageType,
    sidebarWidth,
    features,
    navItems,
    discoveredPaths: sameOriginPaths,
  };
}

function pickProductNameFromTitle(rawTitle, fallbackId) {
  if (!rawTitle) return fallbackId;
  const genericWords = new Set(['dashboard', 'home', 'overview', 'login', 'sign in', 'welcome', 'console', 'app', '首页', '工作台', '总览', '控制台']);
  const parts = rawTitle
    .split(/[|·•\-–—]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const meaningful = parts.find((p) => !genericWords.has(p.toLowerCase()));
  return meaningful || parts[0] || fallbackId;
}

/**
 * 从 HTML 与 CSS 文本中做确定性样式实测分析（支持现代 Tailwind/shadcn 多级 var() 别名链与 .dark 解析）
 */
function analyzeHtmlAndCss(html, cssChunks = [], sourceUrl = '') {
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const descMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);

  const inlineStyles = [];
  const styleRegex = /<style[^>]*>([\s\S]*?)<\/style>/gi;
  let sm;
  while ((sm = styleRegex.exec(html)) !== null) {
    inlineStyles.push(sm[1]);
  }
  const combinedCss = [...inlineStyles, ...cssChunks].join('\n');

  // 解析 :root 与 .dark 自定义变量表（支持多级 var() 别名求值）
  const rootVars = parseCssCustomProps(combinedCss, 'root');
  const darkVars = parseCssCustomProps(combinedCss, 'dark');

  const resolveFirstHex = (names, map, fallback = null, allowAlpha = false) => {
    for (const n of names) {
      const v = resolveCssVarValue(n, map, fallback);
      const hex = normalizeColorToHex(v, allowAlpha);
      if (hex) return hex;
    }
    return null;
  };

  // 提取所有 Hex 颜色并统计频次（仅作为无显式变量时的兜底参考）
  const colorCounts = new Map();
  const hexMatches = combinedCss.match(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g) || [];
  for (const raw of hexMatches) {
    const norm = normalizeColorToHex(raw);
    if (norm) colorCounts.set(norm, (colorCounts.get(norm) || 0) + 1);
  }

  const rankedColors = Array.from(colorCounts.entries())
    .map(([hex, count]) => {
      const hsl = hexToHslTriplet(hex);
      const metrics = getHslMetrics(hsl);
      return { hex, hsl, count, ...metrics };
    })
    .sort((a, b) => b.count - a.count);

  // 1) 亮色背景色：优先 :root 变量链，其次 body 声明，最后极浅中性色频次
  let bgHex = resolveFirstHex(['--background', '--bg', '--app-bg', '--ac-app-bg', '--surface'], rootVars);
  if (!bgHex) {
    const bodyBg = combinedCss.match(/body\s*\{[^}]*background(?:-color)?\s*:\s*(#[0-9a-fA-F]{3,6})\b/i);
    if (bodyBg) bgHex = normalizeColorToHex(bodyBg[1]);
  }
  if (!bgHex) {
    const neutralBg = rankedColors.find((c) => c.s <= 20 && (c.l >= 92 || c.l <= 14));
    if (neutralBg) bgHex = neutralBg.hex;
  }

  // 2) 亮色主文字色
  let fgHex = resolveFirstHex(['--foreground', '--fg', '--text-primary', '--ac-text-primary'], rootVars);
  if (!fgHex) {
    const bodyFg = combinedCss.match(/body\s*\{[^}]*(?:^|;)\s*color\s*:\s*(#[0-9a-fA-F]{3,6})\b/i);
    if (bodyFg) fgHex = normalizeColorToHex(bodyFg[1]);
  }
  if (!fgHex && bgHex) {
    const bgL = getHslMetrics(hexToHslTriplet(bgHex)).l;
    const fgCandidate = rankedColors.find((c) =>
      c.s <= 25 && (bgL >= 50 ? c.l <= 25 : c.l >= 85)
    );
    if (fgCandidate) fgHex = fgCandidate.hex;
  }

  // 3) 亮色品牌主色（优先 :root --primary / --brand / --ac-brand / --accent，允许高对比黑/中性主色）
  let primaryHex = resolveFirstHex(['--primary', '--brand', '--ac-brand', '--color-primary', '--accent'], rootVars);
  if (!primaryHex) {
    const chromatic = rankedColors.find((c) => c.s >= 35 && c.l >= 22 && c.l <= 68);
    if (chromatic) primaryHex = chromatic.hex;
  }

  // 3.5) 亮色表面、侧栏、弱化文字与细线边框（彻底摆脱默认预设的冷蓝灰）
  const sidebarBgHex = resolveFirstHex(['--sidebar-bg', '--ac-sidebar-bg'], rootVars);
  const sidebarActiveHex = resolveFirstHex(['--sidebar-active', '--ac-sidebar-active'], rootVars);
  const panelBgHex = resolveFirstHex(['--panel-bg', '--ac-panel-bg', '--surface-subtle', '--muted'], rootVars);
  const mutedFgHex = resolveFirstHex(['--muted-foreground', '--ac-text-muted', '--ac-text-secondary', '--text-muted'], rootVars);
  const borderHex = resolveFirstHex(['--border', '--ac-border'], rootVars, null, true);

  // 4) 暗色模式变量实测（若站点原生定义了 .dark 块）
  const darkBgHex = darkVars.size > 0
    ? resolveFirstHex(['--background', '--bg', '--app-bg', '--ac-app-bg'], darkVars, rootVars)
    : null;
  const darkFgHex = darkVars.size > 0
    ? resolveFirstHex(['--foreground', '--fg', '--text-primary', '--ac-text-primary'], darkVars, rootVars)
    : null;
  const darkPrimaryHex = darkVars.size > 0
    ? resolveFirstHex(['--primary', '--brand', '--ac-brand'], darkVars, rootVars)
    : null;
  const darkSidebarBgHex = darkVars.size > 0
    ? resolveFirstHex(['--sidebar-bg', '--ac-sidebar-bg'], darkVars, rootVars)
    : null;
  const darkSidebarActiveHex = darkVars.size > 0
    ? resolveFirstHex(['--sidebar-active', '--ac-sidebar-active'], darkVars, rootVars)
    : null;
  const darkPanelBgHex = darkVars.size > 0
    ? resolveFirstHex(['--panel-bg', '--ac-panel-bg', '--card', '--muted'], darkVars, rootVars)
    : null;
  const darkMutedFgHex = darkVars.size > 0
    ? resolveFirstHex(['--muted-foreground', '--ac-text-muted', '--ac-text-secondary'], darkVars, rootVars)
    : null;
  const darkBorderHex = darkVars.size > 0
    ? resolveFirstHex(['--border', '--ac-border'], darkVars, rootVars, true)
    : null;

  // 5) 圆角、字体、控件密度与字重实测
  const radiusVal = resolveCssVarValue('--radius', rootVars) || resolveCssVarValue('--radius-md', rootVars);
  const controlHeightVal =
    resolveCssVarValue('--spacing-control', rootVars) ||
    resolveCssVarValue('--control-height', rootVars) ||
    (combinedCss.match(/--spacing-control\s*:\s*([\d.]+(?:px|rem))/) || [])[1] ||
    null;
  const buttonHeightVal =
    resolveCssVarValue('--spacing-button', rootVars) ||
    resolveCssVarValue('--button-height', rootVars) ||
    (combinedCss.match(/--spacing-button\s*:\s*([\d.]+(?:px|rem))/) || [])[1] ||
    null;
  const emphasisWeightVal =
    resolveCssVarValue('--font-weight-semibold', rootVars) ||
    resolveCssVarValue('--font-weight-bold', rootVars) ||
    (combinedCss.match(/--font-weight-semibold\s*:\s*(\d{3})/) || [])[1] ||
    null;

  let primaryFont = resolveCssVarValue('--font-sans', rootVars);
  if (primaryFont && primaryFont.includes('var(')) {
    primaryFont = primaryFont.replace(/var\([^)]+\)\s*,?\s*/g, '').trim() || null;
  }
  if (!primaryFont) {
    const fontRegex = /font-family\s*:\s*([^;}{]+)[;}]/gi;
    let fm;
    while ((fm = fontRegex.exec(combinedCss)) !== null) {
      const clean = fm[1].trim().replace(/\s+/g, ' ');
      if (clean && !clean.includes('inherit') && !clean.includes('monospace') && !clean.includes('var(') && clean.length < 160) {
        primaryFont = clean;
        break;
      }
    }
  }

  // 6) 页面壳层结构与密度判定
  const entryPage = inspectPageStructure(html, sourceUrl || 'https://example.com/');
  const controlPx = controlHeightVal && controlHeightVal.endsWith('px') ? parseFloat(controlHeightVal) : null;
  const sidebarPx = entryPage.sidebarWidth ? parseFloat(entryPage.sidebarWidth) : null;
  const isCompact = Boolean((controlPx && controlPx <= 32) || (sidebarPx && sidebarPx <= 210));

  let archetype = 'top-and-side';
  if (entryPage.features.hasSidebar && !entryPage.features.hasGlobalHeader) {
    archetype = 'sidebar-only-compact';
  } else if (!entryPage.features.hasSidebar && entryPage.features.hasGlobalHeader) {
    archetype = 'top-only';
  }

  const layout = {
    archetype,
    density: isCompact ? 'compact' : 'comfortable',
    sidebarWidth: entryPage.sidebarWidth || (archetype === 'sidebar-only-compact' ? '196px' : '224px'),
    hasCommandSearch: entryPage.features.hasCommandSearch,
  };

  // 7) Logo 候选提取
  const logos = [];
  const iconMatch = html.match(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]+href=["']([^"']+)["']/i);
  if (iconMatch) logos.push({ kind: 'favicon', ref: iconMatch[1] });
  const ogImgMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
  if (ogImgMatch) logos.push({ kind: 'og:image', ref: ogImgMatch[1] });
  if (/<header[\s\S]*?<svg\b/i.test(html) || /<nav[\s\S]*?<svg\b/i.test(html) || /<aside[\s\S]*?<svg\b/i.test(html)) {
    logos.push({ kind: 'inline-header-svg', ref: '页面导航区存在内联矢量 SVG Logo' });
  }

  return {
    sourceUrl,
    title: titleMatch ? titleMatch[1].trim() : null,
    detectedName: titleMatch ? pickProductNameFromTitle(titleMatch[1].trim(), null) : null,
    description: descMatch ? descMatch[1].trim() : null,
    rankedColors: rankedColors.slice(0, 10),
    layout,
    entryPage,
    sitePages: [entryPage],
    measured: {
      backgroundHex: bgHex,
      foregroundHex: fgHex,
      primaryHex,
      sidebarBgHex,
      sidebarActiveHex,
      panelBgHex,
      mutedFgHex,
      borderHex,
      darkBackgroundHex: darkBgHex,
      darkForegroundHex: darkFgHex,
      darkPrimaryHex,
      darkSidebarBgHex,
      darkSidebarActiveHex,
      darkPanelBgHex,
      darkMutedFgHex,
      darkBorderHex,
      radius: radiusVal && /^\.?[\d.]+(?:rem|px)$/.test(radiusVal) ? radiusVal : null,
      controlHeight: controlHeightVal,
      buttonHeight: buttonHeightVal,
      emphasisWeight: emphasisWeightVal,
      fontSans: primaryFont,
    },
    logos,
  };
}

/**
 * 通过原生 fetch 实测拉取目标站点（支持同源整站扫描 + 动态路由聚类，遇反爬优雅降级）
 */
async function extractFromUrl(targetUrl, optionsOrTimeout = 8000) {
  const opts =
    typeof optionsOrTimeout === 'number'
      ? { timeoutMs: optionsOrTimeout, crawl: true, maxPages: 20 }
      : { timeoutMs: 8000, crawl: true, maxPages: 20, ...optionsOrTimeout };

  const fetchText = async (u, ms = opts.timeoutMs) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
      const res = await fetch(u, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'MDSS-Product-Onboarder/3.0 (Site Design Inspector)',
          Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
        },
      });
      if (!res.ok) return { ok: false, status: res.status };
      return { ok: true, text: await res.text() };
    } catch (err) {
      return { ok: false, error: err.name === 'AbortError' ? '请求超时' : err.message };
    } finally {
      clearTimeout(timer);
    }
  };

  const entryRes = await fetchText(targetUrl, opts.timeoutMs);
  if (!entryRes.ok) {
    return {
      ok: false,
      reason: entryRes.status
        ? `目标页面返回 HTTP ${entryRes.status}（可能存在登录墙或防爬限制，已自动降级，请补充主色或截图）`
        : `无法抓取目标网址 (${entryRes.error})，已自动降级为预设方案`,
    };
  }

  const html = entryRes.text;

  // 提取外链 CSS（兼容 rel 与 href 任意先后顺序）
  const cssLinks = [];
  const linkRe =
    /<link[^>]+rel=["']stylesheet["'][^>]+href=["']([^"']+)["']|<link[^>]+href=["']([^"']+)["'][^>]+rel=["']stylesheet["']/gi;
  let lm;
  while ((lm = linkRe.exec(html)) !== null && cssLinks.length < 4) {
    try {
      const resolved = new URL(lm[1] || lm[2], targetUrl).toString();
      if (!cssLinks.includes(resolved)) cssLinks.push(resolved);
    } catch {
      // ignore
    }
  }

  const cssChunks = [];
  for (const cssUrl of cssLinks) {
    const cssRes = await fetchText(cssUrl, opts.timeoutMs);
    if (cssRes.ok) cssChunks.push(cssRes.text);
  }

  const analysis = analyzeHtmlAndCss(html, cssChunks, targetUrl);

  // 同源整站扫描：自动发现所有代表路由并聚类动态 ID 路由
  if (opts.crawl && opts.maxPages > 1) {
    let origin = null;
    try {
      origin = new URL(targetUrl).origin;
    } catch {
      origin = null;
    }

    if (origin && analysis.entryPage && analysis.entryPage.discoveredPaths.length > 0) {
      const seenClusters = new Set([analysis.entryPage.cluster]);
      const queue = [];
      for (const p of analysis.entryPage.discoveredPaths) {
        const c = clusterRoutePath(p);
        if (!seenClusters.has(c) && queue.length < opts.maxPages - 1) {
          seenClusters.add(c);
          queue.push(p);
        }
      }

      const scannedPages = [analysis.entryPage];
      const concurrency = 4;
      for (let i = 0; i < queue.length; i += concurrency) {
        const batch = queue.slice(i, i + concurrency);
        const results = await Promise.all(
          batch.map(async (routePath) => {
            const pageUrl = new URL(routePath, origin).toString();
            const r = await fetchText(pageUrl, Math.min(opts.timeoutMs, 6000));
            if (!r.ok) return null;
            return inspectPageStructure(r.text, pageUrl);
          })
        );
        for (const pageInfo of results) {
          if (pageInfo) scannedPages.push(pageInfo);
        }
      }
      analysis.sitePages = scannedPages;
    }
  }

  return { ok: true, analysis };
}

/**
 * 写入嵌套路径的值，例如 "required.light.--primary"
 */
function getNestedToken(tokensObj, dotPath) {
  const parts = dotPath.split('.');
  let cur = tokensObj;
  for (const p of parts) {
    if (!cur || typeof cur !== 'object') return undefined;
    cur = cur[p];
  }
  return cur;
}

function setNestedToken(tokensObj, dotPath, value) {
  const parts = dotPath.split('.');
  let cur = tokensObj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') {
      cur[parts[i]] = {};
    }
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
}

/**
 * 4 级可信度增量合并引擎
 * 铁律：
 *   1. human(4) > official(3) > measured(2) > inferred(1)
 *   2. 空缺或低可信度自动被高可信度升级覆盖；
 *   3. 遇到人工拍板(human)项冲突时，未传 forceOverride 绝不覆盖，记录到 conflicts 供人拍板。
 */
function mergeTokenUpdates({
  tokens,
  manifest,
  updates,
  incomingTrust,
  sourceLabel,
  forceOverride = false,
}) {
  const applied = [];
  const skipped = [];
  const conflicts = [];

  if (!manifest.provenance || typeof manifest.provenance !== 'object') {
    manifest.provenance = {};
  }

  for (const [tokenPath, newValue] of Object.entries(updates)) {
    if (!newValue) continue;
    const oldValue = getNestedToken(tokens, tokenPath);
    const oldTrust = manifest.provenance[tokenPath] || (oldValue !== undefined ? 'inferred' : null);

    if (oldValue === newValue) {
      // 值相同但新来源可信度更高，顺带提升可信度标签
      if (!oldTrust || TRUST_RANK[incomingTrust] > TRUST_RANK[oldTrust]) {
        manifest.provenance[tokenPath] = incomingTrust;
        applied.push({ tokenPath, oldValue, newValue, oldTrust, newTrust: incomingTrust, upgradedTrustOnly: true });
      }
      continue;
    }

    if (oldValue === undefined) {
      setNestedToken(tokens, tokenPath, newValue);
      manifest.provenance[tokenPath] = incomingTrust;
      applied.push({ tokenPath, oldValue: null, newValue, oldTrust: null, newTrust: incomingTrust });
      continue;
    }

    // 关键保护：老值是人工拍板(human)，且新值不同
    if (oldTrust === 'human' && !forceOverride) {
      conflicts.push({
        tokenPath,
        oldValue,
        oldTrust,
        newValue,
        newTrust: incomingTrust,
        sourceLabel,
      });
      continue;
    }

    // 其余情况：高权或同权可覆盖（或强制覆盖）
    if (forceOverride || TRUST_RANK[incomingTrust] >= TRUST_RANK[oldTrust]) {
      setNestedToken(tokens, tokenPath, newValue);
      manifest.provenance[tokenPath] = incomingTrust;
      applied.push({ tokenPath, oldValue, newValue, oldTrust, newTrust: incomingTrust });
    } else {
      skipped.push({
        tokenPath,
        reason: `已有更高可信度 (${oldTrust})，跳过低权 (${incomingTrust}) 建议值 "${newValue}"`,
      });
    }
  }

  return { applied, skipped, conflicts };
}

function renderEvidenceMarkdown(analysis, fallbackReason = null) {
  const lines = [
    '# 线上网址实测提取证据 (source/evidence.md)',
    '',
    `> 提取时间：${todayStr()}`,
    `> 目标网址：${analysis?.sourceUrl || '未提供'}`,
    '',
  ];

  if (fallbackReason) {
    lines.push(`> ⚠️ **抓取提示**：${fallbackReason}`, '');
    return lines.join('\n');
  }

  lines.push(
    '## 1. 页面基础信息',
    `- **页面标题**：${analysis.title || '（未检测到）'}`,
    `- **页面简介**：${analysis.description || '（未检测到）'}`,
    '',
    '## 2. 实测核心样式映射',
    '| 语义槽位 | 实测原始值 | 转换后 HSL / 字体 | 可信度 |',
    '|---|---|---|---|',
    `| \`--background\` | \`${analysis.measured.backgroundHex || '未测出'}\` | \`${analysis.measured.backgroundHex ? hexToHslTriplet(analysis.measured.backgroundHex) : '-'}\` | ${analysis.measured.backgroundHex ? 'measured' : 'inferred'} |`,
    `| \`--foreground\` | \`${analysis.measured.foregroundHex || '未测出'}\` | \`${analysis.measured.foregroundHex ? hexToHslTriplet(analysis.measured.foregroundHex) : '-'}\` | ${analysis.measured.foregroundHex ? 'measured' : 'inferred'} |`,
    `| \`--primary\` | \`${analysis.measured.primaryHex || '未测出'}\` | \`${analysis.measured.primaryHex ? hexToHslTriplet(analysis.measured.primaryHex) : '-'}\` | ${analysis.measured.primaryHex ? 'measured' : 'inferred'} |`,
    `| \`--font-sans\` | \`${analysis.measured.fontSans || '未测出'}\` | - | ${analysis.measured.fontSans ? 'measured' : 'inferred'} |`,
    '',
    '## 3. 页面高频色值 Top 10',
    '| 排名 | Hex 色值 | 出现次数 | 饱和度 / 亮度 |',
    '|---:|---|---:|---|'
  );

  if (analysis.rankedColors.length === 0) {
    lines.push('| - | 未在可读取样式表中提取到 Hex 色值 | 0 | - |');
  } else {
    analysis.rankedColors.forEach((c, idx) => {
      lines.push(`| ${idx + 1} | \`${c.hex}\` | ${c.count} | S=${c.s}% / L=${c.l}% |`);
    });
  }

  lines.push('', '## 4. 壳层骨架与视觉密度实测');
  if (analysis.layout) {
    lines.push(
      `- **壳层范式 (archetype)**：\`${analysis.layout.archetype}\``,
      `- **视觉密度 (density)**：\`${analysis.layout.density}\``,
      `- **侧边栏宽度**：\`${analysis.layout.sidebarWidth}\``,
      `- **内嵌 ⌘K 搜索**：\`${analysis.layout.hasCommandSearch ? '是' : '否'}\``,
      `- **实测控件 / 按钮高度**：\`${analysis.measured.controlHeight || '默认'}\` / \`${analysis.measured.buttonHeight || '默认'}\``,
      `- **实测强调字重**：\`${analysis.measured.emphasisWeight || '默认'}\``
    );
  }

  lines.push('', '## 5. 整站同源扫描路由清单');
  const pages = analysis.sitePages || [];
  if (pages.length === 0) {
    lines.push('- 仅扫描入口页。');
  } else {
    lines.push('| 路由 | 聚类模板 | 页面类别 | 标题 | 检出特征 |', '|---|---|---|---|---|');
    pages.forEach((p) => {
      const feats = Object.entries(p.features || {})
        .filter(([, v]) => v)
        .map(([k]) => k.replace(/^has/, ''))
        .join(', ');
      lines.push(`| \`${p.route}\` | \`${p.cluster}\` | ${p.pageType} | ${p.title || '-'} | ${feats || '-'} |`);
    });
  }

  lines.push('', '## 6. Logo 候选资产');
  if (analysis.logos.length === 0) {
    lines.push('- 未自动提取到明确 Logo，建议设计师后续补充矢量 SVG。');
  } else {
    analysis.logos.forEach((l) => {
      lines.push(`- **${l.kind}**：\`${l.ref}\``);
    });
  }
  lines.push('');
  return lines.join('\n');
}

function renderThreeLayerInventories(manifest, analysis) {
  const layout = (analysis && analysis.layout) || manifest.layout || {
    archetype: 'top-and-side',
    density: 'comfortable',
    sidebarWidth: '224px',
    hasCommandSearch: false,
  };
  const m = (analysis && analysis.measured) || {};
  const pages = (analysis && analysis.sitePages) || [];

  const componentsMd = [
    `# ${manifest.name} — 产品级组件规格层 (components/)`,
    '',
    `> 更新时间：${todayStr()} | 视觉密度：\`${layout.density}\` | 强调字重：\`${m.emphasisWeight || '600'}\``,
    '',
    '## 实测基础组件规格',
    '| 组件原子 | 实测尺寸 / 规范 | 样式变量绑定 |',
    '|---|---|---|',
    `| Button / Action | 高度 \`${m.buttonHeight || '36px'}\`，圆角 \`${m.radius || '0.5rem'}\`，字重 \`${m.emphasisWeight || '600'}\` | \`bg-primary text-primary-foreground\` / \`border-border\` |`,
    `| Control / Input | 高度 \`${m.controlHeight || '36px'}\`，细线边框 | \`border-border bg-background text-foreground\` |`,
    `| Badge / Status | 轻量圆角标签，语义状态隔离 | \`bg-status-*-bg text-status-*-fg\` |`,
    `| Command Search | ${layout.hasCommandSearch ? '侧栏置顶 `Search ⌘K` 快捷搜索触发条' : '按需置入顶部工具条'} | \`bg-background border-border text-muted-foreground\` |`,
    `| Table Cell | ${layout.density === 'compact' ? '紧凑行高（36~40px），细线底边，金额等宽右对齐' : '标准行高（48px），金额等宽右对齐'} | \`border-border text-foreground\` |`,
    '',
  ].join('\n');

  const blocksMd = [
    `# ${manifest.name} — 产品级业务区块层 (blocks/)`,
    '',
    `> 壳层范式：\`${layout.archetype}\` | 侧栏宽度：\`${layout.sidebarWidth}\``,
    '> 平时画页面验收满意的专属业务区块，可用 `node scripts/evolve-pack.js add-block` 收藏到这里。',
    '',
    '| 积木 ID | 源码文件 | 用途说明 | 收藏日期 |',
    '|---|---|---|---|',
    '',
  ].join('\n');

  const templatesLines = [
    `# ${manifest.name} — 产品级页面模板层 (templates/)`,
    '',
    `> 依据同源整站扫描（共 ${pages.length || 1} 个代表路由）自动归纳的页面模板清单。`,
    '',
    '| 路由模板 | 页面类别 | 推荐拼装骨架 | 页面标题 |',
    '|---|---|---|---|',
  ];
  if (pages.length > 0) {
    pages.forEach((p) => {
      templatesLines.push(
        `| \`${p.cluster}\` | ${p.pageType} | \`${layout.archetype}\` + 对应业务区块 | ${p.title || '-'} |`
      );
    });
  } else {
    templatesLines.push(`| \`/\` | dashboard | \`${layout.archetype}\` | ${manifest.name} 首页 |`);
  }
  templatesLines.push('');

  return {
    componentsMd,
    blocksMd,
    templatesMd: templatesLines.join('\n'),
  };
}

function ensureProductStorybook(packDir, productId) {
  const sbDir = path.join(packDir, '.storybook');
  const storiesDir = path.join(packDir, 'stories');
  fs.mkdirSync(sbDir, { recursive: true });
  fs.mkdirSync(storiesDir, { recursive: true });

  const mainPath = path.join(sbDir, 'main.ts');
  if (!fs.existsSync(mainPath)) {
    fs.writeFileSync(
      mainPath,
      `import type { StorybookConfig } from "@storybook/react-vite";
import path from "path";

const WORKBENCH_ROOT = path.resolve(__dirname, "../../../workbench");
const wbMod = (pkg: string) => path.resolve(WORKBENCH_ROOT, "node_modules", pkg);

const config: StorybookConfig = {
  stories: ["../stories/**/*.stories.@(js|jsx|mjs|ts|tsx)"],
  addons: [
    wbMod("@storybook/addon-essentials"),
    wbMod("@storybook/addon-themes"),
    wbMod("@storybook/addon-designs"),
  ],
  framework: {
    name: wbMod("@storybook/react-vite") as "@storybook/react-vite",
    options: {},
  },
  async viteFinal(config) {
    config.root = WORKBENCH_ROOT;
    if (config.resolve) {
      config.resolve.alias = {
        ...config.resolve.alias,
        "@": path.resolve(WORKBENCH_ROOT, "src"),
        react: wbMod("react"),
        "react-dom": wbMod("react-dom"),
        "lucide-react": wbMod("lucide-react"),
        "@storybook/addon-themes": wbMod("@storybook/addon-themes"),
        "@storybook/react": wbMod("@storybook/react"),
      };
    }
    config.server = {
      ...config.server,
      fs: {
        ...config.server?.fs,
        allow: [path.resolve(__dirname, "../../..")],
      },
    };
    return config;
  },
};

export default config;
`,
      'utf8'
    );
  }

  const previewPath = path.join(sbDir, 'preview.ts');
  if (!fs.existsSync(previewPath)) {
    fs.writeFileSync(
      previewPath,
      `import type { Preview } from "@storybook/react";
import { withThemeByClassName } from "@storybook/addon-themes";
import "../../../workbench/src/styles/base-tailwind.css";
import "../generated/semantic.css";

const preview: Preview = {
  parameters: {
    actions: { argTypesRegex: "^on[A-Z].*" },
    backgrounds: { disable: true },
    layout: "centered",
    options: {
      storySort: {
        order: ["Templates", "Blocks", "Components"],
      },
    },
  },
  decorators: [
    withThemeByClassName({
      themes: {
        Light: "",
        Dark: "dark",
      },
      defaultTheme: "Light",
    }),
  ],
};

export default preview;
`,
      'utf8'
    );
  }
  return { sbDir, storiesDir, productId };
}

function renderConflictReviewMarkdown(productId, conflicts) {
  const lines = [
    `# 变更对比确认单 — ${productId} (CONFLICT-REVIEW.md)`,
    '',
    `> 生成时间：${todayStr()}`,
    '> 以下样式项此前已由**人工拍板 (`human`)**锁定，本次新补交的资料给出了不同数值。',
    '> 系统已自动保护你的旧配置未被覆盖，请核对后决定保留旧值或使用新值。',
    '',
    '| 样式槽位 | 当前已锁定值 (人工拍板) | 新资料建议值 | 新资料来源与可信度 |',
    '|---|---|---|---|',
  ];

  for (const c of conflicts) {
    lines.push(`| \`${c.tokenPath}\` | \`${c.oldValue}\` | \`${c.newValue}\` | ${c.sourceLabel} (\`${c.newTrust}\`) |`);
  }

  lines.push(
    '',
    '## 如何处理？',
    '- **保留旧配置**：直接删除本文件即可，现有样式不受任何影响。',
    `- **采用新资料覆盖**：重新运行更新命令并加上 \`--force-override\` 参数（例如：\`node scripts/onboard-product.js --id ${productId} --update ... --force-override\`），改完后删除本文件。`,
    ''
  );
  return lines.join('\n');
}

function renderOpenQuestionsMarkdown(productId, questions) {
  const lines = [
    `# 待确认事项清单 — ${productId} (OPEN-QUESTIONS.md)`,
    '',
    `> 更新时间：${todayStr()}`,
    '> 资料不全时系统先用专业默认值兜底让你能立刻开工；以下项目建议产品经理或设计师抽空确认，确认后用 `--update --trust human` 锁定。',
    '',
  ];
  questions.forEach((q, idx) => {
    lines.push(`${idx + 1}. **[${q.role}]** ${q.question}`);
  });
  lines.push('');
  return lines.join('\n');
}

/**
 * 核心建档 / 增量更新主函数（可供 CLI 与测试套件直接调用）
 */
async function onboardProduct(options = {}) {
  const {
    id,
    name,
    category = 'saas',
    preset = 'enterprise-neutral',
    summary = '',
    url = null,
    figma = null,
    primary = null,
    bg = null,
    fg = null,
    font = null,
    domainFile = null,
    notes = '',
    trust = null,
    update = false,
    forceOverride = false,
    crawl = true,
    maxPages = 20,
    productsDir = PRODUCTS_DIR,
    presetsDir = PRESETS_DIR,
    urlFetchFn = extractFromUrl,
  } = options;

  if (!id || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    throw new Error(`产品 ID 必须为小写英文和短横线 (kebab-case)，例如 acme-crm，收到: "${id}"`);
  }
  if (!VALID_CATEGORIES.has(category)) {
    throw new Error(`非法的产品分类 "${category}"，允许值: ${Array.from(VALID_CATEGORIES).join(', ')}`);
  }

  const packDir = path.join(productsDir, id);
  const manifestPath = path.join(packDir, 'manifest.json');
  const tokensPath = path.join(packDir, 'tokens.json');
  const domainPath = path.join(packDir, 'domain.md');
  const rulesPath = path.join(packDir, 'rules.md');
  const blocksDir = path.join(packDir, 'blocks');
  const sourceDir = path.join(packDir, 'source');
  const conflictPath = path.join(packDir, 'CONFLICT-REVIEW.md');
  const openQuestionsPath = path.join(packDir, 'OPEN-QUESTIONS.md');

  const packExists = fs.existsSync(manifestPath);

  if (update && !packExists) {
    throw new Error(`产品档案 "${id}" 不存在，无法执行 --update 增量更新；请去掉 --update 先新建档案`);
  }
  if (!update && packExists) {
    throw new Error(`产品档案 "${id}" 已存在；如需补充新资料或改版，请加上 --update 参数以保护已有人工配置`);
  }

  // 1. 准备目标 manifest 与 tokens
  let manifest;
  let tokens;
  const openQuestions = [];

  if (!update) {
    const presetObj = loadPreset(preset, presetsDir);
    fs.mkdirSync(blocksDir, { recursive: true });
    fs.mkdirSync(sourceDir, { recursive: true });

    manifest = {
      schemaVersion: '1.0.0',
      id,
      name: name || id,
      summary: summary || `${name || id} 专属产品档案包（基于「${presetObj.name}」预设初始化）`,
      category,
      status: 'draft',
      defaultLocale: 'zh-CN',
      themes: ['light', 'dark'],
      updatedAt: todayStr(),
      sources: [
        {
          type: 'preset',
          trustLevel: 'inferred',
          label: `通用预设：${presetObj.name} (${presetObj.id})`,
          capturedAt: todayStr(),
        },
      ],
      provenance: {
        'required.light.--background': 'inferred',
        'required.light.--foreground': 'inferred',
        'required.light.--primary': 'inferred',
        'required.light.--primary-foreground': 'inferred',
        'required.fonts.--font-sans': 'inferred',
      },
      files: {
        tokens: 'tokens.json',
        domain: 'domain.md',
        rules: 'rules.md',
      },
      changelog: [
        {
          date: todayStr(),
          summary: `初次建档（基线预设：${presetObj.id}）`,
          author: 'onboard-product',
        },
      ],
    };

    tokens = {
      schemaVersion: '1.0.0',
      productId: id,
      required: JSON.parse(JSON.stringify(presetObj.required)),
      defaults: JSON.parse(JSON.stringify(presetObj.defaults || {})),
      optional: JSON.parse(JSON.stringify(presetObj.optional || {})),
      extensions: { light: {}, dark: {} },
    };
  } else {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    tokens = JSON.parse(fs.readFileSync(tokensPath, 'utf8'));
    fs.mkdirSync(sourceDir, { recursive: true });
    if (name) manifest.name = name;
    if (summary) manifest.summary = summary;
  }

  const mergeReport = {
    applied: [],
    skipped: [],
    conflicts: [],
    urlResult: null,
  };

  // 2. 通道 A：URL 同源整站实测抓取
  let latestUrlAnalysis = null;
  if (url) {
    const res = await urlFetchFn(url, { crawl, maxPages });
    mergeReport.urlResult = res;

    if (res.ok && res.analysis) {
      const a = res.analysis;
      latestUrlAnalysis = a;
      fs.writeFileSync(path.join(sourceDir, 'evidence.md'), renderEvidenceMarkdown(a), 'utf8');
      if (a.sitePages && a.sitePages.length > 0) {
        fs.writeFileSync(
          path.join(sourceDir, 'site-map.json'),
          JSON.stringify(
            {
              crawledAt: todayStr(),
              entryUrl: url,
              layout: a.layout || null,
              pageCount: a.sitePages.length,
              pages: a.sitePages,
            },
            null,
            2
          ) + '\n',
          'utf8'
        );
      }

      if (a.layout) {
        manifest.layout = a.layout;
      }
      if (!summary && a.description && !update) {
        manifest.summary = a.description;
      }
      if (!name && (a.detectedName || a.title) && !update) {
        manifest.name = a.detectedName || a.title.split(/[|·•\-–—]/)[0].trim() || id;
      }

      const urlUpdates = {};
      if (a.measured.backgroundHex) {
        urlUpdates['required.light.--background'] = hexToHslTriplet(a.measured.backgroundHex);
      }
      if (a.measured.foregroundHex) {
        urlUpdates['required.light.--foreground'] = hexToHslTriplet(a.measured.foregroundHex);
      }
      if (a.measured.primaryHex) {
        const pHsl = hexToHslTriplet(a.measured.primaryHex);
        urlUpdates['required.light.--primary'] = pHsl;
        urlUpdates['required.light.--primary-foreground'] = pickContrastForeground(pHsl);
      }
      if (a.measured.sidebarBgHex) {
        urlUpdates['optional.light.--sidebar-bg'] = hexToHslTriplet(a.measured.sidebarBgHex);
      }
      if (a.measured.sidebarActiveHex) {
        urlUpdates['optional.light.--sidebar-active'] = hexToHslTriplet(a.measured.sidebarActiveHex);
      }
      if (a.measured.panelBgHex) {
        const panelHsl = hexToHslTriplet(a.measured.panelBgHex);
        urlUpdates['optional.light.--surface-panel'] = panelHsl;
        urlUpdates['optional.light.--surface-subtle'] = panelHsl;
        urlUpdates['optional.light.--muted'] = panelHsl;
      }
      if (a.measured.mutedFgHex) {
        urlUpdates['optional.light.--muted-foreground'] = hexToHslTriplet(a.measured.mutedFgHex);
      }
      if (a.measured.borderHex) {
        const borderHsl = hexToHslTriplet(a.measured.borderHex);
        urlUpdates['optional.light.--border'] = borderHsl;
        urlUpdates['optional.light.--border-hairline'] = borderHsl;
        urlUpdates['optional.light.--input'] = borderHsl;
      }
      if (a.measured.darkBackgroundHex) {
        urlUpdates['required.dark.--background'] = hexToHslTriplet(a.measured.darkBackgroundHex);
      }
      if (a.measured.darkForegroundHex) {
        urlUpdates['required.dark.--foreground'] = hexToHslTriplet(a.measured.darkForegroundHex);
      }
      if (a.measured.darkPrimaryHex) {
        const dpHsl = hexToHslTriplet(a.measured.darkPrimaryHex);
        urlUpdates['required.dark.--primary'] = dpHsl;
        urlUpdates['required.dark.--primary-foreground'] = pickContrastForeground(dpHsl);
      }
      if (a.measured.darkSidebarBgHex) {
        urlUpdates['optional.dark.--sidebar-bg'] = hexToHslTriplet(a.measured.darkSidebarBgHex);
      }
      if (a.measured.darkSidebarActiveHex) {
        urlUpdates['optional.dark.--sidebar-active'] = hexToHslTriplet(a.measured.darkSidebarActiveHex);
      }
      if (a.measured.darkPanelBgHex) {
        const dPanelHsl = hexToHslTriplet(a.measured.darkPanelBgHex);
        urlUpdates['optional.dark.--surface-panel'] = dPanelHsl;
        urlUpdates['optional.dark.--surface-subtle'] = dPanelHsl;
        urlUpdates['optional.dark.--muted'] = dPanelHsl;
      }
      if (a.measured.darkMutedFgHex) {
        urlUpdates['optional.dark.--muted-foreground'] = hexToHslTriplet(a.measured.darkMutedFgHex);
      }
      if (a.measured.darkBorderHex) {
        const dBorderHsl = hexToHslTriplet(a.measured.darkBorderHex);
        urlUpdates['optional.dark.--border'] = dBorderHsl;
        urlUpdates['optional.dark.--border-hairline'] = dBorderHsl;
        urlUpdates['optional.dark.--input'] = dBorderHsl;
      }
      if (a.measured.radius) {
        urlUpdates['defaults.light.--radius'] = a.measured.radius;
      }
      if (a.measured.controlHeight) {
        urlUpdates['defaults.layout.--control-height'] = a.measured.controlHeight;
      }
      if (a.measured.buttonHeight) {
        urlUpdates['defaults.layout.--button-height'] = a.measured.buttonHeight;
      }
      if (a.layout && a.layout.sidebarWidth) {
        urlUpdates['defaults.layout.--sidebar-width'] = a.layout.sidebarWidth;
      }
      if (a.measured.emphasisWeight) {
        urlUpdates['defaults.layout.--font-weight-emphasis'] = a.measured.emphasisWeight;
      }
      if (a.measured.fontSans) {
        urlUpdates['required.fonts.--font-sans'] = a.measured.fontSans;
      }

      manifest.sources.push({
        type: 'url',
        trustLevel: 'measured',
        label: `线上网址实测 (${url})`,
        url,
        capturedAt: todayStr(),
      });

      const r = mergeTokenUpdates({
        tokens,
        manifest,
        updates: urlUpdates,
        incomingTrust: 'measured',
        sourceLabel: `网址实测 ${url}`,
        forceOverride,
      });
      mergeReport.applied.push(...r.applied);
      mergeReport.skipped.push(...r.skipped);
      mergeReport.conflicts.push(...r.conflicts);
    } else {
      fs.writeFileSync(
        path.join(sourceDir, 'evidence.md'),
        renderEvidenceMarkdown({ sourceUrl: url }, res.reason),
        'utf8'
      );
      openQuestions.push({
        role: '开发 / 设计师',
        question: `目标网址 ${url} 未能直接抓取成功（${res.reason}），请补充品牌主色（--primary）或 Figma 链接。`,
      });
    }
  }

  // 3. 通道 B：Figma 来源登记
  if (figma) {
    const fileKeyMatch = figma.match(/figma\.com\/(?:design|file)\/([a-zA-Z0-9]+)/);
    manifest.sources.push({
      type: 'figma',
      trustLevel: 'official',
      label: 'Figma 官方设计稿',
      url: figma,
      ...(fileKeyMatch ? { fileKey: fileKeyMatch[1] } : {}),
      capturedAt: todayStr(),
    });
  }

  // 4. 通道 C：显式传入的主色/背景/文字/字体（默认 trust：带 figma 时为 official，否则为 human）
  const explicitTrust = trust || (figma ? 'official' : 'human');
  const explicitUpdates = {};
  if (primary) {
    const pHsl = hexToHslTriplet(primary);
    if (!pHsl) throw new Error(`无法解析 --primary 颜色值: "${primary}"（请传 #RRGGBB 或 HSL 三元组）`);
    explicitUpdates['required.light.--primary'] = pHsl;
    explicitUpdates['required.light.--primary-foreground'] = pickContrastForeground(pHsl);
  }
  if (bg) {
    const bgHsl = hexToHslTriplet(bg);
    if (!bgHsl) throw new Error(`无法解析 --bg 颜色值: "${bg}"`);
    explicitUpdates['required.light.--background'] = bgHsl;
  }
  if (fg) {
    const fgHsl = hexToHslTriplet(fg);
    if (!fgHsl) throw new Error(`无法解析 --fg 颜色值: "${fg}"`);
    explicitUpdates['required.light.--foreground'] = fgHsl;
  }
  if (font) {
    explicitUpdates['required.fonts.--font-sans'] = font;
  }

  if (Object.keys(explicitUpdates).length > 0) {
    manifest.sources.push({
      type: explicitTrust === 'human' ? 'human' : 'figma',
      trustLevel: explicitTrust,
      label: explicitTrust === 'human' ? '人工显式指定样式配置' : '官方设计参数录入',
      capturedAt: todayStr(),
    });
    const r = mergeTokenUpdates({
      tokens,
      manifest,
      updates: explicitUpdates,
      incomingTrust: explicitTrust,
      sourceLabel: explicitTrust === 'human' ? '人工指定参数' : '官方设计资料',
      forceOverride,
    });
    mergeReport.applied.push(...r.applied);
    mergeReport.skipped.push(...r.skipped);
    mergeReport.conflicts.push(...r.conflicts);
  }

  // 5. 生成/补充 domain.md、rules.md、blocks/README.md
  if (!fs.existsSync(domainPath)) {
    let domainContent = '';
    if (domainFile && fs.existsSync(domainFile)) {
      domainContent = fs.readFileSync(domainFile, 'utf8');
    } else {
      domainContent = [
        `# ${manifest.name} — 业务词典与领域语境 (domain.md)`,
        '',
        `> 产品简介：${manifest.summary}`,
        notes ? `> 补充背景：${notes}` : '> 提示：请产品经理与运营随时补充真实业务术语、状态流转与真实数据样例，让 AI 画出来的页面更懂业务。',
        '',
        '## 核心业务术语与字段',
        '| 术语 / 字段 | 业务含义与真实样例 |',
        '|---|---|',
        '| 核心实体 | （待产品经理补充：例如“工单 / 账单 / 合同 / 模型端点”） |',
        '| 常见状态 | （待补充：例如“草稿 / 审批中 / 已生效 / 已作废”） |',
        '',
        '## 运营与文案约束',
        '- 金额、单价与配额统一使用千分位与两位小数（如 `¥ 12,450.00`），表格中必须右对齐等宽字体。',
        '- 严禁编造虚假性能或商业指标（如“10× 提速”“99.99% 满意度”）。',
        '',
      ].join('\n');
      openQuestions.push({
        role: '产品经理 / 运营',
        question: `请补充 \`products/${id}/domain.md\` 中的真实核心业务实体、状态流转与真实样例数据。`,
      });
    }
    fs.writeFileSync(domainPath, domainContent, 'utf8');
  } else if (domainFile && fs.existsSync(domainFile)) {
    const extra = fs.readFileSync(domainFile, 'utf8').trim();
    fs.appendFileSync(domainPath, `\n\n---\n\n<!-- 增量补充 ${todayStr()} -->\n${extra}\n`, 'utf8');
  }

  if (!fs.existsSync(rulesPath)) {
    const rulesContent = [
      `# ${manifest.name} — 产品专属规矩 (rules.md)`,
      '',
      '> 本文件只记录本产品相对 `core/craft/` 通用底座的**差异与专属习惯**，通用 B 端铁律无需重复抄写。',
      '> 平时验收发现 AI 哪条细节画得不对，运行 `node scripts/evolve-pack.js add-rule` 即可沉淀进来，以后永不再犯。',
      '',
      '## 专属视觉与交互规矩',
      '- **品牌主色约束**：全页唯一 Primary 主按钮严格使用本档案 `tokens.json` 编译出的 `bg-primary text-primary-foreground`，禁止硬写其他色阶。',
      '',
    ].join('\n');
    fs.writeFileSync(rulesPath, rulesContent, 'utf8');
  }

  const componentsDir = path.join(packDir, 'components');
  const templatesDir = path.join(packDir, 'templates');
  fs.mkdirSync(componentsDir, { recursive: true });
  fs.mkdirSync(blocksDir, { recursive: true });
  fs.mkdirSync(templatesDir, { recursive: true });

  const inventories = renderThreeLayerInventories(manifest, latestUrlAnalysis);
  const componentsReadmePath = path.join(componentsDir, 'README.md');
  if (!fs.existsSync(componentsReadmePath) || latestUrlAnalysis) {
    fs.writeFileSync(componentsReadmePath, inventories.componentsMd, 'utf8');
  }
  const blocksReadmePath = path.join(blocksDir, 'README.md');
  if (!fs.existsSync(blocksReadmePath)) {
    fs.writeFileSync(blocksReadmePath, inventories.blocksMd, 'utf8');
  }
  const templatesReadmePath = path.join(templatesDir, 'README.md');
  if (!fs.existsSync(templatesReadmePath) || latestUrlAnalysis) {
    fs.writeFileSync(templatesReadmePath, inventories.templatesMd, 'utf8');
  }

  ensureProductStorybook(packDir, id);
  manifest.files = {
    ...(manifest.files || {}),
    tokens: 'tokens.json',
    domain: 'domain.md',
    rules: 'rules.md',
    components: 'components/README.md',
    blocks: 'blocks/README.md',
    templates: 'templates/README.md',
    siteMap: 'source/site-map.json',
    storybook: '.storybook',
  };

  // 6. 状态、变更日志、冲突单与待确认单
  manifest.updatedAt = todayStr();
  const inferredCount = Object.values(manifest.provenance || {}).filter((v) => v === 'inferred').length;
  if (inferredCount === 0 && manifest.status === 'draft') {
    manifest.status = 'verified';
  }
  if (update) {
    manifest.changelog = manifest.changelog || [];
    manifest.changelog.push({
      date: todayStr(),
      summary: `增量补料更新：升级 ${mergeReport.applied.length} 项样式，拦截 ${mergeReport.conflicts.length} 项人工拍板冲突`,
      author: 'onboard-product',
    });
  }

  if (inferredCount > 0) {
    openQuestions.push({
      role: 'UI/UX 设计师',
      question: `当前仍有 ${inferredCount} 项基础样式处于“AI/预设临时推断 (inferred)”状态，建议确认品牌主色与主字体后执行 \`--update --trust human\` 锁定。`,
    });
  }

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  fs.writeFileSync(tokensPath, JSON.stringify(tokens, null, 2) + '\n', 'utf8');

  if (mergeReport.conflicts.length > 0) {
    fs.writeFileSync(conflictPath, renderConflictReviewMarkdown(id, mergeReport.conflicts), 'utf8');
  } else if (forceOverride && fs.existsSync(conflictPath)) {
    fs.unlinkSync(conflictPath);
  }

  if (openQuestions.length > 0) {
    fs.writeFileSync(openQuestionsPath, renderOpenQuestionsMarkdown(id, openQuestions), 'utf8');
  }

  // 7. 自动触发单源编译
  const compileResult = compileProductPack(id, { productsDir });

  return {
    id,
    packDir,
    mode: update ? 'update' : 'create',
    applied: mergeReport.applied,
    skipped: mergeReport.skipped,
    conflicts: mergeReport.conflicts,
    hasConflictFile: mergeReport.conflicts.length > 0,
    hasOpenQuestions: openQuestions.length > 0,
    compileResult,
  };
}

function parseCliArgs(argv) {
  const opts = {
    help: false,
    listPresets: false,
    update: false,
    forceOverride: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    const nextVal = (flagName) => {
      const v = argv[i + 1];
      if (!v || v.startsWith('--')) {
        throw new Error(`参数 ${flagName} 缺少取值`);
      }
      i++;
      return v;
    };
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--list-presets') opts.listPresets = true;
    else if (a === '--update') opts.update = true;
    else if (a === '--force-override') opts.forceOverride = true;
    else if (a === '--no-crawl') opts.crawl = false;
    else if (a === '--max-pages') opts.maxPages = Math.max(1, parseInt(nextVal('--max-pages'), 10) || 20);
    else if (a === '--id') opts.id = nextVal('--id');
    else if (a === '--name') opts.name = nextVal('--name');
    else if (a === '--category') opts.category = nextVal('--category');
    else if (a === '--preset') opts.preset = nextVal('--preset');
    else if (a === '--summary') opts.summary = nextVal('--summary');
    else if (a === '--url') opts.url = nextVal('--url');
    else if (a === '--figma') opts.figma = nextVal('--figma');
    else if (a === '--primary') opts.primary = nextVal('--primary');
    else if (a === '--bg') opts.bg = nextVal('--bg');
    else if (a === '--fg') opts.fg = nextVal('--fg');
    else if (a === '--font') opts.font = nextVal('--font');
    else if (a === '--domain-file') opts.domainFile = nextVal('--domain-file');
    else if (a === '--notes') opts.notes = nextVal('--notes');
    else if (a === '--trust') opts.trust = nextVal('--trust');
    else throw new Error(`未知参数: ${a}`);
  }
  return opts;
}

function printHelp() {
  console.log(`
🚀 MDSS Onboard Product — 任意产品建档与 4 级可信度增量更新工具

用法:
  # 1. 查看可用 B 端视觉预设
  node scripts/onboard-product.js --list-presets

  # 2. 给新产品建档（支持任意残缺资料组合）
  node scripts/onboard-product.js --id finledger --name "金账通" --preset enterprise-neutral --primary "#059669"
  node scripts/onboard-product.js --id acme --name "Acme" --url "https://example.com"

  # 3. 冷启动后补交新资料（绝不偷偷覆盖人工拍板项，冲突自动生成对比单）
  node scripts/onboard-product.js --id finledger --update --figma "https://www.figma.com/design/..." --primary "#047857"

参数:
  --id <slug>           产品英文标识 (kebab-case，必填)
  --name <title>        产品中文/英文名称
  --category <type>     分类: b2b-console | saas | ai-tool | dev-platform | data-platform | other
  --preset <id>         绿地预设: enterprise-neutral | high-density-pro | dark-tech
  --url <https://...>   线上网址（程序实测抓取真实配色、字体与 Logo）
  --figma <url>         Figma 设计稿链接
  --primary <color>     品牌主色 (#RRGGBB 或 HSL 三元组)
  --bg <color>          页面背景色
  --fg <color>          主文字色
  --font <stack>        主字体栈
  --domain-file <path>  已有业务词典/PRD Markdown 文件路径
  --trust <level>       显式指定可信度: human | official | measured | inferred
  --update              增量更新模式（保护已有人工拍板配置）
  --force-override      确认后强制覆盖人工拍板冲突项
`);
}

if (require.main === module) {
  (async () => {
    try {
      const opts = parseCliArgs(process.argv);
      if (opts.help) {
        printHelp();
        return;
      }
      if (opts.listPresets) {
        const presets = listPresets();
        console.log('\n🎨 可用 B 端视觉预设 (core/presets/):');
        presets.forEach((p) => {
          console.log(`  - ${p.id.padEnd(20)} | ${p.name} — ${p.description}`);
        });
        console.log('');
        return;
      }

      const result = await onboardProduct(opts);
      console.log(`\n🎉 产品档案 ${result.mode === 'create' ? '新建' : '增量更新'}成功: ${result.id}`);
      console.log(`📁 档案目录: products/${result.id}/`);
      console.log(`✨ 本次升级/写入样式: ${result.applied.length} 项`);
      console.log(`📦 已自动编译生成: products/${result.id}/generated/semantic.css (${result.compileResult.tokenCount} 个语义变量)`);
      if (result.conflicts.length > 0) {
        console.log(`⚠️  检测到 ${result.conflicts.length} 项与【人工拍板】冲突，已保护旧配置！请查看 products/${result.id}/CONFLICT-REVIEW.md`);
      }
      if (result.hasOpenQuestions) {
        console.log(`📋 已生成待确认清单: products/${result.id}/OPEN-QUESTIONS.md`);
      }
      console.log('');
    } catch (err) {
      console.error(`❌ 建档/更新失败: ${err.message}`);
      process.exit(1);
    }
  })();
}

module.exports = {
  TRUST_RANK,
  hexToHslTriplet,
  analyzeHtmlAndCss,
  extractFromUrl,
  mergeTokenUpdates,
  onboardProduct,
  listPresets,
};
