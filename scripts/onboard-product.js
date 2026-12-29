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
const { scaffoldProductLayers } = require('./scaffold-product-layers.js');
const {
  probeUrlWithBrowser,
  probeMultiPagesSections,
  isBrowserProbeAvailable,
  computeColorDeltaE,
  detectChartingFromHtml,
  classifyRemoteStylesheet,
  detectDomainLibrariesFromHtml,
  rewriteSvgIds,
} = require('./browser-probe.js');
const {
  createSanitizeStats,
  sanitizeUrl,
  sanitizeHtmlSnapshot,
  sanitizeObject,
  formatSanitizeSummary,
} = require('./lib/sanitize-probe.js');
const {
  resolveProxyConfig,
  fetchTextViaProxy,
  detectMacOsSystemProxy,
} = require('./lib/proxy-utils.js');

const REPO_ROOT = path.resolve(__dirname, '..');
const PRODUCTS_DIR = path.join(REPO_ROOT, 'products');
const PRESETS_DIR = path.join(REPO_ROOT, 'core', 'presets');
const STANDARD_CATALOG_PATH = path.join(REPO_ROOT, 'core', 'catalog', 'standard-catalog.json');

const TRUST_RANK = {
  inferred: 1,
  measured: 2,
  official: 3,
  human: 4,
};

const VALID_CATEGORIES = new Set(['b2b-console', 'saas', 'ai-tool', 'dev-platform', 'data-platform', 'other']);

function detectIconLibraryFromSignals(html = '', fontFaces = null, stylesheetUrls = []) {
  const urls = Array.isArray(stylesheetUrls) ? stylesheetUrls : [];
  const iconStylesheetUrls = Array.from(
    new Set([
      ...((fontFaces && fontFaces.iconStylesheetUrls) || []),
      ...urls.filter((u) => classifyRemoteStylesheet(u) === 'icon-font'),
    ])
  );
  const iconFonts = Array.isArray(fontFaces && fontFaces.iconFonts) ? fontFaces.iconFonts : [];
  const joinedText = `${iconFonts.join(' ')} ${iconStylesheetUrls.join(' ')} ${String(html || '').slice(0, 60000)}`;

  let iconLibrary = 'custom-svg';
  if (/at\.alicdn\.com\/t\/(?:c\/)?font_|\biconfont\b/i.test(joinedText)) iconLibrary = 'iconfont';
  else if (/font-?awesome|\bfa-(?:solid|regular|brands)\b/i.test(joinedText)) iconLibrary = 'fontawesome';
  else if (/material(?:-|\+|_|\s)+(?:icons|symbols)/i.test(joinedText)) iconLibrary = 'material-icons';
  else if (/\bremixicon\b|\bri-[a-z0-9-]+/i.test(joinedText)) iconLibrary = 'remixicon';
  else if (/bootstrap-icons|\bbi-[a-z0-9-]+/i.test(joinedText)) iconLibrary = 'bootstrap-icons';
  else if (/tabler-icons|\bti-[a-z0-9-]+/i.test(joinedText)) iconLibrary = 'tabler-icons';
  else if (/element-icons|\bel-icon-/i.test(joinedText)) iconLibrary = 'element-icons';
  else if (/\banticon\b|@ant-design\/icons/i.test(joinedText)) iconLibrary = 'ant-design-icons';
  else if (/\biconify\b|<iconify-icon/i.test(joinedText)) iconLibrary = 'iconify';
  else if (/\blucide\b/i.test(joinedText)) iconLibrary = 'lucide';
  else if (/heroicon/i.test(joinedText)) iconLibrary = 'heroicons';

  return {
    iconLibrary,
    iconFont: iconFonts[0] || (['iconfont', 'fontawesome', 'material-icons', 'remixicon', 'bootstrap-icons', 'tabler-icons', 'element-icons'].includes(iconLibrary) ? iconLibrary : null),
    iconFonts,
    iconStylesheetUrls,
  };
}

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

function adjustHslLightness(hslTriplet, deltaL, minL = 4, maxL = 99) {
  const { h, s, l } = getHslMetrics(hslTriplet);
  const nextL = Math.max(minL, Math.min(maxL, Math.round(l + deltaL)));
  return `${Math.round(h)} ${Math.round(s)}% ${nextL}%`;
}

/**
 * 基于源站实测高频中性灰阶为表面与边框分配差异化层级，避免多个语义槽折叠成单一色值。
 */
function assignNeutralScale(rankedColors, { panelBgHex, borderHex, isDark = false } = {}) {
  const neutrals = (Array.isArray(rankedColors) ? rankedColors : [])
    .filter((c) => c && c.hex && typeof c.s === 'number' && c.s <= 20)
    .map((c) => ({ ...c, hsl: hexToHslTriplet(c.hex) }))
    .filter((c) => Boolean(c.hsl));

  const out = {};
  if (panelBgHex) {
    const subtleHsl = hexToHslTriplet(panelBgHex);
    const { l: subtleL } = getHslMetrics(subtleHsl);
    const panelCandidate = isDark
      ? neutrals.find((c) => c.l >= subtleL + 1 && c.l <= subtleL + 5 && c.l <= 24)
      : neutrals.find((c) => c.l <= subtleL - 1 && c.l >= subtleL - 5 && c.l >= 88);
    out.surfaceSubtle = subtleHsl;
    out.surfacePanel = panelCandidate
      ? panelCandidate.hsl
      : adjustHslLightness(subtleHsl, isDark ? 2 : -2, isDark ? 10 : 88, isDark ? 24 : 98);
  }
  if (borderHex) {
    const hairlineHsl = hexToHslTriplet(borderHex);
    const { l: hairlineL } = getHslMetrics(hairlineHsl);
    const borderCandidate = isDark
      ? neutrals.find((c) => c.l >= hairlineL + 2 && c.l <= hairlineL + 8 && c.l <= 36)
      : neutrals.find((c) => c.l <= hairlineL - 2 && c.l >= hairlineL - 8 && c.l >= 78);
    out.borderHairline = hairlineHsl;
    out.borderBase = borderCandidate
      ? borderCandidate.hsl
      : adjustHslLightness(hairlineHsl, isDark ? 4 : -4, isDark ? 16 : 78, isDark ? 36 : 95);
  }
  return out;
}

/**
 * 从实测高频高饱和色中识别红/珊瑚红区危险色候选，避免完全退回默认红。
 */
function detectDestructiveFromPalette(rankedColors) {
  const list = Array.isArray(rankedColors) ? rankedColors : [];
  for (const c of list) {
    if (!c || !c.hex) continue;
    const hsl = hexToHslTriplet(c.hex);
    if (!hsl) continue;
    const { h, s, l } = getHslMetrics(hsl);
    const isRedZone = h >= 350 || h <= 15;
    if (isRedZone && s >= 55 && l >= 40 && l <= 68 && (c.count || 0) >= 5) {
      return hsl;
    }
  }
  return null;
}

/**
 * 解析 CSS 中指定选择器块（如 :root 或 .dark，支持逗号组合选择器如 :root,.dark 或 .dark,.dark-theme）
 * 内的所有自定义属性 (--*)，并避免后置的 lab()/oklch() 声明覆盖已提取的可解析 Hex/RGB 值
 */
function parseCssCustomProps(cssText, blockType = 'root') {
  const vars = new Map();
  const rootSelRe = /^(?::root|:host|\.light(?:-theme)?|html(?:\.light)?|\[data-theme=["']?light["']?\])$/i;
  const darkSelRe = /^(?:\.dark(?:-theme)?|html\.dark|\[data-theme=["']?dark["']?\])$/i;
  const targetRe = blockType === 'dark' ? darkSelRe : rootSelRe;

  // 逐块扫描顶层或 @supports/@layer 内部的普通规则块
  const ruleRe = /([^{}@;]+)\{([^{}]+)\}/g;
  let bm;
  while ((bm = ruleRe.exec(cssText)) !== null) {
    const rawSel = bm[1].trim();
    if (!rawSel) continue;
    const selectors = rawSel.split(',').map((s) => s.trim()).filter(Boolean);
    const matched = selectors.some((s) => targetRe.test(s));
    if (!matched) continue;

    const body = bm[2];
    for (const dm of body.matchAll(/(--[a-zA-Z0-9_-]+)\s*:\s*([^;]+)/g)) {
      const k = dm[1].trim();
      const v = dm[2].trim();
      if (!k || !v) continue;
      const existing = vars.get(k);
      // 若已有可解析的颜色或 var() 引用，禁止被 Tailwind v4 / Geist 的 lab()/oklch()/color() 覆盖
      if (existing && /^(?:lab|lch|oklab|oklch|color)\(/i.test(v)) {
        continue;
      }
      vars.set(k, v);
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
  if (m) {
    let hex = m[1];
    if (hex.length === 3) {
      hex = hex.split('').map((c) => c + c).join('');
    }
    return `#${hex}`;
  }
  // 支持 rgb(r, g, b) / rgba(r, g, b, a)
  const rgbm = trimmed.match(/^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (rgbm) {
    const toHex = (n) => Math.max(0, Math.min(255, parseInt(n, 10))).toString(16).padStart(2, '0');
    const base = `#${toHex(rgbm[1])}${toHex(rgbm[2])}${toHex(rgbm[3])}`;
    if (rgbm[4] !== undefined) {
      const a = rgbm[4].endsWith('%') ? parseFloat(rgbm[4]) / 100 : parseFloat(rgbm[4]);
      if (!allowAlpha && a < 0.99) return null;
      if (allowAlpha && a < 0.99) {
        return `${base}${Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0')}`;
      }
    }
    return base;
  }
  return null;
}

/**
 * 将提取到的原生 HTML SVG 字符串转换为合法的 JSX 片段，保留 viewBox/fill="currentColor" 以便双主题自适应
 */
function svgHtmlToJsx(svgHtml) {
  let out = String(svgHtml || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*\/>/gi, '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (_, attrs, cssText) => {
      const safeCss = String(cssText || '')
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1')
        .replace(/@import\b[^;]*;?/gi, '')
        .replace(/url\(\s*['"]?\s*javascript:[^)]*\)/gi, '')
        .replace(/expression\s*\([^)]*\)/gi, '')
        .trim();
      if (!safeCss) return '';
      const cleanAttrs = String(attrs || '').replace(/\s+type=["'][^"']*["']/gi, '');
      return `<style${cleanAttrs}>{${JSON.stringify(safeCss)}}</style>`;
    })
    .replace(/\sdata-testid=["'][^"']*["']/gi, '')
    .replace(/\sstyle=["'][^"']*["']/gi, '')
    .replace(/\sxml:space=["'][^"']*["']/gi, '')
    .replace(/\sxml:lang=["'][^"']*["']/gi, '')
    .replace(/\senable-background=["'][^"']*["']/gi, '')
    .replace(/\sxmlns:ev=["'][^"']*["']/gi, '')
    .replace(/\sclass=/gi, ' className=')
    .replace(/\sfill-rule=/gi, ' fillRule=')
    .replace(/\sclip-rule=/gi, ' clipRule=')
    .replace(/\sclip-path=/gi, ' clipPath=')
    .replace(/\sshape-rendering=/gi, ' shapeRendering=')
    .replace(/\stext-anchor=/gi, ' textAnchor=')
    .replace(/\sdominant-baseline=/gi, ' dominantBaseline=')
    .replace(/\salignment-baseline=/gi, ' alignmentBaseline=')
    .replace(/\sbaseline-shift=/gi, ' baselineShift=')
    .replace(/\scolor-interpolation-filters=/gi, ' colorInterpolationFilters=')
    .replace(/\sflood-opacity=/gi, ' floodOpacity=')
    .replace(/\sflood-color=/gi, ' floodColor=')
    .replace(/\sstroke-width=/gi, ' strokeWidth=')
    .replace(/\sstroke-linecap=/gi, ' strokeLinecap=')
    .replace(/\sstroke-linejoin=/gi, ' strokeLinejoin=')
    .replace(/\sstroke-miterlimit=/gi, ' strokeMiterlimit=')
    .replace(/\sstroke-dasharray=/gi, ' strokeDasharray=')
    .replace(/\sstroke-dashoffset=/gi, ' strokeDashoffset=')
    .replace(/\sstop-color=/gi, ' stopColor=')
    .replace(/\sstop-opacity=/gi, ' stopOpacity=')
    .replace(/\sfill-opacity=/gi, ' fillOpacity=')
    .replace(/\sstroke-opacity=/gi, ' strokeOpacity=')
    .replace(/\svector-effect=/gi, ' vectorEffect=')
    .replace(/\smask-type=/gi, ' maskType=')
    .replace(/\spaint-order=/gi, ' paintOrder=')
    .replace(/\smix-blend-mode=/gi, ' mixBlendMode=')
    .replace(/\sfont-family=/gi, ' fontFamily=')
    .replace(/\sfont-size=/gi, ' fontSize=')
    .replace(/\sfont-weight=/gi, ' fontWeight=')
    .replace(/\sletter-spacing=/gi, ' letterSpacing=')
    .replace(/\sxmlns:xlink=/gi, ' xmlnsXlink=')
    .replace(/\sxlink:href=/gi, ' xlinkHref=');
  return out;
}

const WIDE_WORDMARK_URL_RE = /(?:logo[-_]?black|logo[-_]?white|wordmark|(?:^|[-_/])full(?:[-_.]|$)|full[-_]?logo)/i;

function parseSvgDimensions(svgText) {
  const openTagMatch = String(svgText || '').match(/<svg\b[^>]*>/i);
  if (!openTagMatch) return { width: null, height: null, aspectRatio: null, viewBox: null };
  const openTag = openTagMatch[0];
  const vbMatch = openTag.match(/\bviewBox=["']([^"']+)["']/i);
  let vbW = null;
  let vbH = null;
  if (vbMatch) {
    const parts = vbMatch[1].trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && Number.isFinite(parts[2]) && Number.isFinite(parts[3]) && parts[2] > 0 && parts[3] > 0) {
      vbW = parts[2];
      vbH = parts[3];
    }
  }
  const parseAttrLen = (attrName) => {
    const m = openTag.match(new RegExp(`\\b${attrName}=["']([^"']+)["']`, 'i'));
    if (!m) return null;
    const raw = m[1].trim();
    if (/%$/.test(raw)) return null;
    const n = parseFloat(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const attrW = parseAttrLen('width');
  const attrH = parseAttrLen('height');
  const width = vbW || attrW;
  const height = vbH || attrH;
  const aspectRatio = width && height ? Number((width / height).toFixed(3)) : null;
  return {
    width,
    height,
    aspectRatio,
    viewBox: vbMatch ? vbMatch[1].trim() : null,
  };
}

/**
 * 清洗从远程 .svg URL 拉取的品牌 Logo SVG 源码：
 *   - 剔除 <script> / <foreignObject> / on* 事件属性 / javascript: URI / XML 声明与注释；
 *   - 补全缺失的 viewBox 并清理不合理的固定宽高，改为响应式 h-7 w-auto。
 */
function sanitizeFetchedBrandSvg(rawSvg) {
  if (!rawSvg || typeof rawSvg !== 'string') return null;
  const svgMatch = rawSvg.match(/<svg\b[\s\S]*?<\/svg>/i);
  if (!svgMatch) return null;

  let cleaned = svgMatch[0]
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*\/>/gi, '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject\b[^>]*\/>/gi, '')
    .replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\b(?:xlink:)?href\s*=\s*["']\s*javascript:[^"']*["']/gi, '');

  const dims = parseSvgDimensions(cleaned);
  cleaned = cleaned.replace(/^<svg\b([^>]*)>/i, (_, attrs) => {
    let nextAttrs = String(attrs || '');
    if (!/\bviewBox=/i.test(nextAttrs) && dims.width && dims.height) {
      nextAttrs += ` viewBox="0 0 ${dims.width} ${dims.height}"`;
    }
    // 清理不合理的固定/百分比宽高，交由响应式 class 控制高度并保持原始 viewBox 比例
    nextAttrs = nextAttrs
      .replace(/\s(?:width|height)=["'][^"']*["']/gi, '')
      .replace(/\sclass=["'][^"']*["']/gi, '');
    return `<svg${nextAttrs} class="h-7 w-auto shrink-0">`;
  });

  // 重写内部 SVG id 与 url(#id) 引用，防止页面多处渲染时与外部/重复 SVG ID 冲突
  cleaned = rewriteSvgIds(cleaned).svgHtml;

  return {
    svg: cleaned.trim(),
    aspectRatio: dims.aspectRatio,
    width: dims.width,
    height: dims.height,
  };
}

function isWideWordmarkLogo(brandLogo) {
  if (!brandLogo || typeof brandLogo !== 'object') return false;
  if (brandLogo.isWordmark === true) return true;
  if (typeof brandLogo.aspectRatio === 'number' && brandLogo.aspectRatio >= 1.8) return true;
  if (
    typeof brandLogo.naturalWidth === 'number' &&
    typeof brandLogo.naturalHeight === 'number' &&
    brandLogo.naturalWidth > 0 &&
    brandLogo.naturalHeight > 0 &&
    brandLogo.naturalWidth / brandLogo.naturalHeight >= 1.8
  ) {
    return true;
  }
  const urlCandidate = brandLogo.sourceUrl || brandLogo.src || '';
  if (urlCandidate) {
    let pathname = urlCandidate;
    try {
      pathname = new URL(urlCandidate).pathname;
    } catch {
      // keep original
    }
    const baseName = path.basename(pathname);
    if (WIDE_WORDMARK_URL_RE.test(baseName)) return true;
  }
  if (brandLogo.kind === 'inline-svg') {
    const svgs = Array.isArray(brandLogo.rawSvgs) && brandLogo.rawSvgs.length > 0
      ? brandLogo.rawSvgs
      : Array.isArray(brandLogo.jsxSvgs)
        ? brandLogo.jsxSvgs
        : [];
    if (svgs.length >= 2 || /wordmark/i.test(svgs.join(''))) return true;
    for (const s of svgs) {
      const dims = parseSvgDimensions(s);
      if (dims.aspectRatio !== null && dims.aspectRatio >= 1.8) return true;
    }
  }
  return false;
}

function isSvgAssetUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const u = new URL(rawUrl);
    return /\.svg$/i.test(u.pathname);
  } catch {
    return /\.svg(?:[?#].*)?$/i.test(rawUrl);
  }
}

/**
 * 当品牌 Logo 为远程 .svg URL 时，通过代理通道拉取 SVG 源码、清洗并转为内联 SVG（失败则降级保留 <img>）。
 */
async function localizeBrandSvgLogo(brandLogo, { fetchTextFn = null, proxy = null, timeoutMs = 10000 } = {}) {
  if (!brandLogo || typeof brandLogo !== 'object') return brandLogo;
  if (brandLogo.kind !== 'image' || !brandLogo.src || !isSvgAssetUrl(brandLogo.src)) {
    return {
      ...brandLogo,
      isWordmark: isWideWordmarkLogo(brandLogo),
    };
  }

  let res = null;
  try {
    if (typeof fetchTextFn === 'function') {
      res = await fetchTextFn(brandLogo.src, timeoutMs);
    } else {
      const resolvedProxy = resolveProxyConfig({ proxy, targetUrl: brandLogo.src });
      if (resolvedProxy && resolvedProxy.server) {
        res = await fetchTextViaProxy(brandLogo.src, resolvedProxy.server, {
          timeoutMs,
          headers: { Accept: 'image/svg+xml,text/plain,*/*' },
        });
      } else {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const r = await fetch(brandLogo.src, {
            signal: controller.signal,
            headers: { Accept: 'image/svg+xml,text/plain,*/*' },
          });
          res = r.ok ? { ok: true, text: await r.text() } : { ok: false, status: r.status };
        } finally {
          clearTimeout(timer);
        }
      }
    }
  } catch {
    res = { ok: false };
  }

  if (res && res.ok && res.text) {
    const cleaned = sanitizeFetchedBrandSvg(res.text);
    if (cleaned && cleaned.svg) {
      const localized = {
        kind: 'inline-svg',
        rawSvgs: [cleaned.svg],
        jsxSvgs: [svgHtmlToJsx(cleaned.svg)],
        sourceUrl: brandLogo.src,
        alt: brandLogo.alt || null,
        brandText: brandLogo.brandText || null,
        aspectRatio: cleaned.aspectRatio || brandLogo.aspectRatio || null,
        naturalWidth: brandLogo.naturalWidth || cleaned.width || null,
        naturalHeight: brandLogo.naturalHeight || cleaned.height || null,
        localizedFromSvgUrl: true,
        cleanedByBrowser: Boolean(brandLogo.cleanedByBrowser),
      };
      localized.isWordmark = isWideWordmarkLogo(localized);
      return localized;
    }
  }

  // 拉取或清洗失败时优雅降级为原 <img>，并保留宽幅字标判定
  return {
    ...brandLogo,
    isWordmark: isWideWordmarkLogo(brandLogo),
  };
}

function parseRadiusPxValue(val) {
  if (val === null || val === undefined) return null;
  const s = String(val).trim().toLowerCase();
  if (!s) return null;
  if (s.endsWith('rem') || s.endsWith('em')) {
    const n = parseFloat(s);
    return Number.isFinite(n) ? n * 16 : null;
  }
  const m = s.match(/^(-?[\d.]+)(?:px)?$/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  return Number.isFinite(n) ? n : null;
}

/**
 * 防护 --radius-control: 0px 异常采样：
 * 当站点存在明确正圆角证据（卡片/浮层/基础圆角/仓库圆角等 > 0）且并非极简锐角风格时，
 * 拒绝把页面中个别无边框/图标按钮的 0px 误写入全站 --radius-control。
 */
function sanitizeControlRadius(rawControlRadius, context = {}) {
  if (!rawControlRadius) return null;
  const px = parseRadiusPxValue(rawControlRadius);
  if (px === null) return rawControlRadius;
  if (px > 0) return rawControlRadius;
  if (context.isSharpMinimal === true) return rawControlRadius;

  const otherCandidates = [
    context.repoRadius,
    context.radiusCard,
    context.radiusPopover,
    context.radius,
    context.radiusChip,
    context.radiusPanel,
    context.composerRadius,
  ];
  const hasRoundedEvidence = otherCandidates.some((c) => {
    const v = parseRadiusPxValue(c);
    return v !== null && v > 0;
  });
  if (hasRoundedEvidence) {
    return null;
  }
  return rawControlRadius;
}

const UTILITY_SVG_ICON_RE =
  /\b(?:iconify|iconify--[a-z0-9_-]+|lucide-[a-z0-9_-]+|icon-(?:star|eye|watch|fork|search|close|menu|bell|notif|user|avatar|setting|gear|cog|plus|add|edit|pencil|trash|delete|share|copy|check|lock|unlock|shield|chevron|arrow|caret|git|branch|issue|pull|wiki|code|bookmark|heart|like|download|upload|link|external|sun|moon|globe|lang|filter|sort|refresh|sync|mail|inbox|message|chat|comment|folder|file|play|pause|more|dots|ellipsis)|fa-[a-z0-9_-]+|el-icon|anticon|ri-[a-z0-9_-]+|tabler-icon|heroicon)\b/i;

const UTILITY_SVG_WORD_RE =
  /\b(?:star|eye|watch|fork|search|close|dismiss|menu|hamburger|chevron|caret|arrow|sun|moon|bell|notif|user|avatar|profile|settings|gear|globe|plus|add|edit|trash|delete|share|copy|filter|sort|toggle)\b/i;

const NON_BRAND_IMG_RE =
  /(?:icon[_-](?:star|eye|watch|fork|search|close|bell|menu|user)|notification-star|\bstar\b|\beye\b|\bwatch\b|\bfork\b|\bnotif|\bbell\b|\bsearch\b|\bclose\b|\bavatar\b|\bportrait\b|\buser\b|\bprofile\b|qrcode|beian|openatom|12377)/i;

const EXPLICIT_BRAND_HINT_RE = /(?:logo|brand|wordmark)/i;

function isUtilityBrandSvg(svgTag) {
  const openTagMatch = String(svgTag || '').match(/^<svg\b[^>]*>/i);
  const openTag = openTagMatch ? openTagMatch[0] : String(svgTag || '');
  const hasExplicitBrand = EXPLICIT_BRAND_HINT_RE.test(openTag);
  if (hasExplicitBrand && !UTILITY_SVG_ICON_RE.test(openTag)) return false;
  if (UTILITY_SVG_ICON_RE.test(openTag)) return true;
  if (/aria-label=["'][^"']*(?:menu|search|close|toggle|star|eye|watch|fork|notif|bell|user|setting)/i.test(openTag)) {
    return true;
  }
  const attrMeta = [
    (openTag.match(/\bclass=["']([^"']*)["']/i) || [])[1] || '',
    (openTag.match(/\bid=["']([^"']*)["']/i) || [])[1] || '',
    (openTag.match(/\bdata-icon=["']([^"']*)["']/i) || [])[1] || '',
  ].join(' ');
  if (!hasExplicitBrand && UTILITY_SVG_WORD_RE.test(attrMeta)) return true;
  // 1em × 1em 内联字形图标（常见于 iconify / icon-font SVG 替代）且无明确品牌词
  if (!hasExplicitBrand && /\bwidth=["']1em["']/i.test(openTag) && /\bheight=["']1em["']/i.test(openTag)) {
    return true;
  }
  return false;
}

function resolveImgUrl(rawSrc, sourceUrl) {
  let src = rawSrc;
  if (sourceUrl && src && !/^https?:|^data:/i.test(src)) {
    try {
      src = new URL(src, sourceUrl).toString();
    } catch {
      // keep original
    }
  }
  return src;
}

function extractLogoImgFromSnippet(snippet, sourceUrl, { requireBrandHint = false } = {}) {
  for (const m of snippet.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const srcMatch = tag.match(/\bsrc=["']([^"']+)["']/i);
    if (!srcMatch) continue;
    const rawSrc = srcMatch[1];
    const alt = (tag.match(/\balt=["']([^"']*)["']/i) || [])[1] || '';
    const cls = (tag.match(/\bclass=["']([^"']*)["']/i) || [])[1] || '';
    const idAttr = (tag.match(/\bid=["']([^"']*)["']/i) || [])[1] || '';
    const hint = `${alt} ${cls} ${idAttr} ${rawSrc}`.toLowerCase();
    if (NON_BRAND_IMG_RE.test(hint)) continue;
    // 跳过极小装饰图标（显式声明 width/height <= 18）
    const wMatch = tag.match(/\bwidth=["']?(\d+)(?:px)?["']?/i);
    const hMatch = tag.match(/\bheight=["']?(\d+)(?:px)?["']?/i);
    if (wMatch && hMatch && parseInt(wMatch[1], 10) <= 18 && parseInt(hMatch[1], 10) <= 18) continue;
    if (requireBrandHint && !EXPLICIT_BRAND_HINT_RE.test(hint)) continue;
    return {
      kind: 'image',
      src: resolveImgUrl(rawSrc, sourceUrl),
      alt: alt || 'Brand Logo',
    };
  }
  return null;
}

/**
 * 从页面 <header> / <aside> / <nav> 品牌区无损提取真实品牌 Logo（优先导航栏左上角品牌 <a> 内的 <img> 或 <svg>）
 */
function extractBrandLogo(html, sourceUrl = '') {
  const headerMatches = Array.from(html.matchAll(/<header\b[^>]*>([\s\S]*?)<\/header>/gi)).map((m) => m[1]);
  const asideMatch = html.match(/<aside\b[^>]*>([\s\S]*?)<\/aside>/i);
  const navMatch = headerMatches.length === 0 ? html.match(/<nav\b[^>]*>([\s\S]*?)<\/nav>/i) : null;
  const regions = [...headerMatches, asideMatch && asideMatch[1], navMatch && navMatch[1]].filter(Boolean);
  if (regions.length === 0) return null;

  let sourceOrigin = '';
  if (sourceUrl) {
    try {
      sourceOrigin = new URL(sourceUrl).origin.toLowerCase();
    } catch {
      sourceOrigin = '';
    }
  }

  for (const region of regions) {
    const cleanRegion = region.replace(/<dialog\b[\s\S]*?<\/dialog>/gi, '');

    // 1) 优先识别导航栏左上角品牌 <a>（允许位于 <nav> 内，防止整个顶栏包在 <nav> 时丢失真 Logo）
    let brandText = null;
    for (const am of cleanRegion.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
      const attrs = am[1] || '';
      const inner = am[2] || '';
      const href = ((attrs.match(/\bhref=["']([^"']*)["']/i) || [])[1] || '').trim();
      const lowerHref = href.toLowerCase();
      const isHomeHref =
        href === '/' ||
        href === './' ||
        (sourceOrigin && (lowerHref === sourceOrigin || lowerHref === `${sourceOrigin}/`));
      const isBrandAnchor = isHomeHref || EXPLICIT_BRAND_HINT_RE.test(attrs);
      if (!isBrandAnchor) continue;

      const txt = inner
        .replace(/<svg[\s\S]*?<\/svg>/gi, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!brandText && txt && txt.length <= 32) brandText = txt;

      // 1a) 品牌 <a> 内的品牌 <img> 最高优先级
      const anchorImg = extractLogoImgFromSnippet(inner, sourceUrl, { requireBrandHint: false });
      if (anchorImg) {
        return { ...anchorImg, alt: anchorImg.alt === 'Brand Logo' ? (brandText || 'Brand Logo') : anchorImg.alt, brandText };
      }

      // 1b) 品牌 <a> 内的品牌 <svg>（过滤业务操作图标）
      const anchorSvgs = [];
      for (const sm of inner.matchAll(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi)) {
        const s = sm[0];
        if (isUtilityBrandSvg(s)) continue;
        if (s.length > 12000) continue;
        anchorSvgs.push(s);
        if (anchorSvgs.length >= 2) break;
      }
      if (anchorSvgs.length > 0) {
        return {
          kind: 'inline-svg',
          rawSvgs: anchorSvgs,
          jsxSvgs: anchorSvgs.map(svgHtmlToJsx),
          brandText,
        };
      }
    }

    // 2) 其次在完整顶栏/侧栏区提取显式 alt/class/src 含 logo/brand 的 <img>
    const explicitLogoImg = extractLogoImgFromSnippet(cleanRegion, sourceUrl, { requireBrandHint: true });
    if (explicitLogoImg) {
      return {
        ...explicitLogoImg,
        alt: explicitLogoImg.alt === 'Brand Logo' ? (brandText || 'Brand Logo') : explicitLogoImg.alt,
        brandText,
      };
    }

    // 3) 剔除 <nav> / <dialog> / <form> 与非品牌 <button> 后提取品牌区内联 SVG（支持极简 <header><svg/></header>，避免误抓按钮/搜索图标）
    const brandArea = cleanRegion
      .replace(/<nav\b[\s\S]*?<\/nav>/gi, '')
      .replace(/<form\b[\s\S]*?<\/form>/gi, '')
      .replace(/<button\b([^>]*)>[\s\S]*?<\/button>/gi, (full, attrs) =>
        EXPLICIT_BRAND_HINT_RE.test(attrs || '') ? full : ''
      );
    const rawSvgs = [];
    for (const m of brandArea.matchAll(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi)) {
      const s = m[0];
      if (isUtilityBrandSvg(s)) continue;
      if (s.length > 12000) continue; // 跳过超大插画
      // 无显式品牌词且显式尺寸 <= 20×20 的小图标在兜底路径中跳过
      const openTag = (s.match(/^<svg\b[^>]*>/i) || [''])[0];
      if (!EXPLICIT_BRAND_HINT_RE.test(openTag)) {
        const wM = openTag.match(/\bwidth=["']?(\d+)(?:px)?["']?/i);
        const hM = openTag.match(/\bheight=["']?(\d+)(?:px)?["']?/i);
        if (wM && hM && parseInt(wM[1], 10) <= 20 && parseInt(hM[1], 10) <= 20) continue;
      }
      rawSvgs.push(s);
      if (rawSvgs.length >= 2) break;
    }

    if (rawSvgs.length > 0) {
      return {
        kind: 'inline-svg',
        rawSvgs,
        jsxSvgs: rawSvgs.map(svgHtmlToJsx),
        brandText,
      };
    }

    // 4) 兜底提取品牌区非业务图标的普通 <img> Logo
    const fallbackImg = extractLogoImgFromSnippet(brandArea, sourceUrl, { requireBrandHint: false });
    if (fallbackImg) {
      return {
        ...fallbackImg,
        alt: fallbackImg.alt === 'Brand Logo' ? (brandText || 'Brand Logo') : fallbackImg.alt,
        brandText,
      };
    }
  }

  return null;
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
  const headerBlockMatch = html.match(/<header\b[^>]*>[\s\S]*?<\/header>/i);
  const headerHtml = headerBlockMatch ? headerBlockMatch[0] : '';
  const hasGlobalHeader = Boolean(
    headerHtml &&
      (/<header\b[^>]*class=["'][^"']*(?:top|global|navbar|nav-bar|sticky|fixed|h-12|h-14|h-16)/i.test(headerHtml) ||
        /<nav\b/i.test(headerHtml))
  );
  const hasCommandSearch = /⌘\s*K|Ctrl\s*\+\s*K|title=["'][^"']*Search\s*\(⌘K\)/i.test(html);

  // 实测顶栏高度、导航对齐方式与是否有顶栏搜索/主 CTA
  let headerHeight = null;
  let navAlignment = 'left';
  let hasHeaderSearch = false;
  let hasHeaderCta = false;
  if (headerHtml) {
    if (/\bh-12\b/.test(headerHtml)) headerHeight = '48px';
    else if (/\bh-14\b/.test(headerHtml)) headerHeight = '56px';
    else if (/\bh-16\b/.test(headerHtml)) headerHeight = '64px';

    const navTagMatch = headerHtml.match(/<nav\b([^>]*)>/i);
    const navAttrs = navTagMatch ? navTagMatch[1] : '';
    if (/\bleft-1\/2\b|\bjustify-center\b/.test(navAttrs)) {
      navAlignment = 'center';
    } else if (/\bjustify-between\b/.test(headerHtml) && /<nav\b/.test(headerHtml)) {
      // 检查 <nav> 之后是否还有独立的右侧桌面端动作块（排除移动端 lg:hidden 汉堡菜单）
      const afterNav = headerHtml
        .replace(/<dialog\b[\s\S]*?<\/dialog>/gi, '')
        .split(/<\/nav>/i)[1] || '';
      const desktopAfterNav = afterNav.replace(/<div[^>]*class=["'][^"']*(?:lg:hidden|md:hidden|sm:hidden)[^"']*["'][^>]*>[\s\S]*$/i, '');
      const hasDesktopButtonsAfterNav = /<(?:button|a)\b[^>]*class=["'][^"']*(?:bg-primary|btn-primary|rounded)/i.test(desktopAfterNav);
      navAlignment = hasDesktopButtonsAfterNav ? 'left' : 'right';
      hasHeaderCta = hasDesktopButtonsAfterNav;
    }
    hasHeaderSearch = /type=["']search["']|⌘\s*K|Search/i.test(headerHtml.replace(/<dialog\b[\s\S]*?<\/dialog>/gi, ''));
  }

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

  // 通用无损提取树状分组侧栏导航（同时识别折叠分组头 button[aria-expanded] 与链接项，绝不拍扁丢分组）
  const navItems = [];
  const navGroups = [];
  const navBlock = html.match(/<aside[\s\S]*?<\/aside>/i)?.[0] || html.match(/<nav[\s\S]*?<\/nav>/i)?.[0] || '';
  if (navBlock) {
    let currentGroup = { title: null, collapsible: false, items: [] };
    navGroups.push(currentGroup);

    const tokenRe = /<button\b([^>]*)>([\s\S]*?)<\/button>|<a\b([^>]*href=["'](\/[^"'#?]*)["'][^>]*)>([\s\S]*?)<\/a>/gi;
    let tm;
    while ((tm = tokenRe.exec(navBlock)) !== null) {
      if (tm[1] !== undefined) {
        const btnAttrs = tm[1];
        const btnInner = tm[2];
        const isCollapsibleHead =
          /aria-expanded=["'](?:true|false)["']/i.test(btnAttrs) ||
          /data-state=["'](?:open|closed)["']/i.test(btnAttrs);
        const btnText = btnInner
          .replace(/<svg[\s\S]*?<\/svg>/gi, '')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (
          isCollapsibleHead &&
          btnText &&
          btnText.length <= 24 &&
          !/search|toggle|collapse|locally|workspace/i.test(btnText)
        ) {
          currentGroup = { title: btnText, collapsible: true, items: [] };
          navGroups.push(currentGroup);
        }
        continue;
      }

      const href = tm[4];
      const innerHtml = tm[5];
      const iconMatch = innerHtml.match(/class=["'][^"']*\blucide\s+lucide-([a-z0-9-]+)\b/i);
      const iconName = iconMatch ? iconMatch[1] : null;

      const parts = innerHtml
        .replace(/<svg[\s\S]*?<\/svg>/gi, '|')
        .replace(/<[^>]+>/g, '|')
        .split('|')
        .map((s) => s.replace(/\s+/g, ' ').trim())
        .filter(Boolean);

      let label = '';
      let badge = null;
      const kbdTokens = [];
      for (const part of parts) {
        if (/^[⌘⌃⌥⇧]$/.test(part) || (/^[A-Z]$/.test(part) && kbdTokens.length > 0)) {
          kbdTokens.push(part);
        } else if (/^\d+\+?$/.test(part)) {
          badge = part;
        } else if (!label && part.length <= 40) {
          label = part;
        }
      }
      if (label && !navItems.some((n) => n.href === href)) {
        const entry = {
          href,
          label,
          ...(iconName ? { icon: iconName } : {}),
          ...(badge ? { badge } : {}),
          ...(kbdTokens.length > 0 ? { kbd: kbdTokens.join(' ') } : {}),
        };
        navItems.push(entry);
        currentGroup.items.push(entry);
      }
      if (navItems.length >= 30) break;
    }
  }
  const cleanNavGroups = navGroups.filter((g) => g.items.length > 0);

  // 提取整站真实使用的 Lucide 图标名清单（通用）
  const iconSet = new Set();
  for (const im of html.matchAll(/\blucide\s+lucide-([a-z0-9-]+)\b/gi)) {
    iconSet.add(im[1]);
  }
  const detectedIcons = Array.from(iconSet).slice(0, 48);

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
    headerHeight,
    navAlignment,
    hasHeaderSearch,
    hasHeaderCta,
    features,
    navItems,
    navGroups: cleanNavGroups,
    detectedIcons,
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
 * 提取壳层几何特征：识别是否为「浅灰大底框包裹悬浮圆角白画布 (inset-framed)」以及真实 margin / radius / 侧栏分割线
 */
function extractShellGeometry(html, combinedCss) {
  const defaultModernLayout =
    /dataset\.layout\s*=\s*["']modern["']/.test(html) ||
    /data-layout=["']modern["']/.test(html);

  const mainRules = [];
  const mainRe = /([^}{]*(?:\.app-main|\[data-slot=["']?sidebar-inset["']?\]|\bmain\b)[^}{]*)\{([^}]+)\}/gi;
  let mm;
  while ((mm = mainRe.exec(combinedCss)) !== null) {
    const sel = mm[1].trim();
    const body = mm[2];
    if (sel.includes('data-layout=modern') && !defaultModernLayout) continue;
    mainRules.push({ sel, body, priority: sel.includes('data-layout=modern') ? 2 : 1 });
  }
  mainRules.sort((a, b) => b.priority - a.priority);

  let mainMargin = null;
  let mainRadius = null;
  let hasMainBorder = false;
  for (const r of mainRules) {
    if (!mainMargin) {
      const m = r.body.match(/(?:^|;)\s*margin\s*:\s*([^;]+)/i);
      if (m && m[1].trim() !== '0' && m[1].trim() !== '0px') mainMargin = m[1].trim();
    }
    if (!mainRadius) {
      const rad = r.body.match(/(?:^|;)\s*border-radius\s*:\s*([^;]+)/i);
      if (rad && rad[1].trim() !== '0' && rad[1].trim() !== '0px') mainRadius = rad[1].trim();
    }
    if (!hasMainBorder && /(?:^|;)\s*border(?:-width)?\s*:/i.test(r.body)) {
      hasMainBorder = true;
    }
  }

  let sidebarDivider = true;
  const sideNoBorderRe = /[^}{]*(?:\.app-sidebar|aside)[^}{]*\{[^}]*border-right(?:-width)?\s*:\s*0\b[^}]*\}/i;
  if (sideNoBorderRe.test(combinedCss)) {
    sidebarDivider = false;
  }

  const isInsetFramed = Boolean(mainMargin && mainRadius);
  return {
    shellSurface: isInsetFramed ? 'inset-framed' : 'flush',
    mainMargin: mainMargin || '0px',
    mainRadius: mainRadius || '0px',
    hasMainBorder,
    sidebarDivider: isInsetFramed ? sidebarDivider : true,
  };
}

/**
 * 通用组件级样式探针：根据 HTML 元素挂载的 class 列表，反查外链 CSS 中实际生效的 border-radius / box-shadow / min-height
 */
function resolveElementStylesFromClasses(classStr, combinedCss) {
  const tokens = String(classStr || '').split(/\s+/).filter(Boolean);
  let borderRadius = null;
  let boxShadow = null;
  let darkBoxShadow = null;
  let focusBoxShadow = null;
  let darkFocusBoxShadow = null;
  let minHeight = null;

  const twRadiusMap = {
    'rounded-xs': '0.125rem',
    'rounded-sm': '0.25rem',
    'rounded-md': '0.375rem',
    'rounded-lg': '0.5rem',
    'rounded-xl': '0.75rem',
    'rounded-2xl': '1rem',
    'rounded-3xl': '1.5rem',
    'rounded-full': '9999px',
  };

  for (const cls of tokens) {
    const arbRad = cls.match(/^rounded-\[([^\]]+)\]$/);
    if (arbRad) {
      borderRadius = arbRad[1];
    } else if (!borderRadius && twRadiusMap[cls]) {
      borderRadius = twRadiusMap[cls];
    }

    const arbMinH = cls.match(/^min-h-\[(\d+(?:px|rem))\]$/);
    if (arbMinH) {
      minHeight = arbMinH[1];
    }

    // 对所有普通类名反查 CSS 规则中的真实 box-shadow / border-radius（不针对任何特定网站名）
    if (/^[a-zA-Z0-9_-]+$/.test(cls) && combinedCss) {
      const escaped = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (!boxShadow) {
        const lightRe = new RegExp(`(?:^|[},\\s])\\.${escaped}\\s*\\{([^}]+)\\}`, 'g');
        let lm;
        while ((lm = lightRe.exec(combinedCss)) !== null) {
          const prefix = combinedCss.slice(Math.max(0, lm.index - 12), lm.index);
          if (/\.dark\s*$/.test(prefix)) continue;
          const sh = lm[1].match(/(?:^|;)\s*box-shadow\s*:\s*([^;]+)/i);
          if (sh && !sh[1].includes('var(--tw-')) {
            boxShadow = sh[1].trim();
            break;
          }
          const twSh = lm[1].match(/--tw-shadow\s*:\s*([^;]+)/i);
          if (twSh) {
            boxShadow = twSh[1].replace(/var\(--tw-shadow-color,([^)]+)\)/g, '$1').trim();
            break;
          }
        }
      }
      if (!darkBoxShadow) {
        const darkRe = new RegExp(`\\.dark\\s+\\.${escaped}\\s*\\{([^}]+)\\}`, 'i');
        const dm = combinedCss.match(darkRe);
        if (dm) {
          const dsh = dm[1].match(/(?:^|;)\s*box-shadow\s*:\s*([^;]+)/i);
          if (dsh && !dsh[1].includes('var(--tw-')) {
            darkBoxShadow = dsh[1].trim();
          }
        }
      }
      // 通用成对聚焦态探测：若元素带 xxx-idle，自动探测同前缀 xxx-focus 与 .dark .xxx-focus
      if (!focusBoxShadow && /-idle$/i.test(cls)) {
        const focusCls = cls.replace(/-idle$/i, '-focus').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const fRe = new RegExp(`(?:^|[},\\s])\\.${focusCls}\\s*\\{([^}]+)\\}`, 'g');
        let fm;
        while ((fm = fRe.exec(combinedCss)) !== null) {
          const prefix = combinedCss.slice(Math.max(0, fm.index - 12), fm.index);
          if (/\.dark\s*$/.test(prefix)) continue;
          const fsh = fm[1].match(/(?:^|;)\s*box-shadow\s*:\s*([^;]+)/i);
          if (fsh && !fsh[1].includes('var(--tw-')) {
            focusBoxShadow = fsh[1].trim();
            break;
          }
        }
        const dfRe = new RegExp(`\\.dark\\s+\\.${focusCls}\\s*\\{([^}]+)\\}`, 'i');
        const dfm = combinedCss.match(dfRe);
        if (dfm) {
          const dfsh = dfm[1].match(/(?:^|;)\s*box-shadow\s*:\s*([^;]+)/i);
          if (dfsh && !dfsh[1].includes('var(--tw-')) {
            darkFocusBoxShadow = dfsh[1].trim();
          }
        }
      }
    }
  }

  return { borderRadius, boxShadow, darkBoxShadow, focusBoxShadow, darkFocusBoxShadow, minHeight, classes: tokens.slice(0, 24) };
}

/**
 * 整站组件级探针：在所有扫描到的页面 HTML 中定位典型组件容器并实测其圆角、阴影与最小高度
 */
function probeComponentSpecs(pageHtmlList = [], combinedCss = '') {
  const specs = {};

  for (const page of pageHtmlList) {
    const html = page.html || '';

    // 1) 复合输入 / AI Composer 容器探针（跨全站合并最优候选：同时补齐 borderRadius / boxShadow / minHeight）
    if (/<textarea\b/i.test(html)) {
      let classAttr = null;
      const explicitMatch = html.match(/<div[^>]+data-chat-composer[^>]+class=["']([^"']+)["']|<div[^>]+class=["']([^"']+)["'][^>]+data-chat-composer/i);
      if (explicitMatch) {
        classAttr = explicitMatch[1] || explicitMatch[2];
      } else {
        const taIdx = html.search(/<textarea\b/i);
        const before = html.slice(Math.max(0, taIdx - 1200), taIdx);
        const divs = [...before.matchAll(/<div[^>]+class=["']([^"']*rounded-[^"']*)["']/gi)];
        if (divs.length > 0) {
          classAttr = divs[divs.length - 1][1];
        }
      }
      if (classAttr) {
        const resolved = resolveElementStylesFromClasses(classAttr, combinedCss);
        if (resolved.borderRadius || resolved.boxShadow || resolved.minHeight) {
          const prev = specs.chatComposer || {};
          specs.chatComposer = {
            sourceRoute: resolved.borderRadius && resolved.minHeight ? page.route : (prev.sourceRoute || page.route),
            borderRadius: resolved.borderRadius || prev.borderRadius || null,
            boxShadow: resolved.boxShadow || prev.boxShadow || null,
            darkBoxShadow: resolved.darkBoxShadow || prev.darkBoxShadow || null,
            focusBoxShadow: resolved.focusBoxShadow || prev.focusBoxShadow || null,
            darkFocusBoxShadow: resolved.darkFocusBoxShadow || prev.darkFocusBoxShadow || null,
            minHeight: resolved.minHeight || prev.minHeight || null,
            classes: resolved.borderRadius ? resolved.classes : (prev.classes || resolved.classes),
          };
        }
      }
    }

    // 2) Card 容器探针
    if (!specs.card) {
      const cardMatch = html.match(/<div[^>]+class=["']([^"']*(?:bg-card|cardBg)[^"']*rounded-[^"']*)["']/i);
      if (cardMatch) {
        const resolved = resolveElementStylesFromClasses(cardMatch[1], combinedCss);
        if (resolved.borderRadius || resolved.boxShadow) {
          specs.card = { sourceRoute: page.route, ...resolved };
        }
      }
    }
  }

  // 3) 全局高阶阴影探针（如 drawer-shadow / modal-shadow / shadow-lg）
  const highShadowMatch = combinedCss.match(/\.(?:drawer|modal|dialog)-shadow\s*\{[^}]*box-shadow\s*:\s*([^;}{]+)/i);
  if (highShadowMatch && !highShadowMatch[1].includes('var(--tw-')) {
    specs.highElevation = { boxShadow: highShadowMatch[1].trim() };
  }

  return specs;
}

/**
 * 通用无损 DOM 语义骨架提取：剥离脚本/样式与长 SVG 路径，保留层级、交互语义属性与短文本，供 AI 开放式发现站点特有组件
 */
function extractDomSkeleton(html, maxChars = 24000) {
  const body = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1] || html;
  const cleaned = body
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<svg\b([^>]*)>[\s\S]*?<\/svg>/gi, (_, attrs) => {
      const cls = attrs.match(/class=["']([^"']+)["']/i)?.[1] || '';
      const icon = cls.match(/\blucide\s+lucide-([a-z0-9-]+)\b/i)?.[1];
      return icon ? `<icon name="${icon}" />` : '<icon />';
    })
    .replace(/<([a-z0-9-]+)\b([^>]*)>/gi, (_, tag, attrs) => {
      const keep = [];
      for (const attr of ['role', 'aria-expanded', 'aria-haspopup', 'aria-label', 'data-slot', 'data-state', 'data-chat-composer', 'type', 'href', 'placeholder']) {
        const m = attrs.match(new RegExp(`\\b${attr}=["']([^"']{1,60})["']`, 'i'));
        if (m) keep.push(`${attr}="${m[1]}"`);
      }
      return keep.length > 0 ? `<${tag} ${keep.join(' ')}>` : `<${tag}>`;
    })
    .replace(/\s+/g, ' ')
    .replace(/>\s+</g, '>\n<')
    .trim();
  return cleaned.length > maxChars ? cleaned.slice(0, maxChars) + '\n<!-- truncated -->' : cleaned;
}

/**
 * 剥离脚本/样式/注释与纯文本，仅保留 HTML 标签和属性骨架，供静态降级盘点使用（杜绝正文误报）
 */
function stripHtmlToMarkupSkeleton(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/>[^<]+</g, '><');
}

/**
 * 对照 core/catalog/standard-catalog.json 对整站所有页面做逐项覆盖率盘点 (extracted vs synthesized)
 * 优先采用 Headless 浏览器真实渲染态 DOM 盘点；静态降级时仅扫描剥离脚本与正文后的语义标签骨架。
 */
function auditAgainstStandardCatalog(pageHtmlList = [], sitePages = [], combinedCss = '', browserProbeData = null) {
  if (!fs.existsSync(STANDARD_CATALOG_PATH)) return null;
  const catalog = JSON.parse(fs.readFileSync(STANDARD_CATALOG_PATH, 'utf8'));
  const entryRoute = (pageHtmlList[0] && pageHtmlList[0].route) || '/';
  const useBrowserDom = Boolean(browserProbeData && browserProbeData.domAudit);

  const sanitizedPages = pageHtmlList.map((p) => ({
    route: p.route,
    markup: stripHtmlToMarkupSkeleton(p.html),
  }));

  const matchItem = (id, patterns, browserAuditMap = null) => {
    const matchedRoutes = [];
    if (useBrowserDom && browserAuditMap && Object.prototype.hasOwnProperty.call(browserAuditMap, id)) {
      if (browserAuditMap[id]) {
        matchedRoutes.push(entryRoute);
      }
      // 其他已扫描子路由做严谨标签骨架补充检查
      for (const p of sanitizedPages.slice(1)) {
        const hit = patterns.some((pat) => {
          try {
            return new RegExp(pat, 'i').test(p.markup);
          } catch {
            return false;
          }
        });
        if (hit && !matchedRoutes.includes(p.route)) matchedRoutes.push(p.route);
      }
    } else {
      for (const p of sanitizedPages) {
        const hit = patterns.some((pat) => {
          try {
            return new RegExp(pat, 'i').test(p.markup);
          } catch {
            return false;
          }
        });
        if (hit) matchedRoutes.push(p.route);
      }
    }
    return {
      status: matchedRoutes.length > 0 ? 'extracted' : 'synthesized',
      matchedRoutes: matchedRoutes.slice(0, 5),
    };
  };

  const components = catalog.components.map((c) => ({
    id: c.id,
    name: c.name,
    group: c.group,
    ...matchItem(c.id, c.patterns || [], browserProbeData?.domAudit),
  }));
  const blocks = catalog.blocks.map((b) => ({
    id: b.id,
    name: b.name,
    ...matchItem(b.id, b.patterns || [], browserProbeData?.blockAudit),
  }));
  const templates = catalog.templates.map((t) => {
    const routes = sitePages
      .filter((p) => (t.routeTypes || []).includes(p.pageType))
      .map((p) => p.cluster || p.route);
    return {
      id: t.id,
      name: t.name,
      status: routes.length > 0 ? 'extracted' : 'synthesized',
      matchedRoutes: [...new Set(routes)].slice(0, 6),
    };
  });

  const summarize = (arr) => ({
    total: arr.length,
    extracted: arr.filter((x) => x.status === 'extracted').length,
    synthesized: arr.filter((x) => x.status === 'synthesized').length,
  });

  return {
    auditedAt: todayStr(),
    probeMethod: useBrowserDom ? 'browser-dom' : 'static-markup',
    summary: {
      components: summarize(components),
      blocks: summarize(blocks),
      templates: summarize(templates),
    },
    components,
    blocks,
    templates,
  };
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

  // 提取所有 Hex 颜色并统计频次（排除 Tailwind/设计系统全量调色板变量声明，避免误把 --ds-amber-800 这类未使用色当品牌主色）
  const colorCounts = new Map();
  const nonPaletteCss = combinedCss.replace(/--(?:color|ds|tw)-[a-z0-9-]+\s*:\s*[^;}{]+/gi, '');
  const hexMatches = nonPaletteCss.match(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g) || [];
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

  // 0) 实测默认语言与默认主题（<html lang="..." class="dark"> / data-theme）
  const htmlTagMatch = html.match(/<html\b([^>]*)>/i);
  const htmlAttrs = htmlTagMatch ? htmlTagMatch[1] : '';
  const bodyTagMatch = html.match(/<body\b([^>]*)>/i);
  const bodyAttrs = bodyTagMatch ? bodyTagMatch[1] : '';
  const ogLocaleMatch = html.match(/<meta[^>]+property=["']og:locale["'][^>]+content=["']([^"']+)["']/i);
  const htmlLangMatch = htmlAttrs.match(/\blang=["']([^"']+)["']/i);
  const rawLocale = (htmlLangMatch && htmlLangMatch[1]) || (ogLocaleMatch && ogLocaleMatch[1].replace('_', '-')) || null;
  const defaultLocale = rawLocale
    ? (/^zh/i.test(rawLocale) ? 'zh-CN' : /^en$/i.test(rawLocale) ? 'en' : rawLocale)
    : null;

  const htmlHasDarkClass =
    /\bclass=["'][^"']*\bdark(?:-theme)?\b[^"']*["']/i.test(htmlAttrs) ||
    /\bdata-theme=["']dark["']/i.test(htmlAttrs) ||
    /\bclass=["'][^"']*\bdark(?:-theme)?\b[^"']*["']/i.test(bodyAttrs) ||
    /<meta[^>]+name=["']color-scheme["'][^>]+content=["']\s*dark\b/i.test(html);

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

  // 5) 通用 8 大 Foundations 令牌提取（Typography / Spacing / Shape / Elevation / Motion / Icons）
  const extractCssVar = (names, valueRe = null) => {
    for (const n of names) {
      let v = resolveCssVarValue(n, rootVars);
      if (!v) {
        const m = combinedCss.match(new RegExp(`${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:\\s*([^;}{]+)`));
        if (m) v = m[1].trim();
      }
      if (v && !v.includes('var(') && (!valueRe || valueRe.test(v))) return v;
    }
    return null;
  };

  const radiusVal = extractCssVar(['--radius', '--radius-md'], /^\.?[\d.]+(?:rem|px)$/);
  const radiusChipVal = extractCssVar(['--radius-chip', '--radius-xs', '--radius-sm'], /^\.?[\d.]+(?:rem|px)$/);
  const radiusPanelVal = extractCssVar(['--radius-panel', '--radius-xl', '--radius-lg'], /^\.?[\d.]+(?:rem|px)$/);
  const radiusPopoverVal = extractCssVar(['--radius-popover', '--radius-lg'], /^\.?[\d.]+(?:rem|px)$/);
  const hairlineVal = extractCssVar(['--spacing-hairline', '--border-width-hairline'], /^\.?[\d.]+(?:px|rem)$/);
  const controlHeightVal = extractCssVar(['--spacing-control', '--control-height', '--size-element-sm'], /^\.?[\d.]+(?:px|rem)$/);
  const buttonHeightVal = extractCssVar(['--spacing-button', '--button-height', '--size-element-md'], /^\.?[\d.]+(?:px|rem)$/);
  const toolbarHeightVal = extractCssVar(['--spacing-toolbar', '--toolbar-height', '--appshell-header-height'], /^\.?[\d.]+(?:px|rem)$/);
  const emphasisWeightVal = extractCssVar(['--font-weight-semibold', '--font-weight-bold', '--font-weight-emphasis'], /^\d{3}$/);
  const mediumWeightVal = extractCssVar(['--font-weight-medium'], /^\d{3}$/);
  const textMicroVal = extractCssVar(['--text-micro', '--text-tiny'], /^\.?[\d.]+(?:px|rem)$/);
  const textCaptionVal = extractCssVar(['--text-caption', '--text-xs'], /^\.?[\d.]+(?:px|rem)$/);
  const textLabelVal = extractCssVar(['--text-label', '--text-sm'], /^\.?[\d.]+(?:px|rem)$/);
  const textBodyVal = extractCssVar(['--text-body', '--text-base'], /^\.?[\d.]+(?:px|rem)$/);
  const textTitleVal = extractCssVar(['--text-title'], /^\.?[\d.]+(?:px|rem)$/);
  const textHeadingVal = extractCssVar(['--text-heading', '--text-heading-sm'], /^\.?[\d.]+(?:px|rem)$/);
  const textDisplayVal = extractCssVar(['--text-display', '--text-metric'], /^\.?[\d.]+(?:px|rem)$/);
  const shadowLowVal = extractCssVar(['--shadow-low', '--shadow-xs', '--shadow-sm']);
  const durationPanelVal = extractCssVar(['--motion-panel', '--duration-panel', '--duration-slow'], /^\.?[\d.]+m?s$/);
  const easeSmoothVal = extractCssVar(['--ease-smooth']);

  const resolveFontVar = (varName, fallbackStack) => {
    const rawVal = rootVars.get(varName) || null;
    let v = resolveCssVarValue(varName, rootVars);
    // 若 rootVars 指向 Next.js 字体类的中间变量（如 var(--font-geist-sans)），在整份 CSS 中追踪其真实定义
    const varSource = v || rawVal;
    if ((!v || v.includes('var(')) && varSource && /^var\(\s*(--[a-zA-Z0-9_-]+)/.test(varSource)) {
      const innerName = varSource.match(/^var\(\s*(--[a-zA-Z0-9_-]+)/)[1];
      const escaped = innerName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const m = combinedCss.match(new RegExp(`${escaped}\\s*:\\s*([^;}{]+)`));
      if (m && m[1]) v = m[1].trim();
    }
    if (v && v.includes('var(')) {
      v = v.replace(/var\([^)]+\)\s*,?\s*/g, '').trim() || null;
    }
    if (v && fallbackStack && !/\b(?:sans-serif|serif|monospace|ui-sans-serif|ui-monospace|system-ui)\b/i.test(v)) {
      v = `${v}, ${fallbackStack}`;
    }
    return v || null;
  };

  let primaryFont = resolveFontVar('--font-sans', 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif');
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
  const monoFont = resolveFontVar('--font-mono', 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace');
  const serifFont = extractCssVar(['--font-serif-family', '--font-serif']);

  // 提取静态 HTML 中全部外链 stylesheet（放宽上限至 24）并分类
  const staticStylesheets = [];
  const staticLinkRe =
    /<link[^>]+rel=["'][^"']*stylesheet[^"']*["'][^>]+href=["']([^"']+)["']|<link[^>]+href=["']([^"']+)["'][^>]+rel=["'][^"']*stylesheet[^"']*["']/gi;
  let slm;
  while ((slm = staticLinkRe.exec(html)) !== null && staticStylesheets.length < 24) {
    const rawHref = (slm[1] || slm[2] || '').trim();
    if (!rawHref) continue;
    try {
      const absUrl = sourceUrl ? new URL(rawHref, sourceUrl).href : rawHref;
      if (!staticStylesheets.some((s) => s.url === absUrl)) {
        staticStylesheets.push({ url: absUrl, category: classifyRemoteStylesheet(absUrl) });
      }
    } catch {
      // ignore
    }
  }
  const iconSignal = detectIconLibraryFromSignals(html, null, staticStylesheets.map((s) => s.url));
  const iconLibrary = iconSignal.iconLibrary;

  const bgLuminance = bgHex ? getHslMetrics(hexToHslTriplet(bgHex)).l : 100;
  const defaultTheme = htmlHasDarkClass || bgLuminance <= 20 ? 'dark' : 'light';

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

  const shellGeom = extractShellGeometry(html, combinedCss);

  const layout = {
    archetype,
    density: isCompact ? 'compact' : 'comfortable',
    sidebarWidth: entryPage.sidebarWidth || (archetype === 'sidebar-only-compact' ? '196px' : '224px'),
    headerHeight: entryPage.headerHeight || '56px',
    navAlignment: entryPage.navAlignment || 'left',
    hasHeaderSearch: Boolean(entryPage.hasHeaderSearch),
    hasHeaderCta: Boolean(entryPage.hasHeaderCta),
    hasCommandSearch: entryPage.features.hasCommandSearch,
    shellSurface: shellGeom.shellSurface,
    mainMargin: shellGeom.mainMargin,
    mainRadius: shellGeom.mainRadius,
    sidebarDivider: shellGeom.sidebarDivider,
  };

  // 7) 品牌 Logo 真实提取与候选资产登记
  const brandLogo = extractBrandLogo(html, sourceUrl);
  const logos = [];
  const iconMatch = html.match(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]+href=["']([^"']+)["']/i);
  let faviconUrl = null;
  if (iconMatch) {
    logos.push({ kind: 'favicon', ref: iconMatch[1] });
    try {
      faviconUrl = sourceUrl ? new URL(iconMatch[1], sourceUrl).href : iconMatch[1];
    } catch {
      faviconUrl = iconMatch[1];
    }
  }
  const ogImgMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
  if (ogImgMatch) logos.push({ kind: 'og:image', ref: ogImgMatch[1] });
  if (brandLogo && brandLogo.kind === 'inline-svg') {
    logos.push({
      kind: 'inline-header-svg',
      ref: `已提取 ${brandLogo.rawSvgs.length} 段导航区真实内联矢量 SVG Logo（已生成 components/brand-logo.tsx）`,
    });
  } else if (brandLogo && brandLogo.kind === 'image') {
    logos.push({ kind: 'header-img', ref: brandLogo.src });
  }

  return {
    sourceUrl,
    title: titleMatch ? titleMatch[1].trim() : null,
    detectedName: titleMatch ? pickProductNameFromTitle(titleMatch[1].trim(), null) : null,
    description: descMatch ? descMatch[1].trim() : null,
    defaultTheme,
    defaultLocale,
    rankedColors: rankedColors.slice(0, 10),
    layout,
    entryPage,
    sitePages: [entryPage],
    brandLogo,
    charting: detectChartingFromHtml(html, sourceUrl),
    domainLibraries: detectDomainLibrariesFromHtml(html, sourceUrl),
    iconProfile: iconSignal,
    remoteAssets: {
      faviconUrl,
      fontStylesheetUrls: staticStylesheets.filter((s) => s.category === 'font').map((s) => s.url),
      iconStylesheetUrls: iconSignal.iconStylesheetUrls,
      stylesheets: staticStylesheets,
      lottieUrls: [],
    },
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
      radius: radiusVal,
      radiusChip: radiusChipVal,
      radiusPanel: radiusPanelVal,
      radiusPopover: radiusPopoverVal,
      hairlineWidth: hairlineVal,
      controlHeight: controlHeightVal,
      buttonHeight: buttonHeightVal,
      toolbarHeight: toolbarHeightVal,
      emphasisWeight: emphasisWeightVal,
      mediumWeight: mediumWeightVal,
      textMicro: textMicroVal,
      textCaption: textCaptionVal,
      textLabel: textLabelVal,
      textBody: textBodyVal,
      textTitle: textTitleVal,
      textHeading: textHeadingVal,
      textDisplay: textDisplayVal,
      shadowLow: shadowLowVal,
      durationPanel: durationPanelVal,
      easeSmooth: easeSmoothVal,
      fontSans: primaryFont,
      fontMono: monoFont,
      fontSerif: serifFont,
      iconLibrary,
    },
    logos,
  };
}

/**
 * 将 Headless 浏览器真实渲染态实测结果权威合并进静态 analysis 中：
 * - 非空渲染态实测值覆盖静态正则推测；
 * - 渲染态未观测到的项（如极简页面无 button）保留静态 CSS 实测值。
 */
function applyBrowserProbeToAnalysis(analysis, probeData) {
  if (!analysis || !probeData) return analysis;
  const m = analysis.measured || {};
  const colors = probeData.colors || {};
  const dark = probeData.dark || {};
  const fonts = probeData.fonts || {};
  const radii = probeData.radii || {};
  const sizing = probeData.sizing || {};
  const layout = probeData.layout || {};

  analysis.probeMode = 'browser-rendered';
  analysis.browserProbe = probeData;
  analysis.darkSupported = Boolean(dark.supported);
  analysis.fontAudit = probeData.fontAudit || null;
  analysis.fontFaces = probeData.fontFaces || null;
  if (probeData.domainLibraries) {
    const prevDomain = analysis.domainLibraries || {};
    const nextDomain = probeData.domainLibraries;
    const mergedDetectedMap = new Map();
    for (const item of [...(prevDomain.detected || []), ...(nextDomain.detected || [])]) {
      if (item && item.id) mergedDetectedMap.set(item.id, item);
    }
    const mergedDetected = Array.from(mergedDetectedMap.values());
    const mergedByCat = {};
    for (const item of mergedDetected) {
      if (!mergedByCat[item.category]) mergedByCat[item.category] = [];
      if (!mergedByCat[item.category].includes(item.id)) mergedByCat[item.category].push(item.id);
    }
    analysis.domainLibraries = {
      detected: mergedDetected,
      libraries: mergedDetected.map((d) => d.id),
      byCategory: mergedByCat,
      scriptUrls: Array.from(new Set([...(nextDomain.scriptUrls || []), ...(prevDomain.scriptUrls || [])])),
      stylesheetUrls: Array.from(new Set([...(nextDomain.stylesheetUrls || []), ...(prevDomain.stylesheetUrls || [])])),
      lottieUrls: Array.from(new Set([...(nextDomain.lottieUrls || []), ...(prevDomain.lottieUrls || [])])),
      source: nextDomain.source || prevDomain.source || 'browser-probe',
    };
  }
  if (probeData.media) {
    analysis.media = probeData.media;
  }
  if (probeData.remoteAssets) {
    const prevRemote = analysis.remoteAssets || {};
    const nextRemote = probeData.remoteAssets;
    const styleMap = new Map();
    for (const s of [...(prevRemote.stylesheets || []), ...(nextRemote.stylesheets || [])]) {
      if (s && s.url && !styleMap.has(s.url)) styleMap.set(s.url, s);
    }
    analysis.remoteAssets = {
      faviconUrl: nextRemote.faviconUrl || prevRemote.faviconUrl || null,
      fontStylesheetUrls: Array.from(new Set([...(nextRemote.fontStylesheetUrls || []), ...(prevRemote.fontStylesheetUrls || [])])),
      iconStylesheetUrls: Array.from(new Set([...(nextRemote.iconStylesheetUrls || []), ...(prevRemote.iconStylesheetUrls || [])])),
      stylesheets: Array.from(styleMap.values()),
      lottieUrls: Array.from(new Set([...(nextRemote.lottieUrls || []), ...(prevRemote.lottieUrls || [])])),
    };
  }
  const mergedIconProfile = detectIconLibraryFromSignals(
    '',
    probeData.fontFaces,
    ((analysis.remoteAssets && analysis.remoteAssets.stylesheets) || []).map((s) => s.url)
  );
  if (mergedIconProfile.iconLibrary !== 'custom-svg' || mergedIconProfile.iconStylesheetUrls.length > 0 || mergedIconProfile.iconFont) {
    analysis.iconProfile = {
      iconLibrary: mergedIconProfile.iconLibrary !== 'custom-svg'
        ? mergedIconProfile.iconLibrary
        : ((analysis.iconProfile && analysis.iconProfile.iconLibrary) || m.iconLibrary || 'custom-svg'),
      iconFont: mergedIconProfile.iconFont || (analysis.iconProfile && analysis.iconProfile.iconFont) || null,
      iconFonts: Array.from(new Set([...(mergedIconProfile.iconFonts || []), ...((analysis.iconProfile && analysis.iconProfile.iconFonts) || [])])),
      iconStylesheetUrls: Array.from(new Set([...(mergedIconProfile.iconStylesheetUrls || []), ...((analysis.iconProfile && analysis.iconProfile.iconStylesheetUrls) || [])])),
    };
    m.iconLibrary = analysis.iconProfile.iconLibrary;
  }
  if (probeData.charting) {
    const prevChart = analysis.charting || {};
    const nextChart = probeData.charting;
    const mergedDetected = Array.from(new Set([...(nextChart.detectedLibraries || []), ...(prevChart.detectedLibraries || [])]));
    const mergedScripts = Array.from(new Set([...(nextChart.scriptUrls || []), ...(prevChart.scriptUrls || [])]));
    analysis.charting = {
      library: nextChart.library || prevChart.library || null,
      detectedLibraries: mergedDetected,
      scriptUrl: nextChart.scriptUrl || prevChart.scriptUrl || null,
      scriptUrls: mergedScripts,
      colorMode: nextChart.colorMode === 'fixed' ? 'fixed' : (prevChart.colorMode || 'token'),
      fixedPalette: nextChart.colorMode === 'fixed'
        ? (nextChart.fixedPalette || [])
        : (prevChart.fixedPalette || []),
      source: nextChart.source || prevChart.source || 'browser-probe',
    };
  }
  analysis.snapshots = Array.isArray(probeData.snapshots) ? probeData.snapshots : [];
  analysis.svgAssets = Array.isArray(probeData.svgAssets) ? probeData.svgAssets : [];
  analysis.referenceScreenshot = probeData.screenshotSaved ? 'source/reference-desktop.png' : null;

  if (probeData.defaultTheme) analysis.defaultTheme = probeData.defaultTheme;
  if (probeData.htmlLang) {
    analysis.defaultLocale = /^zh/i.test(probeData.htmlLang)
      ? 'zh-CN'
      : /^en\b/i.test(probeData.htmlLang)
        ? 'en'
        : probeData.htmlLang;
  }

  // 1) 浅色实测颜色（渲染态优先；原生暗色且不支持浅色时，清除静态残留暗色以免污染 light 主题）
  if (probeData.lightSupported === false && probeData.defaultTheme === 'dark') {
    delete m.backgroundHex;
    delete m.foregroundHex;
    delete m.panelBgHex;
    delete m.borderHex;
    delete m.mutedFgHex;
    if (colors.primaryHex) m.primaryHex = colors.primaryHex;
  } else {
    if (colors.backgroundHex) m.backgroundHex = colors.backgroundHex;
    if (colors.foregroundHex) m.foregroundHex = colors.foregroundHex;
    if (colors.primaryHex) m.primaryHex = colors.primaryHex;
    if (colors.surfaceSubtleHex) m.panelBgHex = colors.surfaceSubtleHex;
    if (colors.borderHex) m.borderHex = colors.borderHex;
    if (colors.mutedFgHex) m.mutedFgHex = colors.mutedFgHex;
  }

  // 2) 暗色实测颜色（仅当源站真正支持暗色模式时标为实测）
  if (dark.supported) {
    if (dark.backgroundHex) m.darkBackgroundHex = dark.backgroundHex;
    if (dark.foregroundHex) m.darkForegroundHex = dark.foregroundHex;
    if (dark.primaryHex) m.darkPrimaryHex = dark.primaryHex;
    if (dark.surfaceSubtleHex) m.darkPanelBgHex = dark.surfaceSubtleHex;
    if (dark.borderHex) m.darkBorderHex = dark.borderHex;
    if (dark.mutedFgHex) m.darkMutedFgHex = dark.mutedFgHex;
  }

  // 3) 字体实测（若浏览器返回具体非泛用字体栈则覆盖）
  const isGenericOnlyFont = (f) => !f || /^(?:sans-serif|serif|monospace|system-ui|times|arial|helvetica)$/i.test(f.trim());
  if (fonts.fontSans && !isGenericOnlyFont(fonts.fontSans)) {
    m.fontSans = fonts.fontSans;
  }
  if (fonts.fontMono && !isGenericOnlyFont(fonts.fontMono)) {
    m.fontMono = fonts.fontMono;
  }

  // 4) 控件 / 卡片真实圆角、边框、间距与尺寸（防护个别 0px 图标按钮误采样为全站 --radius-control: 0px）
  if (radii.card) m.radiusCard = radii.card;
  if (radii.popover) m.radiusPopover = radii.popover;
  if (radii.control) {
    const safeControlRadius = sanitizeControlRadius(radii.control, {
      radiusCard: radii.card || m.radiusCard,
      radiusPopover: radii.popover || m.radiusPopover,
      radius: m.radius,
      radiusChip: m.radiusChip,
      radiusPanel: m.radiusPanel,
    });
    if (safeControlRadius) {
      m.radiusControl = safeControlRadius;
      m.isPillButton = Boolean(radii.isPillButton);
    }
  }
  if (radii.borderWidth) m.borderWidth = radii.borderWidth;
  if (sizing.buttonHeight) m.buttonHeight = sizing.buttonHeight;
  if (sizing.controlHeight) m.controlHeight = sizing.controlHeight;
  if (sizing.containerMaxWidth) m.containerMaxWidth = sizing.containerMaxWidth;
  if (sizing.paddingCard) m.paddingCard = sizing.paddingCard;
  if (sizing.paddingPage) m.paddingPage = sizing.paddingPage;

  // 4.1) Typography 全阶梯实测
  const typo = probeData.typography || {};
  if (typo.textDisplay) m.textDisplay = typo.textDisplay;
  if (typo.textHeading) m.textHeading = typo.textHeading;
  if (typo.textTitle) m.textTitle = typo.textTitle;
  if (typo.textBody) m.textBody = typo.textBody;
  if (typo.textLabel) m.textLabel = typo.textLabel;
  if (typo.textCaption) m.textCaption = typo.textCaption;
  if (typo.emphasisWeight) m.emphasisWeight = typo.emphasisWeight;
  if (typo.mediumWeight) m.mediumWeight = typo.mediumWeight;

  // 4.2) Elevation 阴影层级实测
  const elev = probeData.elevation || {};
  if (elev.shadowLow) m.shadowLow = elev.shadowLow;
  if (elev.shadowMed) m.shadowMed = elev.shadowMed;
  if (elev.shadowHigh) m.shadowHigh = elev.shadowHigh;

  // 4.3) Icons 尺寸与描边实测
  const ic = probeData.icons || {};
  if (ic.iconMd) m.iconMd = ic.iconMd;
  if (ic.iconStrokeWidth) m.iconStrokeWidth = ic.iconStrokeWidth;

  // 5) 顶栏高度、几何居中、真实可见搜索框、壳层范式
  if (analysis.layout) {
    if (layout.hasSidebar && !layout.hasGlobalHeader) {
      analysis.layout.archetype = 'sidebar-only-compact';
    } else if (!layout.hasSidebar && layout.hasGlobalHeader) {
      analysis.layout.archetype = 'top-only';
    } else if (layout.hasSidebar && layout.hasGlobalHeader) {
      analysis.layout.archetype = 'top-and-side';
    }
    if (layout.headerHeight) {
      analysis.layout.headerHeight = layout.headerHeight;
      m.headerHeightMeasured = layout.headerHeight;
    }
    if (layout.headerContainerMaxWidth) {
      analysis.layout.headerContainerMaxWidth = layout.headerContainerMaxWidth;
    }
    if (layout.sidebarWidth) {
      analysis.layout.sidebarWidth = layout.sidebarWidth;
      m.sidebarWidthMeasured = layout.sidebarWidth;
    }
    if (layout.navAlignment) analysis.layout.navAlignment = layout.navAlignment;
    if (typeof layout.hasHeaderSearch === 'boolean') {
      analysis.layout.hasHeaderSearch = layout.hasHeaderSearch;
    }
    if (typeof layout.hasHeaderCta === 'boolean') {
      analysis.layout.hasHeaderCta = layout.hasHeaderCta;
    }
    if (probeData.domAudit && typeof probeData.domAudit['command-search'] === 'boolean') {
      analysis.layout.hasCommandSearch = probeData.domAudit['command-search'];
    }
  }

  // 用真实顶栏可见一级导航（含实测 Hover 子菜单）替换静态正则噪音导航
  if (analysis.entryPage && Array.isArray(layout.headerNavItems) && layout.headerNavItems.length >= 2) {
    analysis.entryPage.navItems = layout.headerNavItems.map((item) => ({
      label: item.label,
      href: item.href,
      ...(Array.isArray(item.children) && item.children.length > 0 ? { children: item.children } : {}),
    }));
    analysis.entryPage.navGroups = [{ collapsible: false, items: analysis.entryPage.navItems }];
  }

  // 6) 无损自包含 SVG Logo（已剔除隐藏图层并固化真实渲染色）或实测品牌 <img> Logo
  const cleanedProbeSvgs = Array.isArray(probeData.brandLogoSvgs)
    ? probeData.brandLogoSvgs.filter((s) => s && s.html && !isUtilityBrandSvg(s.html))
    : [];
  const probedBrandImgLight = probeData.media && probeData.media.brandLogos && probeData.media.brandLogos.light;
  const probedBrandImgDark = probeData.media && probeData.media.brandLogos && probeData.media.brandLogos.dark;
  const probedBrandImgMeta =
    (probeData.media && probeData.media.brandLogos && (probeData.media.brandLogos.lightMeta || probeData.media.brandLogos.darkMeta)) ||
    null;
  const probedBrandImg = probedBrandImgLight || probedBrandImgDark || null;

  if (cleanedProbeSvgs.length > 0) {
    const rawSvgs = cleanedProbeSvgs.map((s) => s.html);
    analysis.brandLogo = {
      kind: 'inline-svg',
      rawSvgs,
      jsxSvgs: rawSvgs.map((s) => svgHtmlToJsx(s)),
      cleanedByBrowser: true,
    };
    analysis.brandLogo.isWordmark = isWideWordmarkLogo(analysis.brandLogo);
    const otherLogos = (analysis.logos || []).filter((l) => l.kind !== 'inline-header-svg');
    otherLogos.push({
      kind: 'inline-header-svg',
      ref: `已通过渲染态实测提取 ${rawSvgs.length} 段无损自包含 SVG Logo（已剔除隐藏图层并固化真实色值）`,
    });
    analysis.logos = otherLogos;
  } else if (probedBrandImg && (!analysis.brandLogo || !analysis.brandLogo.cleanedByBrowser)) {
    // 浏览器实测发现了顶栏品牌 <img>（如 Gitee 的 logo-black.svg），优先替代静态解析可能误抓的业务图标
    analysis.brandLogo = {
      kind: 'image',
      src: probedBrandImg,
      darkSrc: probedBrandImgDark || null,
      alt: (analysis.brandLogo && analysis.brandLogo.alt) || analysis.title || 'Brand Logo',
      brandText: (analysis.brandLogo && analysis.brandLogo.brandText) || null,
      ...(probedBrandImgMeta && probedBrandImgMeta.naturalWidth ? { naturalWidth: probedBrandImgMeta.naturalWidth } : {}),
      ...(probedBrandImgMeta && probedBrandImgMeta.naturalHeight ? { naturalHeight: probedBrandImgMeta.naturalHeight } : {}),
      ...(probedBrandImgMeta && probedBrandImgMeta.aspectRatio ? { aspectRatio: probedBrandImgMeta.aspectRatio } : {}),
      cleanedByBrowser: true,
    };
    analysis.brandLogo.isWordmark = isWideWordmarkLogo(analysis.brandLogo);
    const otherLogos = (analysis.logos || []).filter((l) => l.kind !== 'inline-header-svg' && l.kind !== 'header-img');
    otherLogos.push({
      kind: 'header-img',
      ref: probedBrandImg,
    });
    analysis.logos = otherLogos;
  }

  if (probeData.screenshotSaved) {
    analysis.referenceScreenshot = 'source/reference-desktop.png';
  }
  if (probeData.fullPageScreenshotSaved) {
    analysis.referenceFullPageScreenshot = 'source/reference-fullpage.png';
  }
  if (probeData.footer) {
    analysis.footer = probeData.footer;
    if (analysis.layout) analysis.layout.hasFooter = true;
  }
  if (probeData.interactions) {
    analysis.interactions = probeData.interactions;
    const mo = probeData.interactions.motion || {};
    if (mo.durationFast) m.durationFast = mo.durationFast;
    if (mo.durationNormal) m.durationNormal = mo.durationNormal;
    if (mo.durationPanel) m.durationPanel = mo.durationPanel;
    if (mo.easeSmooth) m.easeSmooth = mo.easeSmooth;
    if (mo.activeScale) m.activeScale = mo.activeScale;
    const hs = probeData.interactions.hoverStates || {};
    if (hs.primaryHoverHex) m.primaryHoverHex = hs.primaryHoverHex;
    if (hs.cardHoverBorderHex) m.cardHoverBorderHex = hs.cardHoverBorderHex;
    if (hs.controlHoverBorderHex) m.controlHoverBorderHex = hs.controlHoverBorderHex;
    const fv = probeData.interactions.focusVisible || {};
    if (fv.ringWidth) m.focusRingWidth = fv.ringWidth;
    if (fv.ringHex) m.focusRingHex = fv.ringHex;
    if (fv.inputFocus && typeof fv.inputFocus === 'object') {
      if (fv.inputFocus.borderColor) m.focusBorderColor = fv.inputFocus.borderColor;
      if (fv.inputFocus.boxShadow) m.focusInputShadow = fv.inputFocus.boxShadow;
      if (fv.inputFocus.outlineOffset) m.focusRingOffset = fv.inputFocus.outlineOffset;
    }
  }
  if (Array.isArray(probeData.pageSections) && probeData.pageSections.length > 0) {
    analysis.pageSections = probeData.pageSections;
  }

  analysis.measured = m;
  return analysis;
}

/**
 * 通过原生 fetch + Headless 浏览器渲染态探针实测拉取目标站点（无浏览器环境自动降级静态解析）
 */
async function extractFromUrl(targetUrl, optionsOrTimeout = 15000) {
  const opts =
    typeof optionsOrTimeout === 'number'
      ? { timeoutMs: optionsOrTimeout, crawl: true, maxPages: 20, probePages: 6, useBrowser: true, screenshotPath: null, fullPageScreenshotPath: null, screenshotsDir: null, proxy: null }
      : { timeoutMs: 15000, crawl: true, maxPages: 20, probePages: 6, useBrowser: true, screenshotPath: null, fullPageScreenshotPath: null, screenshotsDir: null, proxy: null, ...optionsOrTimeout };

  const resolvedProxy = resolveProxyConfig({
    proxy: opts.proxy || null,
    targetUrl,
  });

  const fetchHeaders = {
    'User-Agent': 'MDSS-Product-Onboarder/3.0 (Site Design Inspector)',
    Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
  };

  const fetchText = async (u, ms = opts.timeoutMs, retries = 0) => {
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (resolvedProxy && resolvedProxy.server) {
        const pr = await fetchTextViaProxy(u, resolvedProxy.server, {
          timeoutMs: ms,
          headers: fetchHeaders,
        });
        if (pr.ok || pr.status || pr.unsupportedForNodeFetch || attempt >= retries) {
          return pr;
        }
        continue;
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), ms);
      try {
        const res = await fetch(u, {
          signal: controller.signal,
          headers: fetchHeaders,
        });
        if (!res.ok) return { ok: false, status: res.status };
        return { ok: true, text: await res.text() };
      } catch (err) {
        if (attempt < retries) continue;
        return { ok: false, error: err.name === 'AbortError' ? '请求超时' : err.message };
      } finally {
        clearTimeout(timer);
      }
    }
    return { ok: false, error: '请求失败' };
  };

  const hasAuthBridge = Boolean(opts.cdpUrl || opts.storageState || opts.interactiveLogin);
  const sanitizeEnabled = opts.sanitize !== false;
  const sanitizeStats = createSanitizeStats();
  const canUseBrowser = opts.useBrowser !== false && (Boolean(opts.cdpUrl) || isBrowserProbeAvailable());

  const entryRes = await fetchText(targetUrl, opts.timeoutMs, 1);
  const shouldFallbackToBrowserProxy =
    !entryRes.ok &&
    !hasAuthBridge &&
    Boolean(entryRes.unsupportedForNodeFetch) &&
    canUseBrowser;

  if (!entryRes.ok && !hasAuthBridge && !shouldFallbackToBrowserProxy) {
    const detectedSysProxy = !resolvedProxy ? detectMacOsSystemProxy() : null;
    const proxyHint = resolvedProxy
      ? `（当前代理: ${resolvedProxy.server} [${resolvedProxy.source}]）`
      : detectedSysProxy
        ? `（检测到系统代理可用，可尝试显式传 --proxy "${detectedSysProxy.httpsProxy || detectedSysProxy.httpProxy || detectedSysProxy.socksProxy}"）`
        : '（若目标站需代理或内网访问，请传 --proxy "http://127.0.0.1:7890" 或配置 HTTPS_PROXY）';
    return {
      ok: false,
      proxyUsed: resolvedProxy || null,
      detectedSystemProxy: detectedSysProxy,
      reason: entryRes.status
        ? `目标页面返回 HTTP ${entryRes.status}（可能存在登录墙或防爬限制，已降级；需登录的后台请使用 --cdp-url / --storage-state / --interactive-login）`
        : `无法抓取目标网址 (${entryRes.error})${proxyHint}`,
    };
  }

  let html = entryRes.ok ? entryRes.text : '';

  // 提取外链 CSS（放宽采集上限至 24 用于完整分类登记，前 8 份优先下载用于静态色值分析）
  const cssLinks = [];
  const linkRe =
    /<link[^>]+rel=["'][^"']*stylesheet[^"']*["'][^>]+href=["']([^"']+)["']|<link[^>]+href=["']([^"']+)["'][^>]+rel=["'][^"']*stylesheet[^"']*["']/gi;
  let lm;
  while (html && (lm = linkRe.exec(html)) !== null && cssLinks.length < 24) {
    try {
      const resolved = new URL(lm[1] || lm[2], targetUrl).toString();
      if (!cssLinks.includes(resolved)) cssLinks.push(resolved);
    } catch {
      // ignore
    }
  }

  const cssChunks = [];
  const cssToFetch = cssLinks
    .slice()
    .sort((a, b) => (classifyRemoteStylesheet(a) === 'app-css' ? 0 : 1) - (classifyRemoteStylesheet(b) === 'app-css' ? 0 : 1))
    .slice(0, 8);
  for (const cssUrl of cssToFetch) {
    const cssRes = await fetchText(cssUrl, opts.timeoutMs);
    if (cssRes.ok) cssChunks.push(cssRes.text);
  }

  // Headless 浏览器渲染态实测（可用时自动启用，鉴权模式必走浏览器会话采集）
  let browserProbeData = null;
  let capturedStorageState = null;
  if (canUseBrowser) {
    const probeRes = await probeUrlWithBrowser(targetUrl, {
      timeoutMs: Math.max(opts.timeoutMs, 20000),
      screenshotPath: opts.screenshotPath || null,
      fullPageScreenshotPath: opts.fullPageScreenshotPath || null,
      snapshotsDir: opts.snapshotsDir || null,
      cdpUrl: opts.cdpUrl || null,
      storageState: opts.storageState || null,
      interactiveLogin: Boolean(opts.interactiveLogin),
      loginTimeoutMs: opts.loginTimeoutMs || 120000,
      saveStorageState: opts.saveStorageState || null,
      locale: opts.locale || null,
      proxy: (resolvedProxy && resolvedProxy.server) || opts.proxy || null,
      sanitize: sanitizeEnabled,
      captureHtml: hasAuthBridge || !html,
    });
    if (probeRes.ok && probeRes.data) {
      browserProbeData = probeRes.data;
      capturedStorageState = probeRes.capturedStorageState || null;
      if (probeRes.savedStorageStatePath && !opts.saveStorageState) {
        opts.savedStorageStatePath = probeRes.savedStorageStatePath;
      }
      if ((!html || hasAuthBridge) && browserProbeData.renderedHtml) {
        html = browserProbeData.renderedHtml;
      }
      if (Array.isArray(browserProbeData.renderedCssChunks) && browserProbeData.renderedCssChunks.length > 0) {
        cssChunks.push(...browserProbeData.renderedCssChunks);
      }
    } else {
      const failReason = probeRes.reason || '未知浏览器采集错误';
      if (!entryRes.ok) {
        return {
          ok: false,
          proxyUsed: resolvedProxy || null,
          reason: `${hasAuthBridge ? '鉴权' : '代理'}浏览器采集失败：${failReason}`,
        };
      }
      if (probeRes.reason) {
        browserProbeData = { _fallbackReason: probeRes.reason };
      }
    }
  } else if (hasAuthBridge && !entryRes.ok) {
    return {
      ok: false,
      proxyUsed: resolvedProxy || null,
      reason: '当前环境未检测到 playwright-core 或本机 Chrome，无法执行鉴权浏览器采集（请先运行 node scripts/doctor.js --fix）',
    };
  }

  const safeTargetUrl = sanitizeEnabled ? sanitizeUrl(targetUrl, sanitizeStats) : targetUrl;
  const analysis = analyzeHtmlAndCss(html, cssChunks, safeTargetUrl);
  analysis.probeMode = 'static-fallback';
  analysis.authMode = (browserProbeData && browserProbeData.authMode) || (hasAuthBridge ? 'auth-attempted' : 'anonymous');
  analysis.loginWallDetected = Boolean(browserProbeData && browserProbeData.loginWallDetected);

  if (browserProbeData && !browserProbeData._fallbackReason) {
    applyBrowserProbeToAnalysis(analysis, browserProbeData);
    if (browserProbeData.sanitization) {
      sanitizeStats.totalRedactions += browserProbeData.sanitization.totalRedactions || 0;
      for (const [k, v] of Object.entries(browserProbeData.sanitization.byCategory || {})) {
        if (typeof sanitizeStats.byCategory[k] === 'number') {
          sanitizeStats.byCategory[k] += v || 0;
        }
      }
    }
  } else if (browserProbeData && browserProbeData._fallbackReason) {
    analysis.browserFallbackReason = browserProbeData._fallbackReason;
  } else if (opts.useBrowser !== false) {
    analysis.browserFallbackReason = '当前环境未检测到 playwright-core 或本机 Chrome，已自动降级到静态 HTML/CSS 解析';
  }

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
      const prefixCounts = new Map();
      const queue = [];
      const sortedPaths = [...analysis.entryPage.discoveredPaths].sort((a, b) => {
        const da = a.split('/').filter(Boolean).length;
        const db = b.split('/').filter(Boolean).length;
        return da - db;
      });
      for (const p of sortedPaths) {
        const c = clusterRoutePath(p);
        if (seenClusters.has(c)) continue;
        const segs = p.split('/').filter(Boolean);
        if (segs.length >= 2) {
          const prefixKey = `${segs[0]}:${segs.length}`;
          const cnt = prefixCounts.get(prefixKey) || 0;
          if (cnt >= 2) continue;
          prefixCounts.set(prefixKey, cnt + 1);
        }
        if (queue.length < opts.maxPages - 1) {
          seenClusters.add(c);
          queue.push(p);
        }
      }

      const scannedPages = [analysis.entryPage];
      const scannedHtmls = [{ route: analysis.entryPage.route, html }];
      // 鉴权模式下跳过匿名 fetchText 批量扫描子路由，避免未登录请求拉回 HTTP 200 登录页污染 sitePages
      if (!hasAuthBridge) {
        const concurrency = 4;
        for (let i = 0; i < queue.length; i += concurrency) {
          const batch = queue.slice(i, i + concurrency);
          const results = await Promise.all(
            batch.map(async (routePath) => {
              const pageUrl = new URL(routePath, origin).toString();
              const r = await fetchText(pageUrl, Math.min(opts.timeoutMs, 6000));
              if (!r.ok) return null;
              return { info: inspectPageStructure(r.text, pageUrl), html: r.text };
            })
          );
          for (const item of results) {
            if (item) {
              scannedPages.push(item.info);
              scannedHtmls.push({ route: item.info.route, html: item.html });
            }
          }
        }
      }
      analysis.sitePages = scannedPages;
      const fullCss = cssChunks.join('\n');
      analysis.catalogAudit = auditAgainstStandardCatalog(
        scannedHtmls,
        scannedPages,
        fullCss,
        browserProbeData
      );
      analysis.componentSpecs = probeComponentSpecs(scannedHtmls, fullCss);
      analysis.domSkeletons = scannedHtmls.slice(0, 12).map((p) => ({
        route: p.route,
        skeleton: extractDomSkeleton(p.html),
      }));

      // 多页复用 Headless Chrome（或已登录会话）实测：自动扩展同源一级导航与代表页面区块及长截图
      if (canUseBrowser && (opts.probePages || 1) > 1 && origin) {
        const entryRouteNorm = (analysis.entryPage.route || '/').replace(/\/+$/, '') || '/';
        const picked = [];
        const seenNorm = new Set([entryRouteNorm]);
        const tryAdd = (rawHref) => {
          if (!rawHref || !rawHref.startsWith('/')) return;
          const norm = rawHref.replace(/\/+$/, '') || '/';
          if (seenNorm.has(norm)) return;
          if (picked.length >= Math.max(0, (opts.probePages || 6) - 1)) return;
          seenNorm.add(norm);
          const slug = norm === '/' ? 'index' : norm.replace(/^\/+/, '').replace(/[^a-zA-Z0-9_-]+/g, '_');
          picked.push({
            route: rawHref,
            url: new URL(rawHref, origin).toString(),
            slug,
          });
        };
        // 1. 优先顶栏/侧栏一级导航页
        for (const nav of (analysis.entryPage.navItems || [])) {
          tryAdd(nav.href);
        }
        // 2. 其次首页 `/`
        tryAdd('/');
        // 3. 再按不同页面类型补充代表页
        const seenTypes = new Set([analysis.entryPage.pageType]);
        for (const sp of scannedPages) {
          if (!seenTypes.has(sp.pageType)) {
            seenTypes.add(sp.pageType);
            tryAdd(sp.route);
          }
        }
        for (const sp of scannedPages) {
          tryAdd(sp.route);
        }
        // 4. 鉴权模式下将渲染态发现的子路由也纳入多页会话探测候选
        for (const qPath of queue) {
          tryAdd(qPath);
        }

        if (picked.length > 0) {
          const extraPageProbes = await probeMultiPagesSections(picked, {
            timeoutMs: Math.min(opts.timeoutMs, 15000),
            screenshotsDir: opts.screenshotsDir || null,
            cdpUrl: opts.cdpUrl || null,
            storageState: capturedStorageState || opts.storageState || null,
            locale: opts.locale || null,
            proxy: (resolvedProxy && resolvedProxy.server) || opts.proxy || null,
            sanitize: sanitizeEnabled,
          });
          analysis.multiPageSections = [
            {
              route: analysis.entryPage.route || '/',
              url: safeTargetUrl,
              slug: entryRouteNorm === '/' ? 'index' : entryRouteNorm.replace(/^\/+/, '').replace(/[^a-zA-Z0-9_-]+/g, '_'),
              title: analysis.title,
              screenshot: analysis.referenceFullPageScreenshot || analysis.referenceScreenshot || null,
              sectionCount: (analysis.pageSections || []).length,
              sections: analysis.pageSections || [],
            },
            ...extraPageProbes,
          ];
        }
      }
    }
  }
  if (!analysis.catalogAudit) {
    const fullCss = cssChunks.join('\n');
    const singlePage = [{ route: analysis.entryPage ? analysis.entryPage.route : '/', html }];
    analysis.catalogAudit = auditAgainstStandardCatalog(
      singlePage,
      analysis.sitePages || [],
      fullCss,
      browserProbeData
    );
    analysis.componentSpecs = probeComponentSpecs(singlePage, fullCss);
    analysis.domSkeletons = singlePage.map((p) => ({
      route: p.route,
      skeleton: extractDomSkeleton(p.html),
    }));
  }

  // 品牌 .svg URL 自动内联本地化（复用代理通道，杜绝内网/离线裂图）
  if (analysis.brandLogo && analysis.brandLogo.kind === 'image' && isSvgAssetUrl(analysis.brandLogo.src)) {
    const localized = await localizeBrandSvgLogo(analysis.brandLogo, {
      fetchTextFn: fetchText,
      timeoutMs: Math.min(opts.timeoutMs || 15000, 12000),
    });
    if (localized) {
      analysis.brandLogo = localized;
      if (localized.kind === 'inline-svg' && localized.localizedFromSvgUrl) {
        const otherLogos = (analysis.logos || []).filter((l) => l.kind !== 'inline-header-svg');
        otherLogos.push({
          kind: 'inline-header-svg',
          ref: `已从远程 SVG URL 自动拉取并内联本地化品牌 Logo (${localized.sourceUrl})`,
        });
        analysis.logos = otherLogos;
      }
    }
  }

  if (sanitizeEnabled) {
    const sanitizedAnalysis = sanitizeObject(analysis, sanitizeStats);
    sanitizedAnalysis.sanitization = sanitizeStats;
    return { ok: true, analysis: sanitizedAnalysis, proxyUsed: resolvedProxy || null };
  }

  analysis.sanitization = sanitizeStats;
  return { ok: true, analysis, proxyUsed: resolvedProxy || null };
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
    `- **默认主题 (defaultTheme)**：\`${analysis.defaultTheme || 'light'}\``,
    `- **默认语言 (defaultLocale)**：\`${analysis.defaultLocale || 'zh-CN'}\``,
    `- **实测引擎模式**：\`${analysis.probeMode || 'static-fallback'}\`${analysis.browserFallbackReason ? `（${analysis.browserFallbackReason}）` : ''}`,
    `- **鉴权采集模式**：\`${analysis.authMode || 'anonymous'}\``,
    `- **自动脱敏守卫**：${formatSanitizeSummary(analysis.sanitization)}`,
    ...(analysis.loginWallDetected && (!analysis.authMode || analysis.authMode === 'anonymous')
      ? [
          '> ⚠️ **检测到登录墙 / 认证页**：当前匿名采集疑似落在登录页。请改用鉴权会话桥接重新执行 Phase 1 确定性采集：',
          '> - 复用已登录 Chrome：`--cdp-url http://127.0.0.1:9222`',
          '> - 导入登录态快照：`--storage-state /path/to/storage-state.json`',
          '> - 交互式登录后自动接管：`--interactive-login [--save-storage-state /path/to/state.json]`',
        ]
      : []),
    ...(analysis.referenceScreenshot ? [`- **桌面参考截图**：\`${analysis.referenceScreenshot}\``] : []),
    ...(analysis.fontAudit && analysis.fontAudit.isCustomWebFont
      ? [`- **商业 / 自定义字体提示**：检测到源站使用自定义字体 \`${analysis.fontAudit.primaryFontFamily}\`，本地离线预览缺少授权字体文件时将降级至系统无衬线字体。`]
      : []),
    '',
    '## 2. 实测核心样式映射',
    '| 语义槽位 | 实测原始值 | 转换后 HSL / 字体 | 可信度 |',
    '|---|---|---|---|',
    `| \`light.--background\` | \`${analysis.measured.backgroundHex || '未测出'}\` | \`${analysis.measured.backgroundHex ? hexToHslTriplet(analysis.measured.backgroundHex) : '-'}\` | ${analysis.measured.backgroundHex ? 'measured' : 'inferred'} |`,
    `| \`light.--foreground\` | \`${analysis.measured.foregroundHex || '未测出'}\` | \`${analysis.measured.foregroundHex ? hexToHslTriplet(analysis.measured.foregroundHex) : '-'}\` | ${analysis.measured.foregroundHex ? 'measured' : 'inferred'} |`,
    `| \`light.--primary\` | \`${analysis.measured.primaryHex || '未测出'}\` | \`${analysis.measured.primaryHex ? hexToHslTriplet(analysis.measured.primaryHex) : '-'}\` | ${analysis.measured.primaryHex ? 'measured' : 'inferred'} |`,
    `| \`light.--border\` | \`${analysis.measured.borderHex || '未测出'}\` | \`${analysis.measured.borderHex ? hexToHslTriplet(analysis.measured.borderHex) : '-'}\` | ${analysis.measured.borderHex ? 'measured' : 'inferred'} |`,
    `| \`dark.--background\` | \`${analysis.measured.darkBackgroundHex || '未测出'}\` | \`${analysis.measured.darkBackgroundHex ? hexToHslTriplet(analysis.measured.darkBackgroundHex) : '-'}\` | ${analysis.measured.darkBackgroundHex ? 'measured' : 'inferred'} |`,
    `| \`dark.--foreground\` | \`${analysis.measured.darkForegroundHex || '未测出'}\` | \`${analysis.measured.darkForegroundHex ? hexToHslTriplet(analysis.measured.darkForegroundHex) : '-'}\` | ${analysis.measured.darkForegroundHex ? 'measured' : 'inferred'} |`,
    `| \`dark.--primary\` | \`${analysis.measured.darkPrimaryHex || '未测出'}\` | \`${analysis.measured.darkPrimaryHex ? hexToHslTriplet(analysis.measured.darkPrimaryHex) : '-'}\` | ${analysis.measured.darkPrimaryHex ? 'measured' : 'inferred'} |`,
    `| \`--radius-control\` | \`${analysis.measured.radiusControl || '未测出'}\` | ${analysis.measured.isPillButton ? 'pill (全圆角)' : '-'} | ${analysis.measured.radiusControl ? 'measured' : 'inferred'} |`,
    `| \`--radius-card\` | \`${analysis.measured.radiusCard || '未测出'}\` | - | ${analysis.measured.radiusCard ? 'measured' : 'inferred'} |`,
    `| \`--font-sans\` | \`${analysis.measured.fontSans || '未测出'}\` | - | ${analysis.measured.fontSans ? 'measured' : 'inferred'} |`,
    `| \`--font-mono\` | \`${analysis.measured.fontMono || '未测出'}\` | - | ${analysis.measured.fontMono ? 'measured' : 'inferred'} |`,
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
      `- **顶栏高度 / 导航对齐**：\`${analysis.layout.headerHeight || '56px'}\` / \`${analysis.layout.navAlignment || 'left'}\`（顶栏搜索: \`${analysis.layout.hasHeaderSearch ? '有' : '无'}\`, 顶栏主 CTA: \`${analysis.layout.hasHeaderCta ? '有' : '无'}\`）`,
      `- **画布贴合方式 (shellSurface)**：\`${analysis.layout.shellSurface || 'flush'}\`（margin: \`${analysis.layout.mainMargin || '0px'}\`, radius: \`${analysis.layout.mainRadius || '0px'}\`, 侧栏右分割线: \`${analysis.layout.sidebarDivider ? '有' : '无'}\`）`,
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

  // 6. Pixel-Perfect Snapshots / SVG 图标 / 字体策略实测摘要
  const snaps = analysis.snapshots || [];
  const svgs = analysis.svgAssets || [];
  const ffaces = analysis.fontFaces || null;
  if (snaps.length > 0 || svgs.length > 0 || ffaces) {
    lines.push('', '## 6. Pixel-Perfect 渲染态快照、SVG 资产与字体策略');
    if (snaps.length > 0) {
      lines.push(`- **组件/区块快照 (\`source/snapshots/index.json\`)**：共采集 ${snaps.length} 个快照`);
      for (const sp of snaps) {
        const stateNames = Object.keys(sp.states || {}).join(', ');
        lines.push(`  - \`${sp.id}\` (${sp.kind}) — 状态: \`${stateNames}\`，引用 SVG: ${(sp.svgRefs || []).length} 个`);
      }
    }
    if (svgs.length > 0) {
      lines.push(`- **去重 SVG 图标库 (\`source/icons/index.json\`)**：共提取 ${svgs.length} 个无冲突 SVG 图标（已按内容 hash 重写内部 ID）`);
    }
    if (ffaces && Array.isArray(ffaces.families) && ffaces.families.length > 0) {
      const famSummary = ffaces.families
        .slice(0, 8)
        .map((f) => `\`${f.family}\` (${f.licenseTier})`)
        .join('、');
      lines.push(`- **字体元数据 (\`source/fonts/fonts.json\`)**：${famSummary}；商业回退: \`${ffaces.hasCommercialFallback ? '是（策略 A 度量校准）' : '否'}\``);
    }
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

function renderSynthesisBriefMarkdown(manifest, analysis, tokens) {
  const layout = (analysis && analysis.layout) || manifest.layout || {};
  const multiPages = (analysis && analysis.multiPageSections) || (analysis && analysis.pageSections ? [{
    route: (analysis.entryPage && analysis.entryPage.route) || '/',
    title: analysis.title,
    screenshot: analysis.referenceFullPageScreenshot || analysis.referenceScreenshot || null,
    sections: analysis.pageSections,
  }] : []);
  const footer = (analysis && analysis.footer) || null;
  const pages = (analysis && analysis.sitePages) || [];
  const lightReq = (tokens && tokens.required && tokens.required.light) || {};
  const darkReq = (tokens && tokens.required && tokens.required.dark) || {};
  const layoutTokens = (tokens && tokens.defaults && tokens.defaults.layout) || {};

  const bySection = (analysis && analysis.interactions && analysis.interactions.bySection) || [];
  const interactionSummary = (analysis && analysis.interactions && analysis.interactions.summary) || {};
  const primitivesList = (interactionSummary.primitivesDetected || []).join(', ') || '基础指针态';
  const sectionInteractionLines = [];
  if (bySection.length > 0) {
    sectionInteractionLines.push(
      '',
      '#### 源站逐区块实测交互契约（来自 `source/interactions.json` `bySection`，抽象每个 Block 时必须逐项还原）'
    );
    for (const sec of bySection) {
      const descParts = (sec.patterns || []).map((p) => {
        if (p.primitive === 'container-child-hover' && p.targetKind === 'table-row') {
          return `表格行 Hover（\`${p.hoverBgHex || '背景高亮'}\`）`;
        }
        if (p.primitive === 'container-child-hover') {
          const bits = [];
          if (p.containerChanged) bits.push(`容器 Hover(${[p.highlightWidth, p.highlightHex].filter(Boolean).join(' ') || Object.keys(p.stage1Container?.changes || {}).join('/')})`);
          if (p.hasChildLinkage) {
            const c = p.stage1Child || {};
            bits.push(`子元素 \`group-hover\` 联动(${[c.borderHex && `框${c.borderHex}`, c.colorHex && `字${c.colorHex}`, c.bgHex && `底${c.bgHex}/${c.bgAlpha}`, c.iconChanges && '图标位移'].filter(Boolean).join(' ') || '样式联动'})`);
          }
          if (p.hasChildDirectHighlight) {
            const s2 = p.stage2Child || {};
            bits.push(`子控件直接 Hover(${[s2.bgHex && `底${s2.bgHex}`, s2.colorHex && `字${s2.colorHex}`].filter(Boolean).join(' ') || '二次高亮'})`);
          }
          return `容器-子元素复合 Hover [${p.sampleLabel || p.targetKind}]: ${bits.join(' → ')}`;
        }
        if (p.primitive === 'click-state-toggle') {
          return `点击状态切换 (${p.role}${p.sampleLabel ? ` "${p.sampleLabel}"` : ''}: ${[p.ariaChanged && 'ARIA切换', p.heightChanged && `高度变化${p.heightDeltaPx}px`, p.iconChanges && '图标旋转'].filter(Boolean).join('+') || '样式切换'})`;
        }
        if (p.primitive === 'control-hover') {
          return `独立控件 Hover ("${p.sampleLabel || 'CTA'}": ${[...Object.keys(p.changes || {}), p.iconChanges && '图标位移'].filter(Boolean).join('/')})`;
        }
        if (p.primitive === 'input-focus') {
          return `输入框 Focus 态 (${p.inputType}${p.focusBorderHex ? ` ${p.focusBorderHex}` : ''})`;
        }
        return p.primitive;
      });
      sectionInteractionLines.push(`- **区块 #${sec.sectionIndex} \`${sec.kind}\`${sec.heading ? ` (${sec.heading.slice(0, 40)})` : ''}**：${descParts.join('；')}`);
    }
  }

  // 提取二期快照增强摘要（Surface 层叠数 / --surface-hover / transitions 动效）
  const appShellSnap = (analysis && Array.isArray(analysis.snapshots) ? analysis.snapshots : []).find((s) => s && s.id === 'app-shell') || null;
  const maxSurfaceLayers = appShellSnap
    ? Math.max(
        0,
        ...Object.values((appShellSnap.slots && appShellSnap.slots.submenuPanels) || {}).map((p) =>
          Array.isArray(p.surfaceLayers) ? p.surfaceLayers.length : p.panelStyles && p.panelStyles.hasInnerFrame ? 2 : 1
        )
      )
    : 0;
  const surfaceHoverVal =
    (tokens && tokens.extensions && tokens.extensions.light && tokens.extensions.light['--surface-hover']) || null;
  const transSummary = appShellSnap && appShellSnap.transitions
    ? [
        appShellSnap.transitions.enter ? `enter(${appShellSnap.transitions.enter.durationMs}ms)` : null,
        appShellSnap.transitions.exit ? `exit(${appShellSnap.transitions.exit.durationMs}ms)` : null,
        appShellSnap.transitions.switch
          ? `switch(morph=${Boolean(appShellSnap.transitions.switch.sharedViewportMorph)}, slide=${Boolean(appShellSnap.transitions.switch.directionalSlide)}, ${appShellSnap.transitions.switch.durationMs}ms)`
          : null,
      ]
        .filter(Boolean)
        .join(' | ')
    : null;

  const lines = [
    `# ${manifest.name} — 阶段 2 语义抽象任务简报 (source/synthesis-brief.md)`,
    '',
    `> 生成时间：${todayStr()} | 产品 ID：\`${manifest.id}\` | 默认语言：\`${manifest.defaultLocale || 'zh-CN'}\` | 默认主题：\`${manifest.defaultTheme || 'light'}\``,
    '> **强制要求**：阶段 1 脚本仅完成了 Foundations Token、真实 BrandLogo、真实 AppShell（含 Footer）与多页源站实测证据抓取。**请不要直接向用户汇报“建档完成”**，请立即基于下方多页实测素材完成阶段 2，按**全站覆盖率**抽象所有真实可复用的产品专属 Blocks、Templates、对应 Stories 并填实 `domain.md`。',
    `> **跨产品绝对隔离红线（P0）**：当前任务仅服务于 \`products/${manifest.id}/\`，**严禁列举、读取、模仿或 import 任何其他产品目录 \`products/<other-id>/\` 或 \`output/<other-id>/\`**；如需核对规范或数据结构，仅允许读取 \`core/schemas/\`、\`core/craft/\` 与 \`docs/\`。`,
    '',
    '## 1. 阶段 1 已实测的 7 维 Foundations 设计基线',
    `- **Color（浅色主色 / 背景 / 文字）**：\`${lightReq['--primary'] || '-'}\` / \`${lightReq['--background'] || '-'}\` / \`${lightReq['--foreground'] || '-'}\``,
    `- **Color（暗色主色 / 背景 / 文字）**：\`${darkReq['--primary'] || '-'}\` / \`${darkReq['--background'] || '-'}\` / \`${darkReq['--foreground'] || '-'}\``,
    ...(surfaceHoverVal ? [`- **Surface Hover 扩展令牌 (\`--surface-hover\`)**：\`${surfaceHoverVal}\`（请所有菜单项/列表项统一使用 \`hover:bg-surface-hover\`）`] : []),
    ...(maxSurfaceLayers >= 2 ? [`- **多层嵌套 Surface 壳层**：实测 \`surfaceLayers.length = ${maxSurfaceLayers}\`（浮层面板/卡片需忠实还原双层嵌套外框结构）`] : []),
    ...(transSummary ? [`- **状态迁移动效规格 (\`transitions\`)**：\`${transSummary}\`（请复用 \`components/motion.tsx\` 的 \`AnimatedPresenceSurface\` / \`SharedViewportMorph\`）`] : []),
    `- **Typography（Display / Heading / Title / Body / Label / Caption）**：\`${layoutTokens['--text-display'] || '默认'}\` / \`${layoutTokens['--text-heading'] || '默认'}\` / \`${layoutTokens['--text-title'] || '默认'}\` / \`${layoutTokens['--text-body'] || '默认'}\` / \`${layoutTokens['--text-label'] || '默认'}\` / \`${layoutTokens['--text-caption'] || '默认'}\`（强调字重 \`${layoutTokens['--font-weight-emphasis'] || '600'}\`）`,
    `- **Spacing & Size（容器最大宽 / 卡片内边距 / 区块留白 / 按钮与控件高度）**：\`${layoutTokens['--container-max-width'] || '默认'}\` / \`${layoutTokens['--padding-card'] || '默认'}\` / \`${layoutTokens['--padding-page'] || '默认'}\` / \`${layoutTokens['--button-height'] || '默认'}\` / \`${layoutTokens['--control-height'] || '默认'}\``,
    `- **Shape（控件圆角 / 卡片圆角 / 浮层圆角 / 边框线宽）**：\`${layoutTokens['--radius-control'] || '默认'}\` / \`${layoutTokens['--radius-card'] || '默认'}\` / \`${layoutTokens['--radius-popover'] || '默认'}\` / \`${layoutTokens['--border-width'] || '1px'}\``,
    `- **Elevation（Low / Med / High）**：\`${layoutTokens['--shadow-low'] ? 'measured' : '默认'}\` / \`${layoutTokens['--shadow-med'] ? 'measured' : '默认'}\` / \`${layoutTokens['--shadow-high'] ? 'measured' : '默认'}\``,
    `- **Icons（默认尺寸 / 描边粗细）**：\`${layoutTokens['--icon-md'] || '16px'}\` / \`${layoutTokens['--icon-stroke-width'] || '1.75'}\``,
    `- **Motion & Interaction（Fast / Normal / Panel / Easing / Active Scale / Focus Ring）**：\`${layoutTokens['--duration-fast'] || '默认'}\` / \`${layoutTokens['--duration-normal'] || '默认'}\` / \`${layoutTokens['--duration-panel'] || '默认'}\` / \`${layoutTokens['--ease-smooth'] || '默认'}\` / \`${layoutTokens['--active-scale'] || '0.98'}\` / \`${layoutTokens['--focus-ring-width'] || '2px'}\``,
    `- **壳层与顶栏**：\`${layout.archetype || 'top-only'}\` | 顶栏高度 \`${layout.headerHeight || '56px'}\` | 导航对齐 \`${layout.navAlignment || 'left'}\` | 顶栏搜索 \`${layout.hasHeaderSearch ? '有' : '无'}\` | 实测页脚 \`${footer ? `有 (${(footer.groups || []).length} 组链接)` : '无'}\``,
    ...(analysis && analysis.referenceScreenshot ? [`- **入口页首屏截图**：\`products/${manifest.id}/${analysis.referenceScreenshot}\``] : []),
    ...(analysis && analysis.referenceFullPageScreenshot ? [`- **入口页整页长截图**：\`products/${manifest.id}/${analysis.referenceFullPageScreenshot}\``] : []),
    `- **多页区块结构数据**：\`products/${manifest.id}/source/page-sections.json\`（已实测 **${multiPages.length}** 个代表页面）`,
    `- **交互状态与动效数据**：\`products/${manifest.id}/source/interactions.json\`（顶栏子菜单 ${((analysis && analysis.interactions && analysis.interactions.navSubmenus) || []).length} 组 | 动效 \`${layoutTokens['--duration-fast'] || '默认'} / ${layoutTokens['--ease-smooth'] || '默认'}\` | 实测区块交互 ${bySection.length} 组: \`${primitivesList}\`）`,
    `- **多页截图目录**：\`products/${manifest.id}/source/screenshots/\``,
    `- **页面 DOM 骨架**：\`products/${manifest.id}/source/dom-skeletons/\``,
    '',
    '## 2. 源站多页实测真实业务区块（跨页归并去重，完整抽象为 `blocks/*.tsx`）',
  ];

  if (multiPages.length === 0) {
    lines.push('- 未扫描到明确 `<section>` 分块，请直接阅读 `source/dom-skeletons/` 与参考截图识别源站核心区块。');
  } else {
    multiPages.forEach((mp) => {
      lines.push(
        '',
        `### 路由 \`${mp.route}\`${mp.title ? ` — ${mp.title}` : ''}${mp.screenshot ? `（截图：\`products/${manifest.id}/${mp.screenshot}\`）` : ''}`
      );
      const secs = mp.sections || [];
      if (secs.length === 0) {
        lines.push('- 该页未检出标准 `<section>` 节点，请参考对应截图与 `source/dom-skeletons/`。');
      } else {
        lines.push('| # | 推断类型 | 真实标题 | 布局形态 | 交互特征 | 关键 CTA / 子项 |', '|---:|---|---|---|---|---|');
        secs.forEach((s) => {
          const feats = [
            s.hasTable ? 'Table' : null,
            s.hasTabs ? 'Tabs' : null,
            s.hasAccordion ? 'Accordion' : null,
            s.hasForm ? 'Form' : null,
          ].filter(Boolean).join(', ') || '-';
          const detail = [...(s.ctaTexts || []).slice(0, 2), ...(s.sampleItems || []).slice(0, 3)].join(' · ') || '-';
          lines.push(`| ${s.index} | \`${s.kind}\` | ${(s.heading || '-').replace(/\|/g, '\\|')} | \`${s.layoutHint}\` (${s.cardCount}项) | ${feats} | ${detail.replace(/\|/g, '\\|')} |`);
        });
      }
    });
  }

  lines.push(...sectionInteractionLines, '', '## 3. 源站已发现代表路由清单');
  if (pages.length === 0) {
    lines.push('- 入口页 `/`');
  } else {
    pages.slice(0, 12).forEach((p) => {
      lines.push(`- \`${p.route}\` (${p.pageType}) — ${p.title || '-'}`);
    });
  }

  lines.push(
    '',
    '## 4. 7 类交互事件与状态强制契约（所有 Blocks / Templates 必须落地）',
    '1. **指针态（Pointer）**：`hover` 含父子 `group-hover` 联动、`active:scale-[0.98]` 按压物理反馈、顶栏下拉移出防抖收起，所有交互元素必须绑定 `transition-*` + `duration-fast/normal` + `ease-smooth`。',
    '2. **键盘与焦点无障碍态（Keyboard & Focus）**：所有可聚焦控件配备 `focus-visible:ring-2 focus-visible:ring-ring`，浮层支持 `Escape` 关闭，`Enter`/`Space` 激活，Tab 列表支持 `ArrowLeft`/`ArrowRight` 方向键切换。',
    '3. **选择与展开态（Selection & Expand）**：Tab 必须真实绑定 `onClick` + `role="tab"` + `aria-selected`，筛选按钮绑定 `aria-pressed`，当前导航绑定 `aria-current="page"`，折叠面板绑定 `aria-expanded`（严禁静态死按钮）。',
    '4. **表单输入与校验态（Form）**：补齐 `focus` 高亮、`aria-invalid` 校验错态、`disabled` / `readOnly` 态。',
    '5. **滚动与视口响应态（Scroll & Responsive）**：滚动吸顶 Header 平滑过渡、窄屏汉堡抽屉可用、宽表具备 `overflow-x-auto`。',
    '6. **浮层与定位态（Overlay）**：所有 `role="menu"` 下拉菜单与浮层**必须**使用 `absolute` 或 `fixed` 脱离文档流悬浮覆盖，绝不挤动下方内容，并具备 `opacity`/`translate-y` 平滑入场与退场过渡。',
    '7. **异步与反馈态（Async & Feedback）**：数据区块具备 1:1 骨架屏 `loading`、带一键重置动作的空态 `empty`、操作后临时状态反馈与复位。',
    '',
    '## 5. 阶段 2 必须交付的清单（按全站覆盖率驱动，不设人为数量上限）',
    `1. **全站真实业务区块 (\`products/${manifest.id}/blocks/\`)**：通读上述所有代表页面的实测区块与截图，跨页去重并归并同类区块——源站有多少种真实可复用的业务区块（Hero、定价卡、特性对比矩阵、客户证言/Logo 墙、解决方案/产品能力网格、资源卡片、FAQ 折叠、CTA 横幅等），就完整抽象出多少个高复用 TSX 区块，100% 消费本产品 \`components/\` 与 \`semantic.css\` 语义 Token，并配套创建 \`stories/blocks/<BlockName>.stories.tsx\` 与更新 \`blocks/README.md\`。`,
    `2. **覆盖核心路由的真实页面模板 (\`products/${manifest.id}/templates/\`)**：用 \`ProductAppShell\`（含实测 Header 与 Footer）+ 上述真实 Blocks，为每个实测代表页面拼装对应的完整页面模板，并配套创建 \`stories/templates/<TemplateName>.stories.tsx\` 与更新 \`templates/README.md\`。`,
    `3. **真实业务词典 (\`products/${manifest.id}/domain.md\`)**：根据多页实测内容补齐核心业务实体、真实术语与文案风格，替换默认占位说明。`,
    `4. **像素级还原、建档收敛预算与双层门禁**：`,
    `   - **建档边界（资产提炼 ≠ 存量页面复刻）**：建档目标是提炼可复用的设计系统资产，**单次建档的视觉回归 Snapshot 基准建议收敛在 3~4 个核心骨架/浮层基准**（如 AppShell/主导航、核心数据容器、关键弹窗/抽屉、页脚），避免把整站所有存量页面逐一做像素克隆；`,
    `   - **高频图标分层入库**：优先复用 \`components/product-icons.tsx\`（共 ${(analysis.svgAssets || []).length} 个源站去重 SVG 图标）中的高频导航/核心业务图标，通用 UI 图标统一使用 \`lucide-react\`，避免把一次性营销插画全量堆进图标组件；`,
    `   - **反 DOM/CSS 克隆红线**：严禁整段拷贝源站生产 CSS 样式表到旁路 \`.css\`，严禁使用 \`!important\` 或高权重选择器 hack（\`[class*=...]\` / \`#root ...\`）替代语义 Token 与组件 Props；`,
    `   - **双轨预览分工**：官方档案库浏览走 \`node scripts/storybook-product.js dev ${manifest.id}\`；待验收新页面交付预览走 \`node scripts/preview-page.js output/${manifest.id}/<page-slug>/page.tsx --product ${manifest.id} --build --verify-states\`，严禁在 \`output/\` 下私建 \`.storybook/\`、\`tsconfig.json\` 或 \`*.stories.tsx\`；`,
    `   - 静态门禁：对新建的 Blocks / Templates 逐个运行 \`node scripts/verify-page.js <文件> --product ${manifest.id} --strict\` 确保零 P0/P1 违规；`,
    `   - 渲染态门禁：运行 \`node scripts/verify-render.js <文件> --product ${manifest.id} --snapshot <snapshot-id> --all-states --verify-motion\` 完成全量节点审计 + 三联对比图校验（最多 3~5 轮自修）。`,
    ''
  );
  return lines.join('\n');
}

function renderThreeLayerInventories(manifest, analysis, { includeGenericBlocksAndTemplates = true } = {}) {
  const layout = (analysis && analysis.layout) || manifest.layout || {
    archetype: 'top-and-side',
    density: 'comfortable',
    sidebarWidth: '224px',
    hasCommandSearch: false,
  };
  const m = (analysis && analysis.measured) || {};
  const pages = (analysis && analysis.sitePages) || [];

  const auditComps = (analysis && analysis.catalogAudit && analysis.catalogAudit.components) || [];
  const auditBlocks = (analysis && analysis.catalogAudit && analysis.catalogAudit.blocks) || [];

  const compRows = auditComps.length > 0
    ? auditComps.map((c) => `| \`${c.id}\` | ${c.name} (${c.group}) | \`${c.status === 'extracted' ? 'base-kit (site-used)' : 'base-kit'}\` | ${(c.matchedRoutes || []).slice(0, 2).join(', ') || 'Token 换皮通用底座'} |`)
    : [
        `| \`button\` | Button | \`base-kit\` | Token 换皮通用底座 |`,
        `| \`text-input\` | TextInput | \`base-kit\` | Token 换皮通用底座 |`,
      ];

  const componentsMd = [
    `# ${manifest.name} — 产品级组件规格层 (components/)`,
    '',
    `> 更新时间：${todayStr()} | 视觉密度：\`${layout.density}\` | 强调字重：\`${m.emphasisWeight || '600'}\` | 包含 1 项源站实测 \`brand-logo.tsx\` + **${auditComps.length || 68}** 项 Token 换皮通用基础组件底座`,
    '',
    '| 组件 ID | 组件名称 (分组) | 来源状态 | 实测命中路由 / 说明 |',
    '|---|---|---|---|',
    ...compRows,
    '',
  ].join('\n');

  const blockRows = includeGenericBlocksAndTemplates
    ? (auditBlocks.length > 0
        ? auditBlocks.map((b) => `| \`${b.id}\` | \`blocks/${b.id === 'app-shell' || b.id === 'side-nav' ? 'app-shell.tsx' : 'core-blocks.tsx'}\` | ${b.name} (\`${b.status}\`) | ${todayStr()} |`)
        : [])
    : [
        `| \`app-shell\` | \`blocks/app-shell.tsx\` | 源站实测壳层 (\`${layout.archetype}\` / ${layout.headerHeight || '56px'} / nav ${layout.navAlignment || 'left'}) | ${todayStr()} |`,
      ];

  const blocksMd = [
    `# ${manifest.name} — 产品级业务区块层 (blocks/)`,
    '',
    `> 壳层范式：\`${layout.archetype}\` | 画布贴合：\`${layout.shellSurface || 'flush'}\` | 侧栏宽度：\`${layout.sidebarWidth}\``,
    includeGenericBlocksAndTemplates
      ? '> 平时画页面验收满意的新区块或优化后的区块，可用 `node scripts/evolve-pack.js promote-block [--update]` 沉淀到这里。'
      : '> 阶段 1 仅生成源站实测 `app-shell.tsx`；请按 `source/synthesis-brief.md` 执行阶段 2，抽象并登记本产品真实业务区块。',
    '',
    '| 积木 ID | 源码文件 | 用途与来源 | 更新日期 |',
    '|---|---|---|---|',
    ...blockRows,
    '',
  ].join('\n');

  const templatesLines = [
    `# ${manifest.name} — 产品级页面模板层 (templates/)`,
    '',
    includeGenericBlocksAndTemplates
      ? `> 依据同源整站扫描（共 ${pages.length || 1} 个代表路由）自动归纳的页面模板清单。`
      : `> 阶段 1 已扫描 ${pages.length || 1} 个源站代表路由并输出 \`source/page-sections.json\`；请按 \`source/synthesis-brief.md\` 执行阶段 2 拼装本产品真实页面模板。`,
    '',
    '| 路由模板 | 页面类别 | 推荐拼装骨架 | 页面标题 |',
    '|---|---|---|---|',
  ];
  if (pages.length > 0) {
    pages.forEach((p) => {
      templatesLines.push(
        `| \`${p.cluster}\` | ${p.pageType} | \`${layout.archetype}\` + 源站实测业务区块 | ${p.title || '-'} |`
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

function ensureProductStorybook(packDir, productId, defaultTheme = 'light') {
  const sbDir = path.join(packDir, '.storybook');
  const storiesDir = path.join(packDir, 'stories');
  fs.mkdirSync(sbDir, { recursive: true });
  fs.mkdirSync(storiesDir, { recursive: true });
  const sbDefaultTheme = defaultTheme === 'dark' ? 'Dark' : 'Light';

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
    config.esbuild = {
      ...config.esbuild,
      jsx: "automatic",
    };
    if (config.resolve) {
      config.resolve.alias = {
        ...config.resolve.alias,
        "@": path.resolve(WORKBENCH_ROOT, "src"),
        react: wbMod("react"),
        "react-dom": wbMod("react-dom"),
        "lucide-react": wbMod("lucide-react"),
        "@radix-ui/react-select": wbMod("@radix-ui/react-select"),
        echarts: wbMod("echarts"),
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
  const hasFontsCss = fs.existsSync(path.join(packDir, 'generated', 'fonts.css'));
  const fontsImportLine = hasFontsCss ? 'import "../generated/fonts.css";\n' : '';
  if (!fs.existsSync(previewPath)) {
    fs.writeFileSync(
      previewPath,
      `import type { Preview } from "@storybook/react";
import { withThemeByClassName } from "@storybook/addon-themes";
import "../../../workbench/src/styles/base-tailwind.css";
import "../generated/semantic.css";
${fontsImportLine}
const preview: Preview = {
  parameters: {
    actions: { argTypesRegex: "^on[A-Z].*" },
    backgrounds: { disable: true },
    layout: "centered",
    options: {
      storySort: {
        order: ["Foundations", "Templates", "Blocks", "Components"],
      },
    },
  },
  decorators: [
    withThemeByClassName({
      themes: {
        Light: "",
        Dark: "dark",
      },
      defaultTheme: "${sbDefaultTheme}",
    }),
  ],
};

export default preview;
`,
      'utf8'
    );
  } else {
    let updatedText = fs.readFileSync(previewPath, 'utf8');
    const prevText = updatedText;
    updatedText = updatedText.replace(/defaultTheme:\s*"(?:Light|Dark)"/, `defaultTheme: "${sbDefaultTheme}"`);
    if (hasFontsCss && !updatedText.includes('../generated/fonts.css')) {
      updatedText = updatedText.replace(
        /import\s+["']\.\.\/generated\/semantic\.css["'];?/,
        'import "../generated/semantic.css";\nimport "../generated/fonts.css";'
      );
    }
    if (updatedText !== prevText) {
      fs.writeFileSync(previewPath, updatedText, 'utf8');
    }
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
    repo = null,
    repoRef = null,
    repoSubpath = '',
    repoForce = false,
    storybookUrl = null,
    storybookProbe = undefined,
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
    probePages = 6,
    withGenericScaffolds = false,
    cdpUrl = null,
    storageState = null,
    interactiveLogin = false,
    loginTimeoutMs = 120000,
    saveStorageState = null,
    locale = null,
    proxy = null,
    sanitize = true,
    allowPartialSources = false,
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
  const cleanupFreshPackDir = () => {
    if (!update && !packExists && fs.existsSync(packDir)) {
      try {
        fs.rmSync(packDir, { recursive: true, force: true });
      } catch {
        // 清理失败不掩盖原始失败原因
      }
    }
  };
  const failedSources = [];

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
        'required.dark.--background': 'inferred',
        'required.dark.--foreground': 'inferred',
        'required.dark.--primary': 'inferred',
        'required.dark.--primary-foreground': 'inferred',
        'required.fonts.--font-sans': 'inferred',
        'defaults.layout.--radius-control': 'inferred',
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

  // 2. 通道 A：URL 同源整站实测抓取（含 Headless 浏览器渲染态实测与截图）
  let latestUrlAnalysis = null;
  if (url) {
    const screenshotPath = path.join(sourceDir, 'reference-desktop.png');
    const fullPageScreenshotPath = path.join(sourceDir, 'reference-fullpage.png');
    const screenshotsDir = path.join(sourceDir, 'screenshots');
    const snapshotsDir = path.join(sourceDir, 'snapshots');
    const res = await urlFetchFn(url, {
      crawl,
      maxPages,
      probePages,
      screenshotPath,
      fullPageScreenshotPath,
      screenshotsDir,
      snapshotsDir,
      cdpUrl,
      storageState,
      interactiveLogin,
      loginTimeoutMs,
      saveStorageState,
      locale,
      proxy,
      sanitize,
    });
    mergeReport.urlResult = res;

    if (!res.ok) {
      failedSources.push({
        type: 'url',
        target: url,
        reason: res.reason || '未知网络或页面错误',
      });
      if (!allowPartialSources) {
        cleanupFreshPackDir();
        return {
          id,
          packDir,
          mode: update ? 'update' : 'create',
          aborted: true,
          failedSources,
          applied: [],
          skipped: [],
          conflicts: [],
          hasConflictFile: false,
          hasOpenQuestions: false,
          needsStage2Synthesis: false,
          synthesisBrief: null,
          scaffoldedFiles: [],
          repoSyncResult: null,
          urlFetchStatus: {
            requested: true,
            url,
            ok: false,
            reason: res.reason || null,
            proxyUsed: res.proxyUsed || null,
            detectedSystemProxy: res.detectedSystemProxy || null,
          },
          compileResult: null,
        };
      }
    }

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
              entryUrl: sanitize ? sanitizeUrl(url) : url,
              probeMode: a.probeMode || 'static-fallback',
              authMode: a.authMode || 'anonymous',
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
      if (a.catalogAudit) {
        fs.writeFileSync(
          path.join(sourceDir, 'catalog-audit.json'),
          JSON.stringify(a.catalogAudit, null, 2) + '\n',
          'utf8'
        );
      }
      if (a.componentSpecs && Object.keys(a.componentSpecs).length > 0) {
        fs.writeFileSync(
          path.join(sourceDir, 'component-specs.json'),
          JSON.stringify(
            { probedAt: todayStr(), specs: a.componentSpecs },
            null,
            2
          ) + '\n',
          'utf8'
        );
      }
      const safeUrl = sanitize ? sanitizeUrl(url) : url;
      if ((a.multiPageSections && a.multiPageSections.length > 0) || (a.pageSections && a.pageSections.length > 0)) {
        const pageEntries = a.multiPageSections && a.multiPageSections.length > 0
          ? a.multiPageSections
          : [{
              route: (a.entryPage && a.entryPage.route) || '/',
              url: safeUrl,
              title: a.title,
              screenshot: a.referenceFullPageScreenshot || a.referenceScreenshot || null,
              sectionCount: a.pageSections.length,
              sections: a.pageSections,
            }];
        fs.writeFileSync(
          path.join(sourceDir, 'page-sections.json'),
          JSON.stringify(
            {
              probedAt: todayStr(),
              entryUrl: safeUrl,
              probedPageCount: pageEntries.length,
              footer: a.footer || null,
              pages: pageEntries,
            },
            null,
            2
          ) + '\n',
          'utf8'
        );
      }
      if (a.interactions) {
        fs.writeFileSync(
          path.join(sourceDir, 'interactions.json'),
          JSON.stringify(
            {
              probedAt: todayStr(),
              entryUrl: safeUrl,
              ...a.interactions,
            },
            null,
            2
          ) + '\n',
          'utf8'
        );
      }
      if (Array.isArray(a.snapshots) && a.snapshots.length > 0) {
        const snapRoot = path.join(sourceDir, 'snapshots');
        fs.mkdirSync(snapRoot, { recursive: true });
        const snapIndexEntries = [];
        for (const snap of a.snapshots) {
          if (!snap || !snap.id) continue;
          const itemDir = path.join(snapRoot, snap.id);
          fs.mkdirSync(itemDir, { recursive: true });
          const specPath = path.join(itemDir, 'spec.json');
          fs.writeFileSync(specPath, JSON.stringify(snap, null, 2) + '\n', 'utf8');
          const snapKind = snap.kind || 'section';
          const isCoreShellSnap = snap.id === 'app-shell' || snap.id === 'footer';
          const gatePolicy =
            snap.gatePolicy ||
            (isCoreShellSnap
              ? 'always'
              : snapKind === 'block'
                ? 'when-block-present'
                : null);
          const requiredForGate =
            gatePolicy === 'always' || (gatePolicy === null && snapKind === 'block');
          snapIndexEntries.push({
            id: snap.id,
            kind: snapKind,
            ...(gatePolicy ? { gatePolicy } : {}),
            ...(requiredForGate ? { requiredForGate: true } : {}),
            spec: `source/snapshots/${snap.id}/spec.json`,
            states: Object.keys(snap.states || {}),
            svgCount: (snap.svgRefs || []).length,
          });
        }
        fs.writeFileSync(
          path.join(snapRoot, 'index.json'),
          JSON.stringify(
            {
              schemaVersion: '1.0.0',
              capturedAt: new Date().toISOString(),
              sourceUrl: url,
              count: snapIndexEntries.length,
              snapshots: snapIndexEntries,
            },
            null,
            2
          ) + '\n',
          'utf8'
        );
      }
      if (Array.isArray(a.svgAssets) && a.svgAssets.length > 0) {
        const iconsDir = path.join(sourceDir, 'icons');
        fs.mkdirSync(iconsDir, { recursive: true });
        const iconIndex = [];
        for (const svg of a.svgAssets) {
          if (!svg || !svg.id || !svg.svgHtml) continue;
          const svgFile = `${svg.id}.svg`;
          fs.writeFileSync(path.join(iconsDir, svgFile), svg.svgHtml + '\n', 'utf8');
          iconIndex.push({
            id: svg.id,
            slug: svg.slug,
            viewBox: svg.viewBox,
            width: svg.width,
            height: svg.height,
            file: `source/icons/${svgFile}`,
          });
        }
        fs.writeFileSync(
          path.join(iconsDir, 'index.json'),
          JSON.stringify(
            {
              schemaVersion: '1.0.0',
              capturedAt: new Date().toISOString(),
              count: iconIndex.length,
              icons: iconIndex,
            },
            null,
            2
          ) + '\n',
          'utf8'
        );
      }
      if (a.fontFaces && Array.isArray(a.fontFaces.families) && a.fontFaces.families.length > 0) {
        const fontsDir = path.join(sourceDir, 'fonts');
        fs.mkdirSync(fontsDir, { recursive: true });
        fs.writeFileSync(
          path.join(fontsDir, 'fonts.json'),
          JSON.stringify(a.fontFaces, null, 2) + '\n',
          'utf8'
        );
      }
      if (a.media) {
        fs.writeFileSync(
          path.join(sourceDir, 'media.json'),
          JSON.stringify(a.media, null, 2) + '\n',
          'utf8'
        );
      }
      if (a.domSkeletons && a.domSkeletons.length > 0) {
        const skelDir = path.join(sourceDir, 'dom-skeletons');
        fs.mkdirSync(skelDir, { recursive: true });
        for (const sk of a.domSkeletons) {
          const slug = sk.route === '/' ? 'index' : sk.route.replace(/^\/+/, '').replace(/[^a-zA-Z0-9_-]+/g, '_');
          fs.writeFileSync(path.join(skelDir, `${slug}.txt`), sk.skeleton + '\n', 'utf8');
        }
      }

      if (a.layout) {
        manifest.layout = a.layout;
      }
      if (a.defaultTheme) {
        manifest.defaultTheme = a.defaultTheme;
      }
      if (a.defaultLocale && (!update || !manifest.defaultLocale || manifest.defaultLocale === 'zh-CN')) {
        manifest.defaultLocale = a.defaultLocale;
      }
      if (a.charting) {
        const resolvedLib = a.charting.library || 'echarts';
        manifest.chartLibrary = resolvedLib;
        manifest.chartScriptUrl = a.charting.scriptUrl || null;
        manifest.charting = {
          library: resolvedLib,
          detectedLibraries: Array.isArray(a.charting.detectedLibraries) ? a.charting.detectedLibraries : [],
          isFallback: !a.charting.library,
          scriptUrl: a.charting.scriptUrl || null,
          scriptUrls: Array.isArray(a.charting.scriptUrls) ? a.charting.scriptUrls : [],
          colorMode: a.charting.colorMode === 'fixed' ? 'fixed' : 'token',
          fixedPalette: Array.isArray(a.charting.fixedPalette) ? a.charting.fixedPalette : [],
          source: a.charting.source || 'url-probe',
        };
      }
      if (a.iconProfile) {
        manifest.iconLibrary = a.iconProfile.iconLibrary || manifest.iconLibrary || 'custom-svg';
        if (a.iconProfile.iconFont) manifest.iconFont = a.iconProfile.iconFont;
        if (Array.isArray(a.iconProfile.iconStylesheetUrls) && a.iconProfile.iconStylesheetUrls.length > 0) {
          manifest.iconStylesheetUrls = a.iconProfile.iconStylesheetUrls;
        }
      }
      if (a.domainLibraries && Array.isArray(a.domainLibraries.detected) && a.domainLibraries.detected.length > 0) {
        manifest.domainLibraries = {
          libraries: a.domainLibraries.libraries || a.domainLibraries.detected.map((d) => d.id),
          byCategory: a.domainLibraries.byCategory || {},
          scriptUrls: a.domainLibraries.scriptUrls || [],
          stylesheetUrls: a.domainLibraries.stylesheetUrls || [],
          lottieUrls: a.domainLibraries.lottieUrls || [],
          source: a.domainLibraries.source || 'url-probe',
        };
      }
      if (a.remoteAssets || a.media) {
        const ra = a.remoteAssets || {};
        const fav = (a.media && a.media.faviconUrl) || ra.faviconUrl || null;
        if (fav) manifest.faviconUrl = fav;
        const functionalStylesheets = (ra.stylesheets || []).filter((s) => s && s.category && s.category !== 'app-css');
        manifest.remoteAssets = {
          faviconUrl: fav,
          fontStylesheetUrls: ra.fontStylesheetUrls || [],
          iconStylesheetUrls: ra.iconStylesheetUrls || [],
          stylesheets: functionalStylesheets.length > 0 ? functionalStylesheets : (ra.stylesheets || []).slice(0, 12),
          lottieUrls: ra.lottieUrls || [],
          ...(a.media
            ? {
                mediaFile: 'source/media.json',
                mediaSummary: {
                  imagesCount: Array.isArray(a.media.images) ? a.media.images.length : 0,
                  cssImagesCount: Array.isArray(a.media.cssImages) ? a.media.cssImages.length : 0,
                  hasDarkLogo: Boolean(a.media.brandLogos && a.media.brandLogos.dark),
                  hasLightLogo: Boolean(a.media.brandLogos && a.media.brandLogos.light),
                },
              }
            : {}),
        };
      }
      if (a.brandLogo && a.brandLogo.kind === 'inline-svg' && a.brandLogo.rawSvgs.length > 0) {
        let singleSvgContent = a.brandLogo.rawSvgs[0];
        if (a.brandLogo.rawSvgs.length > 1) {
          const gap = 8;
          const items = a.brandLogo.rawSvgs.map((raw) => {
            const wMatch = raw.match(/\bwidth=["']([\d.]+)["']/i);
            const hMatch = raw.match(/\bheight=["']([\d.]+)["']/i);
            const w = wMatch ? Math.max(1, Math.round(parseFloat(wMatch[1]))) : 32;
            const h = hMatch ? Math.max(1, Math.round(parseFloat(hMatch[1]))) : 24;
            return { raw, w, h };
          });
          const totalW = items.reduce((acc, it, idx) => acc + it.w + (idx > 0 ? gap : 0), 0);
          const maxH = Math.max(...items.map((it) => it.h));
          let cursorX = 0;
          const positioned = items.map((it) => {
            const y = Math.round((maxH - it.h) / 2);
            const nested = it.raw.replace(/^<svg\b/i, `<svg x="${cursorX}" y="${y}"`);
            cursorX += it.w + gap;
            return nested;
          });
          singleSvgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${maxH}" viewBox="0 0 ${totalW} ${maxH}" fill="none">${positioned.join('')}</svg>`;
        }
        fs.writeFileSync(path.join(sourceDir, 'brand-logo.svg'), singleSvgContent + '\n', 'utf8');
      }
      if (!summary && a.description && !update) {
        manifest.summary = a.description;
      }
      if (!name && (a.detectedName || a.title) && !update) {
        manifest.name = a.detectedName || a.title.split(/[|·•\-–—]/)[0].trim() || id;
      }

      const urlUpdates = {};
      const inferredUpdates = {};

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
      if (a.measured.primaryHoverHex) {
        urlUpdates['optional.light.--primary-hover'] = hexToHslTriplet(a.measured.primaryHoverHex);
      }
      if (a.measured.cardHoverBorderHex) {
        urlUpdates['optional.light.--card-hover-border'] = hexToHslTriplet(a.measured.cardHoverBorderHex);
      }
      if (a.measured.controlHoverBorderHex) {
        urlUpdates['optional.light.--control-hover-border'] = hexToHslTriplet(a.measured.controlHoverBorderHex);
      }
      if (a.measured.focusRingHex) {
        urlUpdates['optional.light.--ring'] = hexToHslTriplet(a.measured.focusRingHex);
      }
      if (a.measured.sidebarBgHex) {
        urlUpdates['optional.light.--sidebar-bg'] = hexToHslTriplet(a.measured.sidebarBgHex);
      }
      if (a.measured.sidebarActiveHex) {
        urlUpdates['optional.light.--sidebar-active'] = hexToHslTriplet(a.measured.sidebarActiveHex);
      }
      const lightNeutrals = assignNeutralScale(a.rankedColors, {
        panelBgHex: a.measured.panelBgHex,
        borderHex: a.measured.borderHex,
        isDark: false,
      });
      if (a.measured.panelBgHex) {
        urlUpdates['optional.light.--surface-subtle'] = lightNeutrals.surfaceSubtle;
        urlUpdates['optional.light.--surface-panel'] = lightNeutrals.surfacePanel;
        urlUpdates['optional.light.--muted'] = lightNeutrals.surfacePanel;
        urlUpdates['optional.light.--secondary'] = lightNeutrals.surfacePanel;
        urlUpdates['optional.light.--accent'] = lightNeutrals.surfacePanel;
        if (!a.measured.sidebarBgHex) urlUpdates['optional.light.--sidebar-bg'] = lightNeutrals.surfaceSubtle;
      } else if (a.measured.backgroundHex) {
        // 未测出独立表面色时，按纯中性灰派生（彻底避免混入预设冷蓝灰）
        inferredUpdates['optional.light.--surface-subtle'] = '0 0% 98%';
        inferredUpdates['optional.light.--surface-panel'] = '0 0% 96%';
        inferredUpdates['optional.light.--muted'] = '0 0% 96%';
        inferredUpdates['optional.light.--secondary'] = '0 0% 96%';
        inferredUpdates['optional.light.--accent'] = '0 0% 96%';
        inferredUpdates['optional.light.--sidebar-bg'] = '0 0% 98%';
      }
      if (a.measured.mutedFgHex) {
        urlUpdates['optional.light.--muted-foreground'] = hexToHslTriplet(a.measured.mutedFgHex);
      } else if (a.measured.foregroundHex) {
        inferredUpdates['optional.light.--muted-foreground'] = '0 0% 42%';
      }
      if (a.measured.borderHex) {
        urlUpdates['optional.light.--border-hairline'] = lightNeutrals.borderHairline;
        urlUpdates['optional.light.--border'] = lightNeutrals.borderBase;
        urlUpdates['optional.light.--input'] = lightNeutrals.borderBase;
      } else if (a.measured.backgroundHex) {
        inferredUpdates['optional.light.--border'] = '0 0% 88%';
        inferredUpdates['optional.light.--border-hairline'] = '0 0% 92%';
        inferredUpdates['optional.light.--input'] = '0 0% 88%';
      }
      const detectedDestructive = detectDestructiveFromPalette(a.rankedColors);
      if (detectedDestructive && !urlUpdates['defaults.light.--destructive']) {
        urlUpdates['defaults.light.--destructive'] = detectedDestructive;
      }

      // 暗色模式：实测项标为 measured；未测出项基于实测品牌主色与纯中性暗底派生（绝不回退预设冷蓝）并诚实标为 inferred
      if (a.measured.darkBackgroundHex) {
        urlUpdates['required.dark.--background'] = hexToHslTriplet(a.measured.darkBackgroundHex);
      } else {
        inferredUpdates['required.dark.--background'] = '0 0% 8%';
      }
      if (a.measured.darkForegroundHex) {
        urlUpdates['required.dark.--foreground'] = hexToHslTriplet(a.measured.darkForegroundHex);
      } else {
        inferredUpdates['required.dark.--foreground'] = '0 0% 96%';
      }
      if (a.measured.darkPrimaryHex) {
        const dpHsl = hexToHslTriplet(a.measured.darkPrimaryHex);
        urlUpdates['required.dark.--primary'] = dpHsl;
        urlUpdates['required.dark.--primary-foreground'] = pickContrastForeground(dpHsl);
      } else if (a.measured.primaryHex) {
        const pHsl = hexToHslTriplet(a.measured.primaryHex);
        inferredUpdates['required.dark.--primary'] = pHsl;
        inferredUpdates['required.dark.--primary-foreground'] = pickContrastForeground(pHsl);
      }
      if (a.measured.darkSidebarBgHex) {
        urlUpdates['optional.dark.--sidebar-bg'] = hexToHslTriplet(a.measured.darkSidebarBgHex);
      }
      if (a.measured.darkSidebarActiveHex) {
        urlUpdates['optional.dark.--sidebar-active'] = hexToHslTriplet(a.measured.darkSidebarActiveHex);
      }
      const darkNeutrals = assignNeutralScale(a.rankedColors, {
        panelBgHex: a.measured.darkPanelBgHex,
        borderHex: a.measured.darkBorderHex,
        isDark: true,
      });
      if (a.measured.darkPanelBgHex) {
        urlUpdates['optional.dark.--surface-subtle'] = darkNeutrals.surfaceSubtle;
        urlUpdates['optional.dark.--surface-panel'] = darkNeutrals.surfacePanel;
        urlUpdates['optional.dark.--muted'] = darkNeutrals.surfacePanel;
        urlUpdates['optional.dark.--secondary'] = darkNeutrals.surfacePanel;
        urlUpdates['optional.dark.--accent'] = darkNeutrals.surfacePanel;
        if (!a.measured.darkSidebarBgHex) urlUpdates['optional.dark.--sidebar-bg'] = darkNeutrals.surfaceSubtle;
      } else {
        inferredUpdates['optional.dark.--surface-panel'] = '0 0% 13%';
        inferredUpdates['optional.dark.--surface-subtle'] = '0 0% 11%';
        inferredUpdates['optional.dark.--muted'] = '0 0% 14%';
        inferredUpdates['optional.dark.--secondary'] = '0 0% 15%';
        inferredUpdates['optional.dark.--accent'] = '0 0% 15%';
        inferredUpdates['optional.dark.--sidebar-bg'] = '0 0% 10%';
      }
      if (a.measured.darkMutedFgHex) {
        urlUpdates['optional.dark.--muted-foreground'] = hexToHslTriplet(a.measured.darkMutedFgHex);
      } else {
        inferredUpdates['optional.dark.--muted-foreground'] = '0 0% 64%';
      }
      if (a.measured.darkBorderHex) {
        urlUpdates['optional.dark.--border-hairline'] = darkNeutrals.borderHairline;
        urlUpdates['optional.dark.--border'] = darkNeutrals.borderBase;
        urlUpdates['optional.dark.--input'] = darkNeutrals.borderBase;
      } else {
        inferredUpdates['optional.dark.--border'] = '0 0% 22%';
        inferredUpdates['optional.dark.--border-hairline'] = '0 0% 18%';
        inferredUpdates['optional.dark.--input'] = '0 0% 22%';
      }

      if (a.measured.radius) {
        urlUpdates['defaults.light.--radius'] = a.measured.radius;
      }
      if (a.measured.radiusControl) {
        const safeControlRadius = sanitizeControlRadius(a.measured.radiusControl, {
          radiusCard: a.measured.radiusCard,
          radiusPopover: a.measured.radiusPopover,
          radius: a.measured.radius,
          radiusChip: a.measured.radiusChip,
          radiusPanel: a.measured.radiusPanel,
          composerRadius: a.componentSpecs && a.componentSpecs.chatComposer && a.componentSpecs.chatComposer.borderRadius,
        });
        if (safeControlRadius) {
          urlUpdates['defaults.layout.--radius-control'] = safeControlRadius;
        }
      }
      if (a.measured.radiusCard) {
        urlUpdates['defaults.layout.--radius-card'] = a.measured.radiusCard;
      }
      if (a.measured.radiusChip) urlUpdates['defaults.layout.--radius-chip'] = a.measured.radiusChip;
      if (a.measured.radiusPanel) urlUpdates['defaults.layout.--radius-panel'] = a.measured.radiusPanel;
      if (a.measured.radiusPopover) urlUpdates['defaults.layout.--radius-popover'] = a.measured.radiusPopover;
      if (a.measured.borderWidth) urlUpdates['defaults.layout.--border-width'] = a.measured.borderWidth;
      if (a.measured.hairlineWidth) urlUpdates['defaults.layout.--border-width-hairline'] = a.measured.hairlineWidth;
      if (a.measured.containerMaxWidth) urlUpdates['defaults.layout.--container-max-width'] = a.measured.containerMaxWidth;
      if (a.measured.paddingCard) urlUpdates['defaults.layout.--padding-card'] = a.measured.paddingCard;
      if (a.measured.paddingPage) urlUpdates['defaults.layout.--padding-page'] = a.measured.paddingPage;
      if (a.measured.controlHeight) urlUpdates['defaults.layout.--control-height'] = a.measured.controlHeight;
      if (a.measured.buttonHeight) urlUpdates['defaults.layout.--button-height'] = a.measured.buttonHeight;
      if (a.measured.toolbarHeight) urlUpdates['defaults.layout.--toolbar-height'] = a.measured.toolbarHeight;
      // 仅当真正测出侧边栏宽度/画布外边距时才标为 measured，不再把默认值虚标为 measured
      if (a.measured.sidebarWidthMeasured) urlUpdates['defaults.layout.--sidebar-width'] = a.measured.sidebarWidthMeasured;
      if (a.layout && a.layout.mainMargin && a.layout.mainMargin !== '0px') {
        urlUpdates['defaults.layout.--shell-main-margin'] = a.layout.mainMargin;
      }
      if (a.measured.emphasisWeight) urlUpdates['defaults.layout.--font-weight-emphasis'] = a.measured.emphasisWeight;
      // 防止将普通正文字重（<= 400）误写入 --font-weight-medium 导致失去中等字重层级
      const parsedMediumWeight = Number(a.measured.mediumWeight);
      if (a.measured.mediumWeight && Number.isFinite(parsedMediumWeight) && parsedMediumWeight > 400 && parsedMediumWeight <= 600) {
        urlUpdates['defaults.layout.--font-weight-medium'] = String(parsedMediumWeight);
      }
      if (a.measured.textMicro) urlUpdates['defaults.layout.--text-micro'] = a.measured.textMicro;
      if (a.measured.textCaption) urlUpdates['defaults.layout.--text-caption'] = a.measured.textCaption;
      if (a.measured.textLabel) urlUpdates['defaults.layout.--text-label'] = a.measured.textLabel;
      if (a.measured.textBody) urlUpdates['defaults.layout.--text-body'] = a.measured.textBody;
      if (a.measured.textTitle) urlUpdates['defaults.layout.--text-title'] = a.measured.textTitle;
      if (a.measured.textHeading) urlUpdates['defaults.layout.--text-heading'] = a.measured.textHeading;
      if (a.measured.textDisplay) urlUpdates['defaults.layout.--text-display'] = a.measured.textDisplay;
      if (a.measured.shadowLow) urlUpdates['defaults.layout.--shadow-low'] = a.measured.shadowLow;
      if (a.measured.shadowMed) urlUpdates['defaults.layout.--shadow-med'] = a.measured.shadowMed;
      if (a.measured.shadowHigh) urlUpdates['defaults.layout.--shadow-high'] = a.measured.shadowHigh;
      if (a.measured.iconMd) urlUpdates['defaults.layout.--icon-md'] = a.measured.iconMd;
      if (a.measured.iconStrokeWidth) urlUpdates['defaults.layout.--icon-stroke-width'] = a.measured.iconStrokeWidth;
      if (a.measured.focusRingWidth) urlUpdates['defaults.layout.--focus-ring-width'] = a.measured.focusRingWidth;
      if (a.measured.focusBorderColor) urlUpdates['defaults.layout.--focus-border-color'] = a.measured.focusBorderColor;
      if (a.measured.focusInputShadow) urlUpdates['defaults.layout.--focus-input-shadow'] = a.measured.focusInputShadow;
      if (a.measured.focusRingOffset) urlUpdates['defaults.layout.--focus-ring-offset'] = a.measured.focusRingOffset;
      if (a.measured.durationFast) urlUpdates['defaults.layout.--duration-fast'] = a.measured.durationFast;
      if (a.measured.durationNormal) urlUpdates['defaults.layout.--duration-normal'] = a.measured.durationNormal;
      if (a.measured.durationPanel) urlUpdates['defaults.layout.--duration-panel'] = a.measured.durationPanel;
      if (a.measured.easeSmooth) urlUpdates['defaults.layout.--ease-smooth'] = a.measured.easeSmooth;
      if (a.measured.activeScale) urlUpdates['defaults.layout.--active-scale'] = a.measured.activeScale;
      if (a.measured.fontSans) urlUpdates['required.fonts.--font-sans'] = a.measured.fontSans;
      if (a.measured.fontMono) urlUpdates['required.fonts.--font-mono'] = a.measured.fontMono;
      if (a.measured.fontSerif) urlUpdates['required.fonts.--font-serif'] = a.measured.fontSerif;

      // 组件级实测样式探针结果自动写入 Foundations 对应槽位
      if (a.componentSpecs && a.componentSpecs.chatComposer) {
        const cc = a.componentSpecs.chatComposer;
        if (cc.borderRadius) urlUpdates['defaults.layout.--radius-composer'] = cc.borderRadius;
        if (cc.boxShadow) {
          urlUpdates['defaults.layout.--shadow-composer'] = cc.boxShadow;
          urlUpdates['defaults.layout.--shadow-med'] = cc.boxShadow;
        }
        if (cc.darkBoxShadow) {
          urlUpdates['defaults.dark.--shadow-composer'] = cc.darkBoxShadow;
        }
        if (cc.focusBoxShadow) {
          urlUpdates['defaults.layout.--shadow-composer-focus'] = cc.focusBoxShadow;
        }
        if (cc.darkFocusBoxShadow) {
          urlUpdates['defaults.dark.--shadow-composer-focus'] = cc.darkFocusBoxShadow;
        }
        if (cc.minHeight) urlUpdates['defaults.layout.--composer-min-height'] = cc.minHeight;
      }
      if (a.componentSpecs && a.componentSpecs.highElevation && a.componentSpecs.highElevation.boxShadow) {
        urlUpdates['defaults.layout.--shadow-high'] = a.componentSpecs.highElevation.boxShadow;
      }

      // 从实测快照的真实指针 Hover 差分中提取 --surface-hover（仅当与 --surface-subtle 存在明显色差时写入 extensions）
      if (Array.isArray(a.snapshots) && a.snapshots.length > 0) {
        let bestHoverDiff = null;
        for (const snap of a.snapshots) {
          const panels = (snap && snap.slots && snap.slots.submenuPanels) || {};
          for (const p of Object.values(panels)) {
            const diff = (p && p.interactionDiffs && p.interactionDiffs.menuItemHover) || null;
            if (diff && diff.backgroundColorHex && typeof diff.deltaE === 'number' && diff.deltaE >= 1.2) {
              if (!bestHoverDiff || diff.deltaE > bestHoverDiff.deltaE) {
                bestHoverDiff = diff;
              }
            }
          }
          const states = (snap && snap.states) || {};
          for (const st of Object.values(states)) {
            const diff = (st && st.interactionDiffs && st.interactionDiffs.menuItemHover) || null;
            if (diff && diff.backgroundColorHex && typeof diff.deltaE === 'number' && diff.deltaE >= 1.2) {
              if (!bestHoverDiff || diff.deltaE > bestHoverDiff.deltaE) {
                bestHoverDiff = diff;
              }
            }
          }
        }
        if (bestHoverDiff && bestHoverDiff.backgroundColorHex) {
          const subtleHex = a.measured.panelBgHex || '#fdfdfc';
          const diffFromSubtle = computeColorDeltaE(bestHoverDiff.backgroundColorHex, subtleHex);
          if (diffFromSubtle >= 1.0) {
            urlUpdates['extensions.light.--surface-hover'] = hexToHslTriplet(bestHoverDiff.backgroundColorHex);
            inferredUpdates['extensions.dark.--surface-hover'] = '0 0% 18%';
          }
        }

        // 用实测快照的菜单描述色（descColorHex）校准 --muted-foreground，确保标题与描述有清晰肉眼层次差
        let measuredDescHex = null;
        for (const snap of a.snapshots) {
          const panels = (snap && snap.slots && snap.slots.submenuPanels) || {};
          for (const p of Object.values(panels)) {
            if (p && p.itemTypography && p.itemTypography.descColorHex) {
              measuredDescHex = p.itemTypography.descColorHex;
              break;
            }
          }
          if (measuredDescHex) break;
        }
        if (measuredDescHex) {
          const fgRef = a.measured.foregroundHex || '#262626';
          const descVsFg = computeColorDeltaE(measuredDescHex, fgRef);
          const curMutedVsFg = a.measured.mutedFgHex ? computeColorDeltaE(a.measured.mutedFgHex, fgRef) : 0;
          if (descVsFg >= 12 && (!a.measured.mutedFgHex || curMutedVsFg < 12 || computeColorDeltaE(a.measured.mutedFgHex, measuredDescHex) > 8)) {
            urlUpdates['optional.light.--muted-foreground'] = hexToHslTriplet(measuredDescHex);
          }
        }

        // 若实测快照底栏存在高饱和品牌色 CTA（colorRole === 'primary'），当其与浅色 --primary 色差过大（如 Logo 渐变偏浅）时精准校准
        let measuredCtaPrimaryHex = null;
        for (const snap of a.snapshots) {
          const panels = (snap && snap.slots && snap.slots.submenuPanels) || {};
          for (const p of Object.values(panels)) {
            const left = (p && p.panelFooter && p.panelFooter.leftItems) || [];
            const cta = left.find((it) => it && it.colorRole === 'primary' && it.colorHex);
            if (cta) {
              measuredCtaPrimaryHex = cta.colorHex;
              break;
            }
          }
          if (measuredCtaPrimaryHex) break;
        }
        if (measuredCtaPrimaryHex && (!a.measured.primaryHex || computeColorDeltaE(a.measured.primaryHex, measuredCtaPrimaryHex) > 15)) {
          const ctaHsl = hexToHslTriplet(measuredCtaPrimaryHex);
          urlUpdates['required.light.--primary'] = ctaHsl;
          urlUpdates['required.light.--primary-foreground'] = pickContrastForeground(ctaHsl);
        }
      }

      const safeDisplayUrl = sanitize ? sanitizeUrl(url) : url;
      manifest.sources.push({
        type: 'url',
        trustLevel: 'measured',
        label: `线上网址实测 (${safeDisplayUrl}) [${a.probeMode || 'static-fallback'}]`,
        url: safeDisplayUrl,
        capturedAt: todayStr(),
      });

      // 先写入基于源站派生的 inferred 兜底（同级可替换 preset 的冷蓝灰默认值，但不覆盖已有 measured/official/human）
      if (Object.keys(inferredUpdates).length > 0) {
        mergeTokenUpdates({
          tokens,
          manifest,
          updates: inferredUpdates,
          incomingTrust: 'inferred',
          sourceLabel: `源站同色系派生兜底 (${safeDisplayUrl})`,
          forceOverride: false,
        });
      }

      const r = mergeTokenUpdates({
        tokens,
        manifest,
        updates: urlUpdates,
        incomingTrust: 'measured',
        sourceLabel: `网址实测 ${safeDisplayUrl}`,
        forceOverride,
      });
      mergeReport.applied.push(...r.applied);
      mergeReport.skipped.push(...r.skipped);
      mergeReport.conflicts.push(...r.conflicts);

      // 诚实记录需要人工确认的事项到 OPEN-QUESTIONS.md
      if (a.browserFallbackReason) {
        openQuestions.push({
          role: '工程 / 设计师',
          question: `本次建档未启用 Headless 浏览器渲染态实测（${a.browserFallbackReason}），颜色、圆角与顶栏布局均基于静态解析，建议在有本机 Chrome 环境下重跑建档或人工复核。`,
        });
      }
      if (a.fontAudit && a.fontAudit.isCustomWebFont) {
        openQuestions.push({
          role: 'UI/UX 设计师 / 法务',
          question: `源站正文字体为商业或自定义外链字体 \`${a.fontAudit.primaryFontFamily}\`；离线预览与本地 Storybook 无源站字体文件时将自动降级为系统无衬线字体，请确认字体授权、补充自托管 \`@font-face\` 或指定开源替代字体。`,
        });
      }
      if (!a.measured.darkBackgroundHex || !a.measured.darkPrimaryHex) {
        openQuestions.push({
          role: 'UI/UX 设计师',
          question: `暗色模式部分核心 Token（如 \`dark.--primary\` 或 \`dark.--background\`）未能直接从源站实测，当前已按品牌主色与纯中性暗底派生（标记为 \`inferred\`），请确认后执行 \`--update --trust human\` 锁定。`,
        });
      }
    } else {
      const safeDisplayUrl = sanitize ? sanitizeUrl(url) : url;
      fs.writeFileSync(
        path.join(sourceDir, 'evidence.md'),
        renderEvidenceMarkdown({ sourceUrl: safeDisplayUrl }, res.reason),
        'utf8'
      );
      openQuestions.push({
        role: '开发 / 设计师',
        question: `目标网址 ${safeDisplayUrl} 未能直接抓取成功（${res.reason}），请补充品牌主色（--primary）或 Figma 链接。`,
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
  const isEnglishProduct = /^en\b/i.test(manifest.defaultLocale || '');
  const isFinanceCategory = /finance|billing|ledger|erp|crm|account/i.test(`${manifest.category || ''} ${manifest.summary || ''}`);
  if (!fs.existsSync(domainPath)) {
    let domainContent = '';
    if (domainFile && fs.existsSync(domainFile)) {
      domainContent = fs.readFileSync(domainFile, 'utf8');
    } else {
      const numericRule = isFinanceCategory
        ? '- 金额、单价与配额统一使用千分位与两位小数（如 `¥ 12,450.00`），表格中必须右对齐等宽字体。'
        : isEnglishProduct
          ? '- Keep UI copy in English matching the source product; format counts/metrics cleanly with tabular monospace alignment (`font-mono tabular-nums`).'
          : '- 表格中的计数、指标与配额数值统一右对齐并使用等宽字体（`font-mono tabular-nums`）。';
      domainContent = [
        `# ${manifest.name} — 业务词典与领域语境 (domain.md)`,
        '',
        `> 产品简介：${manifest.summary}`,
        `> 默认语言：\`${manifest.defaultLocale || 'zh-CN'}\` | 默认主题：\`${manifest.defaultTheme || 'light'}\``,
        notes ? `> 补充背景：${notes}` : '> 提示：请产品经理与运营随时补充真实业务术语、状态流转与真实数据样例，让 AI 画出来的页面更懂业务。',
        '',
        '## 核心业务术语与字段',
        '| 术语 / 字段 | 业务含义与真实样例 |',
        '|---|---|',
        '| 核心实体 | （待产品经理补充：例如“Skill / Pack / Author / Workspace”） |',
        '| 常见状态 | （待补充：例如“Active / Draft / Verified / Deprecated”） |',
        '',
        '## 运营与文案约束',
        numericRule,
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
    const detectedTheme = manifest.defaultTheme || 'light';
    const primaryHsl = (detectedTheme === 'dark' ? tokens.required?.dark?.['--primary'] : tokens.required?.light?.['--primary']) || '';
    const isNeutralBrand = getHslMetrics(primaryHsl).s <= 15;
    const layoutInfo = manifest.layout || {};
    const extraRules = [];
    if (detectedTheme === 'dark') {
      extraRules.push('- **默认暗色主题**：本产品原生默认采用 Dark 主题（`defaultTheme: "dark"`），页面与预览默认以暗色表面呈现，严禁回退为浅色主题或捏造非档案色值。');
    }
    if (isNeutralBrand) {
      extraRules.push('- **高对比中性品牌约束**：本产品主色为极简高对比中性色，严禁私自引入橙色、蓝色等高饱和装饰色或强行在顶栏塞入彩色 Primary 按钮。');
    } else {
      extraRules.push('- **品牌主色约束**：全页唯一 Primary 主按钮严格使用本档案 `tokens.json` 编译出的 `bg-primary text-primary-foreground`，禁止硬写其他色阶。');
    }
    if (layoutInfo.archetype === 'top-only') {
      extraRules.push(`- **纯顶栏壳层与页脚复刻**：必须直接复用 \`<ProductAppShell>\` 与 \`ProductBrandLogo\`，默认零覆写沿用源站真实主导航（${layoutInfo.navAlignment === 'right' ? '靠右对齐' : layoutInfo.navAlignment === 'center' ? '居中对齐' : '靠左对齐'}）、右上角操作区与内置 \`<ProductFooter />\`；严禁传入自定义 \`navGroups\` / \`navItems\` / \`headerActions\` 覆盖源站顶栏，严禁传 \`showFooter={false}\` 或 \`<ProductFooter groups={[]} />\` 替换源站页脚，严禁手写侧边栏或字母方块占位 Logo。`);
    } else if (layoutInfo.archetype) {
      extraRules.push('- **侧边栏壳层增量挂载**：必须直接复用 `<ProductAppShell>` 与 `ProductBrandLogo`；新增业务导航入口时，通过 `extraNavGroups` / `extraNavItems` 在保留源站原有导航组的基础上增量挂载，并统一处理激活态与跳转，严禁传入 `navGroups` / `navItems` 全量覆写源站侧栏或在页面内私造本地 `<aside>` 壳层。');
    }
    const rulesContent = [
      `# ${manifest.name} — 产品专属规矩 (rules.md)`,
      '',
      '> 本文件只记录本产品相对 `core/craft/` 通用底座的**差异与专属习惯**，通用 B 端铁律无需重复抄写。',
      '> 平时验收发现 AI 哪条细节画得不对，运行 `node scripts/evolve-pack.js add-rule` 即可沉淀进来，以后永不再犯。',
      '',
      '## 专属视觉与交互规矩',
      ...extraRules,
      '',
    ].join('\n');
    fs.writeFileSync(rulesPath, rulesContent, 'utf8');
  }

  const componentsDir = path.join(packDir, 'components');
  const templatesDir = path.join(packDir, 'templates');
  fs.mkdirSync(componentsDir, { recursive: true });
  fs.mkdirSync(blocksDir, { recursive: true });
  fs.mkdirSync(templatesDir, { recursive: true });

  const includeGenericBlocksAndTemplates = Boolean(withGenericScaffolds || !latestUrlAnalysis);

  const inventories = renderThreeLayerInventories(manifest, latestUrlAnalysis, {
    includeGenericBlocksAndTemplates,
  });
  const componentsReadmePath = path.join(componentsDir, 'README.md');
  if (!fs.existsSync(componentsReadmePath) || latestUrlAnalysis) {
    fs.writeFileSync(componentsReadmePath, inventories.componentsMd, 'utf8');
  }
  const blocksReadmePath = path.join(blocksDir, 'README.md');
  if (!fs.existsSync(blocksReadmePath) || (latestUrlAnalysis && !includeGenericBlocksAndTemplates)) {
    fs.writeFileSync(blocksReadmePath, inventories.blocksMd, 'utf8');
  }
  const templatesReadmePath = path.join(templatesDir, 'README.md');
  if (!fs.existsSync(templatesReadmePath) || latestUrlAnalysis) {
    fs.writeFileSync(templatesReadmePath, inventories.templatesMd, 'utf8');
  }

  // 在生成 AppShell / Components 脚手架之前先将最新 tokens 落盘并透传，确保字号语义映射与实测 Token 100% 一致
  fs.writeFileSync(tokensPath, JSON.stringify(tokens, null, 2) + '\n', 'utf8');

  ensureProductStorybook(packDir, id, manifest.defaultTheme || 'light');
  const effectiveAudit =
    (latestUrlAnalysis && latestUrlAnalysis.catalogAudit) ||
    auditAgainstStandardCatalog([], [], '');
  const scaffoldResult = scaffoldProductLayers(packDir, manifest, latestUrlAnalysis, {
    force: Boolean(latestUrlAnalysis && forceOverride),
    catalogAudit: effectiveAudit,
    includeGenericBlocksAndTemplates,
    tokens,
  });

  let synthesisBriefPath = null;
  if (latestUrlAnalysis && !includeGenericBlocksAndTemplates) {
    synthesisBriefPath = path.join(sourceDir, 'synthesis-brief.md');
    fs.writeFileSync(
      synthesisBriefPath,
      renderSynthesisBriefMarkdown(manifest, latestUrlAnalysis, tokens),
      'utf8'
    );
  }

  const hasSnapshotsIndex = fs.existsSync(path.join(sourceDir, 'snapshots', 'index.json'));
  const hasIconsIndex = fs.existsSync(path.join(sourceDir, 'icons', 'index.json'));
  const hasProductIconsTsx = fs.existsSync(path.join(packDir, 'components', 'product-icons.tsx'));
  const hasFontsJson = fs.existsSync(path.join(sourceDir, 'fonts', 'fonts.json'));

  manifest.assets = {
    ...(manifest.assets || {}),
    brandLogoComponent: 'components/brand-logo.tsx',
    ...(hasIconsIndex ? { iconsDir: 'source/icons' } : {}),
    ...(hasProductIconsTsx ? { iconsComponent: 'components/product-icons.tsx' } : {}),
    ...(hasSnapshotsIndex ? { snapshotsIndex: 'source/snapshots/index.json' } : {}),
    ...(hasFontsJson ? { fontsCss: 'generated/fonts.css' } : {}),
  };

  manifest.files = {
    ...(manifest.files || {}),
    tokens: 'tokens.json',
    domain: 'domain.md',
    rules: 'rules.md',
    brandLogo: 'components/brand-logo.tsx',
    components: 'components/README.md',
    blocks: 'blocks/README.md',
    templates: 'templates/README.md',
    siteMap: 'source/site-map.json',
    storybook: '.storybook',
    ...(hasSnapshotsIndex ? { snapshots: 'source/snapshots/index.json' } : {}),
    ...(hasFontsJson ? { fonts: 'source/fonts/fonts.json' } : {}),
    ...(latestUrlAnalysis && latestUrlAnalysis.referenceScreenshot
      ? { referenceScreenshot: latestUrlAnalysis.referenceScreenshot }
      : {}),
    ...(latestUrlAnalysis && latestUrlAnalysis.referenceFullPageScreenshot
      ? { referenceFullPageScreenshot: latestUrlAnalysis.referenceFullPageScreenshot }
      : {}),
    ...(synthesisBriefPath ? { synthesisBrief: 'source/synthesis-brief.md' } : {}),
  };

  // 6. 状态、变更日志、冲突单与待确认单（严格门禁：未实测核心项或存在阻塞性待确认项绝不虚标 verified）
  manifest.updatedAt = todayStr();
  const inferredEntries = Object.entries(manifest.provenance || {}).filter(([, v]) => v === 'inferred');
  const inferredCount = inferredEntries.length;
  const hasBlockingOpenQuestions = openQuestions.some(
    (q) => q.role.includes('设计师') || q.role.includes('工程') || q.role.includes('法务')
  );
  if (inferredCount === 0 && !hasBlockingOpenQuestions && manifest.status === 'draft') {
    manifest.status = 'verified';
  } else if (inferredCount > 0 || hasBlockingOpenQuestions) {
    // 若仍存在未实测项或关键设计待确认项，诚实保持 draft
    if (manifest.status === 'verified' && !forceOverride) {
      // 保留既有人工已核验档案的状态，避免增量扫描误降级
    } else if (!update) {
      manifest.status = 'draft';
    }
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
    const inferredPreview = inferredEntries
      .slice(0, 6)
      .map(([k]) => `\`${k}\``)
      .join('、');
    const extraSuffix = inferredCount > 6 ? ` 等共 ${inferredCount} 项` : '';
    openQuestions.push({
      role: 'UI/UX 设计师',
      question: `当前仍有 ${inferredCount} 项样式处于“AI/预设临时推断 (inferred)”状态（${inferredPreview}${extraSuffix}），建议确认后执行 \`--update --trust human\` 锁定。`,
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

  // 6.5 若传入 --repo 或 --storybook-url，执行深度补料与官方 Storybook 真源接入
  const resolvedStorybookProbe =
    storybookProbe !== undefined && storybookProbe !== null
      ? Boolean(storybookProbe)
      : Boolean(storybookUrl);
  let repoSyncResult = null;
  if (repo) {
    try {
      const { scanRepositoryAsync } = require('./scan-repo.js');
      const { syncRepoToProduct } = require('./lib/sync-repo-to-product.js');
      const { resolveGiteeToken } = require('./lib/repo-provider.js');
      const repoScan = await scanRepositoryAsync(repo, {
        ref: repoRef,
        subpath: repoSubpath,
        deep: true,
        storybookUrl,
        storybookProbe: resolvedStorybookProbe,
        proxy,
      });
      if (repoScan && repoScan.deepResult) {
        repoSyncResult = syncRepoToProduct({
          productId: id,
          scanResult: repoScan.deepResult,
          storybookCatalog: repoScan.storybookCatalog || null,
          productsDir,
          force: Boolean(repoForce || forceOverride),
          compile: false,
          secretToken: resolveGiteeToken(),
        });
        if (repoSyncResult && !repoSyncResult.skipped && repoSyncResult.mergeReport) {
          mergeReport.applied.push(...repoSyncResult.mergeReport.applied);
          mergeReport.skipped.push(...repoSyncResult.mergeReport.skipped);
          mergeReport.conflicts.push(...repoSyncResult.mergeReport.conflicts);
          if (mergeReport.conflicts.length > 0) {
            fs.writeFileSync(conflictPath, renderConflictReviewMarkdown(id, mergeReport.conflicts), 'utf8');
          }
        }
      }
    } catch (err) {
      const failType = err && err.sourceType ? err.sourceType : 'repo';
      const failTarget = failType === 'storybook' && storybookUrl ? storybookUrl : repo;
      failedSources.push({
        type: failType,
        target: failTarget,
        reason: err && err.message ? err.message : String(err),
      });
      if (!allowPartialSources) {
        cleanupFreshPackDir();
        return {
          id,
          packDir,
          mode: update ? 'update' : 'create',
          aborted: true,
          failedSources,
          applied: [],
          skipped: [],
          conflicts: [],
          hasConflictFile: false,
          hasOpenQuestions: false,
          needsStage2Synthesis: false,
          synthesisBrief: null,
          scaffoldedFiles: [],
          repoSyncResult: null,
          urlFetchStatus: url
            ? {
                requested: true,
                url,
                ok: Boolean(mergeReport.urlResult && mergeReport.urlResult.ok),
                reason: (mergeReport.urlResult && mergeReport.urlResult.reason) || null,
                proxyUsed: (mergeReport.urlResult && mergeReport.urlResult.proxyUsed) || null,
                detectedSystemProxy: (mergeReport.urlResult && mergeReport.urlResult.detectedSystemProxy) || null,
              }
            : null,
          compileResult: null,
        };
      }
      openQuestions.push(
        `**[来源降级]** 用户已授权跳过失效源（${failType}: ${failTarget}）：${err && err.message ? err.message : String(err)}`
      );
      fs.writeFileSync(openQuestionsPath, renderOpenQuestionsMarkdown(id, openQuestions), 'utf8');
    }
  } else if (storybookUrl) {
    try {
      const { fetchStorybookIndex, probeStorybookComponents } = require('./lib/storybook-provider.js');
      const { syncRepoToProduct } = require('./lib/sync-repo-to-product.js');
      const sbCatalog = await fetchStorybookIndex(storybookUrl, { proxy });
      if (resolvedStorybookProbe) {
        await probeStorybookComponents(sbCatalog, { proxy });
      }
      repoSyncResult = syncRepoToProduct({
        productId: id,
        scanResult: {
          meta: { provider: 'storybook', canonicalUrl: 'storybook:external', repoName: id, ref: null, commitSha: null, subpath: null },
          workspace: { stack: {}, mdssStack: null, compositeStackLabel: null, isMonorepo: false, packages: [] },
          tokens: { mdssTokenUpdates: {}, mappedDetails: [], rawTokens: {}, darkTokens: {}, scannedStyleFiles: 0, totalLightTokens: 0, totalDarkTokens: 0 },
          components: { totalComponents: 0, components: [], storybook: { detected: true, storyCount: sbCatalog.totalStories, coveredComponents: [] } },
          routes: { modes: [], totalRoutes: 0, routes: [] },
          docsHints: { detected: false, files: [], highlights: [], bytes: 0 },
          coverage: { externalStorybook: { status: sbCatalog.totalComponents > 0 ? 'ok' : 'empty', count: sbCatalog.totalComponents, stories: sbCatalog.totalStories } },
        },
        storybookCatalog: sbCatalog,
        productsDir,
        force: Boolean(repoForce || forceOverride),
        compile: false,
      });
    } catch (err) {
      failedSources.push({
        type: 'storybook',
        target: storybookUrl,
        reason: err && err.message ? err.message : String(err),
      });
      if (!allowPartialSources) {
        cleanupFreshPackDir();
        return {
          id,
          packDir,
          mode: update ? 'update' : 'create',
          aborted: true,
          failedSources,
          applied: [],
          skipped: [],
          conflicts: [],
          hasConflictFile: false,
          hasOpenQuestions: false,
          needsStage2Synthesis: false,
          synthesisBrief: null,
          scaffoldedFiles: [],
          repoSyncResult: null,
          urlFetchStatus: url
            ? {
                requested: true,
                url,
                ok: Boolean(mergeReport.urlResult && mergeReport.urlResult.ok),
                reason: (mergeReport.urlResult && mergeReport.urlResult.reason) || null,
                proxyUsed: (mergeReport.urlResult && mergeReport.urlResult.proxyUsed) || null,
                detectedSystemProxy: (mergeReport.urlResult && mergeReport.urlResult.detectedSystemProxy) || null,
              }
            : null,
          compileResult: null,
        };
      }
      openQuestions.push(
        `**[来源降级]** 用户已授权跳过失效的官方 Storybook（${storybookUrl}）：${err && err.message ? err.message : String(err)}`
      );
      fs.writeFileSync(openQuestionsPath, renderOpenQuestionsMarkdown(id, openQuestions), 'utf8');
    }
  }

  // 7. 自动触发单源编译，并在生成 generated/fonts.css 后确保 Storybook preview.ts 自动引入
  const compileResult = compileProductPack(id, { productsDir });
  if (compileResult && compileResult.outputs && compileResult.outputs.fontsCss) {
    ensureProductStorybook(packDir, id, manifest.defaultTheme || 'light');
  }

  return {
    id,
    packDir,
    mode: update ? 'update' : 'create',
    aborted: false,
    failedSources,
    applied: mergeReport.applied,
    skipped: mergeReport.skipped,
    conflicts: mergeReport.conflicts,
    hasConflictFile: mergeReport.conflicts.length > 0,
    hasOpenQuestions: openQuestions.length > 0,
    needsStage2Synthesis: Boolean(synthesisBriefPath),
    synthesisBrief: synthesisBriefPath ? `products/${id}/source/synthesis-brief.md` : null,
    scaffoldedFiles: scaffoldResult.created,
    repoSyncResult,
    urlFetchStatus: url
      ? {
          requested: true,
          url,
          ok: Boolean(mergeReport.urlResult && mergeReport.urlResult.ok),
          reason: (mergeReport.urlResult && mergeReport.urlResult.reason) || null,
          proxyUsed: (mergeReport.urlResult && mergeReport.urlResult.proxyUsed) || null,
          detectedSystemProxy: (mergeReport.urlResult && mergeReport.urlResult.detectedSystemProxy) || null,
        }
      : null,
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
    else if (a === '--with-generic-scaffolds') opts.withGenericScaffolds = true;
    else if (a === '--probe-pages') opts.probePages = Math.max(1, parseInt(nextVal('--probe-pages'), 10) || 6);
    else if (a === '--max-pages') opts.maxPages = Math.max(1, parseInt(nextVal('--max-pages'), 10) || 20);
    else if (a === '--id') opts.id = nextVal('--id');
    else if (a === '--name') opts.name = nextVal('--name');
    else if (a === '--category') opts.category = nextVal('--category');
    else if (a === '--preset') opts.preset = nextVal('--preset');
    else if (a === '--summary') opts.summary = nextVal('--summary');
    else if (a === '--url') opts.url = nextVal('--url');
    else if (a === '--repo') opts.repo = nextVal('--repo');
    else if (a === '--repo-ref') opts.repoRef = nextVal('--repo-ref');
    else if (a === '--repo-subpath') opts.repoSubpath = nextVal('--repo-subpath');
    else if (a === '--storybook-url') opts.storybookUrl = nextVal('--storybook-url');
    else if (a.startsWith('--storybook-url=')) opts.storybookUrl = a.slice('--storybook-url='.length);
    else if (a === '--storybook-probe') opts.storybookProbe = true;
    else if (a === '--no-storybook-probe') opts.storybookProbe = false;
    else if (a === '--figma') opts.figma = nextVal('--figma');
    else if (a === '--primary') opts.primary = nextVal('--primary');
    else if (a === '--bg') opts.bg = nextVal('--bg');
    else if (a === '--fg') opts.fg = nextVal('--fg');
    else if (a === '--font') opts.font = nextVal('--font');
    else if (a === '--domain-file') opts.domainFile = nextVal('--domain-file');
    else if (a === '--notes') opts.notes = nextVal('--notes');
    else if (a === '--trust') opts.trust = nextVal('--trust');
    else if (a === '--cdp-url') opts.cdpUrl = nextVal('--cdp-url');
    else if (a === '--storage-state') opts.storageState = nextVal('--storage-state');
    else if (a === '--interactive-login') opts.interactiveLogin = true;
    else if (a === '--login-timeout') opts.loginTimeoutMs = parseInt(nextVal('--login-timeout'), 10) || 120000;
    else if (a === '--save-storage-state') opts.saveStorageState = nextVal('--save-storage-state');
    else if (a === '--locale') opts.locale = nextVal('--locale');
    else if (a.startsWith('--locale=')) opts.locale = a.slice('--locale='.length);
    else if (a === '--proxy') opts.proxy = nextVal('--proxy');
    else if (a.startsWith('--proxy=')) opts.proxy = a.slice('--proxy='.length);
    else if (a === '--no-sanitize') opts.sanitize = false;
    else if (a === '--allow-partial-sources') opts.allowPartialSources = true;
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

  # 3. 需登录的后台系统建档（自动脱敏敏感凭据与隐私数据）
  node scripts/onboard-product.js --id console-app --name "Console" --url "https://admin.example.com" --cdp-url "http://127.0.0.1:9222"
  node scripts/onboard-product.js --id console-app --name "Console" --url "https://admin.example.com" --storage-state "/tmp/auth-state.json"
  node scripts/onboard-product.js --id console-app --name "Console" --url "https://admin.example.com" --interactive-login --save-storage-state "/tmp/auth-state.json"

  # 4. 冷启动后补交新资料（绝不偷偷覆盖人工拍板项，冲突自动生成对比单）
  node scripts/onboard-product.js --id finledger --update --figma "https://www.figma.com/design/..." --primary "#047857"

参数:
  --id <slug>                 产品英文标识 (kebab-case，必填)
  --name <title>              产品中文/英文名称
  --category <type>           分类: b2b-console | saas | ai-tool | dev-platform | data-platform | other
  --preset <id>               绿地预设: enterprise-neutral | high-density-pro | dark-tech
  --url <https://...>         线上网址（程序实测抓取真实配色、字体与 Logo）
  --repo <path|gitee-url>     前端仓库本地路径或 Gitee URL（提取真实组件、official Token 与路由）
  --repo-ref <branch>         前端仓库分支名（如 refactor/repo-revamp）
  --repo-subpath <dir>        前端仓库 Monorepo 子包路径（如 packages/web）
  --storybook-url <url>       直连官方在线 Storybook（如 https://storybook.runjs.cn/），默认自动开启 L3 真实样式与聚焦态实测
  --storybook-probe           显式开启 L3 无头浏览器采样核心组件样式（传入 --storybook-url 时默认已开启）
  --no-storybook-probe        跳过 L3 无头浏览器采样（离线/快速场景）
  --cdp-url <http://...>      复用已登录浏览器的 CDP 调试端点（采集结束不关闭用户浏览器）
  --storage-state <path>      导入 Playwright storageState JSON 登录态快照
  --interactive-login         打开交互式浏览器等待人工登录后自动接管 Phase 1 确定性采集
  --login-timeout <ms>        交互式登录超时毫秒数（默认 120000）
  --save-storage-state <path> 交互式登录后将登录态导出为 JSON 供后续复用（请勿提交至 Git）
  --locale <lang>             浏览器采集语言（如 zh-CN / en-US；默认跟随系统 locale）
  --proxy <http://host:port>  显式指定 HTTP/SOCKS 代理（未传时自动读取 HTTPS_PROXY/HTTP_PROXY 及 macOS 系统代理）
  --figma <url>               Figma 设计稿链接
  --primary <color>           品牌主色 (#RRGGBB 或 HSL 三元组)
  --bg <color>                页面背景色
  --fg <color>                主文字色
  --font <stack>              主字体栈
  --domain-file <path>        已有业务词典/PRD Markdown 文件路径
  --trust <level>             显式指定可信度: human | official | measured | inferred
  --update                    增量更新模式（保护已有人工拍板配置）
  --force-override            确认后强制覆盖人工拍板冲突项
  --allow-partial-sources     仅在用户明确确认跳过失效参考源后使用（默认任一指定源失败立即 Fail-Fast 终止）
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
      const urlFailed = Boolean(result.urlFetchStatus && result.urlFetchStatus.requested && !result.urlFetchStatus.ok);

      if (result.aborted || (urlFailed && !opts.allowPartialSources)) {
        const fsInfo = result.urlFetchStatus;
        const failedList = Array.isArray(result.failedSources) && result.failedSources.length > 0
          ? result.failedSources
          : (fsInfo ? [{ type: 'url', target: fsInfo.url, reason: fsInfo.reason || '未知网络错误' }] : []);
        console.error(`\n🛑 [STOP_AND_ASK_USER] 用户指定的参考源不可用，建档已立即终止（未生成半成品目录）: ${result.id}`);
        if (urlFailed && fsInfo) {
          console.error(`❌ 线上站点抓取失败（0 个目标页抓取成功）: ${result.id}`);
          console.error(`   目标 URL: ${fsInfo.url}`);
          console.error(`   失败原因: ${fsInfo.reason || '未知网络错误'}`);
          if (fsInfo.proxyUsed) {
            console.error(`   代理通道: ${fsInfo.proxyUsed.server} (${fsInfo.proxyUsed.source})`);
          } else if (fsInfo.detectedSystemProxy) {
            const sp =
              fsInfo.detectedSystemProxy.httpsProxy ||
              fsInfo.detectedSystemProxy.httpProxy ||
              fsInfo.detectedSystemProxy.socksProxy;
            console.error(`   代理状态: 未启用代理（但检测到 macOS 系统代理 ${sp}，可尝试 --proxy "${sp}"）`);
          } else {
            console.error('   代理状态: 未使用代理（未配置 --proxy / HTTPS_PROXY，也未检测到启用的系统代理）');
          }
        }
        console.error('📋 失效参考源清单:');
        for (const item of failedList) {
          console.error(`   - [${item.type}] ${item.target} -> ${item.reason}`);
        }
        console.error('\n⚠️  Agent 必须立即停止后续建档、区块抽象与生页流程！');
        console.error('   严禁擅自替换为其他公开 URL，也严禁未经用户同意直接追加 --allow-partial-sources 降级硬跑。');
        console.error('🔧 请第一时间向用户说明上述失败原因，并请用户三选一决策:');
        console.error('   1. 核对目标是否为内网/灰度镜像域名或需要代理（传 --proxy），或补充令牌 / 改用 --cdp-url / --interactive-login 登录态重试（严禁读取宿主机浏览器 Cookies 数据库）；');
        console.error('   2. 若用户明确同意放弃失效源，仅基于其余可用源继续，再显式追加 --allow-partial-sources 重跑；');
        console.error('   3. 取消本次任务。\n');
        process.exit(2);
      }

      console.log(`\n🎉 产品档案 ${result.mode === 'create' ? '新建' : '增量更新'}成功: ${result.id}`);
      console.log(`📁 档案目录: products/${result.id}/`);
      if (result.urlFetchStatus && result.urlFetchStatus.proxyUsed) {
        console.log(`🌐 代理通道: ${result.urlFetchStatus.proxyUsed.server} (${result.urlFetchStatus.proxyUsed.source})`);
      }
      console.log(`✨ 本次升级/写入样式: ${result.applied.length} 项`);
      console.log(`📦 已自动编译生成: products/${result.id}/generated/semantic.css (${result.compileResult.tokenCount} 个语义变量)`);
      if (result.scaffoldedFiles && result.scaffoldedFiles.length > 0) {
        if (result.needsStage2Synthesis) {
          console.log(`🧱 阶段 1 已生成 Foundations + 通用组件底座 + 真实 BrandLogo/AppShell: ${result.scaffoldedFiles.length} 个文件`);
          console.log(`⏭️  【阶段 2 待执行】产品专属 Blocks 与 Templates 尚未生成！请立即读取 ${result.synthesisBrief}、source/snapshots/ 及参考截图，抽象产品专属 Blocks / Templates 并填实 domain.md；完成后必须执行 verify-page.js --strict 与 verify-render.js（覆盖全部关键状态与 --verify-motion），亲自读取生成的 side-by-side.png 三联对比图执行 Auto-Repair Loop 直至全量 0 P0 且零肉眼视觉差异，未完成前严禁汇报档案就绪。`);
        } else {
          console.log(`🧱 已自动生成三层 TSX 与 Stories: ${result.scaffoldedFiles.length} 个文件（可直接运行 node MDSS/scripts/storybook-product.js dev ${result.id} 预览）`);
        }
      }
      if (result.conflicts.length > 0) {
        console.log(`⚠️  检测到 ${result.conflicts.length} 项与【人工拍板】冲突，已保护旧配置！请查看 products/${result.id}/CONFLICT-REVIEW.md`);
      }
      if (result.repoSyncResult) {
        if (result.repoSyncResult.skipped) {
          console.log(`⏭️  前端仓库直连补料增量跳过: commitSha 未变化 (${String(result.repoSyncResult.commitSha || '').slice(0, 12)})`);
        } else {
          const driftCount = Array.isArray(result.repoSyncResult.driftWarnings) ? result.repoSyncResult.driftWarnings.length : 0;
          console.log(`🔗 前端仓库直连补料完成: 自动定栈=${result.repoSyncResult.defaultStack || '(未变更)'}, 漂移预警=${driftCount} 项 (source/repo-*.json)`);
        }
      }
      if (result.hasOpenQuestions) {
        console.log(`📋 已生成待确认清单: products/${result.id}/OPEN-QUESTIONS.md`);
      }
      const { checkForUpdate, formatUpdateNotice } = require('./lib/update-checker.js');
      const updateNotice = formatUpdateNotice(checkForUpdate({ argv: process.argv }));
      if (updateNotice) {
        console.log(`\n${updateNotice}`);
      }
      console.log('');
      process.exit(0);
    } catch (err) {
      console.error(`❌ 建档/更新失败: ${err.message}`);
      process.exit(1);
    }
  })();
}

module.exports = {
  TRUST_RANK,
  hexToHslTriplet,
  assignNeutralScale,
  detectDestructiveFromPalette,
  analyzeHtmlAndCss,
  extractBrandLogo,
  svgHtmlToJsx,
  sanitizeFetchedBrandSvg,
  isWideWordmarkLogo,
  localizeBrandSvgLogo,
  sanitizeControlRadius,
  isUtilityBrandSvg,
  detectIconLibraryFromSignals,
  applyBrowserProbeToAnalysis,
  extractFromUrl,
  mergeTokenUpdates,
  onboardProduct,
  parseCliArgs,
  listPresets,
};
