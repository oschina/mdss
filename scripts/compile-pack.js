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
      if (!meta[k]) {
        meta[k] = { layer: layerName, trustLevel: resolvedTrust };
      } else if (!isBaseLayer) {
        meta[k].layer = layerName;
        meta[k].trustLevel = resolvedTrust;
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

  flattenAlphaHslMap(light, meta, 'light');
  if (hasDark) {
    flattenAlphaHslMap(dark, meta, 'dark');
  }

  return { light, dark, hasDark, meta };
}

function renderFontsCss(manifest, fontFaces, packDir) {
  if (!fontFaces || !Array.isArray(fontFaces.families) || fontFaces.families.length === 0) {
    return null;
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
  lines.push('/* ============================================================');
  lines.push(`   [AUTO-GENERATED] ${manifest.name} (${manifest.id}) Font Strategy (Policy A)`);
  lines.push(`   唯一源头: products/${manifest.id}/source/fonts/fonts.json`);
  lines.push('   开源字体自动加载；商业字体优先使用 source/fonts/*.woff2 本地授权文件，');
  lines.push('   无本地授权文件时自动生成带度量校准 (size-adjust/ascent-override) 的开源回退栈。');
  lines.push('   ============================================================ */');
  lines.push('');

  const bodyLines = [];
  for (const fam of fontFaces.families) {
    const family = String(fam.family || '').trim();
    if (!family || fam.licenseTier === 'system') continue;
    const slug = family.toLowerCase().replace(/[^a-z0-9]+/g, '');
    const isMono = /mono|code|courier/i.test(family);

    // 1. 优先检查本地 source/fonts/*.woff2 授权文件
    const matchedLocal = localFontFiles.filter((f) =>
      f.toLowerCase().replace(/[^a-z0-9]+/g, '').includes(slug)
    );
    if (matchedLocal.length > 0) {
      for (const file of matchedLocal) {
        const ext = path.extname(file).slice(1).toLowerCase();
        const fmt = ext === 'woff2' ? 'woff2' : ext === 'woff' ? 'woff' : ext === 'otf' ? 'opentype' : 'truetype';
        bodyLines.push(`/* Local licensed font: ${family} (${file}) */`);
        bodyLines.push('@font-face {');
        bodyLines.push(`  font-family: "${family}";`);
        bodyLines.push(`  src: url("../source/fonts/${file}") format("${fmt}");`);
        bodyLines.push('  font-weight: 100 900;');
        bodyLines.push('  font-style: normal;');
        bodyLines.push('  font-display: swap;');
        bodyLines.push('}');
        bodyLines.push('');
      }
      continue;
    }

    // 2. 开源字体：若采集到公开 CDN @font-face 则直接输出，否则走 Google Fonts CSS2
    if (fam.licenseTier === 'open-source') {
      const publicFaces = (fam.faces || []).filter((fc) =>
        (fc.srcUrls || []).some((u) => /^https?:\/\//i.test(String(u.url || '')))
      );
      if (publicFaces.length > 0) {
        for (const fc of publicFaces.slice(0, 6)) {
          const srcParts = (fc.srcUrls || [])
            .filter((u) => /^https?:\/\//i.test(String(u.url || '')))
            .map((u) => (u.format ? `url("${u.url}") format("${u.format}")` : `url("${u.url}")`));
          if (srcParts.length === 0) continue;
          bodyLines.push('@font-face {');
          bodyLines.push(`  font-family: "${family}";`);
          bodyLines.push(`  font-weight: ${fc.weight || '400'};`);
          bodyLines.push(`  font-style: ${fc.style || 'normal'};`);
          bodyLines.push(`  src: ${srcParts.join(', ')};`);
          if (fc.unicodeRange) bodyLines.push(`  unicode-range: ${fc.unicodeRange};`);
          bodyLines.push('  font-display: swap;');
          bodyLines.push('}');
          bodyLines.push('');
        }
      } else {
        const encoded = encodeURIComponent(family).replace(/%20/g, '+');
        imports.push(`@import url("https://fonts.googleapis.com/css2?family=${encoded}:wght@400;500;600;700&display=swap");`);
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

function buildElementPlusColorScale(prefix, baseHex, isDark, bgRgb) {
  const baseRgb = parseColorToRgb(baseHex) || [37, 99, 235];
  const lightMixTarget = isDark ? bgRgb : [255, 255, 255];
  const darkMixTarget = isDark ? [255, 255, 255] : [0, 0, 0];
  const levels = [3, 5, 7, 8, 9];
  const lines = [`  --el-color-${prefix}: ${rgbToHex(...baseRgb)};`];
  for (const lv of levels) {
    const mixed = mixRgb(baseRgb, lightMixTarget, lv / 10);
    lines.push(`  --el-color-${prefix}-light-${lv}: ${rgbToHex(...mixed)};`);
  }
  const dark2 = mixRgb(baseRgb, darkMixTarget, 0.2);
  lines.push(`  --el-color-${prefix}-dark-2: ${rgbToHex(...dark2)};`);
  return lines;
}

function renderElementPlusBlock(resolvedMap, isDark) {
  const bgHex = hslTupleToHex(resolvedMap['--background'], isDark ? '#0f172a' : '#ffffff');
  const cardHex = hslTupleToHex(resolvedMap['--card'] || resolvedMap['--background'], bgHex);
  const popoverHex = hslTupleToHex(resolvedMap['--popover'] || resolvedMap['--card'], cardHex);
  const surfaceHex = hslTupleToHex(resolvedMap['--surface-subtle'] || resolvedMap['--muted'], isDark ? '#1e293b' : '#f8fafc');
  const fgHex = hslTupleToHex(resolvedMap['--foreground'], isDark ? '#f8fafc' : '#0f172a');
  const mutedFgHex = hslTupleToHex(resolvedMap['--muted-foreground'], isDark ? '#94a3b8' : '#64748b');
  const borderHex = hslTupleToHex(resolvedMap['--border'], isDark ? '#334155' : '#e2e8f0');
  const bgRgb = parseColorToRgb(bgHex) || (isDark ? [15, 23, 42] : [255, 255, 255]);

  const primaryHex = hslTupleToHex(resolvedMap['--primary'], '#2563eb');
  const successHex = hslTupleToHex(resolvedMap['--status-success-fg'], '#16a34a');
  const warningHex = hslTupleToHex(resolvedMap['--status-warning-fg'], '#d97706');
  const dangerHex = hslTupleToHex(resolvedMap['--destructive'] || resolvedMap['--status-danger-fg'], '#dc2626');
  const infoHex = hslTupleToHex(resolvedMap['--status-neutral-fg'] || resolvedMap['--muted-foreground'], '#64748b');

  const lines = [];
  lines.push(...buildElementPlusColorScale('primary', primaryHex, isDark, bgRgb));
  lines.push(...buildElementPlusColorScale('success', successHex, isDark, bgRgb));
  lines.push(...buildElementPlusColorScale('warning', warningHex, isDark, bgRgb));
  lines.push(...buildElementPlusColorScale('danger', dangerHex, isDark, bgRgb));
  lines.push(...buildElementPlusColorScale('error', dangerHex, isDark, bgRgb));
  lines.push(...buildElementPlusColorScale('info', infoHex, isDark, bgRgb));
  lines.push(`  --el-bg-color: ${cardHex};`);
  lines.push(`  --el-bg-color-page: ${surfaceHex};`);
  lines.push(`  --el-bg-color-overlay: ${popoverHex};`);
  lines.push(`  --el-text-color-primary: ${fgHex};`);
  lines.push(`  --el-text-color-regular: ${fgHex};`);
  lines.push(`  --el-text-color-secondary: ${mutedFgHex};`);
  lines.push(`  --el-text-color-placeholder: ${mutedFgHex};`);
  lines.push(`  --el-border-color: ${borderHex};`);
  lines.push(`  --el-border-color-light: ${borderHex};`);
  lines.push(`  --el-border-color-lighter: ${borderHex};`);
  lines.push(`  --el-fill-color-blank: ${cardHex};`);
  lines.push(`  --el-fill-color-light: ${surfaceHex};`);
  if (!isDark) {
    const radiusBase = `${parsePxNumber(resolvedMap['--radius-control'] || resolvedMap['--radius'], 6)}px`;
    const radiusSmall = `${parsePxNumber(resolvedMap['--radius-chip'], 4)}px`;
    lines.push(`  --el-border-radius-base: ${radiusBase};`);
    lines.push(`  --el-border-radius-small: ${radiusSmall};`);
    if (resolvedMap['--font-sans']) {
      lines.push(`  --el-font-family: ${resolvedMap['--font-sans']};`);
    }
  }
  return lines;
}

function generateElementPlusCss(resolvedLight, resolvedDark, hasDark, manifest) {
  const lines = [
    '/* ============================================================',
    `   [AUTO-GENERATED] ${manifest.name} (${manifest.id}) Element Plus Theme Bridge`,
    `   唯一源头: products/${manifest.id}/tokens.json + core/defaults/tokens-defaults.json`,
    `   编译命令: node scripts/compile-pack.js --product ${manifest.id} --stack vue-element-plus`,
    '   用法: 在 element-plus/dist/index.css 之后引入本文件即可自动覆盖主题色与明暗派生色阶。',
    '   ============================================================ */',
    '',
    ':root {',
    ...renderElementPlusBlock(resolvedLight, false),
    '}',
  ];

  if (hasDark) {
    lines.push('');
    lines.push('html.dark {');
    lines.push(...renderElementPlusBlock(resolvedDark, true));
    lines.push('}');
  }

  lines.push('');
  return lines.join('\n');
}

function buildAntdModeTheme(resolvedMap, isDark) {
  const bgHex = hslTupleToHex(resolvedMap['--background'], isDark ? '#0f172a' : '#ffffff');
  const cardHex = hslTupleToHex(resolvedMap['--card'] || resolvedMap['--background'], bgHex);
  const popoverHex = hslTupleToHex(resolvedMap['--popover'] || resolvedMap['--card'], cardHex);
  const layoutBgHex = hslTupleToHex(resolvedMap['--surface-subtle'] || resolvedMap['--sidebar-bg'] || resolvedMap['--background'], bgHex);
  const fgHex = hslTupleToHex(resolvedMap['--foreground'], isDark ? '#f8fafc' : '#0f172a');
  const mutedFgHex = hslTupleToHex(resolvedMap['--muted-foreground'], isDark ? '#94a3b8' : '#64748b');
  const borderHex = hslTupleToHex(resolvedMap['--border'], isDark ? '#334155' : '#e2e8f0');

  const primaryHex = hslTupleToHex(resolvedMap['--primary'], '#2563eb');
  const successHex = hslTupleToHex(resolvedMap['--status-success-fg'], '#16a34a');
  const warningHex = hslTupleToHex(resolvedMap['--status-warning-fg'], '#d97706');
  const errorHex = hslTupleToHex(resolvedMap['--destructive'] || resolvedMap['--status-danger-fg'], '#dc2626');
  const infoHex = hslTupleToHex(resolvedMap['--status-info-fg'] || resolvedMap['--primary'], primaryHex);

  const radiusBase = parsePxNumber(resolvedMap['--radius-control'] || resolvedMap['--radius'], 6);
  const radiusLg = parsePxNumber(resolvedMap['--radius-card'] || resolvedMap['--radius'], 8);
  const radiusSm = parsePxNumber(resolvedMap['--radius-chip'], 4);
  const controlHeight = parsePxNumber(resolvedMap['--control-height'], 36);
  const fontSize = parsePxNumber(resolvedMap['--text-body'], 14);
  const fontFamily = resolvedMap['--font-sans'] || 'system-ui, sans-serif';

  return {
    token: {
      colorPrimary: primaryHex,
      colorSuccess: successHex,
      colorWarning: warningHex,
      colorError: errorHex,
      colorInfo: infoHex,
      colorBgBase: bgHex,
      colorBgContainer: cardHex,
      colorBgElevated: popoverHex,
      colorBgLayout: layoutBgHex,
      colorTextBase: fgHex,
      colorText: fgHex,
      colorTextSecondary: mutedFgHex,
      colorBorder: borderHex,
      colorBorderSecondary: borderHex,
      borderRadius: radiusBase,
      borderRadiusLG: radiusLg,
      borderRadiusSM: radiusSm,
      controlHeight,
      fontSize,
      fontFamily,
    },
    components: {
      Button: {
        controlHeight,
        borderRadius: radiusBase,
      },
      Input: {
        controlHeight,
        borderRadius: radiusBase,
      },
      Select: {
        controlHeight,
        borderRadius: radiusBase,
      },
      Card: {
        borderRadiusLG: radiusLg,
      },
      Layout: {
        bodyBg: layoutBgHex,
        headerBg: cardHex,
        siderBg: hslTupleToHex(resolvedMap['--sidebar-bg'] || resolvedMap['--surface-subtle'], layoutBgHex),
      },
    },
  };
}

function generateAntdThemeJson(resolvedLight, resolvedDark, hasDark, manifest) {
  const payload = {
    schemaVersion: '1.0.0',
    productId: manifest.id,
    productName: manifest.name,
    usage: 'React 通过 <ConfigProvider theme={antdTheme.light}> 注入，Vue 通过 <a-config-provider :theme="antdTheme.light"> 注入；暗色模式组合 theme.darkAlgorithm 与 antdTheme.dark。',
    light: buildAntdModeTheme(resolvedLight, false),
  };
  if (hasDark) {
    payload.dark = buildAntdModeTheme(resolvedDark, true);
  }
  return JSON.stringify(payload, null, 2) + '\n';
}

function generateVanillaTokensCss(resolvedLight, resolvedDark, hasDark, manifest) {
  const lines = [
    '/* ============================================================',
    `   [AUTO-GENERATED] ${manifest.name} (${manifest.id}) Vanilla Semantic Tokens`,
    `   唯一源头: products/${manifest.id}/tokens.json + core/defaults/tokens-defaults.json`,
    `   编译命令: node scripts/compile-pack.js --product ${manifest.id} --stack html`,
    '   已递归展开全部基元引用与 HSL 色值，零外部依赖，可直接被原生 HTML 引入。',
    '   ============================================================ */',
    '',
    ':root {',
    '  color-scheme: light;',
  ];

  for (const [k, v] of Object.entries(resolvedLight)) {
    lines.push(`  ${k}: ${hslTupleToCss(v)};`);
  }
  lines.push('}');

  if (hasDark) {
    lines.push('');
    lines.push('.dark, [data-theme="dark"] {');
    lines.push('  color-scheme: dark;');
    for (const [k, v] of Object.entries(resolvedDark)) {
      lines.push(`  ${k}: ${hslTupleToCss(v)};`);
    }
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
  lines.push('  outline: var(--focus-ring-width, 2px) solid var(--ring);');
  lines.push('  outline-offset: 2px;');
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

function computeAdapterArtifacts(packDir, manifest, merged) {
  const primitivesMap = loadPrimitivesMap();
  const resolvedLight = buildResolvedTokenMap(merged.light, primitivesMap);
  const resolvedDark = merged.hasDark ? buildResolvedTokenMap(merged.dark, primitivesMap) : {};
  return {
    'element-plus.css': generateElementPlusCss(resolvedLight, resolvedDark, merged.hasDark, manifest),
    'antd-theme.json': generateAntdThemeJson(resolvedLight, resolvedDark, merged.hasDark, manifest),
    'vanilla-tokens.css': generateVanillaTokensCss(resolvedLight, resolvedDark, merged.hasDark, manifest),
    'shell-config.json': generateShellConfigJson(packDir, manifest),
  };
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

  const tokensIndex = {
    schemaVersion: '1.0.0',
    productId: manifest.id,
    productName: manifest.name,
    hasDarkTheme: merged.hasDark,
    tokenCount: allTokenNames.length,
    tokens: merged.meta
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

  // 多技术栈适配器桥接产物（按需编译 + 已有即验漂移）
  const adaptersDir = path.join(generatedDir, 'adapters');
  const requestedAdapterFiles = resolveRequestedAdapterFiles(stackOpt);
  const existingAdapterFiles = fs.existsSync(adaptersDir)
    ? fs.readdirSync(adaptersDir).filter((f) =>
        ['element-plus.css', 'antd-theme.json', 'vanilla-tokens.css', 'shell-config.json'].includes(f)
      )
    : [];
  const adapterFilesToProcess = Array.from(new Set([...requestedAdapterFiles, ...(checkOnly ? existingAdapterFiles : [])]));
  const adapterArtifacts = adapterFilesToProcess.length > 0 ? computeAdapterArtifacts(packDir, manifest, merged) : {};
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
      const res = compileProductPack(pid, { checkOnly: opts.checkOnly, stack: opts.stack });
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
  mergeFourLayers,
  renderFontsCss,
  loadPrimitivesMap,
  resolveTokenValue,
  buildResolvedTokenMap,
  hslTupleToHex,
  hslTupleToCss,
  mixRgb,
  generateElementPlusCss,
  generateAntdThemeJson,
  generateVanillaTokensCss,
  generateShellConfigJson,
  compileProductPack
};
