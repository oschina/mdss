#!/usr/bin/env node

/**
 * MDSS Repo Extractors — 5 维缺项免疫前端仓库深度提取器
 * ============================================================
 * 纯原生 Node.js（零第三方 AST 依赖），5 个提取维度完全解耦、互不阻塞：
 *   1. extractWorkspaceAndStack  : Monorepo 多包与依赖栈识别（支持 --subpath + 根依赖兜底）
 *   2. extractStyleTokens        : CSS/SCSS/Less/Stylus/Tailwind/themeConfig 四层 Token + var(--*) 跨文件解引用 + darkTokens
 *   3. extractComponentInterfaces: .d.ts / React TSX / Vue SFC 组件接口 + Storybook 白名单标记
 *   4. extractRoutes             : Next.js Pages/App Router / Nuxt / JS-TS 路由数组 / JSX <Route>
 *   5. extractDocsHints          : AGENTS.md / docs/design-system/* 轻量规范指针摘录 (<= 2KB)
 */

const crypto = require('crypto');
const path = require('path');
const { toPosix, mapWithConcurrency, DEFAULT_CONCURRENCY } = require('./repo-provider.js');
const { parseColorToRgb, rgbToHslTriplet } = require('../compile-pack.js');

const MAX_DOCS_HINTS_BYTES = 2048;

function getPathRelativeToSubpath(relPath, subpath) {
  const clean = toPosix(relPath);
  const sub = toPosix(subpath || '');
  if (!sub) return clean;
  if (clean === sub) return '';
  if (clean.startsWith(`${sub}/`)) return clean.slice(sub.length + 1);
  return clean;
}

function isInSubpath(relPath, subpath) {
  const clean = toPosix(relPath);
  const sub = toPosix(subpath || '');
  if (!sub) return true;
  return clean === sub || clean.startsWith(`${sub}/`);
}

// ============================================================
// 1. 多包与依赖栈识别
// ============================================================
function parsePnpmWorkspaceYaml(raw) {
  if (!raw || typeof raw !== 'string') return [];
  const patterns = [];
  let inPackages = false;
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    if (/^packages\s*:/.test(trimmed)) {
      inPackages = true;
      continue;
    }
    if (inPackages) {
      if (/^[a-zA-Z0-9_-]+\s*:/.test(trimmed)) {
        inPackages = false;
        continue;
      }
      const m = trimmed.match(/^-\s*["']?([^"'\s#]+)["']?/);
      if (m) patterns.push(m[1]);
    }
  }
  return patterns;
}

async function extractWorkspaceAndStack(provider, files, opts = {}) {
  const { detectStackFromPackageJson, inferMdssStack } = require('../scan-repo.js');
  const subpath = toPosix(opts.subpath || '');

  const rootPkg = (await provider.readJson('package.json')) || {};
  const pnpmYaml = await provider.readFile('pnpm-workspace.yaml');
  const workspacePatterns = [];

  if (Array.isArray(rootPkg.workspaces)) {
    workspacePatterns.push(...rootPkg.workspaces);
  } else if (rootPkg.workspaces && Array.isArray(rootPkg.workspaces.packages)) {
    workspacePatterns.push(...rootPkg.workspaces.packages);
  }
  for (const pat of parsePnpmWorkspaceYaml(pnpmYaml)) {
    if (!workspacePatterns.includes(pat)) workspacePatterns.push(pat);
  }

  // 探测子包目录（packages/*, apps/*，兼容无独立 package.json 的存量子包）
  const pkgDirSet = new Set();
  for (const f of files) {
    const m = f.match(/^((?:packages|apps)\/[^/]+)\//);
    if (m) pkgDirSet.add(m[1]);
    const pkgM = f.match(/^(.+)\/package\.json$/);
    if (pkgM && !pkgM[1].includes('node_modules')) {
      pkgDirSet.add(pkgM[1]);
    }
  }

  const packages = [];
  const sortedPkgDirs = Array.from(pkgDirSet).sort().slice(0, 30);
  const pkgReadResults = await mapWithConcurrency(
    sortedPkgDirs,
    async (dir) => {
      const hasPkgJson = files.includes(`${dir}/package.json`);
      const pkg = hasPkgJson ? await provider.readJson(`${dir}/package.json`) : null;
      return {
        dir,
        name: (pkg && pkg.name) || path.posix.basename(dir),
        hasPackageJson: Boolean(pkg),
      };
    },
    DEFAULT_CONCURRENCY
  );
  packages.push(...pkgReadResults);

  // 若指定 --subpath，聚焦该子包并合并根 package.json 共享依赖
  let activePkg = null;
  if (subpath) {
    activePkg = await provider.readJson(`${subpath}/package.json`);
  }

  const mergedPkg = {
    name: (activePkg && activePkg.name) || rootPkg.name || (subpath ? path.posix.basename(subpath) : null),
    dependencies: {
      ...(rootPkg.dependencies || {}),
      ...((activePkg && activePkg.dependencies) || {}),
    },
    devDependencies: {
      ...(rootPkg.devDependencies || {}),
      ...((activePkg && activePkg.devDependencies) || {}),
    },
  };

  const stack = detectStackFromPackageJson(mergedPkg);
  const mdssStack = inferMdssStack(stack);
  const depCount = Object.keys(mergedPkg.dependencies).length + Object.keys(mergedPkg.devDependencies).length;

  return {
    isMonorepo: workspacePatterns.length > 0 || packages.length > 0,
    workspacePatterns,
    packages,
    activePackage: subpath
      ? {
          dir: subpath,
          name: (activePkg && activePkg.name) || path.posix.basename(subpath),
          hasOwnPackageJson: Boolean(activePkg),
        }
      : null,
    stack,
    mdssStack,
    compositeStackLabel: [
      ...(stack.frameworks || []).filter((x) => x !== 'Unknown'),
      ...(stack.styling || []).filter((x) => x !== 'Standard CSS'),
      ...(stack.uiLibraries || []).filter((x) => x !== 'Custom / Native'),
    ].join(' + ') || mdssStack,
    dependencyCount: depCount,
  };
}

// ============================================================
// 2. 四层样式 Token 提取、跨文件解引用与暗色捕获
// ============================================================
function scoreStyleFile(relPath) {
  const lower = relPath.toLowerCase();
  let score = 0;
  if (/tailwind\.config\.(js|cjs|mjs|ts)$/i.test(lower)) score += 100;
  if (/(?:themeconfig|theme\.config|antd\.theme|theme)\.(ts|js|mjs|cjs)$/i.test(lower)) score += 95;
  if (/(?:variable|token|theme|palette|color|dark|global|root)/.test(lower)) score += 60;
  if (/styles?\//.test(lower)) score += 30;
  if (/\.(css|scss|less|styl)$/i.test(lower)) score += 10;
  if (/\.module\./.test(lower)) score -= 25;
  if (/reset|normalize|print/.test(lower)) score -= 20;
  return score;
}

function stripCssComments(raw) {
  return String(raw || '').replace(/\/\*[\s\S]*?\*\//g, '');
}

/**
 * 简单大括号块切分，区分亮色块与暗色块（.dark / [data-theme="dark"] / @media prefers-color-scheme: dark）
 */
function extractCssVarDeclarations(raw, filePath) {
  const cleaned = stripCssComments(raw);
  const lightVars = {};
  const darkVars = {};
  const isDarkFile = /(?:^|\/|[-_.])dark(?:[-_.]|\.(?:css|scss|less|styl)$)/i.test(filePath);

  // 逐字符追踪大括号层级，判断当前块是否处于暗色选择器内
  let i = 0;
  const len = cleaned.length;
  const scopeStack = [{ isDark: isDarkFile }];
  let buf = '';

  const flushDecls = (text, target) => {
    for (const m of text.matchAll(/(--[a-zA-Z0-9_-]+)\s*:\s*([^;}{]+);/g)) {
      const name = m[1].trim();
      const val = m[2].trim();
      if (val && val.length < 160) {
        if (!target[name]) target[name] = { value: val, file: filePath };
      }
    }
  };

  while (i < len) {
    const ch = cleaned[i];
    if (ch === '{') {
      const selector = buf.trim();
      const parentDark = scopeStack[scopeStack.length - 1].isDark;
      const selectorIsDark =
        parentDark ||
        /(?:\.dark\b|data-theme\s*=\s*["']?dark["']?|theme-dark\b|prefers-color-scheme\s*:\s*dark)/i.test(selector);
      scopeStack.push({ isDark: selectorIsDark });
      buf = '';
    } else if (ch === '}') {
      const cur = scopeStack[scopeStack.length - 1] || { isDark: isDarkFile };
      flushDecls(buf, cur.isDark ? darkVars : lightVars);
      if (scopeStack.length > 1) scopeStack.pop();
      buf = '';
    } else {
      buf += ch;
    }
    i++;
  }
  if (buf.trim()) {
    const cur = scopeStack[scopeStack.length - 1] || { isDark: isDarkFile };
    flushDecls(buf, cur.isDark ? darkVars : lightVars);
  }

  return { lightVars, darkVars };
}

function extractPreprocessorVars(raw, filePath) {
  const cleaned = stripCssComments(raw);
  const vars = {};
  const ext = path.posix.extname(filePath).toLowerCase();

  if (ext === '.scss' || ext === '.sass') {
    for (const m of cleaned.matchAll(/(\$[a-zA-Z0-9_-]+)\s*:\s*([^;!\n]+?)(?:\s*!default)?\s*;/g)) {
      const name = m[1].trim();
      const val = m[2].trim();
      if (val && val.length < 120 && !vars[name]) {
        vars[name] = { value: val, file: filePath };
      }
    }
  } else if (ext === '.less') {
    for (const m of cleaned.matchAll(/(@[a-zA-Z0-9_-]+)\s*:\s*([^;\n]+);/g)) {
      const name = m[1].trim();
      if (/^@(?:import|media|keyframes|font-face|charset|supports|layer)\b/i.test(name)) continue;
      const val = m[2].trim();
      if (val && val.length < 120 && !vars[name]) {
        vars[name] = { value: val, file: filePath };
      }
    }
  } else if (ext === '.styl') {
    for (const line of cleaned.split(/\r?\n/)) {
      const m = line.match(/^\s*(\$?[a-zA-Z][a-zA-Z0-9_-]*)\s*=\s*([^\n/]+)$/);
      if (m) {
        const name = m[1].trim();
        const val = m[2].trim().replace(/;$/, '');
        if (val && val.length < 120 && !vars[name]) {
          vars[name] = { value: val, file: filePath };
        }
      }
    }
  }
  return vars;
}

/**
 * 提取对象字面量中的 key: 'value' 对（用于 tailwind.config.* 和 themeConfig.*）
 */
function extractBalancedObjectBlock(raw, anchorRegex) {
  const m = anchorRegex.exec(raw);
  if (!m) return null;
  const openIdx = raw.indexOf('{', m.index + m[0].length - 1);
  if (openIdx === -1) return null;
  let depth = 0;
  let inStr = null;
  let escaped = false;
  for (let i = openIdx; i < raw.length; i++) {
    const ch = raw[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (inStr) {
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      inStr = ch;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return raw.slice(openIdx + 1, i);
      }
    }
  }
  return null;
}

function flattenObjectEntries(block, prefix = '', out = {}) {
  if (!block) return out;
  // 先匹配嵌套子对象 key: { ... }
  const nestedRegex = /(?:["']([^"']+)["']|([a-zA-Z_$][a-zA-Z0-9_$-]*))\s*:\s*\{/g;
  let match;
  const consumedRanges = [];
  while ((match = nestedRegex.exec(block)) !== null) {
    const key = match[1] || match[2];
    const openIdx = match.index + match[0].length - 1;
    // 跳过已在已消费区间内的嵌套
    if (consumedRanges.some(([s, e]) => match.index >= s && match.index <= e)) continue;
    let depth = 0;
    let inStr = null;
    let escaped = false;
    let endIdx = -1;
    for (let i = openIdx; i < block.length; i++) {
      const ch = block[i];
      if (escaped) { escaped = false; continue; }
      if (ch === '\\') { escaped = true; continue; }
      if (inStr) { if (ch === inStr) inStr = null; continue; }
      if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          endIdx = i;
          break;
        }
      }
    }
    if (endIdx !== -1) {
      consumedRanges.push([match.index, endIdx]);
      const inner = block.slice(openIdx + 1, endIdx);
      const nextPrefix = prefix ? `${prefix}.${key}` : key;
      flattenObjectEntries(inner, nextPrefix, out);
    }
  }

  // 再匹配叶子键值 key: 'value' 或 key: 6
  const leafRegex = /(?:["']([^"']+)["']|([a-zA-Z_$][a-zA-Z0-9_$-]*))\s*:\s*(?:["'`]([^"'`\n]+)["'`]|(\d+(?:\.\d+)?))/g;
  while ((match = leafRegex.exec(block)) !== null) {
    if (consumedRanges.some(([s, e]) => match.index >= s && match.index <= e)) continue;
    const key = match[1] || match[2];
    const val = match[3] !== undefined ? match[3].trim() : match[4];
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (val && val.length < 160 && !out[fullKey]) {
      out[fullKey] = val;
    }
  }
  return out;
}

function extractTailwindTokens(raw, filePath) {
  const tokens = {};
  const sections = ['colors', 'textColor', 'backgroundColor', 'borderColor', 'borderRadius', 'fontFamily'];
  for (const sec of sections) {
    const block = extractBalancedObjectBlock(raw, new RegExp(`\\b${sec}\\s*:\\s*\\{`));
    if (!block) continue;
    const flat = flattenObjectEntries(block, sec);
    for (const [k, v] of Object.entries(flat)) {
      tokens[`tw:${k}`] = { value: v, file: filePath };
    }
  }
  return tokens;
}

function extractThemeConfigTokens(raw, filePath) {
  const tokens = {};
  const tokenBlock = extractBalancedObjectBlock(raw, /\btoken\s*:\s*\{/);
  const componentsBlock = extractBalancedObjectBlock(raw, /\bcomponents\s*:\s*\{/);
  const flat = {};
  if (tokenBlock) {
    flattenObjectEntries(tokenBlock, 'theme', flat);
  }
  if (componentsBlock) {
    flattenObjectEntries(componentsBlock, 'theme.components', flat);
  }
  if (!tokenBlock && !componentsBlock) {
    flattenObjectEntries(raw, 'theme', flat);
  }
  for (const [k, v] of Object.entries(flat)) {
    if (/(?:color|bg|text|border|radius|font|primary|error|warning|success|info|shadow|outline|focus|ring|height|size|weight|active|control)/i.test(k)) {
      tokens[k] = { value: v, file: filePath };
    }
  }
  return tokens;
}

/**
 * 跨文件解引用 var(--*) / $var / @var 以及 rgb(var(--*), <alpha-value>)
 */
function resolveTokenValue(rawValue, varLookup, depth = 0) {
  if (typeof rawValue !== 'string') return rawValue;
  if (depth > 5) return rawValue;
  let val = rawValue.trim();

  // 1. 替换 var(--name[, fallback])
  if (val.includes('var(')) {
    const replaced = val.replace(/var\(\s*(--[a-zA-Z0-9_-]+)\s*(?:,\s*([^)]+))?\)/g, (full, varName, fallback) => {
      const target = varLookup[varName];
      if (target && target.value) {
        return resolveTokenValue(target.value, varLookup, depth + 1);
      }
      if (fallback) {
        return resolveTokenValue(fallback.trim(), varLookup, depth + 1);
      }
      return full;
    });
    val = replaced;
  }

  // 2. 替换 SCSS/Less 变量引用（整值引用）
  if (/^[$@][a-zA-Z0-9_-]+$/.test(val) && varLookup[val] && varLookup[val].value) {
    return resolveTokenValue(varLookup[val].value, varLookup, depth + 1);
  }

  // 3. 清洗 Tailwind alpha 占位：rgb(140, 146, 164 / <alpha-value>) 或 rgb(140, 146, 164, <alpha-value>)
  val = val.replace(/rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*(?:[,/]\s*(?:<alpha-value>|1(?:\.0+)?))?\s*\)/gi, 'rgb($1, $2, $3)');

  return val.trim();
}

/**
 * 将任意合法颜色表达（含纯 RGB 通道 "140, 146, 164" / "140 146 164" 及半透明 rgba）转为 MDSS HSL 三元组。
 * 对半透明 rgba(r, g, b, a) (0 <= a < 1)，按浅色白底或暗色深底做 Alpha 混合后再转 HSL，避免丢失透明度导致浅灰误变纯黑。
 */
function colorToMdssHsl(rawVal, opts = {}) {
  if (typeof rawVal !== 'string') return null;
  const v = rawVal.trim();
  if (!v || v.includes('var(') || /^(?:transparent|inherit|initial|unset|none|currentColor)$/i.test(v)) {
    return null;
  }

  // 1. 裸 RGB 通道: "140, 146, 164" 或 "140 146 164"
  const bareRgb = v.match(/^(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})$/);
  if (bareRgb) {
    const r = Number(bareRgb[1]);
    const g = Number(bareRgb[2]);
    const b = Number(bareRgb[3]);
    if (r <= 255 && g <= 255 && b <= 255) {
      return rgbToHslTriplet(r, g, b);
    }
  }

  // 2. 裸 HSL 三元组: "221 83% 53%"
  const bareHsl = v.match(/^(\d{1,3}(?:\.\d+)?)\s+(\d{1,3}(?:\.\d+)?)%\s+(\d{1,3}(?:\.\d+)?)%$/);
  if (bareHsl) {
    return `${Math.round(Number(bareHsl[1]))} ${Math.round(Number(bareHsl[2]))}% ${Math.round(Number(bareHsl[3]))}%`;
  }

  // 2.5 半透明 rgba(r, g, b, a) / rgb(r g b / a) 显式与背景底色混合
  const rgbaMatch = v.match(
    /^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*(?:[,/]\s*([0-9.]+%?))\s*\)$/i
  );
  if (rgbaMatch) {
    const r = Number(rgbaMatch[1]);
    const g = Number(rgbaMatch[2]);
    const b = Number(rgbaMatch[3]);
    const rawAlpha = rgbaMatch[4];
    const alpha = rawAlpha.endsWith('%') ? parseFloat(rawAlpha) / 100 : parseFloat(rawAlpha);
    if (r <= 255 && g <= 255 && b <= 255 && !Number.isNaN(alpha)) {
      const a = Math.max(0, Math.min(1, alpha));
      if (a < 1) {
        const bg = opts.dark ? [15, 23, 42] : [255, 255, 255];
        const mr = Math.round(r * a + bg[0] * (1 - a));
        const mg = Math.round(g * a + bg[1] * (1 - a));
        const mb = Math.round(b * a + bg[2] * (1 - a));
        return rgbToHslTriplet(mr, mg, mb);
      }
      return rgbToHslTriplet(r, g, b);
    }
  }

  // 3. 标准 HEX / rgb() / hsl()（复用 compile-pack.js）
  const rgb = parseColorToRgb(v);
  if (rgb) {
    return rgbToHslTriplet(rgb[0], rgb[1], rgb[2]);
  }

  // 4. hsl(H, S%, L%) 兼容
  const hslFunc = v.match(/^hsla?\(\s*(\d{1,3}(?:\.\d+)?)\s*[,\s]\s*(\d{1,3}(?:\.\d+)?)%\s*[,\s]\s*(\d{1,3}(?:\.\d+)?)%/i);
  if (hslFunc) {
    return `${Math.round(Number(hslFunc[1]))} ${Math.round(Number(hslFunc[2]))}% ${Math.round(Number(hslFunc[3]))}%`;
  }

  return null;
}

const SLOT_RULES = [
  {
    slot: 'required.light.--primary',
    darkSlot: 'required.dark.--primary',
    patterns: [
      /^--(?:[a-z0-9]+-)?primary(?:-color)?$/i,
      /^--(?:[a-z0-9]+-)?brand(?:-primary|-color)?$/i,
      /^tw:colors\.primary(?:\.DEFAULT)?$/i,
      /^theme\.colorPrimary$/i,
      /^[$@]primary(?:-color)?$/i,
    ],
  },
  {
    slot: 'optional.light.--primary-hover',
    darkSlot: 'optional.dark.--primary-hover',
    patterns: [
      /^--(?:[a-z0-9]+-)?primary-hover$/i,
      /^tw:colors\.primary\.hover$/i,
      /^theme\.colorPrimaryHover$/i,
    ],
  },
  {
    slot: 'required.light.--background',
    darkSlot: 'required.dark.--background',
    patterns: [
      /^--(?:[a-z0-9]+-)?(?:bg-base|background|bg-color|page-bg|body-bg)$/i,
      /^tw:(?:colors|backgroundColor)\.(?:background|base|page|canvas)(?:\.DEFAULT)?$/i,
      /^theme\.colorBgBase$/i,
      /^theme\.colorBgLayout$/i,
      /^[$@](?:bg-color|background-color|body-bg)$/i,
    ],
  },
  {
    slot: 'required.light.--foreground',
    darkSlot: 'required.dark.--foreground',
    patterns: [
      /^--(?:[a-z0-9-]+-)?(?:foreground|text-primary|text-normal|text-base|text-default|text-main|text-body|text-color|font-color|color-text|text)$/i,
      /^tw:(?:colors|textColor)\.(?:foreground|primary|normal|base|default|main|body)(?:\.DEFAULT)?$/i,
      /^theme(?:\.token)?\.colorText(?:Base)?$/i,
      /^[$@](?:text-color|text-normal|font-color|foreground)$/i,
    ],
  },
  {
    slot: 'required.light.--border',
    darkSlot: 'required.dark.--border',
    patterns: [
      /^--(?:[a-z0-9]+-)?border(?:-color|-base|-default)?$/i,
      /^tw:(?:colors|borderColor)\.(?:border|default|base)(?:\.DEFAULT)?$/i,
      /^theme\.colorBorder$/i,
      /^[$@]border-color(?:-base)?$/i,
    ],
  },
  {
    slot: 'optional.light.--muted',
    darkSlot: 'optional.dark.--muted',
    patterns: [
      /^--(?:[a-z0-9]+-)?(?:muted|bg-muted|bg-subtle|fill-secondary|bg-secondary)$/i,
      /^tw:(?:colors|backgroundColor)\.(?:muted|subtle)(?:\.DEFAULT)?$/i,
      /^theme\.colorFillSecondary$/i,
    ],
  },
  {
    slot: 'optional.light.--muted-foreground',
    darkSlot: 'optional.dark.--muted-foreground',
    patterns: [
      /^--(?:[a-z0-9]+-)?(?:muted-foreground|muted-color|text-muted|text-secondary|text-tertiary)$/i,
      /^tw:(?:colors|textColor)\.(?:muted|secondary)(?:\.DEFAULT)?$/i,
      /^theme\.colorTextSecondary$/i,
    ],
  },
  {
    slot: 'optional.light.--destructive',
    darkSlot: 'optional.dark.--destructive',
    patterns: [
      /^--(?:[a-z0-9]+-)?(?:destructive|danger|error)(?:-color)?$/i,
      /^tw:colors\.(?:destructive|danger|error)(?:\.DEFAULT)?$/i,
      /^theme\.colorError$/i,
      /^[$@](?:danger|error)-color$/i,
    ],
  },
  {
    slot: 'optional.light.--card',
    darkSlot: 'optional.dark.--card',
    patterns: [
      /^--(?:[a-z0-9]+-)?(?:card|card-bg|bg-container|surface)$/i,
      /^tw:(?:colors|backgroundColor)\.(?:card|surface)(?:\.DEFAULT)?$/i,
      /^theme\.colorBgContainer$/i,
    ],
  },
  {
    slot: 'optional.light.--border-hairline',
    darkSlot: 'optional.dark.--border-hairline',
    patterns: [
      /^--(?:[a-z0-9-]+-)?border-(?:secondary|hairline|subtle|light|split)$/i,
      /^tw:(?:colors|borderColor)\.(?:border-?hairline|border-?secondary|subtle)(?:\.DEFAULT)?$/i,
      /^theme(?:\.token)?\.colorBorderSecondary$/i,
      /^theme(?:\.token)?\.colorSplit$/i,
      /^[$@]border-color-(?:secondary|split|light|lighter)$/i,
    ],
  },
];

function parseCssLengthToPx(raw) {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim().toLowerCase();
  if (!s) return null;
  if (/^\d+(?:\.\d+)?$/.test(s)) return parseFloat(s);
  const pxM = s.match(/^(\d+(?:\.\d+)?)px$/);
  if (pxM) return parseFloat(pxM[1]);
  const remM = s.match(/^(\d+(?:\.\d+)?)(?:rem|em)$/);
  if (remM) return parseFloat(remM[1]) * 16;
  return null;
}

function normalizeCssLengthValue(raw, { min = 0, max = 9999 } = {}) {
  if (raw === null || raw === undefined) return null;
  let s = String(raw).trim();
  if (!s) return null;
  if (/^\d+(?:\.\d+)?$/.test(s)) s = `${s}px`;
  if (!/^\d+(?:\.\d+)?(?:px|rem|em)$/.test(s)) return null;
  const px = parseCssLengthToPx(s);
  if (px === null || !Number.isFinite(px) || px < min || px > max) return null;
  return s;
}

function pickFirstMatchingEntry(resolvedMap, patterns) {
  const keys = Object.keys(resolvedMap || {});
  for (const pat of patterns) {
    const hitKey = keys.find((k) => pat.test(k));
    if (hitKey) {
      return { key: hitKey, entry: resolvedMap[hitKey] };
    }
  }
  return null;
}

function isValidCssColorExpression(raw) {
  if (typeof raw !== 'string') return false;
  const s = raw.trim();
  if (!s || /^(?:inherit|initial|unset|transparent)$/i.test(s)) return false;
  return (
    Boolean(parseColorToRgb(s)) ||
    /^rgba?\(\s*\d/i.test(s) ||
    /^hsla?\(\s*(?:\d|var\()/i.test(s) ||
    /^var\(\s*--[a-zA-Z0-9_-]+/.test(s)
  );
}

function isValidBoxShadowExpression(raw) {
  if (typeof raw !== 'string') return false;
  const s = raw.trim();
  if (!s) return false;
  if (/^none$/i.test(s)) return true;
  return /(?:^|[\s,])(?:-?\d+(?:\.\d+)?(?:px|rem|em)?\s+){1,3}-?\d+(?:\.\d+)?(?:px|rem|em)?(?=$|[\s,])/.test(s) && s.length <= 320;
}

function mapResolvedTokensToMdss(resolvedLightMap, resolvedDarkMap) {
  const mdssTokenUpdates = {};
  const mappedDetails = [];

  const recordNonColor = (slot, hit, normalizedValue) => {
    mdssTokenUpdates[slot] = normalizedValue;
    mappedDetails.push({
      slot,
      sourceToken: hit.key,
      rawValue: hit.entry.raw,
      resolvedValue: hit.entry.resolved,
      value: normalizedValue,
      file: hit.entry.file,
    });
  };

  for (const rule of SLOT_RULES) {
    // 亮色映射
    for (const pat of rule.patterns) {
      const hitKey = Object.keys(resolvedLightMap).find((k) => pat.test(k));
      if (hitKey) {
        const hsl = colorToMdssHsl(resolvedLightMap[hitKey].resolved);
        if (hsl) {
          mdssTokenUpdates[rule.slot] = hsl;
          mappedDetails.push({
            slot: rule.slot,
            sourceToken: hitKey,
            rawValue: resolvedLightMap[hitKey].raw,
            resolvedValue: resolvedLightMap[hitKey].resolved,
            hsl,
            file: resolvedLightMap[hitKey].file,
          });
          break;
        }
      }
    }

    // 暗色映射
    if (rule.darkSlot) {
      for (const pat of rule.patterns) {
        const hitKey = Object.keys(resolvedDarkMap).find((k) => pat.test(k));
        if (hitKey) {
          const hsl = colorToMdssHsl(resolvedDarkMap[hitKey].resolved, { dark: true });
          if (hsl) {
            mdssTokenUpdates[rule.darkSlot] = hsl;
            mappedDetails.push({
              slot: rule.darkSlot,
              sourceToken: hitKey,
              rawValue: resolvedDarkMap[hitKey].raw,
              resolvedValue: resolvedDarkMap[hitKey].resolved,
              hsl,
              file: resolvedDarkMap[hitKey].file,
            });
            break;
          }
        }
      }
    }
  }

  // 1. 圆角体系：组件级真值（Button / Input / Select）优先于全局兜底 theme.borderRadius
  const controlRadiusHit = pickFirstMatchingEntry(resolvedLightMap, [
    /^theme\.components\.(?:Button|Input|Select)\.borderRadius$/i,
    /^--(?:[a-z0-9-]+-)?(?:radius-control|control-radius)$/i,
    /^--(?:[a-z0-9-]+-)?radius(?:-base|-md|-default)?$/i,
    /^tw:borderRadius\.(?:DEFAULT|md|base)$/i,
    /^theme(?:\.token)?\.borderRadius$/i,
  ]);
  if (controlRadiusHit) {
    const rVal = normalizeCssLengthValue(controlRadiusHit.entry.resolved, { min: 0, max: 32 });
    if (rVal) {
      recordNonColor('required.radius.--radius', controlRadiusHit, rVal);
      recordNonColor('defaults.layout.--radius-control', controlRadiusHit, rVal);
    }
  }

  const cardRadiusHit = pickFirstMatchingEntry(resolvedLightMap, [
    /^theme\.components\.(?:Card|Modal)\.borderRadiusLG$/i,
    /^theme\.components\.Card\.borderRadius$/i,
    /^--(?:[a-z0-9-]+-)?(?:radius-card|card-radius)$/i,
    /^theme(?:\.token)?\.borderRadiusLG$/i,
    /^--(?:[a-z0-9-]+-)?radius-lg$/i,
  ]);
  if (cardRadiusHit) {
    const rVal = normalizeCssLengthValue(cardRadiusHit.entry.resolved, { min: 0, max: 36 });
    if (rVal) recordNonColor('defaults.layout.--radius-card', cardRadiusHit, rVal);
  }

  const chipRadiusHit = pickFirstMatchingEntry(resolvedLightMap, [
    /^theme\.components\.(?:Tag|Badge)\.borderRadiusSM$/i,
    /^theme\.components\.Tag\.borderRadius$/i,
    /^--(?:[a-z0-9-]+-)?(?:radius-chip|chip-radius|tag-radius)$/i,
    /^theme(?:\.token)?\.borderRadiusSM$/i,
    /^--(?:[a-z0-9-]+-)?radius-sm$/i,
  ]);
  if (chipRadiusHit) {
    const rVal = normalizeCssLengthValue(chipRadiusHit.entry.resolved, { min: 0, max: 24 });
    if (rVal) recordNonColor('defaults.layout.--radius-chip', chipRadiusHit, rVal);
  }

  // 2. 控件与按钮高度
  const controlHeightHit = pickFirstMatchingEntry(resolvedLightMap, [
    /^theme\.components\.(?:Input|Select)\.controlHeight$/i,
    /^--(?:[a-z0-9-]+-)?(?:control-height|input-height)$/i,
    /^theme(?:\.token)?\.controlHeight$/i,
  ]);
  if (controlHeightHit) {
    const hVal = normalizeCssLengthValue(controlHeightHit.entry.resolved, { min: 20, max: 64 });
    if (hVal) recordNonColor('defaults.layout.--control-height', controlHeightHit, hVal);
  }

  const buttonHeightHit = pickFirstMatchingEntry(resolvedLightMap, [
    /^theme\.components\.Button\.controlHeight$/i,
    /^--(?:[a-z0-9-]+-)?button-height$/i,
    /^theme(?:\.token)?\.controlHeight$/i,
  ]);
  if (buttonHeightHit) {
    const hVal = normalizeCssLengthValue(buttonHeightHit.entry.resolved, { min: 20, max: 64 });
    if (hVal) recordNonColor('defaults.layout.--button-height', buttonHeightHit, hVal);
  }

  // 3. 字号体系（含防 --text-caption > --text-label 倒挂保护）
  const labelFontHit = pickFirstMatchingEntry(resolvedLightMap, [
    /^theme\.components\.Input\.fontSize$/i,
    /^theme\.components\.Form\.labelFontSize$/i,
    /^theme\.components\.Table\.cellFontSize$/i,
    /^theme\.components\.Button\.fontSize$/i,
    /^--(?:[a-z0-9-]+-)?(?:text-label|font-size-base|font-size-md)$/i,
    /^theme(?:\.token)?\.fontSize$/i,
  ]);
  if (labelFontHit) {
    const fsVal = normalizeCssLengthValue(labelFontHit.entry.resolved, { min: 11, max: 20 });
    if (fsVal) recordNonColor('defaults.layout.--text-label', labelFontHit, fsVal);
  }

  const bodyFontHit = pickFirstMatchingEntry(resolvedLightMap, [
    /^theme\.components\.Table\.cellFontSize$/i,
    /^theme\.components\.Input\.fontSize$/i,
    /^--(?:[a-z0-9-]+-)?(?:text-body|font-size-base)$/i,
    /^theme(?:\.token)?\.fontSize$/i,
  ]);
  if (bodyFontHit) {
    const fsVal = normalizeCssLengthValue(bodyFontHit.entry.resolved, { min: 12, max: 22 });
    if (fsVal) recordNonColor('defaults.layout.--text-body', bodyFontHit, fsVal);
  }

  const captionFontHit = pickFirstMatchingEntry(resolvedLightMap, [
    /^theme\.components\.Badge\.textFontSize$/i,
    /^theme\.components\.Tag\.fontSize$/i,
    /^--(?:[a-z0-9-]+-)?(?:text-caption|font-size-sm|font-size-xs)$/i,
    /^theme(?:\.token)?\.fontSizeSM$/i,
  ]);
  if (captionFontHit) {
    const fsVal = normalizeCssLengthValue(captionFontHit.entry.resolved, { min: 10, max: 16 });
    if (fsVal) {
      const capPx = parseCssLengthToPx(fsVal);
      const lblPx = parseCssLengthToPx(mdssTokenUpdates['defaults.layout.--text-label']);
      const safeCap = lblPx !== null && capPx !== null && capPx > lblPx
        ? `${Math.max(11, Math.round(lblPx - 2))}px`
        : fsVal;
      recordNonColor('defaults.layout.--text-caption', captionFontHit, safeCap);
    }
  }

  // 4. Focus 交互态语义 Token（零风格硬编码）
  const focusBorderHit = pickFirstMatchingEntry(resolvedLightMap, [
    /^--(?:[a-z0-9-]+-)?focus-border-color$/i,
    /^theme\.components\.(?:Input|Select)\.activeBorderColor$/i,
  ]);
  if (focusBorderHit && isValidCssColorExpression(focusBorderHit.entry.resolved)) {
    recordNonColor('defaults.layout.--focus-border-color', focusBorderHit, focusBorderHit.entry.resolved.trim());
  }

  const focusWidthHit = pickFirstMatchingEntry(resolvedLightMap, [
    /^--(?:[a-z0-9-]+-)?(?:focus-ring-width|focus-width)$/i,
    /^theme(?:\.token)?\.controlOutlineWidth$/i,
    /^theme(?:\.token)?\.lineWidthFocus$/i,
  ]);
  if (focusWidthHit) {
    const wVal = normalizeCssLengthValue(focusWidthHit.entry.resolved, { min: 0, max: 6 });
    if (wVal) recordNonColor('defaults.layout.--focus-ring-width', focusWidthHit, wVal);
  }

  const focusOffsetHit = pickFirstMatchingEntry(resolvedLightMap, [
    /^--(?:[a-z0-9-]+-)?(?:focus-ring-offset|focus-offset)$/i,
  ]);
  if (focusOffsetHit) {
    const offVal = normalizeCssLengthValue(focusOffsetHit.entry.resolved, { min: 0, max: 6 });
    if (offVal) recordNonColor('defaults.layout.--focus-ring-offset', focusOffsetHit, offVal);
  }

  const focusShadowHit = pickFirstMatchingEntry(resolvedLightMap, [
    /^theme\.components\.(?:Input|Select)\.activeShadow$/i,
    /^--(?:[a-z0-9-]+-)?(?:focus-input-shadow|input-focus-shadow|focus-shadow)$/i,
  ]);
  if (focusShadowHit && isValidBoxShadowExpression(focusShadowHit.entry.resolved)) {
    recordNonColor('defaults.layout.--focus-input-shadow', focusShadowHit, focusShadowHit.entry.resolved.trim());
  } else {
    const controlOutlineHit = pickFirstMatchingEntry(resolvedLightMap, [
      /^theme(?:\.token)?\.controlOutline$/i,
      /^--(?:[a-z0-9-]+-)?control-outline$/i,
    ]);
    if (controlOutlineHit && isValidCssColorExpression(controlOutlineHit.entry.resolved)) {
      const outlineWidth = mdssTokenUpdates['defaults.layout.--focus-ring-width'] || '2px';
      const composed = `0 0 0 ${outlineWidth} ${controlOutlineHit.entry.resolved.trim()}`;
      recordNonColor('defaults.layout.--focus-input-shadow', controlOutlineHit, composed);
    }
  }

  return { mdssTokenUpdates, mappedDetails };
}

async function extractStyleTokens(provider, files, opts = {}) {
  const subpath = toPosix(opts.subpath || '');
  const maxStyleFiles = Math.min(opts.maxStyleFiles || 24, opts.maxFiles || 60);

  const candidates = files
    .filter((f) => isInSubpath(f, subpath))
    .filter(
      (f) =>
        /\.(css|scss|sass|less|styl)$/i.test(f) ||
        /tailwind\.config\.(js|cjs|mjs|ts)$/i.test(f) ||
        /(?:themeconfig|theme\.config|antd\.theme|theme)\.(ts|js|mjs|cjs)$/i.test(f)
    )
    .map((f) => ({ file: f, score: scoreStyleFile(f) }))
    .sort((a, b) => b.score - a.score || a.file.localeCompare(b.file))
    .slice(0, maxStyleFiles);

  const lightRawMap = {};
  const darkRawMap = {};
  const scannedFiles = [];

  await mapWithConcurrency(
    candidates,
    async ({ file }) => {
      const content = await provider.readFile(file);
      if (!content) return;
      scannedFiles.push(file);

      if (/tailwind\.config\.(js|cjs|mjs|ts)$/i.test(file)) {
        const twTokens = extractTailwindTokens(content, file);
        for (const [k, v] of Object.entries(twTokens)) {
          if (!lightRawMap[k]) lightRawMap[k] = v;
        }
      } else if (/(?:themeconfig|theme\.config|antd\.theme|theme)\.(ts|js|mjs|cjs)$/i.test(file)) {
        const themeTokens = extractThemeConfigTokens(content, file);
        for (const [k, v] of Object.entries(themeTokens)) {
          if (!lightRawMap[k]) lightRawMap[k] = v;
        }
      } else {
        const { lightVars, darkVars } = extractCssVarDeclarations(content, file);
        for (const [k, v] of Object.entries(lightVars)) {
          if (!lightRawMap[k]) lightRawMap[k] = v;
        }
        for (const [k, v] of Object.entries(darkVars)) {
          if (!darkRawMap[k]) darkRawMap[k] = v;
        }
        const preVars = extractPreprocessorVars(content, file);
        const isDarkFile = /(?:^|\/|[-_.])dark(?:[-_.]|\.(?:css|scss|less|styl)$)/i.test(file);
        for (const [k, v] of Object.entries(preVars)) {
          if (isDarkFile) {
            if (!darkRawMap[k]) darkRawMap[k] = v;
          } else if (!lightRawMap[k]) {
            lightRawMap[k] = v;
          }
        }
      }
    },
    DEFAULT_CONCURRENCY
  );

  // 跨文件解引用
  const resolvedLightMap = {};
  for (const [k, info] of Object.entries(lightRawMap)) {
    const resolved = resolveTokenValue(info.value, lightRawMap);
    resolvedLightMap[k] = {
      raw: info.value,
      resolved,
      hsl: colorToMdssHsl(resolved),
      file: info.file,
    };
  }

  const darkLookup = { ...lightRawMap, ...darkRawMap };
  const resolvedDarkMap = {};
  for (const [k, info] of Object.entries(darkRawMap)) {
    const resolved = resolveTokenValue(info.value, darkLookup);
    resolvedDarkMap[k] = {
      raw: info.value,
      resolved,
      hsl: colorToMdssHsl(resolved, { dark: true }),
      file: info.file,
    };
  }

  const { mdssTokenUpdates, mappedDetails } = mapResolvedTokensToMdss(resolvedLightMap, resolvedDarkMap);

  const rawTokensSample = Object.fromEntries(Object.entries(resolvedLightMap).slice(0, 120));
  const darkTokensSample = Object.fromEntries(Object.entries(resolvedDarkMap).slice(0, 80));

  return {
    scannedStyleFiles: scannedFiles.length,
    totalLightTokens: Object.keys(resolvedLightMap).length,
    totalDarkTokens: Object.keys(resolvedDarkMap).length,
    mdssTokenUpdates,
    mappedDetails,
    rawTokens: rawTokensSample,
    darkTokens: darkTokensSample,
  };
}

// ============================================================
// 3. 真实组件接口提取 + Storybook 白名单标记
// ============================================================
function scoreComponentFile(relPath) {
  const lower = relPath.toLowerCase();
  let score = 0;
  if (lower.includes('common/components/atoms/')) score += 100;
  else if (lower.includes('common/components/')) score += 90;
  else if (lower.includes('packages/uikit/')) score += 88;
  else if (lower.includes('src/components/ui/')) score += 85;
  else if (lower.includes('src/components/') || lower.includes('/components/')) score += 70;
  else if (lower.startsWith('components/')) score += 70;
  else score += 10;

  if (/index\.(tsx|jsx|ts|vue)$/i.test(lower)) score += 10;
  if (/\.d\.ts$/i.test(lower)) score += 15;
  if (/\/(?:internal|private|__mocks__|__tests__|demo|example)\//i.test(lower)) score -= 50;
  return score;
}

function deriveComponentName(relPath) {
  const base = path.posix.basename(relPath).replace(/\.d\.ts$|\.(tsx|jsx|vue|svelte|ts|js)$/i, '');
  if (base.toLowerCase() === 'index') {
    return path.posix.basename(path.posix.dirname(relPath));
  }
  return base;
}

function parseTsPropsBlock(body) {
  const props = [];
  if (!body) return props;
  for (const line of body.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) continue;
    const m = trimmed.match(/^(?:readonly\s+)?([a-zA-Z_$][a-zA-Z0-9_$]*)(\?)?\s*:\s*([^;,\n]+)/);
    if (m) {
      props.push({
        name: m[1],
        required: !m[2],
        type: m[3].trim().replace(/[,;]\s*$/, '').slice(0, 80),
      });
    }
  }
  return props.slice(0, 25);
}

function extractReactOrDtsComponents(content, relPath) {
  const found = [];
  const isDts = /\.d\.ts$/i.test(relPath);

  // 1. interface/type <Name>Props
  const ifaceRegex = /(?:export\s+)?(?:interface|type)\s+([A-Z][A-Za-z0-9_]*)Props\b[^{=]*?(?:=\s*)?\{/g;
  let m;
  while ((m = ifaceRegex.exec(content)) !== null) {
    const compName = m[1];
    const openIdx = content.indexOf('{', m.index + m[0].length - 1);
    if (openIdx === -1) continue;
    let depth = 0;
    let endIdx = -1;
    for (let i = openIdx; i < content.length; i++) {
      if (content[i] === '{') depth++;
      else if (content[i] === '}') {
        depth--;
        if (depth === 0) {
          endIdx = i;
          break;
        }
      }
    }
    const body = endIdx !== -1 ? content.slice(openIdx + 1, endIdx) : '';
    found.push({
      name: compName,
      file: relPath,
      framework: isDts ? 'typescript-dts' : 'react',
      props: parseTsPropsBlock(body),
    });
  }

  // 2. 若未命中 *Props 接口且不是 .d.ts，尝试提取导出组件的函数解构参数或 PropTypes
  if (found.length === 0 && !isDts) {
    const fnMatch = content.match(
      /export\s+(?:default\s+)?(?:function|const)\s+([A-Z][A-Za-z0-9_]*)\s*(?:=\s*(?:React\.)?(?:memo|forwardRef)?\s*\()?\s*\(\s*\{\s*([^}]{1,260})\}/
    );
    const compName = (fnMatch && fnMatch[1]) || deriveComponentName(relPath);
    const props = [];
    if (fnMatch && fnMatch[2]) {
      for (const part of fnMatch[2].split(',')) {
        const p = part.trim().replace(/\s*=.*$/, '').replace(/:.*$/, '').trim();
        if (/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(p) && p !== 'children' && p !== 'className') {
          props.push({ name: p, required: false, type: 'unknown' });
        }
      }
    }

    // PropTypes 降级
    const ptBlock = extractBalancedObjectBlock(content, /\.propTypes\s*=\s*\{/);
    if (ptBlock && props.length === 0) {
      for (const pm of ptBlock.matchAll(/([a-zA-Z_$][a-zA-Z0-9_$]*)\s*:\s*PropTypes\.([a-zA-Z0-9_.]+)/g)) {
        props.push({
          name: pm[1],
          required: pm[2].includes('isRequired'),
          type: pm[2].replace(/\.isRequired$/, ''),
        });
      }
    }

    if (/^[A-Z]/.test(compName) || props.length > 0) {
      found.push({
        name: compName,
        file: relPath,
        framework: 'react',
        props: props.slice(0, 25),
      });
    }
  }

  return found;
}

function extractVueComponent(content, relPath) {
  const compName = deriveComponentName(relPath);
  const props = [];
  const emits = [];

  // 1. defineProps<{ ... }>()
  const tsPropsMatch = content.match(/defineProps\s*<\s*\{([\s\S]*?)\}\s*>\s*\(\s*\)/);
  if (tsPropsMatch) {
    props.push(...parseTsPropsBlock(tsPropsMatch[1]));
  }

  // 2. defineProps(['a', 'b'])
  if (props.length === 0) {
    const arrMatch = content.match(/defineProps\s*\(\s*\[([\s\S]*?)\]\s*\)/);
    if (arrMatch) {
      for (const m of arrMatch[1].matchAll(/["']([a-zA-Z0-9_-]+)["']/g)) {
        props.push({ name: m[1], required: false, type: 'unknown' });
      }
    }
  }

  // 3. Options API props: { ... }
  if (props.length === 0) {
    const optBlock = extractBalancedObjectBlock(content, /\bprops\s*:\s*\{/);
    if (optBlock) {
      for (const m of optBlock.matchAll(/(?:^|\n)\s*([a-zA-Z_$][a-zA-Z0-9_$]*)\s*:\s*(?:\{([^}]*)\}|([A-Z][A-Za-z]+))/g)) {
        const propName = m[1];
        const inner = m[2] || '';
        const directType = m[3] || '';
        const typeM = inner.match(/\btype\s*:\s*([A-Za-z0-9_[\],\s]+)/);
        const reqM = inner.match(/\brequired\s*:\s*true/);
        props.push({
          name: propName,
          required: Boolean(reqM),
          type: (typeM ? typeM[1].trim() : directType) || 'unknown',
        });
      }
    }
  }

  // 4. emits
  const emitsArr = content.match(/(?:defineEmits\s*\(|emits\s*:)\s*\[([\s\S]*?)\]/);
  if (emitsArr) {
    for (const m of emitsArr[1].matchAll(/["']([a-zA-Z0-9_:-]+)["']/g)) {
      emits.push(m[1]);
    }
  }

  return [
    {
      name: compName,
      file: relPath,
      framework: 'vue',
      props: props.slice(0, 25),
      ...(emits.length > 0 ? { emits: emits.slice(0, 15) } : {}),
    },
  ];
}

function buildImportHint(compName, relPath, subpath) {
  const rel = getPathRelativeToSubpath(relPath, subpath);
  const withoutExt = rel
    .replace(/\/index\.(tsx|jsx|ts|js|vue)$/i, '')
    .replace(/\.d\.ts$|\.(tsx|jsx|ts|js|vue)$/i, '');
  return `import { ${compName} } from '${withoutExt}';`;
}

async function extractComponentInterfaces(provider, files, opts = {}) {
  const subpath = toPosix(opts.subpath || '');
  const maxCompFiles = Math.min(opts.maxComponentFiles || 30, opts.maxFiles || 60);

  const scopedFiles = files.filter((f) => isInSubpath(f, subpath));

  // 1. 建立 Storybook 索引（Story 文件绝不作为组件提取）
  const storyFiles = scopedFiles.filter((f) => /\.stories\.(tsx|jsx|ts|js|mdx)$/i.test(f));
  const storyByCompKey = new Map();
  for (const sf of storyFiles) {
    const base = path.posix
      .basename(sf)
      .replace(/\.stories\.(tsx|jsx|ts|js|mdx)$/i, '')
      .toLowerCase();
    const dirName = path.posix.basename(path.posix.dirname(sf)).toLowerCase();
    if (base && base !== 'index') storyByCompKey.set(base, sf);
    if (dirName && !['stories', 'components', 'atoms', 'ui'].includes(dirName)) {
      if (!storyByCompKey.has(dirName)) storyByCompKey.set(dirName, sf);
    }
  }

  // 2. 筛选真实组件候选文件
  const compCandidates = scopedFiles
    .filter((f) => {
      if (/\.stories\.|\.test\.|\.spec\.|\.mock\./i.test(f)) return false;
      if (/\.(tsx|jsx|vue|svelte)$/i.test(f)) {
        return /(?:^|\/)(?:components|uikit|ui|widgets|atoms|molecules)\//i.test(f);
      }
      if (/\.d\.ts$/i.test(f)) {
        return /(?:^|\/)(?:components|uikit|types)\//i.test(f);
      }
      return false;
    })
    .map((f) => {
      const nameKey = deriveComponentName(f).toLowerCase();
      const hasStory = storyByCompKey.has(nameKey);
      return {
        file: f,
        score: scoreComponentFile(f) + (hasStory ? 50 : 0),
      };
    })
    .sort((a, b) => b.score - a.score || a.file.localeCompare(b.file))
    .slice(0, maxCompFiles);

  const extracted = [];
  await mapWithConcurrency(
    compCandidates,
    async ({ file, score }) => {
      const content = await provider.readFile(file);
      if (!content) return;
      let items = [];
      if (/\.vue$/i.test(file)) {
        items = extractVueComponent(content, file);
      } else {
        items = extractReactOrDtsComponents(content, file);
      }
      for (const item of items) {
        const key = item.name.toLowerCase();
        const dirKey = path.posix.basename(path.posix.dirname(file)).toLowerCase();
        const storyFile = storyByCompKey.get(key) || storyByCompKey.get(dirKey) || null;
        extracted.push({
          ...item,
          importHint: buildImportHint(item.name, file, subpath),
          hasStory: Boolean(storyFile),
          ...(storyFile ? { storyFile } : {}),
          priorityScore: score + (storyFile ? 50 : 0),
        });
      }
    },
    DEFAULT_CONCURRENCY
  );

  // 去重（同名组件优先保留 hasStory 且 props 更全的）
  const dedupMap = new Map();
  for (const comp of extracted) {
    const key = `${comp.name.toLowerCase()}::${comp.framework}`;
    const existing = dedupMap.get(key);
    if (
      !existing ||
      (comp.hasStory && !existing.hasStory) ||
      (comp.hasStory === existing.hasStory && comp.props.length > existing.props.length)
    ) {
      dedupMap.set(key, comp);
    }
  }

  const components = Array.from(dedupMap.values())
    .sort((a, b) => {
      if (a.hasStory !== b.hasStory) return a.hasStory ? -1 : 1;
      if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
      return a.name.localeCompare(b.name);
    })
    .slice(0, 80);

  const coveredComponents = components.filter((c) => c.hasStory).map((c) => c.name);

  return {
    scannedComponentFiles: compCandidates.length,
    totalComponents: components.length,
    storybook: {
      detected: storyFiles.length > 0,
      storyCount: storyFiles.length,
      coveredComponents,
    },
    components,
  };
}

// ============================================================
// 4. 多模式路由图谱提取
// ============================================================
function normalizeRoutePath(p) {
  let out = String(p || '').trim();
  if (!out) return '/';
  out = out.replace(/\/+/g, '/');
  if (!out.startsWith('/')) out = '/' + out;
  if (out.length > 1 && out.endsWith('/')) out = out.slice(0, -1);
  return out;
}

function joinRoutePaths(parent, child) {
  if (!child) return normalizeRoutePath(parent);
  if (child.startsWith('/')) return normalizeRoutePath(child);
  const base = parent === '/' ? '' : parent.replace(/\/+$/, '');
  return normalizeRoutePath(`${base}/${child}`);
}

/**
 * 解析 JS/TS 路由对象数组（支持嵌套 children / routes 路径拼接）
 */
function parseJsRouteObjects(content, filePath) {
  // 过滤无路由表特征的同名算法文件（如 manhattan/router）
  const hasRouteSignature =
    /\bpath\s*:\s*["'`]/.test(content) &&
    /\b(?:component|element|children|routes|redirect|lazy|index)\s*:/.test(content);
  if (!hasRouteSignature) return [];

  const routes = [];
  // 轻量递归解析对象字面量中的 path / component / children|routes
  const len = content.length;

  function scanBlock(startIdx, endIdx, parentPath) {
    let i = startIdx;
    while (i < endIdx) {
      const openIdx = content.indexOf('{', i);
      if (openIdx === -1 || openIdx >= endIdx) break;
      // 找配对 }
      let depth = 0;
      let inStr = null;
      let escaped = false;
      let closeIdx = -1;
      for (let j = openIdx; j < endIdx; j++) {
        const ch = content[j];
        if (escaped) { escaped = false; continue; }
        if (ch === '\\') { escaped = true; continue; }
        if (inStr) { if (ch === inStr) inStr = null; continue; }
        if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }
        if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth === 0) {
            closeIdx = j;
            break;
          }
        }
      }
      if (closeIdx === -1) break;

      const objText = content.slice(openIdx + 1, closeIdx);
      // 仅匹配当前对象顶层的 path（粗略截断到首个 children/routes 数组前）
      const childArrMatch = /\b(?:children|routes)\s*:\s*\[/.exec(objText);
      const headerText = childArrMatch ? objText.slice(0, childArrMatch.index) : objText;
      const pathMatch = headerText.match(/\bpath\s*:\s*["'`]([^"'`]+)["'`]/);
      const compMatch = headerText.match(/\b(?:component|element)\s*:\s*(?:<([A-Z][A-Za-z0-9_]*)|([A-Z][A-Za-z0-9_]*)|\(\)\s*=>\s*import\(\s*["'`]([^"'`]+)["'`]\))/);

      let currentFullPath = parentPath;
      if (pathMatch) {
        currentFullPath = joinRoutePaths(parentPath, pathMatch[1]);
        routes.push({
          path: currentFullPath,
          file: filePath,
          component: compMatch ? (compMatch[1] || compMatch[2] || compMatch[3]) : null,
          type: 'js-route-config',
          dynamic: /[:[*]|\[/.test(currentFullPath),
        });
      }

      if (childArrMatch) {
        const arrStart = openIdx + 1 + childArrMatch.index + childArrMatch[0].length;
        // 找到该数组配对的 ]
        let arrDepth = 1;
        let arrEnd = closeIdx;
        let inStr2 = null;
        let esc2 = false;
        for (let k = arrStart; k < closeIdx; k++) {
          const ch = content[k];
          if (esc2) { esc2 = false; continue; }
          if (ch === '\\') { esc2 = true; continue; }
          if (inStr2) { if (ch === inStr2) inStr2 = null; continue; }
          if (ch === '"' || ch === "'" || ch === '`') { inStr2 = ch; continue; }
          if (ch === '[') arrDepth++;
          else if (ch === ']') {
            arrDepth--;
            if (arrDepth === 0) {
              arrEnd = k;
              break;
            }
          }
        }
        scanBlock(arrStart, arrEnd, currentFullPath);
      }

      i = closeIdx + 1;
    }
  }

  scanBlock(0, len, '');
  return routes;
}

function parseJsxRoutes(content, filePath) {
  const routes = [];
  for (const m of content.matchAll(/<Route\b[^>]*\bpath\s*=\s*["'`]([^"'`]+)["'`][^>]*>/g)) {
    const tag = m[0];
    const rPath = normalizeRoutePath(m[1]);
    const compM = tag.match(/\b(?:element|component)\s*=\s*\{\s*<?([A-Z][A-Za-z0-9_]*)/);
    routes.push({
      path: rPath,
      file: filePath,
      component: compM ? compM[1] : null,
      type: 'jsx-route',
      dynamic: /[:*]/.test(rPath),
    });
  }
  return routes;
}

async function extractRoutes(provider, files, opts = {}) {
  const subpath = toPosix(opts.subpath || '');
  const scopedFiles = files.filter((f) => isInSubpath(f, subpath));
  const routes = [];
  const detectedModes = new Set();

  // 1. 文件系统目录路由：Next.js Pages Router / App Router / Nuxt pages/
  for (const f of scopedFiles) {
    const rel = getPathRelativeToSubpath(f, subpath);

    // Next.js Pages Router
    const nextPageM = rel.match(/^(?:src\/)?pages\/(.+)\.(tsx|jsx|ts|js)$/);
    if (nextPageM) {
      const inner = nextPageM[1];
      if (
        inner.startsWith('api/') ||
        inner === 'api' ||
        /(?:^|\/)(?:_app|_document|_error|404|500)$/.test(inner) ||
        /\.test$|\.spec$|\.stories$/.test(inner)
      ) {
        continue;
      }
      detectedModes.add('nextjs-pages');
      const cleaned = inner.replace(/(?:^|\/)index$/, '') || '/';
      const routePath = normalizeRoutePath(cleaned);
      routes.push({
        path: routePath,
        file: f,
        component: deriveComponentName(f),
        type: 'nextjs-pages',
        dynamic: /\[.+\]/.test(routePath),
      });
      continue;
    }

    // Next.js App Router
    const nextAppM = rel.match(/^(?:src\/)?app\/(?:(.+)\/)?page\.(tsx|jsx|ts|js)$/);
    if (nextAppM) {
      detectedModes.add('nextjs-app');
      const segs = (nextAppM[1] || '')
        .split('/')
        .filter((s) => s && !/^\(.+\)$/.test(s));
      const routePath = normalizeRoutePath(segs.join('/'));
      routes.push({
        path: routePath,
        file: f,
        component: 'Page',
        type: 'nextjs-app',
        dynamic: /\[.+\]/.test(routePath),
      });
      continue;
    }

    // Nuxt pages/
    const nuxtM = rel.match(/^pages\/(.+)\.vue$/);
    if (nuxtM) {
      detectedModes.add('nuxt-pages');
      const cleaned = nuxtM[1].replace(/(?:^|\/)index$/, '') || '/';
      const routePath = normalizeRoutePath(cleaned);
      routes.push({
        path: routePath,
        file: f,
        component: deriveComponentName(f),
        type: 'nuxt-pages',
        dynamic: /\[.+\]|_/.test(routePath),
      });
    }
  }

  // 2. JS/TS 路由配置文件 & JSX <Route>
  const routeConfigFiles = scopedFiles
    .filter((f) => {
      if (/\.(test|spec|stories|d)\.(ts|tsx|js|jsx)$/i.test(f)) return false;
      return /(?:^|\/)(?:routes?|router)(?:\/[^/]+)?\.(ts|tsx|js|jsx)$/i.test(f) ||
        /\/modules\/[^/]+\/routes?\.(ts|tsx|js|jsx)$/i.test(f);
    })
    .slice(0, 16);

  await mapWithConcurrency(
    routeConfigFiles,
    async (file) => {
      const content = await provider.readFile(file);
      if (!content) return;
      const jsRoutes = parseJsRouteObjects(content, file);
      if (jsRoutes.length > 0) {
        detectedModes.add('js-route-config');
        routes.push(...jsRoutes);
      }
      const jsxRoutes = parseJsxRoutes(content, file);
      if (jsxRoutes.length > 0) {
        detectedModes.add('jsx-route');
        routes.push(...jsxRoutes);
      }
    },
    DEFAULT_CONCURRENCY
  );

  // 去重并排序
  const dedup = new Map();
  for (const r of routes) {
    if (!dedup.has(r.path)) dedup.set(r.path, r);
  }
  const finalRoutes = Array.from(dedup.values())
    .sort((a, b) => a.path.localeCompare(b.path))
    .slice(0, 120);

  return {
    modes: Array.from(detectedModes),
    totalRoutes: finalRoutes.length,
    routes: finalRoutes,
  };
}

// ============================================================
// 5. 宿主工程规范指针感知（严控 <= 2 KB）
// ============================================================
async function extractDocsHints(provider, files, opts = {}) {
  const subpath = toPosix(opts.subpath || '');
  const isDocTarget = (target) =>
    /^(?:AGENTS|CLAUDE)\.md$/i.test(target) ||
    /^\.cursorrules$/i.test(target) ||
    /^\.design-pack\/rules\.md$/i.test(target) ||
    /^docs\/(?:design-system|standards|ui|frontend)\/.*\.md$/i.test(target);

  const subDocs = subpath
    ? files.filter((f) => {
        const clean = toPosix(f);
        if (!isInSubpath(clean, subpath)) return false;
        return isDocTarget(getPathRelativeToSubpath(clean, subpath));
      })
    : [];

  // 若指定了 subpath 且子包内已有规范文档，优先仅读取子包规范，避免根老包规范干扰新子包
  const docCandidates = (subDocs.length > 0
    ? subDocs
    : files.filter((f) => {
        const clean = toPosix(f);
        const rel = getPathRelativeToSubpath(clean, subpath);
        const target = isInSubpath(clean, subpath) ? rel : clean;
        return isDocTarget(target);
      })
  ).slice(0, 8);

  const docs = [];
  const highlights = [];
  let totalBytes = 0;

  const HINT_KEYWORDS = /(?:组件|component|antd|element|tailwind|token|主题|theme|样式|style|禁止|严禁|必须|优先|不要|do not|must|never|prefer|common\/components|uikit)/i;

  for (const docFile of docCandidates) {
    docs.push(docFile);
    if (totalBytes >= MAX_DOCS_HINTS_BYTES - 120) continue;
    const content = await provider.readFile(docFile);
    if (!content) continue;

    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim().replace(/^[-*>\d.]+\s*/, '');
      if (trimmed.length < 10 || trimmed.length > 180) continue;
      if (trimmed.startsWith('```') || trimmed.startsWith('|')) continue;
      if (!HINT_KEYWORDS.test(trimmed)) continue;

      const entry = `[${docFile}] ${trimmed}`;
      const entryBytes = Buffer.byteLength(entry, 'utf8') + 2;
      if (totalBytes + entryBytes > MAX_DOCS_HINTS_BYTES) break;
      if (!highlights.includes(entry)) {
        highlights.push(entry);
        totalBytes += entryBytes;
      }
      if (highlights.length >= 12) break;
    }
  }

  return {
    detected: docs.length > 0,
    files: docs,
    highlights,
    bytes: totalBytes,
  };
}

// ============================================================
// 6. 可选第 6 维：仓库纯图标 .svg 资产提取（排除 logo/banner/illustration/empty）
// ============================================================
const MAX_REPO_ICON_FILES = 40;
const MAX_REPO_ICON_BYTES = 16 * 1024;
const REPO_ICON_EXCLUDE_RE =
  /(?:^|\/)(?:node_modules|dist|build|coverage|__tests__|__mocks__|public\/images)(?:\/|$)|(?:logo|brand|banner|illustration|empty|avatar|background|hero|poster|qrcode|splash)/i;
const REPO_ICON_INCLUDE_RE =
  /(?:^|\/)(?:icons?|svgs?|svg-icons?|assets\/icons?|assets\/svgs?|components\/icons?)\/[^/]+\.svg$/i;

function sanitizeRepoSvgIcon(rawSvg, filePath) {
  const trimmed = String(rawSvg || '').trim();
  if (!trimmed || !/<svg\b/i.test(trimmed)) return null;
  const svgMatch = trimmed.match(/<svg\b[\s\S]*?<\/svg>/i);
  if (!svgMatch) return null;

  let sanitized = svgMatch[0]
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\s+on[a-z]+="[^"]*"/gi, '')
    .trim();

  // 检查显式尺寸，排除 >64px 的插画/大图
  const wMatch = sanitized.match(/\bwidth="([\d.]+)(?:px)?"/i);
  const hMatch = sanitized.match(/\bheight="([\d.]+)(?:px)?"/i);
  const wNum = wMatch ? parseFloat(wMatch[1]) : null;
  const hNum = hMatch ? parseFloat(hMatch[1]) : null;
  if ((wNum && wNum > 64) || (hNum && hNum > 64)) return null;

  const openTagMatch = sanitized.match(/^<svg\b[^>]*>/i);
  if (openTagMatch) {
    const openTag = openTagMatch[0];
    const hasRootPaint = /\b(?:fill|stroke)\s*=/i.test(openTag);
    const hasInnerPaint = /\b(?:fill|stroke)\s*=\s*["'](?!none|currentColor)[^"']+["']/i.test(sanitized.slice(openTag.length));
    if (!hasRootPaint && !hasInnerPaint) {
      sanitized = openTag.replace(/>$/, ' fill="currentColor">') + sanitized.slice(openTag.length);
    }
  }

  const hash = crypto.createHash('sha256').update(sanitized).digest('hex').slice(0, 12);
  // 重写内部 id 避免同页 defs 冲突
  const idMap = new Map();
  let nextIdx = 0;
  let rewritten = sanitized.replace(/\bid="([^"]+)"/g, (full, oldId) => {
    const newId = `mdss-${hash.slice(0, 8)}-${nextIdx++}`;
    idMap.set(oldId, newId);
    return `id="${newId}"`;
  });
  for (const [oldId, newId] of idMap.entries()) {
    const esc = oldId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    rewritten = rewritten
      .replace(new RegExp(`url\\(#${esc}\\)`, 'g'), `url(#${newId})`)
      .replace(new RegExp(`href="#${esc}"`, 'g'), `href="#${newId}"`)
      .replace(new RegExp(`xlink:href="#${esc}"`, 'g'), `xlink:href="#${newId}"`);
  }

  const vbMatch = rewritten.match(/\bviewBox="([^"]+)"/i);
  const width = wNum ? Math.round(wNum) : 20;
  const height = hNum ? Math.round(hNum) : 20;
  const viewBox = vbMatch ? vbMatch[1] : `0 0 ${width} ${height}`;
  const baseName = path.posix.basename(toPosix(filePath), '.svg');
  const slug =
    baseName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'icon';
  const id = `icon-${slug}-${hash.slice(0, 6)}`;

  return {
    id,
    hash,
    slug,
    viewBox,
    width,
    height,
    svgHtml: rewritten,
    file: toPosix(filePath),
  };
}

async function extractSvgIcons(provider, files, opts = {}) {
  const subpath = toPosix(opts.subpath || '');
  const maxIconFiles = opts.maxIconFiles || MAX_REPO_ICON_FILES;

  const candidates = files
    .map((f) => toPosix(f))
    .filter((f) => /\.svg$/i.test(f))
    .filter((f) => isInSubpath(f, subpath))
    .filter((f) => !REPO_ICON_EXCLUDE_RE.test(f))
    .filter((f) => REPO_ICON_INCLUDE_RE.test(f) || /icon/i.test(path.posix.basename(f)))
    .sort((a, b) => {
      const aInDir = REPO_ICON_INCLUDE_RE.test(a) ? 0 : 1;
      const bInDir = REPO_ICON_INCLUDE_RE.test(b) ? 0 : 1;
      if (aInDir !== bInDir) return aInDir - bInDir;
      return a.localeCompare(b);
    })
    .slice(0, maxIconFiles);

  if (candidates.length === 0) {
    return { scannedSvgFiles: 0, totalIcons: 0, icons: [] };
  }

  const seenHashes = new Set();
  const icons = [];

  await mapWithConcurrency(
    candidates,
    async (filePath) => {
      const raw = await provider.readFile(filePath).catch(() => null);
      if (!raw || Buffer.byteLength(raw, 'utf8') > MAX_REPO_ICON_BYTES) return;
      const asset = sanitizeRepoSvgIcon(raw, filePath);
      if (!asset || seenHashes.has(asset.hash)) return;
      seenHashes.add(asset.hash);
      icons.push(asset);
    },
    DEFAULT_CONCURRENCY
  );

  icons.sort((a, b) => a.id.localeCompare(b.id));
  return {
    scannedSvgFiles: candidates.length,
    totalIcons: icons.length,
    icons,
  };
}

// ============================================================
// 统一编排：5 维 + 第 6 维可选图标解耦提取 + Coverage 覆盖度报告
// ============================================================
async function runAllExtractors(provider, opts = {}) {
  const meta = await provider.getMeta();
  const files = await provider.listFiles();
  const coverage = {};

  async function safeRun(key, fn, fallbackVal, countFn) {
    try {
      const data = await fn();
      const count = countFn(data);
      coverage[key] = {
        status: count > 0 ? 'ok' : 'empty',
        count,
      };
      return data;
    } catch (err) {
      coverage[key] = {
        status: 'error',
        count: 0,
        error: err.message,
      };
      return fallbackVal;
    }
  }

  const workspace = await safeRun(
    'stack',
    () => extractWorkspaceAndStack(provider, files, opts),
    {
      isMonorepo: false,
      workspacePatterns: [],
      packages: [],
      activePackage: null,
      stack: { frameworks: ['Unknown'], uiLibraries: ['Custom / Native'], styling: ['Standard CSS'], fonts: [], icons: [], chartLibraries: [], domainLibraries: [], domainLibrariesByCategory: {} },
      mdssStack: 'html',
      compositeStackLabel: 'html',
      dependencyCount: 0,
    },
    (d) => d.dependencyCount || (d.packages ? d.packages.length : 0)
  );

  const tokens = await safeRun(
    'tokens',
    () => extractStyleTokens(provider, files, opts),
    {
      scannedStyleFiles: 0,
      totalLightTokens: 0,
      totalDarkTokens: 0,
      mdssTokenUpdates: {},
      mappedDetails: [],
      rawTokens: {},
      darkTokens: {},
    },
    (d) => d.totalLightTokens + d.totalDarkTokens
  );

  const components = await safeRun(
    'components',
    () => extractComponentInterfaces(provider, files, opts),
    {
      scannedComponentFiles: 0,
      totalComponents: 0,
      storybook: { detected: false, storyCount: 0, coveredComponents: [] },
      components: [],
    },
    (d) => d.totalComponents
  );

  const routes = await safeRun(
    'routes',
    () => extractRoutes(provider, files, opts),
    { modes: [], totalRoutes: 0, routes: [] },
    (d) => d.totalRoutes
  );

  const docsHints = await safeRun(
    'docsHints',
    () => extractDocsHints(provider, files, opts),
    { detected: false, files: [], highlights: [], bytes: 0 },
    (d) => d.files.length
  );

  const icons = await safeRun(
    'icons',
    () => extractSvgIcons(provider, files, opts),
    { scannedSvgFiles: 0, totalIcons: 0, icons: [] },
    (d) => d.totalIcons
  );

  return {
    meta,
    totalIndexedFiles: files.length,
    coverage,
    workspace,
    tokens,
    components,
    routes,
    docsHints,
    icons,
  };
}

module.exports = {
  extractWorkspaceAndStack,
  extractStyleTokens,
  extractThemeConfigTokens,
  mapResolvedTokensToMdss,
  parseCssLengthToPx,
  extractComponentInterfaces,
  extractRoutes,
  extractDocsHints,
  extractSvgIcons,
  runAllExtractors,
  parseTsPropsBlock,
  resolveTokenValue,
  colorToMdssHsl,
};
