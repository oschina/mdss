#!/usr/bin/env node

/**
 * MDSS Product Pack Compiler — 唯一源头编译器
 * ============================================================
 * 纯原生 Node.js（零第三方依赖）。
 * 读取 products/<id>/manifest.json 与 tokens.json，结合通用底座
 * core/defaults/tokens-defaults.json 执行四层样式合并，自动生成：
 *   1. products/<id>/generated/semantic.css
 *   2. products/<id>/generated/tokens-index.json
 *   3. products/<id>/generated/check-manifest.json
 */

const fs = require('fs');
const path = require('path');
const { resolveStack, getValidStackIds } = require('./lib/adapters');

const REPO_ROOT = path.resolve(__dirname, '..');
const PRODUCTS_DIR = path.join(REPO_ROOT, 'products');
const DEFAULTS_PATH = path.join(REPO_ROOT, 'core', 'defaults', 'tokens-defaults.json');
const PRIMITIVES_PATH = path.join(REPO_ROOT, '01-primitives', 'primitives.css');

const VALID_TRUST_LEVELS = new Set(['human', 'official', 'measured', 'inferred']);
const VALID_CATEGORIES = new Set(['b2b-console', 'saas', 'ai-tool', 'dev-platform', 'data-platform', 'other']);
const VALID_STATUS = new Set(['draft', 'verified', 'production']);
const VALID_STACKS = new Set(getValidStackIds());
const REQUIRED_LIGHT_TOKENS = ['--background', '--foreground', '--primary', '--primary-foreground'];
const REQUIRED_FONT_TOKENS = ['--font-sans'];

function readJson(filePath) {
  let raw;
  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch (err) {
    throw new Error(`无法读取文件 ${filePath}: ${err.message}`);
  }
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`JSON 格式损坏 (${filePath}): ${err.message}`);
  }
}

function listProducts(productsDir = PRODUCTS_DIR) {
  if (!fs.existsSync(productsDir)) return [];
  return fs
    .readdirSync(productsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .filter((id) => fs.existsSync(path.join(productsDir, id, 'manifest.json')))
    .sort();
}

function validateManifest(manifest, expectedId) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object') {
    return ['manifest.json 必须是合法 JSON 对象'];
  }

  const requiredFields = ['schemaVersion', 'id', 'name', 'category', 'status', 'updatedAt', 'sources', 'provenance'];
  for (const field of requiredFields) {
    if (manifest[field] === undefined || manifest[field] === null || manifest[field] === '') {
      errors.push(`manifest.json 缺少必填字段: ${field}`);
    }
  }

  if (manifest.id && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(manifest.id)) {
    errors.push(`manifest.json 的 id 必须为 kebab-case 小写英文: "${manifest.id}"`);
  }
  if (expectedId && manifest.id && manifest.id !== expectedId) {
    errors.push(`manifest.json 的 id ("${manifest.id}") 与目录名 ("${expectedId}") 不一致`);
  }
  if (manifest.category && !VALID_CATEGORIES.has(manifest.category)) {
    errors.push(`manifest.json 的 category 非法: "${manifest.category}"`);
  }
  if (manifest.status && !VALID_STATUS.has(manifest.status)) {
    errors.push(`manifest.json 的 status 非法: "${manifest.status}"`);
  }
  if (manifest.defaultStack && !VALID_STACKS.has(manifest.defaultStack)) {
    errors.push(`manifest.json 的 defaultStack 非法: "${manifest.defaultStack}"`);
  }
  if (!Array.isArray(manifest.sources) || manifest.sources.length === 0) {
    errors.push('manifest.json 的 sources 至少包含 1 个资料来源');
  } else {
    manifest.sources.forEach((src, idx) => {
      if (!src.type || !src.label || !VALID_TRUST_LEVELS.has(src.trustLevel)) {
        errors.push(`manifest.json sources[${idx}] 缺少 type/label 或 trustLevel 非法`);
      }
    });
  }

  if (manifest.provenance && typeof manifest.provenance === 'object') {
    for (const [key, level] of Object.entries(manifest.provenance)) {
      if (!VALID_TRUST_LEVELS.has(level)) {
        errors.push(`manifest.json provenance["${key}"] 可信度非法: "${level}"`);
      }
    }
  }

  return errors;
}

function validateTokenMap(mapObj, label, errors) {
  if (!mapObj) return;
  if (typeof mapObj !== 'object' || Array.isArray(mapObj)) {
    errors.push(`${label} 必须是键值对象`);
    return;
  }
  for (const [key, val] of Object.entries(mapObj)) {
    if (!key.startsWith('--')) {
      errors.push(`${label} 中的键 "${key}" 必须以 "--" 开头`);
    }
    if (typeof val !== 'string' || val.trim() === '') {
      errors.push(`${label}["${key}"] 的值必须是非空字符串`);
    }
  }
}

function validateTokens(tokens, expectedId) {
  const errors = [];
  if (!tokens || typeof tokens !== 'object') {
    return ['tokens.json 必须是合法 JSON 对象'];
  }
  if (tokens.schemaVersion !== '1.0.0') {
    errors.push(`tokens.json schemaVersion 必须为 "1.0.0"，当前为 "${tokens.schemaVersion}"`);
  }
  if (expectedId && tokens.productId !== expectedId) {
    errors.push(`tokens.json productId ("${tokens.productId}") 与目录名 ("${expectedId}") 不一致`);
  }
  if (!tokens.required || typeof tokens.required !== 'object') {
    errors.push('tokens.json 缺少第一层 required（必填招牌层）');
    return errors;
  }

  const reqLight = tokens.required.light || {};
  for (const tok of REQUIRED_LIGHT_TOKENS) {
    if (typeof reqLight[tok] !== 'string' || reqLight[tok].trim() === '') {
      errors.push(`tokens.json required.light 缺少必填招牌色: ${tok}`);
    }
  }

  const reqFonts = tokens.required.fonts || {};
  for (const tok of REQUIRED_FONT_TOKENS) {
    if (typeof reqFonts[tok] !== 'string' || reqFonts[tok].trim() === '') {
      errors.push(`tokens.json required.fonts 缺少必填字体: ${tok}`);
    }
  }

  validateTokenMap(tokens.required.light, 'required.light', errors);
  validateTokenMap(tokens.required.dark, 'required.dark', errors);
  validateTokenMap(tokens.required.fonts, 'required.fonts', errors);
  if (tokens.defaults) {
    validateTokenMap(tokens.defaults.light, 'defaults.light', errors);
    validateTokenMap(tokens.defaults.dark, 'defaults.dark', errors);
    validateTokenMap(tokens.defaults.layout, 'defaults.layout', errors);
  }
  if (tokens.optional) {
    validateTokenMap(tokens.optional.light, 'optional.light', errors);
    validateTokenMap(tokens.optional.dark, 'optional.dark', errors);
  }
  if (tokens.extensions) {
    validateTokenMap(tokens.extensions.light, 'extensions.light', errors);
    validateTokenMap(tokens.extensions.dark, 'extensions.dark', errors);
  }

  if (tokens.provenance && typeof tokens.provenance === 'object') {
    for (const [key, level] of Object.entries(tokens.provenance)) {
      if (!VALID_TRUST_LEVELS.has(level)) {
        errors.push(`tokens.json provenance["${key}"] 可信度非法: "${level}"`);
      }
    }
  }

  return errors;
}

function hslToRgb(h, s, l) {
  const sn = s / 100;
  const ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

function rgbToHslTriplet(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

/**
 * 规范化直接作为完整 CSS 颜色消费的状态/促销类语义 Token（--status-* / --promo-*）。
 * 这类变量在 tailwind.config.js 中直接映射为 var(--status-*) 而非 hsl(var(--...))，
 * 若产品 tokens.json 误填为裸 HSL 三元组（如 "142 76% 36%"），统一包装为合法 CSS 颜色 hsl(...)，
 * 从源头杜绝格式分裂导致的浏览器解析丢弃；已是 var(--green-600) / #hex / rgb() / hsl() 的值原样保留。
 */
function normalizeDirectColorTokens(tokenMap, meta, mode) {
  for (const [k, v] of Object.entries(tokenMap)) {
    if (!k.startsWith('--status-') && !k.startsWith('--promo-')) continue;
    const raw = String(v || '').trim();
    if (/^\d+(?:\.\d+)?\s+\d+(?:\.\d+)?%\s+\d+(?:\.\d+)?%(?:\s*\/\s*[\d.%]+)?$/.test(raw)) {
      const wrapped = `hsl(${raw})`;
      tokenMap[k] = wrapped;
      if (meta[k]) meta[k][mode] = wrapped;
    }
  }
}

/**
 * 将带斜杠透明度的 HSL（如 "0 0% 0% / 0.1"）按对应底色预混合为无斜杠标准 HSL 三元组。
 * 根治 Tailwind 透明度修饰符（如 border-border/60）展开为非法双斜杠 hsl(0 0% 0% / 0.1 / .6) 退化成纯黑的问题。
 */
function flattenAlphaHslMap(tokenMap, meta, mode) {
  const bgFallback = mode === 'dark' ? '240 4% 9%' : '0 0% 100%';
  const bgRaw = String(tokenMap['--background'] || bgFallback).trim();
  const bgMatch = bgRaw.match(/^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/);
  const bgRgb = bgMatch
    ? hslToRgb(parseFloat(bgMatch[1]), parseFloat(bgMatch[2]), parseFloat(bgMatch[3]))
    : (mode === 'dark' ? [22, 22, 24] : [255, 255, 255]);

  for (const [k, v] of Object.entries(tokenMap)) {
    const m = String(v).trim().match(/^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%\s*\/\s*(\d*\.?\d+)(%?)$/);
    if (!m) continue;
    const fgRgb = hslToRgb(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]));
    let alpha = parseFloat(m[4]);
    if (m[5] === '%') alpha = alpha / 100;
    alpha = Math.max(0, Math.min(1, alpha));
    const outR = fgRgb[0] * alpha + bgRgb[0] * (1 - alpha);
    const outG = fgRgb[1] * alpha + bgRgb[1] * (1 - alpha);
    const outB = fgRgb[2] * alpha + bgRgb[2] * (1 - alpha);
    const solid = rgbToHslTriplet(outR, outG, outB);
    tokenMap[k] = solid;
    if (meta[k]) meta[k][mode] = solid;
  }
}

function mergeFourLayers(tokens, baseDefaults, manifest = null) {
  const light = {};
  const dark = {};
  const meta = {};
  const provenance = tokens.provenance || {};
  const manifestProvenance = (manifest && manifest.provenance && typeof manifest.provenance === 'object') ? manifest.provenance : {};
  const manifestProvenanceByKey = {};
  for (const [pKey, level] of Object.entries(manifestProvenance)) {
    if (!VALID_TRUST_LEVELS.has(level)) continue;
    const shortKey = pKey.includes('.') ? pKey.slice(pKey.lastIndexOf('.') + 1) : pKey;
    if (!manifestProvenanceByKey[shortKey]) manifestProvenanceByKey[shortKey] = level;
  }
  const defaultProductTrust =
    (tokens.defaultTrustLevel && VALID_TRUST_LEVELS.has(tokens.defaultTrustLevel) && tokens.defaultTrustLevel) ||
    (manifest && manifest.status === 'production' ? 'official' : 'inferred');

  const applyLayer = (targetMap, sourceMap, layerName, mode, provenancePrefix = null) => {
    if (!sourceMap) return;
    const isBaseLayer = layerName === 'defaults-base' || layerName === 'optional-fallback';
    for (const [k, v] of Object.entries(sourceMap)) {
      targetMap[k] = v;
      const exactManifestTrust = provenancePrefix ? manifestProvenance[`${provenancePrefix}.${k}`] : null;
      const resolvedTrust =
        (exactManifestTrust && VALID_TRUST_LEVELS.has(exactManifestTrust) ? exactManifestTrust : null) ||
        provenance[k] ||
        (!isBaseLayer && manifestProvenanceByKey[k]) ||
        (isBaseLayer ? 'official' : defaultProductTrust);
      const resolvedSource = isBaseLayer
        ? 'default'
        : resolvedTrust === 'inferred'
          ? 'inferred'
          : 'measured';
      if (!meta[k]) {
        meta[k] = { layer: layerName, trustLevel: resolvedTrust, source: resolvedSource };
      } else if (!isBaseLayer) {
        meta[k].layer = layerName;
        meta[k].trustLevel = resolvedTrust;
        meta[k].source = resolvedSource;
      }
      meta[k][mode] = v;
    }
  };

  // 1) 通用默认底座（defaults + optional 回退）
  applyLayer(light, baseDefaults.optionalFallbacks.light, 'optional-fallback', 'light');
  applyLayer(light, baseDefaults.defaults.light, 'defaults-base', 'light');
  applyLayer(light, baseDefaults.fonts, 'defaults-base', 'light');
  applyLayer(light, baseDefaults.defaults.layout, 'defaults-base', 'light');

  // 2) 产品覆盖 defaults / optional / required / extensions
  applyLayer(light, tokens.defaults && tokens.defaults.light, 'defaults', 'light', 'defaults.light');
  applyLayer(light, tokens.defaults && tokens.defaults.layout, 'defaults', 'light', 'defaults.layout');
  applyLayer(light, tokens.optional && tokens.optional.light, 'optional', 'light', 'optional.light');
  applyLayer(light, tokens.required.light, 'required', 'light', 'required.light');
  applyLayer(light, tokens.required.fonts, 'required', 'light', 'required.fonts');
  applyLayer(light, tokens.extensions && tokens.extensions.light, 'extensions', 'light', 'extensions.light');

  const hasDark =
    Boolean(tokens.required.dark && Object.keys(tokens.required.dark).length > 0) ||
    Boolean(tokens.defaults && tokens.defaults.dark && Object.keys(tokens.defaults.dark).length > 0) ||
    Boolean(tokens.optional && tokens.optional.dark && Object.keys(tokens.optional.dark).length > 0) ||
    Boolean(tokens.extensions && tokens.extensions.dark && Object.keys(tokens.extensions.dark).length > 0);

  if (hasDark) {
    applyLayer(dark, baseDefaults.optionalFallbacks.dark, 'optional-fallback', 'dark');
    applyLayer(dark, baseDefaults.defaults.dark, 'defaults-base', 'dark');
    applyLayer(dark, tokens.defaults && tokens.defaults.dark, 'defaults', 'dark', 'defaults.dark');
    applyLayer(dark, tokens.optional && tokens.optional.dark, 'optional', 'dark', 'optional.dark');
    applyLayer(dark, tokens.required.dark, 'required', 'dark', 'required.dark');
    applyLayer(dark, tokens.extensions && tokens.extensions.dark, 'extensions', 'dark', 'extensions.dark');
  }

  normalizeDirectColorTokens(light, meta, 'light');
  flattenAlphaHslMap(light, meta, 'light');
  if (hasDark) {
    normalizeDirectColorTokens(dark, meta, 'dark');
    flattenAlphaHslMap(dark, meta, 'dark');
  }

  return { light, dark, hasDark, meta };
}

const GOOGLE_FONTS_ALLOWLIST = new Set([
  'inter', 'geist', 'geist mono', 'roboto', 'roboto mono', 'roboto condensed', 'roboto slab',
  'plus jakarta sans', 'dm sans', 'dm mono', 'dm serif display',
  'ibm plex sans', 'ibm plex mono', 'ibm plex serif',
  'jetbrains mono', 'source sans 3', 'source code pro', 'source serif 4',
  'space grotesk', 'space mono', 'manrope', 'outfit', 'work sans', 'open sans',
  'lato', 'montserrat', 'poppins', 'noto sans', 'noto sans sc', 'noto serif', 'noto serif sc',
  'noto sans tc', 'noto sans jp', 'noto sans kr',
  'fira code', 'fira sans', 'lora', 'merriweather', 'playfair display',
  'public sans', 'figtree', 'instrument sans', 'instrument serif', 'bricolage grotesque', 'sora',
  'archivo', 'rubik', 'nunito', 'nunito sans', 'raleway', 'ubuntu', 'barlow', 'karla',
  'lxgw wenkai', 'zcool xiaowei', 'zcool qingke huangyou', 'ma shan zheng',
  'syne', 'lexend', 'urbanist', 'mulish', 'quicksand', 'red hat display', 'red hat text',
]);

const COMPILE_ICON_FONT_NAME_RE =
  /\b(?:iconfont|font\s*awesome|fontawesome|fa-(?:solid|regular|brands|light|thin|duotone)|material\s*(?:icons|symbols)|remixicon|bootstrap-icons|tabler-icons|element-icons|feather(?:-icons)?|icomoon|ionicons|codicon|octicons|dashicons|glyphicon|anticon|van-icon|el-icon|lucide-static)\b/i;

const COMPILE_ICON_FONT_URL_RE =
  /at\.alicdn\.com\/t\/(?:c\/)?font_|fontawesome|font-awesome|material(?:-|\+|_)?(?:icons|symbols)|remixicon|bootstrap-icons|tabler-icons|element-icons|icomoon|ionicons|codicon|feather-icons|lucide-static/i;

function normalizeNextFontFamily(raw) {
  let name = String(raw || '').replace(/^["']|["']$/g, '').trim();
  if (!name) return '';
  const m = name.match(/^__([A-Za-z][A-Za-z0-9_]*?)(?:_Fallback)?_[0-9a-f]{5,12}$/i);
  if (m) name = m[1].replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  return name;
}

function isGoogleFontFamily(familyName) {
  const norm = normalizeNextFontFamily(familyName).toLowerCase();
  if (!norm) return false;
  return GOOGLE_FONTS_ALLOWLIST.has(norm);
}

/**
 * 规范化本地字体匹配键：保留 Unicode 字母/汉字与数字，避免纯中文字体名生成空字符串错配所有本地字体。
 */
function normalizeFontMatchKey(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

/**
 * 从本地静态字体文件名推断 font-weight 与 font-style，避免多静态文件全部硬编码 100 900 normal 互相覆盖。
 */
function inferFontWeightAndStyleFromFilename(filename, isSingleFile = false) {
  const base = path.basename(String(filename || ''), path.extname(String(filename || ''))).toLowerCase();
  const fontStyle = /(?:^|[-_\s.])(?:italic|ital|oblique|obl)(?:$|[-_\s.0-9])/i.test(base) || /italic$/i.test(base)
    ? 'italic'
    : 'normal';

  if (/(?:^|[-_\s.])(?:variable|vf|wght)(?:$|[-_\s.])/i.test(base)) {
    return { fontWeight: '100 900', fontStyle };
  }
  const numMatch = base.match(/(?:^|[-_\s.])([1-9]00)(?:$|[-_\s.a-z])/);
  if (numMatch) {
    return { fontWeight: numMatch[1], fontStyle };
  }
  const WEIGHT_RULES = [
    [/(?:^|[-_\s.])(?:extralight|extra[-_]?light|ultralight|ultra[-_]?light)(?:$|[-_\s.0-9]|italic|ital|oblique)/, '200'],
    [/(?:^|[-_\s.])(?:semibold|semi[-_]?bold|demibold|demi[-_]?bold)(?:$|[-_\s.0-9]|italic|ital|oblique)/, '600'],
    [/(?:^|[-_\s.])(?:extrabold|extra[-_]?bold|ultrabold|ultra[-_]?bold)(?:$|[-_\s.0-9]|italic|ital|oblique)/, '800'],
    [/(?:^|[-_\s.])(?:thin|hairline)(?:$|[-_\s.0-9]|italic|ital|oblique)/, '100'],
    [/(?:^|[-_\s.])light(?:$|[-_\s.0-9]|italic|ital|oblique)/, '300'],
    [/(?:^|[-_\s.])(?:regular|normal|book|roman)(?:$|[-_\s.0-9]|italic|ital|oblique)/, '400'],
    [/(?:^|[-_\s.])medium(?:$|[-_\s.0-9]|italic|ital|oblique)/, '500'],
    [/(?:^|[-_\s.])bold(?:$|[-_\s.0-9]|italic|ital|oblique)/, '700'],
    [/(?:^|[-_\s.])(?:black|heavy)(?:$|[-_\s.0-9]|italic|ital|oblique)/, '900'],
  ];
  for (const [re, w] of WEIGHT_RULES) {
    if (re.test(base)) {
      return { fontWeight: w, fontStyle };
    }
  }
  return { fontWeight: isSingleFile ? '100 900' : '400', fontStyle };
}

/**
 * 若产品存在 .storybook/preview.ts 且尚未引入 generated/fonts.css，自动同步补齐引入。
 */
function syncStorybookPreviewFontsImport(packDir) {
  const previewPath = path.join(packDir, '.storybook', 'preview.ts');
  if (!fs.existsSync(previewPath)) return false;
  const raw = fs.readFileSync(previewPath, 'utf8');
  if (/generated\/fonts\.css/.test(raw)) return false;
  const semanticRe = /(import\s+["']\.\.\/generated\/semantic\.css["'];?\r?\n)/;
  let updated;
  if (semanticRe.test(raw)) {
    updated = raw.replace(semanticRe, '$1import "../generated/fonts.css";\n');
  } else {
    updated = `import "../generated/fonts.css";\n${raw}`;
  }
  fs.writeFileSync(previewPath, updated, 'utf8');
  return true;
}

function renderFontsCss(manifest, fontFaces, packDir) {
  if (!fontFaces || !Array.isArray(fontFaces.families) || fontFaces.families.length === 0) {
    const hasRemoteSheets =
      (Array.isArray(fontFaces && fontFaces.fontStylesheetUrls) && fontFaces.fontStylesheetUrls.length > 0) ||
      (Array.isArray(fontFaces && fontFaces.iconStylesheetUrls) && fontFaces.iconStylesheetUrls.length > 0);
    if (!hasRemoteSheets) return null;
  }
  const sourceFontsDir = path.join(packDir, 'source', 'fonts');
  let localFontFiles = [];
  if (fs.existsSync(sourceFontsDir)) {
    localFontFiles = fs
      .readdirSync(sourceFontsDir)
      .filter((f) => /\.(woff2|woff|ttf|otf)$/i.test(f));
  }

  const lines = [];
  const imports = [];
  const seenImports = new Set();
  const pushImport = (url) => {
    const clean = String(url || '').trim();
    if (!clean || !/^https?:\/\//i.test(clean) || seenImports.has(clean)) return;
    seenImports.add(clean);
    imports.push(`@import url("${clean}");`);
  };

  lines.push('/* ============================================================');
  lines.push(`   [AUTO-GENERATED] ${manifest.name} (${manifest.id}) Font Strategy (Policy A)`);
  lines.push(`   唯一源头: products/${manifest.id}/source/fonts/fonts.json`);
  lines.push('   开源字体与图标字体保留远程加载；商业字体优先使用 source/fonts/*.woff2 本地授权文件，');
  lines.push('   无本地授权文件时自动生成带度量校准 (size-adjust/ascent-override) 的开源回退栈。');
  lines.push('   ============================================================ */');
  lines.push('');

  // 0. 透传源站已探测到的公开远程字体样式表与图标字体样式表
  for (const sheetUrl of (fontFaces.fontStylesheetUrls || [])) {
    pushImport(sheetUrl);
  }
  for (const iconSheetUrl of (fontFaces.iconStylesheetUrls || [])) {
    pushImport(iconSheetUrl);
  }

  const bodyLines = [];
  for (const fam of (fontFaces.families || [])) {
    const family = String(fam.family || '').trim();
    if (!family || fam.licenseTier === 'system') continue;
    const normalizedFamily = String(fam.normalizedFamily || normalizeNextFontFamily(family) || family).trim();
    const hasIconFontUrl = (fam.faces || []).some((fc) =>
      (fc.srcUrls || []).some((u) => COMPILE_ICON_FONT_URL_RE.test(String((u && u.url) || '')))
    );
    const isIconFont =
      fam.licenseTier === 'icon-font' ||
      COMPILE_ICON_FONT_NAME_RE.test(family) ||
      COMPILE_ICON_FONT_NAME_RE.test(normalizedFamily) ||
      hasIconFontUrl;

    // 0.5 图标字体防反向破坏保护：严禁覆写为 src: local("Inter")！保留远程 @font-face 或由 iconStylesheetUrls 加载
    if (isIconFont) {
      const remoteIconFaces = (fam.faces || []).filter((fc) =>
        (fc.srcUrls || []).some((u) => /^https?:\/\//i.test(String(u.url || '')))
      );
      if (remoteIconFaces.length > 0) {
        bodyLines.push(`/* Icon font preserved (never override with text fallback): ${family} */`);
        for (const fc of remoteIconFaces) {
          const srcParts = (fc.srcUrls || [])
            .filter((u) => /^https?:\/\//i.test(String(u.url || '')))
            .map((u) => (u.format ? `url("${u.url}") format("${u.format}")` : `url("${u.url}")`));
          if (srcParts.length === 0) continue;
          bodyLines.push('@font-face {');
          bodyLines.push(`  font-family: "${family}";`);
          bodyLines.push(`  font-weight: ${fc.weight || 'normal'};`);
          bodyLines.push(`  font-style: ${fc.style || 'normal'};`);
          bodyLines.push(`  src: ${srcParts.join(', ')};`);
          if (fc.unicodeRange) bodyLines.push(`  unicode-range: ${fc.unicodeRange};`);
          bodyLines.push('  font-display: block;');
          bodyLines.push('}');
          bodyLines.push('');
        }
      } else {
        bodyLines.push(`/* Icon font "${family}" relies on remote icon stylesheet; text fallback intentionally skipped */`);
        bodyLines.push('');
      }
      continue;
    }

    const matchKey = normalizeFontMatchKey(family);
    const normMatchKey = normalizeFontMatchKey(normalizedFamily);
    const isMono = /mono|code|courier/i.test(normalizedFamily);

    // 1. 优先检查本地 source/fonts/*.woff2 授权文件（修复纯中文字体名 slug === "" 错配 Bug）
    const matchedLocal = (matchKey || normMatchKey)
      ? localFontFiles.filter((f) => {
          const fileKey = normalizeFontMatchKey(path.basename(f, path.extname(f)));
          if (!fileKey) return false;
          return (matchKey && fileKey.includes(matchKey)) || (normMatchKey && fileKey.includes(normMatchKey));
        })
      : [];
    if (matchedLocal.length > 0) {
      const isSingle = matchedLocal.length === 1;
      for (const file of matchedLocal) {
        const ext = path.extname(file).slice(1).toLowerCase();
        const fmt = ext === 'woff2' ? 'woff2' : ext === 'woff' ? 'woff' : ext === 'otf' ? 'opentype' : 'truetype';
        const { fontWeight, fontStyle } = inferFontWeightAndStyleFromFilename(file, isSingle);
        bodyLines.push(`/* Local licensed font: ${family} (${file}) */`);
        bodyLines.push('@font-face {');
        bodyLines.push(`  font-family: "${family}";`);
        bodyLines.push(`  src: url("../source/fonts/${file}") format("${fmt}");`);
        bodyLines.push(`  font-weight: ${fontWeight};`);
        bodyLines.push(`  font-style: ${fontStyle};`);
        bodyLines.push('  font-display: swap;');
        bodyLines.push('}');
        bodyLines.push('');
      }
      continue;
    }

    // 2. 开源字体：若采集到公开 CDN @font-face 则完整输出（取消 slice(0, 6) 截断），否则仅对确认在 Google Fonts 目录的字体生成 CSS2 @import
    if (fam.licenseTier === 'open-source') {
      const publicFaces = (fam.faces || []).filter((fc) =>
        (fc.srcUrls || []).some((u) => /^https?:\/\//i.test(String(u.url || '')))
      );
      if (publicFaces.length > 0) {
        for (const fc of publicFaces) {
          const srcParts = (fc.srcUrls || [])
            .filter((u) => /^https?:\/\//i.test(String(u.url || '')))
            .map((u) => (u.format ? `url("${u.url}") format("${u.format}")` : `url("${u.url}")`));
          if (srcParts.length === 0) continue;
          bodyLines.push('@font-face {');
          bodyLines.push(`  font-family: "${normalizedFamily}";`);
          bodyLines.push(`  font-weight: ${fc.weight || '400'};`);
          bodyLines.push(`  font-style: ${fc.style || 'normal'};`);
          bodyLines.push(`  src: ${srcParts.join(', ')};`);
          if (fc.unicodeRange) bodyLines.push(`  unicode-range: ${fc.unicodeRange};`);
          bodyLines.push('  font-display: swap;');
          bodyLines.push('}');
          bodyLines.push('');
        }
      } else if (isGoogleFontFamily(normalizedFamily)) {
        const encoded = encodeURIComponent(normalizedFamily).replace(/%20/g, '+');
        const alreadyCovered = Array.from(seenImports).some((u) =>
          u.toLowerCase().includes(`family=${encoded.toLowerCase()}`)
        );
        if (!alreadyCovered) {
          pushImport(`https://fonts.googleapis.com/css2?family=${encoded}:wght@400;500;600;700&display=swap`);
        }
      } else {
        bodyLines.push(`/* Open-source non-Google font "${family}" has no captured remote @font-face; skipped invalid Google Fonts CSS2 import */`);
        bodyLines.push('');
      }
      continue;
    }

    // 3. 商业/自定义字体且无本地授权文件：生成带度量校准的开源/系统回退声明（策略 A）
    bodyLines.push(`/* Metric-adjusted open fallback for commercial font: ${family} */`);
    bodyLines.push('@font-face {');
    bodyLines.push(`  font-family: "${family}";`);
    if (isMono) {
      bodyLines.push('  src: local("JetBrains Mono"), local("SFMono-Regular"), local("Menlo"), local("Consolas");');
      bodyLines.push('  size-adjust: 98%;');
      bodyLines.push('  ascent-override: 94%;');
      bodyLines.push('  descent-override: 24%;');
    } else {
      bodyLines.push('  src: local("Inter"), local("Helvetica Neue"), local("Arial");');
      bodyLines.push('  size-adjust: 100%;');
      bodyLines.push('  ascent-override: 92%;');
      bodyLines.push('  descent-override: 22%;');
    }
    bodyLines.push('  line-gap-override: 0%;');
    bodyLines.push('  font-weight: 100 900;');
    bodyLines.push('  font-style: normal;');
    bodyLines.push('  font-display: swap;');
    bodyLines.push('}');
    bodyLines.push('');
  }

  if (imports.length === 0 && bodyLines.length === 0) {
    return null;
  }
  return [...lines, ...imports, ...(imports.length > 0 ? [''] : []), ...bodyLines].join('\n');
}

function renderSemanticCss(manifest, merged) {
  const lines = [];
  lines.push('/* ============================================================');
  lines.push(`   [AUTO-GENERATED] ${manifest.name} (${manifest.id}) Semantic Tokens`);
  lines.push(`   唯一源头: products/${manifest.id}/tokens.json + core/defaults/tokens-defaults.json`);
  lines.push(`   编译命令: node scripts/compile-pack.js --product ${manifest.id}`);
  lines.push('   请勿手动编辑本产物，修改样式请改 tokens.json 后重新编译。');
  lines.push('   ============================================================ */');
  lines.push('');
  lines.push(':root {');
  lines.push('  color-scheme: light;');
  for (const [key, val] of Object.entries(merged.light)) {
    lines.push(`  ${key}: ${val};`);
  }
  lines.push('}');

  if (merged.hasDark) {
    lines.push('');
    lines.push('.dark {');
    lines.push('  color-scheme: dark;');
    for (const [key, val] of Object.entries(merged.dark)) {
      lines.push(`  ${key}: ${val};`);
    }
    lines.push('}');
  }

  lines.push('');
  return lines.join('\n');
}

/* ============================================================
   多技术栈适配器：Token 递归解析、色值转换与桥接产物编译
   ============================================================ */

let cachedPrimitivesMap = null;

function loadPrimitivesMap(primitivesPath = PRIMITIVES_PATH) {
  if (primitivesPath === PRIMITIVES_PATH && cachedPrimitivesMap) {
    return cachedPrimitivesMap;
  }
  const map = {};
  if (fs.existsSync(primitivesPath)) {
    const css = fs.readFileSync(primitivesPath, 'utf8');
    // 移除注释后匹配 --name: value;
    const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const re = /(--[a-zA-Z0-9_-]+)\s*:\s*([^;]+);/g;
    let m;
    while ((m = re.exec(stripped)) !== null) {
      map[m[1].trim()] = m[2].replace(/\s+/g, ' ').trim();
    }
  }
  if (primitivesPath === PRIMITIVES_PATH) {
    cachedPrimitivesMap = map;
  }
  return map;
}

/**
 * 递归展开任意字符串中的 var(--xxx) / var(--xxx, fallback) 引用链。
 * 采用括号深度扫描以正确处理含嵌套括号的 fallback（如 var(--a, hsl(221 83% 53%)) 或 var(--a, var(--b))）。
 */
function resolveTokenValue(raw, envMap, visited = new Set()) {
  if (raw === undefined || raw === null) return '';
  let val = String(raw).trim();
  if (!val.includes('var(')) return val;

  let safety = 0;
  while (val.includes('var(') && safety < 20) {
    safety++;
    let changed = false;
    let out = '';
    let idx = 0;

    while (idx < val.length) {
      const start = val.indexOf('var(', idx);
      if (start === -1) {
        out += val.slice(idx);
        break;
      }
      out += val.slice(idx, start);

      // 括号配对找到当前 var(...) 结束位置
      let depth = 0;
      let end = -1;
      for (let i = start + 3; i < val.length; i++) {
        if (val[i] === '(') depth++;
        else if (val[i] === ')') {
          depth--;
          if (depth === 0) {
            end = i;
            break;
          }
        }
      }
      if (end === -1) {
        out += val.slice(start);
        break;
      }

      const fullMatch = val.slice(start, end + 1);
      const inner = val.slice(start + 4, end).trim();

      // 在顶层（depth=0）切分 varName 与可选 fallback
      let commaPos = -1;
      let innerDepth = 0;
      for (let i = 0; i < inner.length; i++) {
        if (inner[i] === '(') innerDepth++;
        else if (inner[i] === ')') innerDepth--;
        else if (inner[i] === ',' && innerDepth === 0) {
          commaPos = i;
          break;
        }
      }

      const varName = (commaPos >= 0 ? inner.slice(0, commaPos) : inner).trim();
      const fallback = commaPos >= 0 ? inner.slice(commaPos + 1).trim() : undefined;

      if (!/^--[a-zA-Z0-9_-]+$/.test(varName)) {
        out += fullMatch;
      } else if (visited.has(varName)) {
        if (fallback !== undefined) {
          changed = true;
          out += resolveTokenValue(fallback, envMap, visited);
        } else {
          out += fullMatch;
        }
      } else if (Object.prototype.hasOwnProperty.call(envMap, varName)) {
        const nextVisited = new Set(visited);
        nextVisited.add(varName);
        changed = true;
        out += resolveTokenValue(envMap[varName], envMap, nextVisited);
      } else if (fallback !== undefined) {
        changed = true;
        out += resolveTokenValue(fallback, envMap, visited);
      } else {
        out += fullMatch;
      }

      idx = end + 1;
    }

    val = out;
    if (!changed) break;
  }
  return val;
}

function buildResolvedTokenMap(tokenMap, primitivesMap) {
  const envMap = { ...primitivesMap, ...tokenMap };
  const resolved = {};
  for (const [k, v] of Object.entries(tokenMap)) {
    resolved[k] = resolveTokenValue(v, envMap, new Set([k]));
  }
  return resolved;
}

function parseColorToRgb(raw) {
  if (!raw) return null;
  const s = String(raw).trim();

  // #RRGGBB 或 #RGB
  const hexMatch = s.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
  if (hexMatch) {
    let hex = hexMatch[1];
    if (hex.length === 3) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    }
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }

  // 裸 HSL 三元组 "221.2 83.2% 53.3%" 或 hsl(221.2 83.2% 53.3%) 或 hsl(221, 83%, 53%)
  const hslMatch = s.match(
    /^(?:hsl\(\s*)?(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)%\s*[,\s]\s*(\d+(?:\.\d+)?)%(?:\s*\/\s*[\d.%]+)?\s*\)?$/i
  );
  if (hslMatch) {
    return hslToRgb(parseFloat(hslMatch[1]), parseFloat(hslMatch[2]), parseFloat(hslMatch[3]));
  }

  // rgb(r, g, b) 或 rgb(r g b)
  const rgbMatch = s.match(
    /^rgba?\(\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)(?:\s*[,/]\s*[\d.%]+)?\s*\)$/i
  );
  if (rgbMatch) {
    return [parseFloat(rgbMatch[1]), parseFloat(rgbMatch[2]), parseFloat(rgbMatch[3])];
  }

  return null;
}

function rgbToHex(r, g, b) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  const toHex = (n) => clamp(n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hslTupleToHex(raw, fallback = '#000000') {
  const rgb = parseColorToRgb(raw);
  if (!rgb) return fallback;
  return rgbToHex(rgb[0], rgb[1], rgb[2]);
}

function isBareHslTriplet(raw) {
  return /^\d+(?:\.\d+)?\s+\d+(?:\.\d+)?%\s+\d+(?:\.\d+)?%(?:\s*\/\s*[\d.%]+)?$/.test(String(raw || '').trim());
}

function hslTupleToCss(raw) {
  const s = String(raw || '').trim();
  if (isBareHslTriplet(s)) {
    return `hsl(${s})`;
  }
  return s;
}

/**
 * 按权重混合两个 RGB 颜色：weightB=0 返回 rgbA，weightB=1 返回 rgbB。
 */
function mixRgb(rgbA, rgbB, weightB) {
  const w = Math.max(0, Math.min(1, weightB));
  return [
    rgbA[0] * (1 - w) + rgbB[0] * w,
    rgbA[1] * (1 - w) + rgbB[1] * w,
    rgbA[2] * (1 - w) + rgbB[2] * w,
  ];
}

function parsePxNumber(raw, fallback) {
  if (raw === undefined || raw === null) return fallback;
  const s = String(raw).trim();
  const pxMatch = s.match(/^(\d+(?:\.\d+)?)px$/i);
  if (pxMatch) return Math.round(parseFloat(pxMatch[1]));
  const remMatch = s.match(/^(\d+(?:\.\d+)?)rem$/i);
  if (remMatch) return Math.round(parseFloat(remMatch[1]) * 16);
  const numMatch = s.match(/^(\d+(?:\.\d+)?)$/);
  if (numMatch) return Math.round(parseFloat(numMatch[1]));
  return fallback;
}

function mixHex(hexA, hexB, weightB) {
  const rgbA = parseColorToRgb(hexA) || [0, 0, 0];
  const rgbB = parseColorToRgb(hexB) || [255, 255, 255];
  const mixed = mixRgb(rgbA, rgbB, weightB);
  return rgbToHex(mixed[0], mixed[1], mixed[2]);
}

function pickContrastText(bgHex) {
  const rgb = parseColorToRgb(bgHex);
  if (!rgb) return '#ffffff';
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.45 ? '#0f172a' : '#ffffff';
}

function parseDurationMs(raw, fallbackMs) {
  if (raw === undefined || raw === null) return fallbackMs;
  const s = String(raw).trim();
  const msMatch = s.match(/^(\d+(?:\.\d+)?)ms$/i);
  if (msMatch) return Math.round(parseFloat(msMatch[1]));
  const sMatch = s.match(/^(\d+(?:\.\d+)?)s$/i);
  if (sMatch) return Math.round(parseFloat(sMatch[1]) * 1000);
  return fallbackMs;
}

function rgbToHslValues(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }
  return [h, s * 100, l * 100];
}

/**
 * 暗色模式下防止将浅色徽章文字色（L > 78%）或极暗按钮底色（L < 35%）误当作状态主色。
 * 优先复用同组中等亮度边框色；否则保持色相与饱和度，将亮度调整至可读暗色区间（L = 56%）。
 */
function resolveStatusAccent(fgHex, borderHex, fallbackHex, isDark) {
  const base = fgHex || fallbackHex;
  if (!isDark) return base;
  const rgb = parseColorToRgb(base);
  if (!rgb) return fallbackHex;
  const [h, s, l] = rgbToHslValues(rgb[0], rgb[1], rgb[2]);
  if (l >= 35 && l <= 78) return base;
  if (borderHex) {
    const bRgb = parseColorToRgb(borderHex);
    if (bRgb) {
      const [, bS, bL] = rgbToHslValues(bRgb[0], bRgb[1], bRgb[2]);
      if (bL >= 34 && bL <= 72 && bS >= 25) return borderHex;
    }
  }
  const targetS = Math.max(s, 55);
  const targetL = l > 78 ? 58 : 56;
  return rgbToHex(...hslToRgb(h, Math.min(targetS, 88), targetL));
}

function buildColorScale(baseHex, isDark, bgRgb) {
  const baseRgb = parseColorToRgb(baseHex) || [37, 99, 235];
  const lightMixTarget = isDark ? bgRgb : [255, 255, 255];
  const darkMixTarget = isDark ? [255, 255, 255] : [0, 0, 0];
  return {
    base: rgbToHex(...baseRgb),
    light3: rgbToHex(...mixRgb(baseRgb, lightMixTarget, 0.3)),
    light5: rgbToHex(...mixRgb(baseRgb, lightMixTarget, 0.5)),
    light7: rgbToHex(...mixRgb(baseRgb, lightMixTarget, 0.7)),
    light8: rgbToHex(...mixRgb(baseRgb, lightMixTarget, 0.8)),
    light9: rgbToHex(...mixRgb(baseRgb, lightMixTarget, 0.9)),
    dark2: rgbToHex(...mixRgb(baseRgb, darkMixTarget, 0.2)),
  };
}

/**
 * 统一标准语义 IR（Canonical Design Token IR）：
 * 将产品 tokens.json + defaults + primitives 归约为 6 大完整语义维度，
 * 缺失项全部由主色/文字色/背景色通过统一色彩算法自动派生，
 * 供 AntD / AntD Vue / Element Plus / Vanilla CSS 及未来任意 UI 库 Emitter 共用。
 */
function buildCanonicalTokenIR(resolvedMap, isDark) {
  const map = resolvedMap || {};
  const bgBase = hslTupleToHex(map['--background'], isDark ? '#0f172a' : '#ffffff');
  const bgRgb = parseColorToRgb(bgBase) || (isDark ? [15, 23, 42] : [255, 255, 255]);
  const bgContainer = hslTupleToHex(map['--card'] || map['--background'], bgBase);
  const bgElevated = hslTupleToHex(map['--popover'] || map['--card'], bgContainer);
  const bgSubtle = hslTupleToHex(map['--surface-subtle'] || map['--muted'], isDark ? '#1e293b' : '#f8fafc');
  const bgPanel = hslTupleToHex(map['--surface-panel'] || map['--secondary'] || map['--muted'], bgSubtle);
  const bgLayout = hslTupleToHex(map['--surface-subtle'] || map['--sidebar-bg'] || map['--background'], bgSubtle);
  const sidebarBg = hslTupleToHex(map['--sidebar-bg'] || map['--surface-subtle'], bgLayout);

  const textPrimary = hslTupleToHex(map['--foreground'], isDark ? '#f8fafc' : '#0f172a');
  const textSecondary = hslTupleToHex(map['--muted-foreground'], isDark ? '#94a3b8' : '#64748b');
  const textTertiary = hslTupleToHex(map['--text-tertiary'], mixHex(textSecondary, bgBase, 0.35));
  const textQuaternary = hslTupleToHex(map['--text-quaternary'], mixHex(textSecondary, bgBase, 0.55));
  const textDisabled = hslTupleToHex(map['--text-disabled'], textQuaternary);
  const textInverse = hslTupleToHex(map['--primary-foreground'], '#ffffff');

  const primaryBase = hslTupleToHex(map['--primary'], '#2563eb');
  const primaryScale = buildColorScale(primaryBase, isDark, bgRgb);
  const rawPrimaryHover = map['--primary-hover'] ? hslTupleToHex(map['--primary-hover'], primaryBase) : null;
  const primaryHover =
    rawPrimaryHover && rawPrimaryHover.toLowerCase() !== primaryBase.toLowerCase()
      ? rawPrimaryHover
      : isDark
        ? primaryScale.light3
        : primaryScale.dark2;
  const primaryActive = primaryScale.dark2;
  const primarySoftBg = primaryScale.light9;
  const primarySoftHoverBg = primaryScale.light8;
  const primaryBorder = primaryScale.light7;

  const sidebarActiveBg = hslTupleToHex(map['--sidebar-active'], primarySoftBg);
  const bgHover = hslTupleToHex(
    map['--surface-hover'],
    mixHex(bgContainer, textPrimary, isDark ? 0.08 : 0.04)
  );
  const bgActive = hslTupleToHex(
    map['--surface-active'],
    mixHex(bgContainer, textPrimary, isDark ? 0.14 : 0.08)
  );
  const fillSecondary = mixHex(bgContainer, textPrimary, isDark ? 0.1 : 0.06);
  const fillTertiary = mixHex(bgContainer, textPrimary, isDark ? 0.06 : 0.04);
  const fillQuaternary = mixHex(bgContainer, textPrimary, isDark ? 0.04 : 0.02);

  const buildStatusTuple = (fgVar, bgVar, borderVar, fallbackHex) => {
    const rawFg = hslTupleToHex(map[fgVar], fallbackHex);
    const rawBorder = map[borderVar] ? hslTupleToHex(map[borderVar], null) : null;
    const fg = resolveStatusAccent(rawFg, rawBorder, fallbackHex, isDark);
    const scale = buildColorScale(fg, isDark, bgRgb);
    const bg = hslTupleToHex(map[bgVar], scale.light9);
    const border = rawBorder || scale.light7;
    return {
      fg,
      bg,
      border,
      hover: isDark ? scale.light3 : scale.dark2,
      active: scale.dark2,
      scale,
    };
  };

  const success = buildStatusTuple('--status-success-fg', '--status-success-bg', '--status-success-border', '#16a34a');
  const warning = buildStatusTuple('--status-warning-fg', '--status-warning-bg', '--status-warning-border', '#d97706');
  const errorFgRaw = map['--destructive'] || map['--status-danger-fg'];
  const errorRawHex = hslTupleToHex(errorFgRaw, '#dc2626');
  const errorBorderRaw = map['--status-danger-border'] ? hslTupleToHex(map['--status-danger-border'], null) : null;
  const errorFg = resolveStatusAccent(errorRawHex, errorBorderRaw, '#dc2626', isDark);
  const errorScale = buildColorScale(errorFg, isDark, bgRgb);
  const error = {
    fg: errorFg,
    bg: hslTupleToHex(map['--status-danger-bg'], errorScale.light9),
    border: errorBorderRaw || errorScale.light7,
    hover: hslTupleToHex(map['--destructive-hover'], isDark ? errorScale.light3 : errorScale.dark2),
    active: errorScale.dark2,
    scale: errorScale,
  };
  const infoFgRaw = map['--status-info-fg'] || map['--primary'];
  const infoRawHex = hslTupleToHex(infoFgRaw, primaryBase);
  const infoBorderRaw = map['--status-info-border'] ? hslTupleToHex(map['--status-info-border'], null) : null;
  const infoFg = resolveStatusAccent(infoRawHex, infoBorderRaw, primaryBase, isDark);
  const infoScale = buildColorScale(infoFg, isDark, bgRgb);
  const info = {
    fg: infoFg,
    bg: hslTupleToHex(map['--status-info-bg'], infoScale.light9),
    border: infoBorderRaw || infoScale.light7,
    hover: isDark ? infoScale.light3 : infoScale.dark2,
    active: infoScale.dark2,
    scale: infoScale,
  };
  const neutralFgRaw = map['--status-neutral-fg'] || map['--muted-foreground'];
  const neutralFg = hslTupleToHex(neutralFgRaw, textSecondary);
  const neutralScale = buildColorScale(neutralFg, isDark, bgRgb);
  const neutral = {
    fg: neutralFg,
    bg: hslTupleToHex(map['--status-neutral-bg'], neutralScale.light9),
    border: hslTupleToHex(map['--status-neutral-border'], neutralScale.light7),
    hover: isDark ? neutralScale.light3 : neutralScale.dark2,
    active: neutralScale.dark2,
    scale: neutralScale,
  };

  const borderBase = hslTupleToHex(map['--border'], isDark ? '#334155' : '#e2e8f0');
  const rawBorderHairline = map['--border-hairline'] ? hslTupleToHex(map['--border-hairline'], borderBase) : null;
  const borderSecondary =
    rawBorderHairline && rawBorderHairline.toLowerCase() !== borderBase.toLowerCase()
      ? rawBorderHairline
      : mixHex(borderBase, bgContainer, 0.35);
  const rawBorderHover = map['--control-hover-border'] ? hslTupleToHex(map['--control-hover-border'], borderBase) : null;
  const borderHover =
    rawBorderHover && rawBorderHover.toLowerCase() !== borderBase.toLowerCase()
      ? rawBorderHover
      : mixHex(borderBase, textPrimary, 0.2);
  const inputBorder = hslTupleToHex(map['--input'], borderBase);
  const focusRing = hslTupleToHex(map['--ring'], primaryBase);

  const radiusBase = parsePxNumber(map['--radius-control'] || map['--radius'], 6);
  const radiusChip = parsePxNumber(map['--radius-chip'], 4);
  const rawRadiusSm = map['--radius-sm']
    ? parsePxNumber(map['--radius-sm'], 4)
    : radiusChip <= 12
      ? radiusChip
      : Math.max(2, Math.min(4, radiusBase - 2));
  const radiusSm = Math.min(rawRadiusSm, Math.min(radiusBase, 8));
  const radiusLg = parsePxNumber(map['--radius-card'] || map['--radius'], 8);
  const radiusPanel = parsePxNumber(map['--radius-panel'], 12);

  const fastMs = parseDurationMs(map['--duration-fast'], 120);
  const rawNormalMs = parseDurationMs(map['--duration-normal'], 180);
  const normalMs = Math.max(fastMs, rawNormalMs);
  const rawSlowMs = parseDurationMs(map['--duration-slow'], 240);
  const slowMs = rawSlowMs < normalMs ? normalMs + 60 : rawSlowMs;

  const controlHeight = parsePxNumber(map['--control-height'], 36);
  const toolbarHeight = parsePxNumber(map['--toolbar-height'], 44);

  const fontSizeMicro = parsePxNumber(map['--text-micro'], 10);
  const fontSizeCaption = parsePxNumber(map['--text-caption'], 12);
  const fontSizeLabel = parsePxNumber(map['--text-label'], 13);
  const fontSizeBody = parsePxNumber(map['--text-body'], 14);
  const fontSizeTitle = parsePxNumber(map['--text-title'], 16);
  const fontSizeHeading = parsePxNumber(map['--text-heading'], 20);
  const fontSizeDisplay = parsePxNumber(map['--text-display'], 28);

  const defaultCharts = isDark
    ? ['#3b82f6', '#2dd4bf', '#fbbf24', '#c084fc', '#f472b6']
    : ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];
  const charts = [1, 2, 3, 4, 5].map((idx) =>
    hslTupleToHex(map[`--chart-${idx}`], defaultCharts[idx - 1])
  );

  return {
    isDark: Boolean(isDark),
    brand: {
      primary: primaryBase,
      primaryFg: textInverse,
      primaryHover,
      primaryActive,
      primarySoftBg,
      primarySoftHoverBg,
      primaryBorder,
      scale: primaryScale,
    },
    status: {
      success,
      warning,
      error,
      info,
      neutral,
    },
    surface: {
      bgBase,
      bgLayout,
      bgContainer,
      bgElevated,
      bgSubtle,
      bgPanel,
      bgHover,
      bgActive,
      sidebarBg,
      sidebarActiveBg,
      fillSecondary,
      fillTertiary,
      fillQuaternary,
    },
    text: {
      primary: textPrimary,
      secondary: textSecondary,
      tertiary: textTertiary,
      quaternary: textQuaternary,
      disabled: textDisabled,
      inverse: textInverse,
    },
    border: {
      base: borderBase,
      secondary: borderSecondary,
      hover: borderHover,
      input: inputBorder,
      focusRing,
    },
    metrics: {
      radius: {
        xs: 2,
        sm: radiusSm,
        chip: radiusChip,
        base: radiusBase,
        lg: radiusLg,
        panel: radiusPanel,
        full: 9999,
      },
      height: {
        sm: Math.max(24, controlHeight - 8),
        control: controlHeight,
        lg: controlHeight + 6,
        toolbar: toolbarHeight,
        sidebarItem: 38,
      },
      fontSize: {
        micro: fontSizeMicro,
        caption: fontSizeCaption,
        label: fontSizeLabel,
        body: fontSizeBody,
        title: fontSizeTitle,
        heading: fontSizeHeading,
        display: fontSizeDisplay,
      },
      fontFamily: map['--font-sans'] || 'system-ui, sans-serif',
      fontFamilyCode: map['--font-mono'] || '"SFMono-Regular", Menlo, Monaco, Consolas, ui-monospace, monospace',
      shadows: {
        low: map['--shadow-low'] || '0 1px 2px rgba(0, 0, 0, 0.05)',
        med: map['--shadow-med'] || '0 4px 12px rgba(0, 0, 0, 0.08)',
        high: map['--shadow-high'] || '0 12px 28px rgba(0, 0, 0, 0.14)',
      },
      motion: {
        fast: `${fastMs}ms`,
        normal: `${normalMs}ms`,
        slow: `${slowMs}ms`,
        ease: map['--ease-smooth'] || 'cubic-bezier(0.2, 0, 0, 1)',
      },
      charts,
    },
  };
}

function buildElementPlusColorScale(prefix, scale) {
  return [
    `  --el-color-${prefix}: ${scale.base};`,
    `  --el-color-${prefix}-light-3: ${scale.light3};`,
    `  --el-color-${prefix}-light-5: ${scale.light5};`,
    `  --el-color-${prefix}-light-7: ${scale.light7};`,
    `  --el-color-${prefix}-light-8: ${scale.light8};`,
    `  --el-color-${prefix}-light-9: ${scale.light9};`,
    `  --el-color-${prefix}-dark-2: ${scale.dark2};`,
  ];
}

function extractExtensionsResolved(extensionsRaw, resolvedMap) {
  const out = {};
  if (!extensionsRaw || typeof extensionsRaw !== 'object') return out;
  for (const [k, rawVal] of Object.entries(extensionsRaw)) {
    const resolved = (resolvedMap && resolvedMap[k] !== undefined) ? resolvedMap[k] : rawVal;
    const rgb = parseColorToRgb(resolved);
    out[k] = rgb ? rgbToHex(rgb[0], rgb[1], rgb[2]) : String(resolved);
  }
  return out;
}

function renderElementPlusBlock(resolvedMap, isDark, extensionsMap = {}) {
  const ir = buildCanonicalTokenIR(resolvedMap, isDark);
  const { brand, status, surface, text, border, metrics } = ir;

  const lines = [];
  lines.push(...buildElementPlusColorScale('primary', brand.scale));
  lines.push(...buildElementPlusColorScale('success', status.success.scale));
  lines.push(...buildElementPlusColorScale('warning', status.warning.scale));
  lines.push(...buildElementPlusColorScale('danger', status.error.scale));
  lines.push(...buildElementPlusColorScale('error', status.error.scale));
  lines.push(...buildElementPlusColorScale('info', status.neutral.scale));

  // 背景表面
  lines.push(`  --el-bg-color: ${surface.bgContainer};`);
  lines.push(`  --el-bg-color-page: ${surface.bgLayout};`);
  lines.push(`  --el-bg-color-overlay: ${surface.bgElevated};`);

  // 文字阶梯
  lines.push(`  --el-text-color-primary: ${text.primary};`);
  lines.push(`  --el-text-color-regular: ${text.primary};`);
  lines.push(`  --el-text-color-secondary: ${text.secondary};`);
  lines.push(`  --el-text-color-placeholder: ${text.tertiary};`);
  lines.push(`  --el-text-color-disabled: ${text.disabled};`);

  // 边框阶梯
  lines.push(`  --el-border-color: ${border.base};`);
  lines.push(`  --el-border-color-light: ${border.secondary};`);
  lines.push(`  --el-border-color-lighter: ${border.secondary};`);
  lines.push(`  --el-border-color-extra-light: ${surface.fillTertiary};`);
  lines.push(`  --el-border-color-hover: ${border.hover};`);

  // 填充阶梯
  lines.push(`  --el-fill-color: ${surface.fillSecondary};`);
  lines.push(`  --el-fill-color-light: ${surface.bgSubtle};`);
  lines.push(`  --el-fill-color-lighter: ${surface.fillTertiary};`);
  lines.push(`  --el-fill-color-extra-light: ${surface.fillQuaternary};`);
  lines.push(`  --el-fill-color-blank: ${surface.bgContainer};`);

  // 高频组件语义变量（Menu / Table / Card / Tabs / Shadow）
  lines.push(`  --el-menu-bg-color: ${surface.sidebarBg};`);
  lines.push(`  --el-menu-text-color: ${text.primary};`);
  lines.push(`  --el-menu-hover-bg-color: ${surface.bgHover};`);
  lines.push(`  --el-menu-active-color: ${brand.primary};`);
  lines.push(`  --el-menu-border-color: ${border.secondary};`);
  lines.push(`  --el-menu-item-height: ${metrics.height.sidebarItem}px;`);

  lines.push(`  --el-table-bg-color: ${surface.bgContainer};`);
  lines.push(`  --el-table-tr-bg-color: ${surface.bgContainer};`);
  lines.push(`  --el-table-header-bg-color: ${surface.bgSubtle};`);
  lines.push(`  --el-table-header-text-color: ${text.secondary};`);
  lines.push(`  --el-table-row-hover-bg-color: ${surface.bgHover};`);
  lines.push(`  --el-table-border-color: ${border.secondary};`);

  lines.push(`  --el-card-bg-color: ${surface.bgContainer};`);
  lines.push(`  --el-card-border-color: ${border.secondary};`);
  lines.push(`  --el-card-border-radius: ${metrics.radius.lg}px;`);

  lines.push(`  --el-box-shadow-light: ${metrics.shadows.low};`);
  lines.push(`  --el-box-shadow: ${metrics.shadows.med};`);
  lines.push(`  --el-box-shadow-lighter: ${metrics.shadows.low};`);

  // 图表色板（供轻量 SVG 图表直接复用）
  metrics.charts.forEach((hex, idx) => {
    lines.push(`  --mdss-chart-${idx + 1}: ${hex};`);
  });

  // 产品扩展色透传（保持产品特色语义变量在 Element Plus 中可直接消费）
  for (const [k, v] of Object.entries(extensionsMap || {})) {
    const extKey = k.startsWith('--') ? k.slice(2) : k;
    lines.push(`  --mdss-ext-${extKey}: ${v};`);
  }

  if (!isDark) {
    lines.push(`  --el-border-radius-base: ${metrics.radius.base}px;`);
    lines.push(`  --el-border-radius-small: ${metrics.radius.sm}px;`);
    lines.push(`  --el-border-radius-round: ${metrics.radius.panel}px;`);
    lines.push(`  --el-component-size: ${metrics.height.control}px;`);
    lines.push(`  --el-font-size-base: ${metrics.fontSize.body}px;`);
    lines.push(`  --el-font-size-small: ${metrics.fontSize.caption}px;`);
    lines.push(`  --el-font-size-medium: ${metrics.fontSize.title}px;`);
    lines.push(`  --el-font-family: ${metrics.fontFamily};`);
  }
  return lines;
}

function generateElementPlusCss(resolvedLight, resolvedDark, hasDark, manifest, extensions = {}) {
  const lines = [
    '/* ============================================================',
    `   [AUTO-GENERATED] ${manifest.name} (${manifest.id}) Element Plus Theme Bridge`,
    `   唯一源头: products/${manifest.id}/tokens.json + core/defaults/tokens-defaults.json`,
    `   编译命令: node scripts/compile-pack.js --product ${manifest.id} --stack vue-element-plus`,
    '   用法: 在 element-plus/dist/index.css 之后引入本文件即可自动覆盖主题色、组件变量与明暗派生色阶。',
    '   ============================================================ */',
    '',
    ':root {',
    ...renderElementPlusBlock(resolvedLight, false, extensions.light || {}),
    '}',
  ];

  if (hasDark) {
    lines.push('');
    lines.push('html.dark {');
    lines.push(...renderElementPlusBlock(resolvedDark, true, extensions.dark || {}));
    lines.push('}');
  }

  lines.push('');
  return lines.join('\n');
}

function buildAntdModeTheme(resolvedMap, isDark) {
  const ir = buildCanonicalTokenIR(resolvedMap, isDark);
  const { brand, status, surface, text, border, metrics } = ir;
  const spotlightBg = isDark ? surface.bgElevated : text.primary;
  const spotlightText = pickContrastText(spotlightBg);

  return {
    token: {
      // 品牌与交互态
      colorPrimary: brand.primary,
      colorPrimaryHover: brand.primaryHover,
      colorPrimaryActive: brand.primaryActive,
      colorPrimaryBg: brand.primarySoftBg,
      colorPrimaryBgHover: brand.primarySoftHoverBg,
      colorPrimaryBorder: brand.primaryBorder,
      colorLink: brand.primary,
      colorLinkHover: brand.primaryHover,
      colorLinkActive: brand.primaryActive,

      // 四态语义色
      colorSuccess: status.success.fg,
      colorSuccessBg: status.success.bg,
      colorSuccessBorder: status.success.border,
      colorWarning: status.warning.fg,
      colorWarningBg: status.warning.bg,
      colorWarningBorder: status.warning.border,
      colorError: status.error.fg,
      colorErrorBg: status.error.bg,
      colorErrorBorder: status.error.border,
      colorInfo: status.info.fg,
      colorInfoBg: status.info.bg,
      colorInfoBorder: status.info.border,

      // 表面与填充阶梯
      colorBgBase: surface.bgBase,
      colorBgContainer: surface.bgContainer,
      colorBgElevated: surface.bgElevated,
      colorBgLayout: surface.bgLayout,
      colorBgSpotlight: spotlightBg,
      colorBgTextHover: surface.bgHover,
      colorBgTextActive: surface.bgActive,
      colorFill: surface.fillSecondary,
      colorFillSecondary: surface.fillSecondary,
      colorFillTertiary: surface.fillTertiary,
      colorFillQuaternary: surface.fillQuaternary,

      // 文字阶梯
      colorTextBase: text.primary,
      colorText: text.primary,
      colorTextSecondary: text.secondary,
      colorTextTertiary: text.tertiary,
      colorTextQuaternary: text.quaternary,
      colorTextDisabled: text.disabled,
      colorTextLightSolid: text.inverse,

      // 边框与分割线
      colorBorder: border.base,
      colorBorderSecondary: border.secondary,
      colorSplit: border.secondary,

      // 圆角与尺寸度量
      borderRadiusXS: metrics.radius.xs,
      borderRadiusSM: metrics.radius.sm,
      borderRadius: metrics.radius.base,
      borderRadiusLG: metrics.radius.lg,
      controlHeightSM: metrics.height.sm,
      controlHeight: metrics.height.control,
      controlHeightLG: metrics.height.lg,

      // 字体与排版
      fontSizeSM: metrics.fontSize.caption,
      fontSize: metrics.fontSize.body,
      fontSizeLG: metrics.fontSize.title,
      fontSizeXL: metrics.fontSize.heading,
      fontSizeHeading1: metrics.fontSize.display,
      fontSizeHeading2: Math.max(metrics.fontSize.heading + 4, 24),
      fontSizeHeading3: metrics.fontSize.heading,
      fontSizeHeading4: metrics.fontSize.title,
      fontSizeHeading5: metrics.fontSize.body,
      fontFamily: metrics.fontFamily,
      fontFamilyCode: metrics.fontFamilyCode,

      // 阴影与动效
      boxShadow: metrics.shadows.low,
      boxShadowSecondary: metrics.shadows.med,
      motionDurationFast: metrics.motion.fast,
      motionDurationMid: metrics.motion.normal,
      motionDurationSlow: metrics.motion.slow,
      motionEaseInOut: metrics.motion.ease,
    },
    components: {
      Layout: {
        bodyBg: surface.bgLayout,
        headerBg: surface.bgContainer,
        headerHeight: metrics.height.toolbar + 16,
        siderBg: surface.sidebarBg,
        triggerBg: surface.bgPanel,
        triggerColor: text.primary,
      },
      Menu: {
        itemBg: surface.sidebarBg,
        subMenuItemBg: surface.sidebarBg,
        itemSelectedBg: surface.sidebarActiveBg,
        itemSelectedColor: brand.primary,
        itemHoverBg: surface.bgHover,
        itemHoverColor: text.primary,
        itemActiveBg: surface.bgActive,
        itemColor: text.secondary,
        itemHeight: metrics.height.sidebarItem,
        itemBorderRadius: metrics.radius.base,
        activeBarBorderWidth: 0,
        horizontalItemSelectedColor: brand.primary,
        groupTitleColor: text.tertiary,
      },
      Button: {
        controlHeight: metrics.height.control,
        controlHeightSM: metrics.height.sm,
        controlHeightLG: metrics.height.lg,
        borderRadius: metrics.radius.base,
        borderRadiusSM: metrics.radius.sm,
        borderRadiusLG: metrics.radius.lg,
        primaryColor: brand.primaryFg,
        defaultBg: surface.bgContainer,
        defaultColor: text.primary,
        defaultBorderColor: border.base,
      },
      Input: {
        controlHeight: metrics.height.control,
        controlHeightSM: metrics.height.sm,
        controlHeightLG: metrics.height.lg,
        borderRadius: metrics.radius.base,
        activeBorderColor: border.focusRing,
        hoverBorderColor: border.hover,
        colorBgContainer: surface.bgContainer,
      },
      Select: {
        controlHeight: metrics.height.control,
        controlHeightSM: metrics.height.sm,
        controlHeightLG: metrics.height.lg,
        borderRadius: metrics.radius.base,
        optionSelectedBg: brand.primarySoftBg,
        optionSelectedColor: brand.primary,
        optionActiveBg: surface.bgHover,
      },
      Table: {
        headerBg: surface.bgSubtle,
        headerColor: text.secondary,
        headerSplitColor: border.secondary,
        borderColor: border.secondary,
        rowHoverBg: surface.bgHover,
        rowSelectedBg: brand.primarySoftBg,
        rowSelectedHoverBg: brand.primarySoftHoverBg,
        cellPaddingBlock: 12,
        cellPaddingInline: 16,
        footerBg: surface.bgSubtle,
      },
      Tabs: {
        itemColor: text.secondary,
        itemSelectedColor: brand.primary,
        itemHoverColor: text.primary,
        inkBarColor: brand.primary,
        cardBg: surface.bgSubtle,
      },
      Card: {
        borderRadiusLG: metrics.radius.lg,
        headerBg: surface.bgContainer,
        colorBorderSecondary: border.secondary,
        paddingLG: 20,
      },
      Tag: {
        defaultBg: surface.bgSubtle,
        defaultColor: text.secondary,
        borderRadiusSM: metrics.radius.chip,
      },
      Modal: {
        contentBg: surface.bgElevated,
        headerBg: surface.bgElevated,
        footerBg: surface.bgElevated,
        titleColor: text.primary,
        borderRadiusLG: metrics.radius.panel,
      },
      Drawer: {
        colorBgElevated: surface.bgElevated,
      },
      Dropdown: {
        controlItemBgHover: surface.bgHover,
        controlItemBgActive: brand.primarySoftBg,
        borderRadiusLG: metrics.radius.lg,
      },
      Pagination: {
        itemActiveBg: surface.bgContainer,
        itemBg: surface.bgContainer,
        borderRadius: metrics.radius.base,
      },
      Alert: {
        borderRadiusLG: metrics.radius.lg,
        colorInfoBg: status.info.bg,
        colorSuccessBg: status.success.bg,
        colorWarningBg: status.warning.bg,
        colorErrorBg: status.error.bg,
      },
      Tooltip: {
        colorBgSpotlight: spotlightBg,
        colorTextLightSolid: spotlightText,
        borderRadius: metrics.radius.base,
      },
      Segmented: {
        trackBg: surface.bgSubtle,
        itemSelectedBg: surface.bgContainer,
        itemSelectedColor: text.primary,
        itemHoverBg: surface.bgHover,
        itemColor: text.secondary,
      },
    },
    charts: metrics.charts,
  };
}

function generateAntdThemeJson(resolvedLight, resolvedDark, hasDark, manifest, extensions = {}) {
  const lightTheme = buildAntdModeTheme(resolvedLight, false);
  const payload = {
    schemaVersion: '2.0.0',
    productId: manifest.id,
    productName: manifest.name,
    usage: 'React 通过 <ConfigProvider theme={antdTheme.light}> 注入，Vue 通过 <a-config-provider :theme="antdTheme.light"> 注入；暗色模式组合 theme.darkAlgorithm 与 antdTheme.dark；图表取色直接读取 antdTheme.charts 或 antdTheme.light.charts；产品扩展色读取 antdTheme.extensions。',
    charts: lightTheme.charts,
    light: lightTheme,
  };
  if (hasDark) {
    payload.dark = buildAntdModeTheme(resolvedDark, true);
  }
  const extLight = extensions.light || {};
  const extDark = extensions.dark || {};
  if (Object.keys(extLight).length > 0 || Object.keys(extDark).length > 0) {
    payload.extensions = {
      light: extLight,
      ...(hasDark ? { dark: extDark } : {}),
    };
  }
  return JSON.stringify(payload, null, 2) + '\n';
}

function appendVanillaDerivedVars(lines, resolvedMap, isDark) {
  const ir = buildCanonicalTokenIR(resolvedMap, isDark);
  const derived = {
    '--text-tertiary': ir.text.tertiary,
    '--text-quaternary': ir.text.quaternary,
    '--text-disabled': ir.text.disabled,
    '--surface-hover': ir.surface.bgHover,
    '--surface-active': ir.surface.bgActive,
    '--fill-secondary': ir.surface.fillSecondary,
    '--fill-tertiary': ir.surface.fillTertiary,
    '--fill-quaternary': ir.surface.fillQuaternary,
    '--border-hover': ir.border.hover,
    '--primary-active': ir.brand.primaryActive,
    '--primary-soft-bg': ir.brand.primarySoftBg,
    '--primary-soft-hover-bg': ir.brand.primarySoftHoverBg,
    '--primary-border': ir.brand.primaryBorder,
  };
  ir.metrics.charts.forEach((hex, idx) => {
    derived[`--chart-${idx + 1}`] = hex;
  });
  for (const [k, v] of Object.entries(derived)) {
    if (!Object.prototype.hasOwnProperty.call(resolvedMap, k)) {
      lines.push(`  ${k}: ${v};`);
    }
  }
}

function generateVanillaTokensCss(resolvedLight, resolvedDark, hasDark, manifest) {
  const lines = [
    '/* ============================================================',
    `   [AUTO-GENERATED] ${manifest.name} (${manifest.id}) Vanilla Semantic Tokens`,
    `   唯一源头: products/${manifest.id}/tokens.json + core/defaults/tokens-defaults.json`,
    `   编译命令: node scripts/compile-pack.js --product ${manifest.id} --stack html`,
    '   已递归展开全部基元引用与 HSL 色值，并自动派生文字/表面/填充阶梯与图表色，零外部依赖。',
    '   ============================================================ */',
    '',
    ':root {',
    '  color-scheme: light;',
  ];

  for (const [k, v] of Object.entries(resolvedLight)) {
    lines.push(`  ${k}: ${hslTupleToCss(v)};`);
  }
  appendVanillaDerivedVars(lines, resolvedLight, false);
  lines.push('}');

  if (hasDark) {
    lines.push('');
    lines.push('.dark, [data-theme="dark"] {');
    lines.push('  color-scheme: dark;');
    for (const [k, v] of Object.entries(resolvedDark)) {
      lines.push(`  ${k}: ${hslTupleToCss(v)};`);
    }
    appendVanillaDerivedVars(lines, resolvedDark, true);
    lines.push('}');
  }

  lines.push('');
  lines.push('*, *::before, *::after { box-sizing: border-box; }');
  lines.push('html, body {');
  lines.push('  margin: 0;');
  lines.push('  padding: 0;');
  lines.push('  background-color: var(--background);');
  lines.push('  color: var(--foreground);');
  lines.push('  font-family: var(--font-sans);');
  lines.push('  font-size: var(--text-body, 14px);');
  lines.push('  line-height: 1.5;');
  lines.push('  -webkit-font-smoothing: antialiased;');
  lines.push('}');
  lines.push(':focus-visible {');
  lines.push('  outline: var(--focus-ring-width, 2px) solid var(--focus-border-color, var(--ring));');
  lines.push('  outline-offset: var(--focus-ring-offset, 2px);');
  lines.push('}');
  lines.push('');
  return lines.join('\n');
}

function extractTsArrayLiteral(source, constName) {
  const re = new RegExp(`export\\s+const\\s+${constName}(?:\\s*:[^=]+)?\\s*=\\s*\\[`);
  const match = re.exec(source);
  if (!match) return null;
  const startIdx = match.index + match[0].length - 1;
  let depth = 0;
  let inStr = null;
  let escaped = false;
  for (let i = startIdx; i < source.length; i++) {
    const ch = source[i];
    if (inStr) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === inStr) {
        inStr = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      inStr = ch;
    } else if (ch === '[') {
      depth++;
    } else if (ch === ']') {
      depth--;
      if (depth === 0) {
        const rawArr = source.slice(startIdx, i + 1);
        try {
          return JSON.parse(rawArr);
        } catch (_) {
          // 尝试宽松处理单引号/尾逗号
          try {
            const relaxed = rawArr
              .replace(/,\s*([}\]])/g, '$1')
              .replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":')
              .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, '"$1"');
            return JSON.parse(relaxed);
          } catch (__) {
            return null;
          }
        }
      }
    }
  }
  return null;
}

function generateShellConfigJson(packDir, manifest) {
  const appShellPath = path.join(packDir, 'blocks', 'app-shell.tsx');
  let navItems = [];
  let navGroups = [];
  let shellSource = null;

  if (fs.existsSync(appShellPath)) {
    const src = fs.readFileSync(appShellPath, 'utf8');
    const parsedItems = extractTsArrayLiteral(src, 'DEFAULT_NAV_ITEMS');
    const parsedGroups = extractTsArrayLiteral(src, 'DEFAULT_NAV_GROUPS');
    if (Array.isArray(parsedItems)) navItems = parsedItems;
    if (Array.isArray(parsedGroups)) navGroups = parsedGroups;
    shellSource = `products/${manifest.id}/blocks/app-shell.tsx`;
  }

  const manifestLayout = (manifest && manifest.layout && typeof manifest.layout === 'object') ? manifest.layout : {};
  const layout = {
    archetype: manifestLayout.archetype || 'top-and-side',
    density: manifestLayout.density || 'comfortable',
    sidebarWidth: manifestLayout.sidebarWidth || '224px',
    headerHeight: manifestLayout.headerHeight || '60px',
    shellSurface: manifestLayout.shellSurface || 'flush',
    hasFooter: Boolean(manifestLayout.hasFooter),
    ...manifestLayout,
  };

  const payload = {
    schemaVersion: '1.0.0',
    productId: manifest.id,
    productName: manifest.name,
    englishName: manifest.englishName || manifest.name,
    defaultLocale: manifest.defaultLocale || 'zh-CN',
    shellSource,
    layout,
    navItems,
    navGroups,
  };
  return JSON.stringify(payload, null, 2) + '\n';
}

function computeAdapterArtifacts(packDir, manifest, merged, tokens = null) {
  const primitivesMap = loadPrimitivesMap();
  const resolvedLight = buildResolvedTokenMap(merged.light, primitivesMap);
  // 暗色模式继承亮色的排版/圆角/阴影/动效基线，仅覆盖暗色声明的颜色与表面变量
  const resolvedDark = merged.hasDark
    ? buildResolvedTokenMap({ ...merged.light, ...merged.dark }, primitivesMap)
    : {};
  const extensions = {
    light: extractExtensionsResolved(tokens && tokens.extensions && tokens.extensions.light, resolvedLight),
    dark: merged.hasDark
      ? extractExtensionsResolved(tokens && tokens.extensions && tokens.extensions.dark, resolvedDark)
      : {},
  };
  return {
    'element-plus.css': generateElementPlusCss(resolvedLight, resolvedDark, merged.hasDark, manifest, extensions),
    'antd-theme.json': generateAntdThemeJson(resolvedLight, resolvedDark, merged.hasDark, manifest, extensions),
    'vanilla-tokens.css': generateVanillaTokensCss(resolvedLight, resolvedDark, merged.hasDark, manifest),
    'shell-config.json': generateShellConfigJson(packDir, manifest),
  };
}

function syncOutputAdapters(productId, adapterArtifacts, options = {}) {
  const outputBaseDir = options.outputDir || path.join(REPO_ROOT, 'output');
  const productOutDir = path.join(outputBaseDir, productId);
  const synced = [];
  const stale = [];
  if (!fs.existsSync(productOutDir)) return { synced, stale };
  const pageDirs = fs.readdirSync(productOutDir, { withFileTypes: true }).filter((d) => d.isDirectory());
  for (const dir of pageDirs) {
    for (const [fname, content] of Object.entries(adapterArtifacts || {})) {
      const targetPath = path.join(productOutDir, dir.name, fname);
      if (!fs.existsSync(targetPath)) continue;
      const existing = fs.readFileSync(targetPath, 'utf8');
      if (existing === content) continue;
      if (options.write) {
        fs.writeFileSync(targetPath, content, 'utf8');
        synced.push(targetPath);
      } else {
        stale.push(targetPath);
      }
    }
  }
  return { synced, stale };
}

function resolveRequestedAdapterFiles(stackOpt) {
  if (!stackOpt) return [];
  if (String(stackOpt).trim().toLowerCase() === 'all') {
    return ['element-plus.css', 'antd-theme.json', 'vanilla-tokens.css', 'shell-config.json'];
  }
  const stackMeta = resolveStack(stackOpt);
  return Array.isArray(stackMeta.bridgeFiles) ? stackMeta.bridgeFiles : [];
}

function compileProductPack(productId, options = {}) {
  const productsDir = options.productsDir || PRODUCTS_DIR;
  const defaultsPath = options.defaultsPath || DEFAULTS_PATH;
  const checkOnly = Boolean(options.checkOnly);
  const stackOpt = options.stack || null;

  const packDir = path.join(productsDir, productId);
  const manifestPath = path.join(packDir, 'manifest.json');
  const tokensPath = path.join(packDir, 'tokens.json');

  if (!fs.existsSync(manifestPath)) {
    throw new Error(`找不到产品档案身份证: ${manifestPath}`);
  }
  if (!fs.existsSync(tokensPath)) {
    throw new Error(`找不到产品样式源头: ${tokensPath}`);
  }

  const manifest = readJson(manifestPath);
  const tokens = readJson(tokensPath);
  const baseDefaults = readJson(defaultsPath);

  const errors = [
    ...validateManifest(manifest, productId),
    ...validateTokens(tokens, productId)
  ];

  if (errors.length > 0) {
    const err = new Error(`产品档案 "${productId}" 校验失败:\n- ${errors.join('\n- ')}`);
    err.validationErrors = errors;
    throw err;
  }

  const merged = mergeFourLayers(tokens, baseDefaults, manifest);
  const semanticCss = renderSemanticCss(manifest, merged);

  const allTokenNames = Array.from(
    new Set([...Object.keys(merged.light), ...Object.keys(merged.dark)])
  ).sort();

  const sourceSummary = { measured: 0, inferred: 0, default: 0 };
  for (const info of Object.values(merged.meta)) {
    if (info.source && sourceSummary[info.source] !== undefined) {
      sourceSummary[info.source]++;
    }
  }

  // 读取可选的前端仓库直连补料三件套，生成轻量级编译索引摘要（不改变无补料产品的输出字节）
  const repoProfilePath = path.join(packDir, 'source', 'repo-profile.json');
  const repoComponentsPath = path.join(packDir, 'source', 'repo-components.json');
  const repoRoutesPath = path.join(packDir, 'source', 'repo-routes.json');
  let repoEnrichment = null;
  if (fs.existsSync(repoProfilePath) || fs.existsSync(repoComponentsPath) || fs.existsSync(repoRoutesPath)) {
    const rProfile = fs.existsSync(repoProfilePath) ? readJson(repoProfilePath) : null;
    const rComps = fs.existsSync(repoComponentsPath) ? readJson(repoComponentsPath) : null;
    const rRoutes = fs.existsSync(repoRoutesPath) ? readJson(repoRoutesPath) : null;
    const compsList = (rComps && Array.isArray(rComps.components)) ? rComps.components : [];
    const routesList = (rRoutes && Array.isArray(rRoutes.routes)) ? rRoutes.routes : [];
    repoEnrichment = {
      canonicalUrl: (rProfile && rProfile.canonicalUrl) || (rComps && rComps.canonicalUrl) || null,
      ref: (rProfile && rProfile.ref) || null,
      subpath: (rProfile && rProfile.subpath) || null,
      commitSha: (rProfile && rProfile.commitSha) || null,
      mdssStack: (rProfile && rProfile.mdssStack) || manifest.defaultStack || null,
      compositeStackLabel: (rProfile && rProfile.compositeStackLabel) || null,
      storybook: (rProfile && rProfile.storybook) || (rComps && rComps.storybook) || { detected: false, storyCount: 0, coveredComponents: [] },
      totalComponents: compsList.length,
      topComponents: compsList.slice(0, 12).map((c) => ({
        name: c.name,
        file: c.file,
        hasStory: Boolean(c.hasStory),
        propsCount: Array.isArray(c.props) ? c.props.length : 0,
      })),
      totalRoutes: routesList.length,
      topRoutes: routesList.slice(0, 12).map((r) => r.path),
      darkTokensCount: rProfile && rProfile.darkTokens ? Object.keys(rProfile.darkTokens).length : 0,
      driftWarningsCount: rProfile && Array.isArray(rProfile.driftWarnings) ? rProfile.driftWarnings.length : 0,
      docsHintFiles: (rProfile && rProfile.docsHints && Array.isArray(rProfile.docsHints.files)) ? rProfile.docsHints.files : [],
      docsHighlights: (rProfile && rProfile.docsHints && Array.isArray(rProfile.docsHints.highlights)) ? rProfile.docsHints.highlights.slice(0, 4) : [],
    };
  }

  const storybookCatalogPath = path.join(packDir, 'source', 'storybook-catalog.json');
  let storybookEnrichment = null;
  if (fs.existsSync(storybookCatalogPath)) {
    const sbCat = readJson(storybookCatalogPath);
    if (sbCat && typeof sbCat === 'object') {
      const comps = Array.isArray(sbCat.components) ? sbCat.components : [];
      storybookEnrichment = {
        storybookUrl: sbCat.storybookUrl || manifest.externalStorybookUrl || null,
        catalogHash: sbCat.catalogHash || null,
        totalComponents: sbCat.totalComponents || comps.length,
        totalStories: sbCat.totalStories || 0,
        categoryCounts: sbCat.categoryCounts || {},
        enrichedCount: comps.filter((c) => c.sourceEnriched).length,
        probedCount: Array.isArray(sbCat.probedStyles) ? sbCat.probedStyles.length : 0,
      };
    }
  }

  const tokensIndex = {
    schemaVersion: '1.0.0',
    productId: manifest.id,
    productName: manifest.name,
    hasDarkTheme: merged.hasDark,
    tokenCount: allTokenNames.length,
    sourceSummary,
    tokens: merged.meta,
    ...(repoEnrichment ? { repoEnrichment } : {}),
    ...(storybookEnrichment ? { storybookEnrichment } : {}),
  };

  const trustSummary = { human: 0, official: 0, measured: 0, inferred: 0 };
  for (const info of Object.values(merged.meta)) {
    if (trustSummary[info.trustLevel] !== undefined) {
      trustSummary[info.trustLevel]++;
    }
  }

  const checkManifest = {
    schemaVersion: '1.0.0',
    productId: manifest.id,
    productName: manifest.name,
    status: manifest.status,
    rulesFile: `products/${manifest.id}/${(manifest.files && manifest.files.rules) || 'rules.md'}`,
    domainFile: `products/${manifest.id}/${(manifest.files && manifest.files.domain) || 'domain.md'}`,
    allowedSemanticTokens: allTokenNames,
    trustSummary
  };

  const generatedDir = path.join(packDir, 'generated');
  const outCssPath = path.join(generatedDir, 'semantic.css');
  const outIndexPath = path.join(generatedDir, 'tokens-index.json');
  const outCheckPath = path.join(generatedDir, 'check-manifest.json');
  const outFontsCssPath = path.join(generatedDir, 'fonts.css');
  const outIndexContent = JSON.stringify(tokensIndex, null, 2) + '\n';
  const outCheckContent = JSON.stringify(checkManifest, null, 2) + '\n';

  // 若存在 source/fonts/fonts.json，则按策略 A 额外编译独立的 generated/fonts.css
  const sourceFontsJsonPath = path.join(packDir, 'source', 'fonts', 'fonts.json');
  let fontsCssContent = null;
  if (fs.existsSync(sourceFontsJsonPath)) {
    const fontFaces = readJson(sourceFontsJsonPath);
    fontsCssContent = renderFontsCss(manifest, fontFaces, packDir);
  }

  // 多技术栈适配器桥接产物（按需编译 + manifest.defaultStack 自动连带编译 + 已有即验漂移）
  const adaptersDir = path.join(generatedDir, 'adapters');
  const effectiveStackOpt =
    stackOpt ||
    (!checkOnly && manifest.defaultStack && manifest.defaultStack !== 'react-tailwind'
      ? manifest.defaultStack
      : null);
  const requestedAdapterFiles = resolveRequestedAdapterFiles(effectiveStackOpt);
  const existingAdapterFiles = fs.existsSync(adaptersDir)
    ? fs.readdirSync(adaptersDir).filter((f) =>
        ['element-plus.css', 'antd-theme.json', 'vanilla-tokens.css', 'shell-config.json'].includes(f)
      )
    : [];
  const syncOutputs = Boolean(options.syncOutputs);
  const adapterFilesToProcess = Array.from(
    new Set([...requestedAdapterFiles, ...(checkOnly || syncOutputs ? existingAdapterFiles : [])])
  );
  const adapterArtifacts =
    adapterFilesToProcess.length > 0 || syncOutputs
      ? computeAdapterArtifacts(packDir, manifest, merged, tokens)
      : {};
  const adapterOutputs = {};

  if (checkOnly) {
    // 若磁盘上已存在编译产物，则顺带检测源头与产物是否漂移
    if (fs.existsSync(outCssPath)) {
      const existingCss = fs.readFileSync(outCssPath, 'utf8');
      if (existingCss !== semanticCss) {
        throw new Error(
          `产物漂移: products/${manifest.id}/generated/semantic.css 与 tokens.json 不一致，请运行 node scripts/compile-pack.js --product ${manifest.id} 重新编译`
        );
      }
    }
    if (fs.existsSync(outIndexPath)) {
      const existingIndex = fs.readFileSync(outIndexPath, 'utf8');
      if (existingIndex !== outIndexContent) {
        throw new Error(
          `产物漂移: products/${manifest.id}/generated/tokens-index.json 已过期，请运行 node scripts/compile-pack.js --product ${manifest.id} 重新编译`
        );
      }
    }
    if (fs.existsSync(outCheckPath)) {
      const existingCheck = fs.readFileSync(outCheckPath, 'utf8');
      if (existingCheck !== outCheckContent) {
        throw new Error(
          `产物漂移: products/${manifest.id}/generated/check-manifest.json 已过期，请运行 node scripts/compile-pack.js --product ${manifest.id} 重新编译`
        );
      }
    }
    if (fontsCssContent && fs.existsSync(outFontsCssPath)) {
      const existingFontsCss = fs.readFileSync(outFontsCssPath, 'utf8');
      if (existingFontsCss !== fontsCssContent) {
        throw new Error(
          `产物漂移: products/${manifest.id}/generated/fonts.css 与 source/fonts/fonts.json 不一致，请运行 node scripts/compile-pack.js --product ${manifest.id} 重新编译`
        );
      }
    }
    for (const fname of adapterFilesToProcess) {
      const fpath = path.join(adaptersDir, fname);
      if (fs.existsSync(fpath)) {
        const existing = fs.readFileSync(fpath, 'utf8');
        if (existing !== adapterArtifacts[fname]) {
          throw new Error(
            `产物漂移: products/${manifest.id}/generated/adapters/${fname} 与 tokens.json 不一致，请运行 node scripts/compile-pack.js --product ${manifest.id} --stack ${stackOpt || 'all'} 重新编译`
          );
        }
        adapterOutputs[fname] = fpath;
      } else if (requestedAdapterFiles.includes(fname)) {
        throw new Error(
          `缺少适配器产物: products/${manifest.id}/generated/adapters/${fname}，请运行 node scripts/compile-pack.js --product ${manifest.id} --stack ${stackOpt} 生成`
        );
      }
    }
  } else {
    fs.mkdirSync(generatedDir, { recursive: true });
    fs.writeFileSync(outCssPath, semanticCss, 'utf8');
    fs.writeFileSync(outIndexPath, outIndexContent, 'utf8');
    fs.writeFileSync(outCheckPath, outCheckContent, 'utf8');
    if (fontsCssContent) {
      fs.writeFileSync(outFontsCssPath, fontsCssContent, 'utf8');
      syncStorybookPreviewFontsImport(packDir);
    }
    if (requestedAdapterFiles.length > 0) {
      fs.mkdirSync(adaptersDir, { recursive: true });
      for (const fname of requestedAdapterFiles) {
        const fpath = path.join(adaptersDir, fname);
        fs.writeFileSync(fpath, adapterArtifacts[fname], 'utf8');
        adapterOutputs[fname] = fpath;
      }
    }
  }

  const outputSync =
    Object.keys(adapterArtifacts).length > 0
      ? syncOutputAdapters(manifest.id, adapterArtifacts, {
          outputDir: options.outputDir,
          write: !checkOnly && syncOutputs,
        })
      : { synced: [], stale: [] };

  return {
    productId: manifest.id,
    productName: manifest.name,
    tokenCount: allTokenNames.length,
    hasDarkTheme: merged.hasDark,
    checkOnly,
    stack: stackOpt,
    outputs: {
      semanticCss: outCssPath,
      tokensIndex: outIndexPath,
      checkManifest: outCheckPath,
      ...(fontsCssContent ? { fontsCss: outFontsCssPath } : {}),
      ...(Object.keys(adapterOutputs).length > 0 ? { adapters: adapterOutputs } : {}),
    },
    outputSync,
    tokensIndex,
    checkManifest
  };
}

function parseArgs(argv) {
  const args = argv.slice(2);
  const opts = {
    product: null,
    all: false,
    checkOnly: false,
    stack: null,
    syncOutputs: false,
    help: false
  };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--all') {
      opts.all = true;
    } else if (arg === '--check') {
      opts.checkOnly = true;
    } else if (arg === '--sync-outputs') {
      opts.syncOutputs = true;
    } else if (arg === '--stack' || arg === '-s') {
      const next = args[i + 1];
      if (!next || next.startsWith('-')) {
        throw new Error(`参数 ${arg} 缺少技术栈 ID（例如: --stack vue-element-plus 或 --stack all）`);
      }
      opts.stack = args[++i];
    } else if (arg.startsWith('--stack=')) {
      const val = arg.split('=')[1];
      if (!val) {
        throw new Error('参数 --stack 缺少技术栈 ID（例如: --stack vue-element-plus 或 --stack all）');
      }
      opts.stack = val;
    } else if (arg === '--product' || arg === '-p') {
      const next = args[i + 1];
      if (!next || next.startsWith('-')) {
        throw new Error(`参数 ${arg} 缺少产品 ID（例如: --product moark）`);
      }
      opts.product = args[++i];
    } else if (arg.startsWith('--product=')) {
      const val = arg.split('=')[1];
      if (!val) {
        throw new Error('参数 --product 缺少产品 ID（例如: --product moark）');
      }
      opts.product = val;
    } else {
      throw new Error(`未知参数: ${arg}`);
    }
  }
  return opts;
}

function printHelp() {
  console.log(`
🛠️  MDSS Product Pack Compiler — 产品档案唯一源头编译器

用法:
  node scripts/compile-pack.js --product <产品ID> [--stack <栈ID|all>] [--check]
  node scripts/compile-pack.js --all [--stack <栈ID|all>] [--check]

选项:
  -p, --product <id>   编译指定产品档案包（如 moark）
  -s, --stack <id|all> 按需编译多技术栈桥接产物（如 vue-element-plus / react-antd / html / all）
  --all                编译 products/ 下全部产品档案包
  --check              仅校验格式、四层合并与已生成产物防漂移，不写入磁盘
  --sync-outputs       同步刷新 output/<产品ID>/*/ 目录下已存在的同名主题桥接副本
  -h, --help           显示帮助信息
`);
}

if (require.main === module) {
  try {
    const opts = parseArgs(process.argv);
    if (opts.help || (!opts.product && !opts.all)) {
      printHelp();
      process.exit(0);
    }

    const targets = opts.all ? listProducts() : [opts.product];
    if (targets.length === 0) {
      console.error('❌ products/ 目录下未发现任何产品档案包。');
      process.exit(1);
    }

    for (const pid of targets) {
      const res = compileProductPack(pid, {
        checkOnly: opts.checkOnly,
        stack: opts.stack,
        syncOutputs: opts.syncOutputs,
      });
      const modeTag = res.checkOnly ? '[CHECK ONLY]' : '[COMPILED]';
      console.log(
        `✅ ${modeTag} ${res.productName} (${res.productId}) — 共 ${res.tokenCount} 个语义 Token` +
          (res.hasDarkTheme ? '（含浅/深双主题）' : '（浅色主题）')
      );
      if (!res.checkOnly) {
        console.log(`   ├─ ${path.relative(REPO_ROOT, res.outputs.semanticCss)}`);
        console.log(`   ├─ ${path.relative(REPO_ROOT, res.outputs.tokensIndex)}`);
        console.log(`   └─ ${path.relative(REPO_ROOT, res.outputs.checkManifest)}`);
        if (res.outputs.adapters) {
          for (const fpath of Object.values(res.outputs.adapters)) {
            console.log(`   └─ [adapter] ${path.relative(REPO_ROOT, fpath)}`);
          }
        }
        if (res.outputSync && res.outputSync.synced.length > 0) {
          for (const fpath of res.outputSync.synced) {
            console.log(`   └─ [synced]  ${path.relative(REPO_ROOT, fpath)}`);
          }
        }
      }
      if (res.outputSync && res.outputSync.stale.length > 0) {
        console.log(
          `   ℹ️  检测到 ${res.outputSync.stale.length} 份下游页面主题桥接副本已过期，可运行: node scripts/compile-pack.js --product ${res.productId} --stack all --sync-outputs`
        );
      }
    }
  } catch (err) {
    console.error(`❌ 编译失败: ${err.message}`);
    process.exit(1);
  }
}

module.exports = {
  listProducts,
  validateManifest,
  validateTokens,
  normalizeDirectColorTokens,
  mergeFourLayers,
  GOOGLE_FONTS_ALLOWLIST,
  normalizeNextFontFamily,
  isGoogleFontFamily,
  normalizeFontMatchKey,
  inferFontWeightAndStyleFromFilename,
  syncStorybookPreviewFontsImport,
  renderFontsCss,
  loadPrimitivesMap,
  resolveTokenValue,
  buildResolvedTokenMap,
  hslTupleToHex,
  hslTupleToCss,
  parseColorToRgb,
  rgbToHslTriplet,
  mixRgb,
  buildCanonicalTokenIR,
  generateElementPlusCss,
  generateAntdThemeJson,
  generateVanillaTokensCss,
  generateShellConfigJson,
  syncOutputAdapters,
  resolveStatusAccent,
  compileProductPack
};
