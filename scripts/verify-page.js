#!/usr/bin/env node

/**
 * MDSS Verify Page — 页面级静态与“防 AI 廉价感”自动质检员
 * ============================================================
 * 纯原生 Node.js（零第三方依赖）。
 * 面向 Agent 产出的目标业务页面（TSX / JSX / HTML），动态加载通用底座
 * 与目标产品档案的 check-manifest.json，输出带精准行号与修复建议的报告：
 *   - P0（阻断级）：多 Primary 按钮、AI 廉价双色渐变、Emoji 充当图标、
 *                   假指标/Lorem 占位文案、幽灵 CSS 变量、错版/非法 Tailwind 类名
 *   - P1（建议级）：硬编码原始 Tailwind 色阶、内联裸 Hex 色值、
 *                   数据列表页缺失骨架屏/空状态提示
 */

const fs = require('fs');
const path = require('path');
const { resolveStack, inferStackFromFile } = require('./lib/adapters');
const { checkShellSnapshotGate } = require('./lib/verify-receipts');

const REPO_ROOT = path.resolve(__dirname, '..');
const PRIMITIVES_CSS = path.join(REPO_ROOT, '01-primitives', 'primitives.css');
const SEMANTIC_CSS = path.join(REPO_ROOT, '02-semantic', 'semantic.css');

const SLOP_EMOJI_RE = /[✨🚀🎯⚡🔥💡📈🎨🛡️🌟💪🎉👋🙌✅⭐🏆]/u;
const FAKE_COPY_PATTERNS = [
  { re: /\blorem\s+ipsum\b/i, label: 'Lorem ipsum 占位文案' },
  { re: /\bplaceholder\s+text\b/i, label: 'Placeholder text 占位文案' },
  { re: /\bsample\s+content\b/i, label: 'Sample content 占位文案' },
  { re: /\bfeature\s+(one|two|three|1|2|3)\b/i, label: 'Feature one/two/three 模板占位词' },
  { re: /\b(?:10|100)[x×]\s+(?:faster|better|easier)\b/i, label: '编造夸大指标 (10x/100x faster)' },
  { re: /\b99\.9+%\s+uptime\b/i, label: '编造夸大指标 (99.9%+ uptime)' },
];

const SLOP_GRADIENT_RE =
  /bg-gradient-to-[a-z]+\s+[^"'`]*(?:from-(?:purple|violet|indigo)-\d+[^"'`]*to-(?:blue|pink|fuchsia|cyan)-\d+|from-(?:blue|sky)-\d+[^"'`]*to-(?:cyan|teal|indigo|purple)-\d+)|linear-gradient\([^)]*(?:purple|violet|#6366f1|#4f46e5|#8b5cf6|#a855f7)/i;

const INVALID_TW_RE = /\b(py-0\.2|px-0\.2|shadow-2xs|shadow-xs)\b/;

const HARDCODED_TW_COLOR_RE =
  /\b(?:bg|text|border|ring|from|to|via|divide|fill|stroke)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-[0-9]{2,3}\b/g;

function loadAllowedTokens(productId = 'moark', repoRoot = REPO_ROOT) {
  const pool = new Set();

  // 1. 加载基元 CSS 变量
  const primPath = path.join(repoRoot, '01-primitives', 'primitives.css');
  if (fs.existsSync(primPath)) {
    const raw = fs.readFileSync(primPath, 'utf8');
    for (const m of raw.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)) {
      pool.add(m[1]);
    }
  }

  // 2. 加载指定产品档案的 check-manifest.json（优先）或回退全局 semantic.css
  const checkManifestPath = path.join(repoRoot, 'products', productId, 'generated', 'check-manifest.json');
  if (fs.existsSync(checkManifestPath)) {
    const cm = JSON.parse(fs.readFileSync(checkManifestPath, 'utf8'));
    (cm.allowedSemanticTokens || cm.allowedTokens || []).forEach((t) => pool.add(t));
  } else {
    const semPath = path.join(repoRoot, '02-semantic', 'semantic.css');
    if (fs.existsSync(semPath)) {
      const raw = fs.readFileSync(semPath, 'utf8');
      for (const m of raw.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)) {
        pool.add(m[1]);
      }
    }
  }

  return pool;
}

const BARE_HSL_TRIPLET_RE = /^\d+(?:\.\d+)?\s+\d+(?:\.\d+)?%\s+\d+(?:\.\d+)?%(?:\s*\/\s*[\d.%]+)?$/;
const FULL_CSS_COLOR_RE = /^(?:#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\([\s\S]*\)|transparent|currentcolor)$/i;

function parseCssVarDecls(cssText) {
  const map = {};
  if (!cssText) return map;
  const stripped = cssText.replace(/\/\*[\s\S]*?\*\//g, '');
  // 优先保留首次定义（即 :root 浅色定义），避免 .dark 覆盖基础格式判断
  for (const m of stripped.matchAll(/(--[a-zA-Z0-9_-]+)\s*:\s*([^;{}]+);/g)) {
    const key = m[1].trim();
    const val = m[2].replace(/\s+/g, ' ').trim();
    if (!(key in map)) {
      map[key] = val;
    }
  }
  return map;
}

function resolveSimpleVarRef(rawValue, rawMap, depth = 0, visited = new Set()) {
  if (!rawValue || depth > 8) return String(rawValue || '').trim();
  const s = String(rawValue).trim();
  const m = s.match(/^var\(\s*(--[a-zA-Z0-9_-]+)\s*(?:,\s*([\s\S]+))?\)$/);
  if (!m) return s;
  const target = m[1];
  const fallback = m[2] ? m[2].trim() : '';
  if (visited.has(target)) return s;
  if (target in rawMap) {
    const nextVisited = new Set(visited);
    nextVisited.add(target);
    return resolveSimpleVarRef(rawMap[target], rawMap, depth + 1, nextVisited);
  }
  if (fallback) {
    return resolveSimpleVarRef(fallback, rawMap, depth + 1, visited);
  }
  return s;
}

/**
 * 解析当前产品档案（semantic.css + primitives.css）中每个 CSS 变量的实际值形态：
 *   - 'hsl-triplet': 裸 HSL 三元组（如 "228 82% 55%"），必须包裹 hsl(var(--...)) 使用
 *   - 'css-color':   完整 CSS 颜色（如 "#16a34a" / "var(--green-600)" / "hsl(...)"），严禁再套 hsl(...)
 *   - 'other':       非颜色 Token（尺寸、字体、阴影、时长等）
 */
function loadSemanticTokenKinds(productId = 'moark', repoRoot = REPO_ROOT) {
  const rawMap = {};
  const primPath = path.join(repoRoot, '01-primitives', 'primitives.css');
  if (fs.existsSync(primPath)) {
    Object.assign(rawMap, parseCssVarDecls(fs.readFileSync(primPath, 'utf8')));
  }
  const productSemPath = path.join(repoRoot, 'products', productId, 'generated', 'semantic.css');
  const fallbackSemPath = path.join(repoRoot, '02-semantic', 'semantic.css');
  const semPath = fs.existsSync(productSemPath) ? productSemPath : fallbackSemPath;
  if (fs.existsSync(semPath)) {
    const semDecls = parseCssVarDecls(fs.readFileSync(semPath, 'utf8'));
    Object.assign(rawMap, semDecls);
  }

  const kinds = {};
  for (const [tok, raw] of Object.entries(rawMap)) {
    const resolved = resolveSimpleVarRef(raw, rawMap);
    let kind = 'other';
    if (BARE_HSL_TRIPLET_RE.test(resolved)) {
      kind = 'hsl-triplet';
    } else if (FULL_CSS_COLOR_RE.test(resolved)) {
      kind = 'css-color';
    }
    kinds[tok] = { kind, raw, resolved };
  }
  return kinds;
}

function loadProductDefaultLocale(productId = 'moark', repoRoot = REPO_ROOT) {
  const manifestPath = path.join(repoRoot, 'products', productId, 'manifest.json');
  if (!fs.existsSync(manifestPath)) return null;
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    return manifest && typeof manifest.defaultLocale === 'string' ? manifest.defaultLocale.trim() : null;
  } catch {
    return null;
  }
}

function loadProductDefaultStack(productId = 'moark', repoRoot = REPO_ROOT) {
  const manifestPath = path.join(repoRoot, 'products', productId, 'manifest.json');
  if (!fs.existsSync(manifestPath)) return null;
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (manifest && typeof manifest.defaultStack === 'string' && manifest.defaultStack.trim()) {
      return resolveStack(manifest.defaultStack.trim());
    }
  } catch {
    return null;
  }
  return null;
}

function resolveEffectiveStackForFile(explicitStack, filePath, content, productId, repoRoot) {
  if (explicitStack) {
    return { stackMeta: resolveStack(explicitStack), stackSource: 'explicit' };
  }
  const inferred = inferStackFromFile(filePath, content);
  const manifestStack = loadProductDefaultStack(productId, repoRoot);
  if (manifestStack && manifestStack.framework === inferred.framework) {
    // 若文件内容未显式命中其他具体 UI 库，或与 manifest.defaultStack 同框架且为通用默认推断，则继承 manifest.defaultStack
    if (inferred.id === 'react-tailwind' || inferred.id === 'vue-tailwind' || inferred.id === manifestStack.id) {
      return { stackMeta: manifestStack, stackSource: 'manifest-default' };
    }
  }
  return { stackMeta: inferred, stackSource: 'inferred' };
}

function normalizeHexBase6(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{8}$/.test(s)) return s.slice(0, 7);
  if (/^#[0-9a-f]{3}$/.test(s)) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  }
  return null;
}

function loadProductChartingPolicy(productId = 'moark', repoRoot = REPO_ROOT) {
  const empty = { colorMode: 'token', fixedPalette: new Set() };
  const manifestPath = path.join(repoRoot, 'products', productId, 'manifest.json');
  if (!fs.existsSync(manifestPath)) return empty;
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const charting = manifest && manifest.charting;
    if (!charting || charting.colorMode !== 'fixed' || !Array.isArray(charting.fixedPalette)) {
      return empty;
    }
    const palette = new Set(
      charting.fixedPalette
        .map((c) => normalizeHexBase6(c))
        .filter(Boolean)
    );
    return {
      colorMode: palette.size > 0 ? 'fixed' : 'token',
      fixedPalette: palette,
    };
  } catch {
    return empty;
  }
}

function loadProductInteractionExpectations(productId = 'moark', repoRoot = REPO_ROOT) {
  const empty = {
    hasContainerChildLinkage: false,
    hasTableRowHover: false,
    hasClickStateToggle: false,
    hasInputFocus: false,
  };
  const interactionsPath = path.join(repoRoot, 'products', productId, 'source', 'interactions.json');
  if (!fs.existsSync(interactionsPath)) return empty;
  try {
    const data = JSON.parse(fs.readFileSync(interactionsPath, 'utf8'));
    const sum = data && data.summary ? data.summary : null;
    if (sum) {
      return {
        hasContainerChildLinkage: Boolean(sum.hasContainerChildLinkage),
        hasTableRowHover: Boolean(sum.hasTableRowHover),
        hasClickStateToggle: Boolean(sum.hasClickStateToggle),
        hasInputFocus: Boolean(sum.hasInputFocus),
      };
    }
    // 向后兼容旧版 interactions.json 结构
    const cch = data && data.hoverStates && data.hoverStates.cardCompoundHover;
    return { ...empty, hasContainerChildLinkage: Boolean(cch && cch.hasGroupHoverLinkage) };
  } catch {
    return empty;
  }
}

function loadProductShellMeta(productId = 'moark', repoRoot = REPO_ROOT) {
  const packDir = path.join(repoRoot, 'products', productId);
  const appShellPath = path.join(packDir, 'blocks', 'app-shell.tsx');
  const meta = {
    archetype: null,
    hasAppShell: fs.existsSync(appShellPath),
    hasSideNav: false,
    hasProductDialog: false,
    hasProductSelect: false,
  };
  const manifestPath = path.join(packDir, 'manifest.json');
  if (fs.existsSync(manifestPath)) {
    try {
      const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      meta.archetype = (m && m.layout && m.layout.archetype) || null;
    } catch {
      // ignore
    }
  }
  if (meta.hasAppShell) {
    try {
      const shellSrc = fs.readFileSync(appShellPath, 'utf8');
      meta.hasSideNav = /\bProductSideNav\b/.test(shellSrc);
      if (!meta.archetype) {
        const archMatch = shellSrc.match(/壳层范式:\s*([a-zA-Z0-9_-]+)/);
        if (archMatch) meta.archetype = archMatch[1];
      }
    } catch {
      // ignore
    }
  }
  const feedbackPath = path.join(packDir, 'components', 'feedback.tsx');
  if (fs.existsSync(feedbackPath)) {
    try {
      meta.hasProductDialog = /export\s+function\s+ProductDialog\b/.test(fs.readFileSync(feedbackPath, 'utf8'));
    } catch {
      // ignore
    }
  }
  const formsPath = path.join(packDir, 'components', 'forms.tsx');
  if (fs.existsSync(formsPath)) {
    try {
      meta.hasProductSelect = /export\s+function\s+ProductSelect\b/.test(fs.readFileSync(formsPath, 'utf8'));
    } catch {
      // ignore
    }
  }
  return meta;
}

function stripBlockComments(line, state) {
  let out = '';
  let i = 0;
  let quote = null;
  while (i < line.length) {
    const ch = line[i];
    if (state.inComment) {
      if (ch === '*' && line[i + 1] === '/') {
        state.inComment = false;
        i += 2;
      } else {
        i++;
      }
      continue;
    }
    if (quote) {
      if (ch === '\\' && i + 1 < line.length) {
        out += line.slice(i, i + 2);
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      out += ch;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      // 避免把 JSX 文本中的英文缩写撇号（如 It's / Don't）误判为单引号字符串起始
      if (ch === "'" && i > 0 && /[a-zA-Z0-9]/.test(line[i - 1])) {
        out += ch;
        i++;
        continue;
      }
      quote = ch;
      out += ch;
      i++;
      continue;
    }
    if (ch === '/' && line[i + 1] === '*') {
      state.inComment = true;
      i += 2;
      continue;
    }
    if (ch === '/' && line[i + 1] === '/') {
      // 避免误伤裸写的 https://
      if (i > 0 && line[i - 1] === ':') {
        out += '//';
        i += 2;
        continue;
      }
      return out;
    }
    out += ch;
    i++;
  }
  return out;
}

function extractJsxOpeningTags(content) {
  const tags = [];
  let i = 0;
  const len = content.length;
  let line = 1;
  while (i < len) {
    const ch = content[i];
    if (ch === '\n') {
      line++;
      i++;
      continue;
    }
    // 跳过单行/多行注释
    if (ch === '/' && content[i + 1] === '/') {
      while (i < len && content[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && content[i + 1] === '*') {
      i += 2;
      while (i < len && !(content[i] === '*' && content[i + 1] === '/')) {
        if (content[i] === '\n') line++;
        i++;
      }
      i += 2;
      continue;
    }
    if (ch === '<' && content.slice(i, i + 4) === '<!--') {
      i += 4;
      while (i < len && content.slice(i, i + 3) !== '-->') {
        if (content[i] === '\n') line++;
        i++;
      }
      i += 3;
      continue;
    }
    // 跳过外层字符串/模板字面量，避免文案里的 "<button role='tab'>" 误报
    if (ch === '"' || ch === "'" || ch === '`') {
      const q = ch;
      i++;
      while (i < len) {
        if (content[i] === '\\') {
          i += 2;
          continue;
        }
        if (content[i] === '\n') line++;
        if (content[i] === q) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === '<' && /[a-zA-Z]/.test(content[i + 1] || '')) {
      // 排除比较运算符（如 a<b、arr[0]<len、fn()<x），但放行 return <Tag / case <Tag / yield <Tag 等关键字后的 JSX
      let prevIdx = i - 1;
      while (prevIdx >= 0 && (content[prevIdx] === ' ' || content[prevIdx] === '\t')) prevIdx--;
      const prevCh = prevIdx >= 0 ? content[prevIdx] : '';
      if (/[a-zA-Z0-9_$)\]]/.test(prevCh)) {
        const beforeSlice = content.slice(Math.max(0, prevIdx - 12), prevIdx + 1);
        if (!/\b(?:return|case|yield|await|else|do)$/.test(beforeSlice)) {
          i++;
          continue;
        }
      }
      const start = i;
      const startLine = line;
      let j = i + 1;
      while (j < len && /[a-zA-Z0-9._-]/.test(content[j])) j++;
      const tagName = content.slice(i + 1, j);
      // 标签名后必须是空白、'/'、'>' 或换行，排除 TypeScript 泛型如 Array<string, number>
      if (j < len && !/[\s/>]/.test(content[j])) {
        i++;
        continue;
      }
      let braceDepth = 0;
      let quote = null;
      let aborted = false;
      let scanLine = line;
      while (j < len) {
        const c = content[j];
        if (c === '\n') scanLine++;
        if (quote) {
          if (c === '\\') {
            j += 2;
            continue;
          }
          if (c === quote) quote = null;
        } else {
          if (c === '"' || c === "'" || c === '`') quote = c;
          else if (c === '{') braceDepth++;
          else if (c === '}') braceDepth = Math.max(0, braceDepth - 1);
          else if (c === ';' && braceDepth === 0) {
            aborted = true;
            break;
          } else if (c === '>' && braceDepth === 0) {
            tags.push({ tagName, raw: content.slice(start, j + 1), line: startLine });
            j++;
            break;
          }
        }
        j++;
      }
      if (aborted) {
        i++;
      } else {
        line = scanLine;
        i = j;
      }
      continue;
    }
    i++;
  }
  return tags;
}

/**
 * 将 Vue SFC 拆分为 template / script / style 片段（附带起始行号偏移），
 * 防止 <script setup lang="ts"> 中的泛型被误判为 HTML 标签。
 */
function splitVueSfc(content) {
  const result = {
    template: null,
    scripts: [],
    styles: [],
  };
  const getStartLine = (index) => content.slice(0, index).split(/\r?\n/).length;

  const tplMatch = content.match(/<template\b[^>]*>([\s\S]*)<\/template>/i);
  if (tplMatch) {
    const innerStart = tplMatch.index + tplMatch[0].indexOf('>') + 1;
    result.template = {
      content: tplMatch[1],
      startLine: getStartLine(innerStart),
    };
  }

  for (const m of content.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    const innerStart = m.index + m[0].indexOf('>') + 1;
    result.scripts.push({
      content: m[1],
      startLine: getStartLine(innerStart),
    });
  }

  for (const m of content.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    const innerStart = m.index + m[0].indexOf('>') + 1;
    result.styles.push({
      content: m[1],
      startLine: getStartLine(innerStart),
    });
  }

  return result;
}

const CORE_BUILTIN_FOCUS_TOKENS = new Set([
  '--focus-border-color',
  '--focus-input-shadow',
  '--focus-ring-width',
  '--focus-ring-offset',
]);

function isAllowedCssVar(tok, tokenPool, allowedPrefixes = []) {
  if (tokenPool.has(tok) || CORE_BUILTIN_FOCUS_TOKENS.has(tok) || tok.startsWith('--radix-')) return true;
  return allowedPrefixes.some((prefix) => tok.startsWith(prefix));
}

function isPrimaryButtonTag(tag, stackId) {
  const { tagName, raw } = tag;
  const lower = tagName.toLowerCase();
  if (stackId === 'vue-element-plus') {
    return lower === 'el-button' && /\btype\s*=\s*["']primary["']/i.test(raw);
  }
  if (stackId === 'vue-antd') {
    return lower === 'a-button' && /\btype\s*=\s*["']primary["']/i.test(raw);
  }
  if (stackId === 'react-antd') {
    return tagName === 'Button' && /\btype\s*=\s*(?:["']primary["']|\{\s*["']primary["']\s*\})/.test(raw);
  }
  if (stackId === 'html') {
    return (
      (lower === 'button' || lower === 'a') &&
      (/\bdata-variant\s*=\s*["']primary["']/i.test(raw) ||
        /\bclass\s*=\s*["'][^"']*\bbtn-primary\b/i.test(raw))
    );
  }
  return (
    (tagName === 'Button' && /\bvariant\s*=\s*(?:["']default["']|\{\s*["']default["']\s*\})/.test(raw)) ||
    (lower === 'button' && /\bbg-primary\b/.test(raw))
  );
}

/**
 * 校验单个页面文件内容
 */
function verifyPageContent(
  content,
  {
    filePath = '<inline>',
    absFilePath = null,
    productId = 'moark',
    repoRoot = REPO_ROOT,
    allowedTokens = null,
    semanticTokenKinds = null,
    interactionExpectations = null,
    shellMeta = null,
    locale = null,
    chartPolicy = null,
    allowCustomShell = false,
    skipRenderGate = false,
    _skipShellGateCheck = false,
    stack = null,
  } = {}
) {
  const { stackMeta, stackSource } = resolveEffectiveStackForFile(stack, filePath, content, productId, repoRoot);
  const stackId = stackMeta.id;
  const allowedCssVarPrefixes = Array.isArray(stackMeta.allowedCssVarPrefixes)
    ? stackMeta.allowedCssVarPrefixes
    : [];
  const isTailwindStack = ['react-tailwind', 'nextjs', 'vue-tailwind'].includes(stackId);
  const isVueFile = /\.vue$/i.test(filePath) || stackMeta.framework === 'vue';
  const isHtmlFile = /\.html?$/i.test(filePath) || stackId === 'html';
  const vueSfc = isVueFile ? splitVueSfc(content) : null;

  const tokenPool = allowedTokens || loadAllowedTokens(productId, repoRoot);
  const tokenKinds = semanticTokenKinds || loadSemanticTokenKinds(productId, repoRoot);
  const interactionsExp = interactionExpectations || loadProductInteractionExpectations(productId, repoRoot);
  const resolvedShellMeta = shellMeta || loadProductShellMeta(productId, repoRoot);
  const effectiveLocale = locale || loadProductDefaultLocale(productId, repoRoot);
  const resolvedChartPolicy = chartPolicy
    ? {
        colorMode: chartPolicy.colorMode === 'fixed' ? 'fixed' : 'token',
        fixedPalette: new Set(
          (chartPolicy.fixedPalette instanceof Set
            ? Array.from(chartPolicy.fixedPalette)
            : Array.isArray(chartPolicy.fixedPalette)
              ? chartPolicy.fixedPalette
              : []
          )
            .map((c) => normalizeHexBase6(String(c)))
            .filter(Boolean)
        ),
      }
    : loadProductChartingPolicy(productId, repoRoot);
  const findings = [];
  const lines = content.split(/\r?\n/);
  const commentState = { inComment: false };

  let inSvg = false;
  let inStyleBlock = false;
  const primaryButtonLines = [];
  const hardcodedColorHits = [];
  const rawHexHits = [];
  const cjkUiHits = [];
  const redactedPlaceholderHits = [];

  lines.forEach((rawLine, idx) => {
    const lineNo = idx + 1;
    const line = stripBlockComments(rawLine, commentState);
    if (!line.trim()) return;

    if (/<svg\b/i.test(line)) inSvg = true;
    if (/<style\b/i.test(line)) inStyleBlock = true;

    // 收集非注释、非 import/console 行中的中文界面文案，供英文产品档案做 P1 语言一致性校验
    if (!/^\s*import\b/.test(line) && !/\bconsole\.(?:log|warn|error|info)\b/.test(line)) {
      const cjkMatches = line.match(/[\u4e00-\u9fff]+/g);
      if (cjkMatches) {
        const count = cjkMatches.reduce((sum, seg) => sum + seg.length, 0);
        if (count > 0) cjkUiHits.push({ lineNo, count, snippet: rawLine.trim().slice(0, 120) });
      }
    }

    // P1-10 采集：拦截 UI 代码中直接渲染原始脱敏占位标签（[REDACTED_EMAIL] / [REDACTED_PHONE] / [REDACTED_ID_CARD]）
    const redactedMatches = line.match(/\[REDACTED_(?:EMAIL|PHONE|ID_CARD)\]/g);
    if (redactedMatches) {
      redactedPlaceholderHits.push({
        line: lineNo,
        tokens: Array.from(new Set(redactedMatches)),
        snippet: rawLine.trim().slice(0, 120),
      });
    }

    // P0-1: AI 廉价感双色渐变
    const gradMatch = line.match(SLOP_GRADIENT_RE);
    if (gradMatch) {
      findings.push({
        severity: 'P0',
        rule: 'ai-slop-gradient',
        file: filePath,
        line: lineNo,
        message: '检测到典型 AI 廉价感双色渐变（紫蓝/蓝青/靛蓝渐变）',
        fix: '请改用干净的语义底色（bg-background / bg-card / bg-surface-subtle）或单一品牌主色 bg-primary。',
        snippet: rawLine.trim().slice(0, 120),
      });
    }

    // P0-2: Emoji 充当 UI 图标
    if (/<(?:h[1-6]|button|Button|el-button|a-button|li|span|div)[^>]*>[^<]*[✨🚀🎯⚡🔥💡📈🎨🛡️🌟💪🎉👋🙌✅⭐🏆]/u.test(line) ||
        (SLOP_EMOJI_RE.test(line) && /<(?:h[1-6]|button|Button|el-button|a-button|li)\b/.test(line))) {
      findings.push({
        severity: 'P0',
        rule: 'ai-slop-emoji-icon',
        file: filePath,
        line: lineNo,
        message: '检测到使用 Emoji 充当界面/按钮/标题图标',
        fix: '请改用栈对应的统一线性矢量图标库（lucide-react / lucide-vue-next / @element-plus/icons-vue / @ant-design/icons / 内联 SVG）。',
        snippet: rawLine.trim().slice(0, 120),
      });
    }

    // P0-3: 假指标或 Lorem 占位文案
    for (const pat of FAKE_COPY_PATTERNS) {
      if (pat.re.test(line)) {
        findings.push({
          severity: 'P0',
          rule: 'ai-slop-fake-copy',
          file: filePath,
          line: lineNo,
          message: `检测到占位假文案或编造指标：${pat.label}`,
          fix: `请参考 products/${productId}/domain.md 替换为贴合业务的真实数据或清晰标明的空态说明。`,
          snippet: rawLine.trim().slice(0, 120),
        });
      }
    }

    // P0-4: 幽灵 CSS 变量（引用了 var(--xxx) 但未在基元+产品语义表中定义；放行 --radix-* 及栈白名单前缀如 --el-* / --ant-*）
    for (const m of line.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)\s*(?:,|\))/g)) {
      const tok = m[1];
      if (!isAllowedCssVar(tok, tokenPool, allowedCssVarPrefixes)) {
        findings.push({
          severity: 'P0',
          rule: 'ghost-css-var',
          file: filePath,
          line: lineNo,
          message: `引用了当前产品档案「${productId}」(${stackId}) 中不存在的幽灵变量: ${tok}`,
          fix: `请从 products/${productId}/generated/semantic.css 或对应栈桥接变量中选取已注册变量。`,
          snippet: rawLine.trim().slice(0, 120),
        });
      }
    }

    // P0-4b: CSS 变量颜色包装格式错配（如对已是完整色值的 --status-* 再包 hsl(...)，对裸 HSL 三元组误包 rgb(...)，或 Tailwind 任意值漏包 hsl(...)）
    const reportedWrapperTokens = new Set();
    for (const m of line.matchAll(/\b(hsla?|rgba?)\(\s*var\(\s*(--[a-zA-Z0-9_-]+)\s*(?:,[^)]*)?\)/gi)) {
      const fnName = m[1].toLowerCase();
      const tok = m[2];
      const info = tokenKinds[tok];
      if (!info) continue;
      const isHslFn = fnName === 'hsl' || fnName === 'hsla';
      if (info.kind === 'hsl-triplet' && isHslFn) continue;
      const dedupKey = `wrap:${fnName}:${tok}`;
      if (reportedWrapperTokens.has(dedupKey)) continue;
      reportedWrapperTokens.add(dedupKey);
      const statusMatch = tok.match(/^--status-(success|warning|danger|info|neutral|running|pending|processing|error|paused)-(fg|bg|border)$/);
      let message;
      let fix;
      if (info.kind === 'hsl-triplet') {
        message = `非法颜色包装 ${fnName}(var(${tok}))：该变量在「${productId}」中是裸 HSL 三元组 (${info.resolved})，不能套入 ${fnName}(...)`;
        fix = `请改用 hsl(var(${tok})) 或对应 Tailwind 语义类（如 bg-primary / text-foreground）。`;
      } else {
        message = `非法颜色包装 ${fnName}(var(${tok}))：该变量在「${productId}」中已是${info.kind === 'css-color' ? `完整 CSS 色值 (${info.resolved})` : `非 HSL 三元组 (${info.resolved})`}，外层再套 ${fnName}(...) 会被浏览器判定为非法 CSS 并丢弃样式`;
        if (statusMatch && isTailwindStack) {
          const [, cat, slot] = statusMatch;
          const prefixHint = slot === 'fg' ? 'text' : slot === 'bg' ? 'bg' : 'border';
          fix = `${tok} 在 semantic.css 中已是完整色值（${info.resolved}），严禁外包 ${fnName}(...)！Tailwind 栈请直接使用语义类 ${prefixHint}-status-${cat}-${slot}，或去掉 ${fnName}(...) 直接写 var(${tok})。`;
        } else if (info.kind === 'css-color') {
          fix = `${tok} 在 products/${productId}/generated/semantic.css 中已是完整 CSS 色值（${info.resolved}），请去掉外层 ${fnName}(...) 直接写 var(${tok}) 或改用对应 Tailwind 语义类。`;
        } else {
          fix = `${tok} 不是裸 HSL 三元组（当前解析值: ${info.resolved}），不可套入 ${fnName}(...)。`;
        }
      }
      findings.push({
        severity: 'P0',
        rule: 'invalid-css-var-color-wrapper',
        file: filePath,
        line: lineNo,
        message,
        fix,
        snippet: rawLine.trim().slice(0, 120),
      });
    }

    if (isTailwindStack) {
      const bareTwArbitraryVarRe =
        /\b(?:bg|text|border|ring|outline|fill|stroke|from|to|via|divide|decoration|accent|caret)-\[var\(\s*(--[a-zA-Z0-9_-]+)\s*(?:,[^\]]*)?\)\]/g;
      for (const m of line.matchAll(bareTwArbitraryVarRe)) {
        const tok = m[1];
        const info = tokenKinds[tok];
        if (!info || info.kind !== 'hsl-triplet') continue;
        if (reportedWrapperTokens.has(`bare:${tok}`)) continue;
        reportedWrapperTokens.add(`bare:${tok}`);
        findings.push({
          severity: 'P0',
          rule: 'invalid-css-var-color-wrapper',
          file: filePath,
          line: lineNo,
          message: `裸 HSL 三元组变量 ${tok}（"${info.resolved}"）在 Tailwind 任意值类中未包裹 hsl(...) 直接作为颜色使用，浏览器无法解析`,
          fix: `请改用 Tailwind 语义类（如 bg-primary / text-foreground / border-border）或显式包裹为 hsl(var(${tok}))。`,
          snippet: rawLine.trim().slice(0, 120),
        });
      }
    }

    // P0-5: 错版/非法 Tailwind 类名（仅 Tailwind 栈）
    if (isTailwindStack) {
      const invMatch = line.match(INVALID_TW_RE);
      if (invMatch) {
        findings.push({
          severity: 'P0',
          rule: 'invalid-tailwind-class',
          file: filePath,
          line: lineNo,
          message: `使用了无效或错版 Tailwind 类名: "${invMatch[1]}"`,
          fix: 'Tailwind v3 请使用 py-0.5 / shadow-sm 等标准类名。',
          snippet: rawLine.trim().slice(0, 120),
        });
      }
    }

    // P1-1 采集：硬编码原始 Tailwind 色阶（仅 Tailwind 栈）
    if (isTailwindStack) {
      const twColors = line.match(HARDCODED_TW_COLOR_RE);
      if (twColors) {
        hardcodedColorHits.push({ line: lineNo, tokens: twColors, snippet: rawLine.trim().slice(0, 120) });
      }
    }

    // P1-2 采集：非 SVG 内的裸十六进制颜色（兼容行内样式、CSS 块及图表配置中的 3/6/8 位硬编码色号）
    // 若产品档案 charting.colorMode === 'fixed' 且色号基色在已建档的 fixedPalette 中，允许沿用源站固定色盘；
    // 否则（token 模式或未建档的野 Hex）一律拦截。
    if (!inSvg) {
      const hasStyleOrClassAttr = /(?:className|:?class|:?style|v-bind:style)\s*=/.test(line);
      const isCssStyleDecl =
        inStyleBlock &&
        /:[^;]*#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/.test(line) &&
        !/^\s*--[a-zA-Z0-9_-]+\s*:/.test(line);
      const isChartColorConfig =
        /(?:\b(?:color|borderColor|backgroundColor|fixedPalette|stroke|fill|stopColor|shadowColor|pointBackgroundColor|hoverBackgroundColor|pointBorderColor|lineColor)\s*[:=]\s*[\[{'"`]|^\s*(?:['"]#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})['"]\s*,?\s*)+$)/.test(
          line
        ) && !/^\s*--[a-zA-Z0-9_-]+\s*:/.test(line);
      if (hasStyleOrClassAttr || isCssStyleDecl || isChartColorConfig) {
        const hexes = line.match(/#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g);
        if (hexes) {
          const disallowedHexes = hexes.filter((h) => {
            const base6 = normalizeHexBase6(h);
            return !(
              base6 &&
              resolvedChartPolicy.colorMode === 'fixed' &&
              resolvedChartPolicy.fixedPalette.has(base6)
            );
          });
          if (disallowedHexes.length > 0) {
            rawHexHits.push({ line: lineNo, hexes: disallowedHexes, snippet: rawLine.trim().slice(0, 120) });
          }
        }
      }
    }

    if (/<\/svg>/i.test(line)) inSvg = false;
    if (/<\/style>/i.test(line)) inStyleBlock = false;
  });

  // 汇总硬编码 Tailwind 色阶（P1）
  if (hardcodedColorHits.length > 0) {
    findings.push({
      severity: 'P1',
      rule: 'hardcoded-tailwind-color',
      file: filePath,
      line: hardcodedColorHits[0].line,
      message: `共发现 ${hardcodedColorHits.length} 行硬编码 Tailwind 原始色阶（如 ${hardcodedColorHits[0].tokens.slice(0, 3).join(', ')}），会破坏多产品一键换肤`,
      fix: '请替换为语义类名：bg-background / bg-card / bg-surface-subtle / text-foreground / text-muted-foreground / bg-primary / text-status-*-fg。',
      snippet: hardcodedColorHits[0].snippet,
    });
  }

  // 汇总非 SVG 裸 Hex 色值（P1）
  if (rawHexHits.length > 0) {
    findings.push({
      severity: 'P1',
      rule: 'raw-hex-color',
      file: filePath,
      line: rawHexHits[0].line,
      message: `发现 ${rawHexHits.length} 处未声明的裸十六进制色值（如 ${rawHexHits[0].hexes[0]}）`,
      fix: '请改用当前产品档案的语义 CSS 变量 / Color Tokens（--chart-1..5 / readChartThemeColors() / antdTheme.charts）；若确系源站写死固定图表色盘，需先登记至 products/<id>/manifest.json 的 charting.fixedPalette。',
      snippet: rawHexHits[0].snippet,
    });
  }

  // 汇总 UI 中直接渲染的原始脱敏占位标签（P1）
  if (redactedPlaceholderHits.length > 0) {
    const allTokens = Array.from(new Set(redactedPlaceholderHits.flatMap((h) => h.tokens)));
    findings.push({
      severity: 'P1',
      rule: 'redacted-placeholder-in-ui',
      file: filePath,
      line: redactedPlaceholderHits[0].line,
      message: `检测到 ${redactedPlaceholderHits.length} 处 UI 代码直接渲染原始脱敏标签（${allTokens.join(', ')}），疑似从 spec.json 直接拷贝`,
      fix: '请替换为自然可读占位（如 contact@example.com / 400-000-0000 / 110101********0000），verify-render.js 原生支持脱敏占位语义等价放行。',
      snippet: redactedPlaceholderHits[0].snippet,
    });
  }

  // P1：四态演示切换器严禁占用业务工具栏主位（须收纳进右下角 fixed bottom-* 极小悬浮 Pill 或仅用 ?state= 触发）
  const normDemoPath = String(filePath || '').replace(/\\/g, '/');
  const isLibraryOrStoryPath = /(?:^|\/)(?:blocks|components|stories)\//.test(normDemoPath) || /\.stories\.(?:tsx|jsx|ts|js)$/i.test(normDemoPath);
  if (!isLibraryOrStoryPath) {
    const demoSwitchRe = /(?:["'>]\s*(?:状态预览|演示状态|状态切换器|页面状态预览|Demo\s+State|Preview\s+State)\s*[:：]?|aria-label=["'][^"']*(?:状态预览|演示状态|Demo\s+State|Preview\s+State)[^"']*["'])/i;
    for (let li = 0; li < lines.length; li++) {
      const trimmed = lines[li].trim();
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) continue;
      if (!demoSwitchRe.test(lines[li])) continue;
      const ctxStart = Math.max(0, li - 12);
      const ctxEnd = Math.min(lines.length, li + 6);
      const nearby = lines.slice(ctxStart, ctxEnd).join('\n');
      const isFloatingCornerPill = /\bfixed\b/.test(nearby) && /\bbottom-\d/.test(nearby);
      if (!isFloatingCornerPill) {
        findings.push({
          severity: 'P1',
          rule: 'demo-state-toolbar-pollution',
          file: filePath,
          line: li + 1,
          message: '检测到四态演示切换器（「状态预览 / 演示状态」）直接占用业务页面主内容/工具栏区域',
          fix: '请改用 URL 查询参数（?state=loading|empty|error）或将四态切换器收纳进页面右下角极小悬浮 Pill（fixed bottom-4 right-4 z-40），保持业务工具栏 100% 生产级纯净。',
          snippet: trimmed.slice(0, 120),
        });
        break;
      }
    }
  }

  // P0-7 / P0-8 / P1-4 / P1-8 / P1-9：交互活性、浮层定位、裸原生 select 与表单焦点外扩质检
  const jsxTags = vueSfc && vueSfc.template
    ? extractJsxOpeningTags(vueSfc.template.content).map((t) => ({
        ...t,
        line: t.line + vueSfc.template.startLine - 1,
      }))
    : extractJsxOpeningTags(content);
  const htmlHasScriptListener = isHtmlFile && /addEventListener\s*\(/i.test(content);
  const missingTransitionHits = [];
  const nativeSelectHits = [];
  const formFocusOffsetHits = [];

  for (const tag of jsxTags) {
    const { tagName, raw, line: tagLine } = tag;
    const snippet = raw.replace(/\s+/g, ' ').trim().slice(0, 120);

    // P0-6 采集：显式 Primary 主按钮计数（基于跨行开标签统一判定，防止多行属性绕过）
    if (isPrimaryButtonTag(tag, stackId)) {
      primaryButtonLines.push({ line: tagLine, snippet });
    }

    // P0-7: 静态死交互（任意标签的 role="tab"，或带 aria-selected / aria-pressed / aria-expanded 的 <button> 缺少事件处理）
    const isTabRole = /\brole\s*=\s*(?:["']tab["']|\{\s*["']tab["']\s*\})/.test(raw);
    const isStatefulButton = tagName === 'button' && /\baria-(?:selected|pressed|expanded)\s*=/.test(raw);
    if ((isTabRole || isStatefulButton) && !/\bdisabled\b/.test(raw)) {
      const hasHandler =
        /\bon(?:Click|KeyDown|PointerDown|MouseDown|Change|MouseEnter|Focus)\s*=/i.test(raw) ||
        /(?:@|v-on:)(?:click|keydown|pointerdown|mousedown|change|mouseenter|focus)\b/i.test(raw) ||
        htmlHasScriptListener ||
        /\{\s*\.\.\./.test(raw);
      if (!hasHandler) {
        findings.push({
          severity: 'P0',
          rule: 'dead-interactive-control',
          file: filePath,
          line: tagLine,
          message: '检测到带有 role="tab" / aria-selected / aria-pressed / aria-expanded 的静态死交互控件（缺少点击/键盘状态切换事件）',
          fix: '请绑定真实交互状态切换事件（onClick / @click / addEventListener），禁止输出不可点击的假交互控件。',
          snippet,
        });
      }
    }

    // P0-8: 下拉菜单未脱离文档流（role="menu" 缺少 absolute / fixed 定位）
    if (isTailwindStack && /\brole\s*=\s*(?:["']menu["']|\{\s*["']menu["']\s*\})/.test(raw)) {
      const isFloating =
        /\b(?:absolute|fixed)\b/.test(raw) ||
        /position\s*:\s*["'](?:absolute|fixed)["']/.test(raw);
      if (!isFloating) {
        findings.push({
          severity: 'P0',
          rule: 'non-floating-dropdown-menu',
          file: filePath,
          line: tagLine,
          message: '检测到 role="menu" 下拉菜单未使用 absolute / fixed 脱离文档流，展开时会挤动下方页面内容',
          fix: '请为下拉菜单容器添加 absolute left-0 right-0 top-full z-50（或 fixed），并配合 opacity / translate-y 做平滑过渡。',
          snippet,
        });
      }
    }

    // P1-8: 拦截裸写原生 <select>（仅 React+Tailwind/Next.js 栈要求使用 ProductSelect）
    if (
      stackMeta.requiresReactShellImport &&
      tagName === 'select' &&
      !/\baria-hidden\s*=\s*(?:["']true["']|\{\s*true\s*\})/.test(raw) &&
      !/\b(?:hidden|sr-only)\b/.test(raw)
    ) {
      nativeSelectHits.push({ line: tagLine, snippet });
    }

    // P1-9: 拦截表单输入/选择控件误用焦点外扩（ring-offset-2 / outline-offset-2）
    const isFormTextOrSelectControl =
      tagName === 'textarea' ||
      tagName === 'select' ||
      tagName === 'ProductTextInput' ||
      tagName === 'ProductTextArea' ||
      tagName === 'ProductSelect' ||
      tagName === 'ProductCombobox' ||
      (tagName === 'input' && !/\btype\s*=\s*["'](?:checkbox|radio|range|hidden|submit|button|reset|file)["']/.test(raw));
    if (
      isTailwindStack &&
      isFormTextOrSelectControl &&
      /\b(?:(?:focus(?:-visible)?|data-\[[^\]]+\]):)*(?:ring-offset-[1248]|outline-offset-[1248])\b/.test(raw)
    ) {
      formFocusOffsetHits.push({ line: tagLine, snippet });
    }

    // P1-4: 交互式 CTA 按钮/链接或可交互卡片缺失 transition 或 hover 态（兼容 className 与 Vue class）
    if (isTailwindStack && (tagName === 'a' || tagName === 'button') && /\b(?:className|class)\s*=/.test(raw)) {
      const looksLikeCta =
        /\bbg-primary\b/.test(raw) ||
        (/\brounded-(?:full|control|card|md|lg)\b/.test(raw) && /\b(?:px-|h-\d|h-button|h-control)\b/.test(raw));
      if (looksLikeCta) {
        const hasTransition = /\btransition(?:-[a-z]+)?\b/.test(raw);
        const hasHover = /\b(?:group-)?hover:/.test(raw);
        if (!hasTransition || !hasHover) {
          missingTransitionHits.push({
            line: tagLine,
            missing: [!hasTransition && 'transition-*', !hasHover && 'hover:*'].filter(Boolean).join(' / '),
            snippet,
          });
        }
      }
    } else if (isTailwindStack && tagName === 'article' && /\b(?:className|class)\s*=/.test(raw)) {
      const isInteractiveCard = /\b(?:cursor-pointer|group)\b/.test(raw) || /\bhover:/.test(raw);
      if (isInteractiveCard && !/\btransition(?:-[a-z]+)?\b/.test(raw)) {
        missingTransitionHits.push({
          line: tagLine,
          missing: 'transition-*',
          snippet,
        });
      }
    }
  }

  // 汇总多 Primary 按钮检查（超过 1 个即报 P0）
  if (primaryButtonLines.length > 1) {
    findings.push({
      severity: 'P0',
      rule: 'multi-primary-button',
      file: filePath,
      line: primaryButtonLines[1].line,
      message: `同一页面检测到 ${primaryButtonLines.length} 个显式 Primary 主按钮（位于行 ${primaryButtonLines.map((p) => p.line).join(', ')}），违反「单页唯一 Primary」铁律`,
      fix: '仅保留页面唯一核心动作使用主按钮，其余次要/辅助动作降级为默认/次级/幽灵按钮。',
      snippet: primaryButtonLines[1].snippet,
    });
  }

  if (missingTransitionHits.length > 0) {
    findings.push({
      severity: 'P1',
      rule: 'missing-interactive-transition',
      file: filePath,
      line: missingTransitionHits[0].line,
      message: `发现 ${missingTransitionHits.length} 处交互按钮/CTA/卡片缺失过渡动效或悬停反馈（首处缺少 ${missingTransitionHits[0].missing}）`,
      fix: '请补充 transition-colors / transition-all + duration-fast/normal + ease-smooth 与 hover: 反馈态。',
      snippet: missingTransitionHits[0].snippet,
    });
  }

  if (nativeSelectHits.length > 0) {
    findings.push({
      severity: 'P1',
      rule: 'native-select-element',
      file: filePath,
      line: nativeSelectHits[0].line,
      message: `检测到 ${nativeSelectHits.length} 处裸写原生 <select> 元素，操作系统原生下拉菜单样式不可控且与产品设计体系割裂`,
      fix: '请改用组件库基于 @radix-ui/react-select 封装的自绘可控组件 ProductSelect（统一圆角浮层、4px 间距与 hover:bg-surface-hover）。',
      snippet: nativeSelectHits[0].snippet,
    });
  }

  if (formFocusOffsetHits.length > 0) {
    findings.push({
      severity: 'P1',
      rule: 'form-control-focus-offset',
      file: filePath,
      line: formFocusOffsetHits[0].line,
      message: `检测到 ${formFocusOffsetHits.length} 处表单输入/选择控件误用焦点外扩（ring-offset-* / outline-offset-*），会产生白缝“游泳圈”`,
      fix: '表单输入/选择类控件请使用全 Token 化 0 间距紧贴融合焦点环 CONTROL_FOCUS_RING（消费 var(--focus-border-color) 与 var(--focus-input-shadow)，并保留 focus:ring-offset-0）。',
      snippet: formFocusOffsetHits[0].snippet,
    });
  }

  // P1-5：通用交互原语门禁（基于 source/interactions.json 的 bySection/summary 实测结果，仅 Tailwind 栈）
  const hasCompoundLinkage = Boolean(
    isTailwindStack && interactionsExp && (interactionsExp.hasContainerChildLinkage || interactionsExp.hasCardCompoundHover)
  );
  if (hasCompoundLinkage) {
    const missingCompoundHits = [];
    // 覆盖 <article> 以及显式带 rounded-card 的 <div> / <li> 卡片容器
    const containerRe = /<(article|div|li)\b([^>]*)>([\s\S]*?)<\/\1>/g;
    let cm;
    while ((cm = containerRe.exec(content)) !== null) {
      const tag = cm[1];
      const attrs = cm[2] || '';
      const body = cm[3] || '';
      if (tag !== 'article' && !/\brounded-card\b/.test(attrs)) continue;
      // 跳过包裹多个子卡片的外层容器
      if (/<article\b/.test(body)) continue;
      const hasCtaInside = /<(?:a|button|Button)\b/.test(body);
      if (!hasCtaInside) continue;
      const hasGroup = /\bgroup(?:\/[a-zA-Z0-9_-]+)?\b/.test(attrs);
      const hasContainerHover = /\bhover:(?:border-|ring-|shadow-|outline-|bg-)/.test(attrs);
      const hasGroupHoverChild = /\bgroup-hover(?:\/[a-zA-Z0-9_-]+)?:/.test(body);
      if (!hasGroup || !hasContainerHover || !hasGroupHoverChild) {
        const lineNo = content.slice(0, cm.index).split(/\r?\n/).length;
        const missingParts = [
          !hasGroup && '容器 group',
          !hasContainerHover && '容器 hover: 反馈',
          !hasGroupHoverChild && '子元素 group-hover: 联动',
        ].filter(Boolean);
        missingCompoundHits.push({
          line: lineNo,
          missing: missingParts.join(' / '),
          snippet: `<${tag}${attrs}>`.replace(/\s+/g, ' ').trim().slice(0, 120),
        });
      }
    }
    if (missingCompoundHits.length > 0) {
      findings.push({
        severity: 'P1',
        rule: 'missing-container-compound-hover',
        file: filePath,
        line: missingCompoundHits[0].line,
        message: `源站实测存在容器-子元素复合 Hover 联动，但发现 ${missingCompoundHits.length} 处含 CTA 的卡片/列表容器缺失父子联动（首处缺少 ${missingCompoundHits[0].missing}）`,
        fix: `请参照 products/${productId}/source/interactions.json 的 bySection 实测契约，为容器添加 group + transition-* + hover: 反馈，并为子控件/图标补充 group-hover: 联动与 hover: 态。`,
        snippet: missingCompoundHits[0].snippet,
      });
    }
  }

  // P1-6：当源站实测表格数据行存在 Hover 高亮时，校验 <tbody> 内 <tr> 是否具备 hover: 反馈（仅 Tailwind 栈）
  if (isTailwindStack && interactionsExp && interactionsExp.hasTableRowHover && /<tbody\b/.test(content)) {
    const tbodyBlocks = content.match(/<tbody\b[\s\S]*?<\/tbody>/g) || [];
    const missingRowHoverLine = (() => {
      for (const tb of tbodyBlocks) {
        if (/<tr\b/.test(tb) && !/<tr\b[^>]*hover:/.test(tb)) {
          const idx = content.indexOf(tb);
          return idx >= 0 ? content.slice(0, idx).split(/\r?\n/).length : 1;
        }
      }
      return null;
    })();
    if (missingRowHoverLine !== null) {
      findings.push({
        severity: 'P1',
        rule: 'missing-table-row-hover',
        file: filePath,
        line: missingRowHoverLine,
        message: '源站实测表格数据行存在 Hover 高亮，但检测到 <tbody> 中的 <tr> 缺少 hover: 行反馈',
        fix: '请为数据表格行 <tr> 补充 transition-colors duration-fast hover:bg-surface-subtle。',
        snippet: '<tbody> ... <tr>',
      });
    }
  }

  // P1-7：当源站实测输入控件存在 Focus 态时，校验原生 <input>/<textarea>/<select> 是否具备 focus 反馈（仅 Tailwind 栈）
  if (isTailwindStack && interactionsExp && interactionsExp.hasInputFocus) {
    const missingFocusInput = jsxTags.find(
      (t) =>
        (t.tagName === 'input' || t.tagName === 'textarea' || t.tagName === 'select') &&
        !/type\s*=\s*["']hidden["']/.test(t.raw) &&
        /\b(?:className|class)\s*=/.test(t.raw) &&
        !/\bfocus(?:-visible)?:/.test(t.raw)
    );
    if (missingFocusInput) {
      findings.push({
        severity: 'P1',
        rule: 'missing-input-focus-ring',
        file: filePath,
        line: missingFocusInput.line,
        message: `源站实测输入控件存在 Focus 高亮态，但 <${missingFocusInput.tagName}> 缺少 focus:/focus-visible: 反馈`,
        fix: '请优先复用 products/<id>/components/ 中的 ProductTextInput/ProductTextArea/ProductSelect，或消费全 Token 化焦点变量（focus:outline-none focus:[border-color:var(--focus-border-color)] focus:[box-shadow:var(--focus-input-shadow)]）。',
        snippet: missingFocusInput.raw.replace(/\s+/g, ' ').trim().slice(0, 120),
      });
    }
  }

  // P1-3：数据列表/表格页四态提醒（检查是否包含 Skeleton 或 Empty）
  const looksLikeDataPage = /<(?:Table|DataTableShell|ExpandableDataTable|GenericExpandableTable|el-table|a-table)\b/i.test(content);
  if (looksLikeDataPage) {
    const hasEmpty = /(?:EmptyStateCard|Empty\b|el-empty|a-empty|暂无|无匹配|empty)/i.test(content);
    const hasLoading = /(?:Skeleton|el-skeleton|a-skeleton|isLoading|loading)/i.test(content);
    if (!hasEmpty || !hasLoading) {
      const missing = [!hasLoading && '加载骨架屏(Skeleton/isLoading)', !hasEmpty && '空状态(Empty)'].filter(Boolean).join('、');
      findings.push({
        severity: 'P1',
        rule: 'missing-async-states',
        file: filePath,
        line: 1,
        message: `检测到数据表格页面可能缺少：${missing}`,
        fix: '请参照 core/craft/async-states.md 补齐 1:1 骨架屏与带次要重置按钮的空状态分支。',
        snippet: '(全文件结构检查)',
      });
    }
  }

  // P0-7：禁止在 <footer> 上注入 min-h-screen / h-screen 等单体截图撑高 hack（会破坏真实业务页页脚）
  const jsxTagsAll = jsxTags;
  const viewportFooter = jsxTagsAll.find(
    (t) => t.tagName === 'footer' && /\b(?:min-h-screen|h-screen)\b/.test(t.raw)
  );
  if (viewportFooter) {
    findings.push({
      severity: 'P0',
      rule: 'footer-viewport-hack',
      file: filePath,
      line: viewportFooter.line,
      message: '检测到 <footer> 使用了 min-h-screen 或 h-screen（疑似为迎合单体截图硬撑高度，会破坏真实业务页排布）',
      fix: '请移除 <footer> 上的 min-h-screen / h-screen，保持自然流式高度。',
      snippet: viewportFooter.raw.replace(/\s+/g, ' ').trim().slice(0, 120),
    });
  }

  // P0-8：交付页（output/）强制沿用源站真实 ProductAppShell（React 参考栈）或遵循壳层结构契约（非 React 栈）
  const isOutputPage = /(?:^|[\\/])output[\\/]/.test(filePath);
  if (isOutputPage && !allowCustomShell && resolvedShellMeta.hasAppShell && !stackMeta.requiresReactShellImport) {
    const hasSemanticShell =
      /<(?:header|aside|nav|el-container|el-aside|el-header|el-menu|a-layout|a-layout-sider|a-layout-header|a-menu|Layout)\b/i.test(content);
    if (!hasSemanticShell) {
      findings.push({
        severity: 'P1',
        rule: 'missing-adapter-shell-structure',
        file: filePath,
        line: 1,
        message: `非 React 栈 (${stackId}) 交付页未检测到导航壳层结构（<header>/<aside>/<nav>/<el-container>/<a-layout>/<Layout>）`,
        fix: `请参考 products/${productId}/generated/adapters/shell-config.json 还原产品一致壳层，或传入 --allow-custom-shell 豁免。`,
        snippet: '(全文件结构检查)',
      });
    }
  }
  if (isOutputPage && !allowCustomShell && resolvedShellMeta.hasAppShell && stackMeta.requiresReactShellImport) {
    const shellTag = jsxTagsAll.find((t) => t.tagName === 'ProductAppShell');
    if (!shellTag) {
      findings.push({
        severity: 'P0',
        rule: 'missing-product-app-shell',
        file: filePath,
        line: 1,
        message: `产品档案「${productId}」已提供 ProductAppShell，但页面未复用 <ProductAppShell> 包裹`,
        fix: `请直接复用 products/${productId}/blocks/app-shell.tsx 导出的 <ProductAppShell>，保留源站真实导航与页脚。`,
        snippet: '(全文件结构检查)',
      });
    } else {
      if (/\bshowFooter\s*=\s*\{\s*false\s*\}/.test(shellTag.raw)) {
        findings.push({
          severity: 'P0',
          rule: 'shell-footer-disabled',
          file: filePath,
          line: shellTag.line,
          message: '禁止通过 showFooter={false} 关闭产品档案自带的源站真实页脚',
          fix: '请移除 showFooter={false}，直接使用 <ProductAppShell> 内置的源站 <ProductFooter />。',
          snippet: shellTag.raw.replace(/\s+/g, ' ').trim().slice(0, 120),
        });
      }
      if (resolvedShellMeta.archetype === 'top-only') {
        const overrideProp = shellTag.raw.match(/\b(navGroups|navItems|headerActions)\s*=/);
        if (overrideProp) {
          findings.push({
            severity: 'P0',
            rule: 'top-nav-overridden',
            file: filePath,
            line: shellTag.line,
            message: `产品档案「${productId}」为 top-only 纯顶栏壳层，禁止通过 ${overrideProp[1]} 覆写源站真实主导航或右上角操作区`,
            fix: '请移除自定义的 navGroups / navItems / headerActions，直接零覆写沿用源站顶栏；本页锚点或子导航请放在正文区内。',
            snippet: shellTag.raw.replace(/\s+/g, ' ').trim().slice(0, 120),
          });
        }
      } else {
        const isSidebarShell = Boolean(
          resolvedShellMeta.hasSideNav || /sidebar|side|dual/i.test(resolvedShellMeta.archetype || '')
        );
        if (isSidebarShell) {
          const overrideProp = shellTag.raw.match(/\b(navGroups|navItems)\s*=/);
          if (overrideProp) {
            findings.push({
              severity: 'P0',
              rule: 'sidebar-nav-overridden',
              file: filePath,
              line: shellTag.line,
              message: `产品档案「${productId}」为侧边栏壳层，禁止通过 ${overrideProp[1]} 全量覆写源站原有导航组`,
              fix: '请改用 <ProductAppShell extraNavGroups={...} /> 或 extraNavItems={...} 在保留源站原有导航的基础上增量挂载新入口。',
              snippet: shellTag.raw.replace(/\s+/g, ' ').trim().slice(0, 120),
            });
          }
          const localSidebarMatch = content.match(/<aside\b[^>]*>(?:(?!<\/aside>)[\s\S])*?<nav\b/i);
          if (localSidebarMatch) {
            const lineNo = content.slice(0, localSidebarMatch.index).split(/\r?\n/).length;
            findings.push({
              severity: 'P0',
              rule: 'duplicate-local-sidebar-shell',
              file: filePath,
              line: lineNo,
              message: '检测到交付页在复用 <ProductAppShell> 之余又私造了包含 <nav> 的本地 <aside> 侧栏壳层',
              fix: '请删除本地侧栏壳层，直接通过 <ProductAppShell extraNavGroups={...} / extraNavItems={...} /> 统一挂载导航。',
              snippet: localSidebarMatch[0].replace(/\s+/g, ' ').trim().slice(0, 120),
            });
          }
        }
      }
    }

    const emptiedFooterTag = jsxTagsAll.find(
      (t) => t.tagName === 'ProductFooter' && /\bgroups\s*=\s*\{\s*\[\s*\]\s*\}/.test(t.raw)
    );
    if (emptiedFooterTag) {
      findings.push({
        severity: 'P0',
        rule: 'shell-footer-disabled',
        file: filePath,
        line: emptiedFooterTag.line,
        message: '禁止向 <ProductFooter> 传入 groups={[]} 清空源站真实多栏页脚',
        fix: '请移除自定义 <ProductFooter groups={[]} ... />，直接使用 <ProductAppShell> 内置的默认源站页脚。',
        snippet: emptiedFooterTag.raw.replace(/\s+/g, ' ').trim().slice(0, 120),
      });
    }
  }

  // P0-10：跨产品绝对隔离门禁（严禁 import / export ... from / require / 动态 import / CSS @import 引用其他产品目录 products/<other-id>/ 或 output/<other-id>/）
  if (productId) {
    const normalizedPid = String(productId).trim().toLowerCase();
    // 词法安全地剥离块注释与单行注释：保留单/双/反引号字符串字面量原貌（防止字符串内 "//" 被误截断），并保留换行准确计算行号
    const strippedComments = content.replace(
      /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
      (m) => {
        if (m.startsWith('/*') || m.startsWith('//')) {
          return m.replace(/[^\n]/g, ' ');
        }
        return m;
      }
    );
    const importRegex =
      /(?:@import\s+(?:url\s*\(\s*)?|(?:import|export)\s+(?:[^'"`]*?\s+from\s+)?|require\s*\(\s*|import\s*\(\s*)['"`]([^'"`\n]+)['"`]/g;
    let impMatch;
    while ((impMatch = importRegex.exec(strippedComments)) !== null) {
      const spec = impMatch[1].replace(/\\/g, '/').replace(/\/+/g, '/');
      const crossMatch = spec.match(/(?:^|\/)(products|output)\/([a-z0-9_-]+)(?:\/|$)/i);
      if (crossMatch) {
        const dirKind = crossMatch[1].toLowerCase();
        const referencedId = crossMatch[2].toLowerCase();
        if (referencedId !== normalizedPid) {
          const lineNo = strippedComments.slice(0, impMatch.index).split(/\r?\n/).length;
          findings.push({
            severity: 'P0',
            rule: 'cross-product-import',
            file: filePath,
            line: lineNo,
            message: `检测到跨产品非法引用：当前产品为「${productId}」，禁止引用其他产品目录 ${dirKind}/${referencedId}/（路径: "${spec}"）`,
            fix: `请移除跨产品导入，仅从当前产品 products/${productId}/ 或通用底座 core/ 中复用组件与 Token。`,
            snippet: (lines[lineNo - 1] || impMatch[0]).trim().slice(0, 120),
          });
        }
      }
    }
  }

  // P0-9：交付目录洁净门禁（严禁在 output/ 及其祖先交付目录下私建 .storybook / tsconfig.json / *.stories.tsx 等独立预览脚手架）
  if (isOutputPage && absFilePath && fs.existsSync(absFilePath)) {
    try {
      const foundScaffolds = [];
      let curDir = path.dirname(absFilePath);
      const outputRoot = path.join(repoRoot, 'output');
      const visited = new Set();
      while (curDir && !visited.has(curDir)) {
        visited.add(curDir);
        const relFromOutput = path.relative(outputRoot, curDir);
        const isInsideOutput =
          relFromOutput === '' || (!relFromOutput.startsWith('..') && !path.isAbsolute(relFromOutput));
        // 若文件在独立临时目录（非 repoRoot/output），仅检查文件所在目录及上一级含 output 的目录
        if (!isInsideOutput && visited.size > 1) break;
        const entries = fs.readdirSync(curDir);
        const hits = entries.filter(
          (name) =>
            name === '.storybook' ||
            name === 'tsconfig.json' ||
            name === 'package.json' ||
            /^vite\.config\.(?:ts|js|mjs|cjs)$/i.test(name) ||
            /\.stories\.(?:tsx|ts|jsx|js)$/i.test(name)
        );
        for (const h of hits) {
          const label = curDir === path.dirname(absFilePath) ? h : path.relative(path.dirname(absFilePath), path.join(curDir, h));
          foundScaffolds.push(label);
        }
        if (relFromOutput === '' || path.basename(curDir) === 'output') break;
        const parent = path.dirname(curDir);
        if (parent === curDir) break;
        curDir = parent;
      }
      if (foundScaffolds.length > 0) {
        findings.push({
          severity: 'P0',
          rule: 'output-private-scaffold',
          file: filePath,
          line: 1,
          message: `检测到交付目录下私建了独立预览/工程脚手架：${foundScaffolds.join(', ')}`,
          fix: `请删除交付目录下的私建脚手架文件；待验收新页面统一使用 node scripts/preview-page.js ${filePath} --product ${productId} --build --verify-states 预览，官方档案浏览请使用 node scripts/storybook-product.js dev ${productId}。`,
          snippet: foundScaffolds.join(', '),
        });
      }
    } catch {
      // ignore fs errors
    }
  }

  // P1-5：交付页直接绕过产品组件库引入裸 Radix 原语提醒
  if (isOutputPage) {
    if (resolvedShellMeta.hasProductDialog && /from\s+["']@radix-ui\/react-dialog["']/.test(content)) {
      const mIdx = lines.findIndex((l) => /from\s+["']@radix-ui\/react-dialog["']/.test(l));
      findings.push({
        severity: 'P1',
        rule: 'bypass-product-component',
        file: filePath,
        line: mIdx >= 0 ? mIdx + 1 : 1,
        message: `产品档案「${productId}」已提供 ProductDialog，建议优先复用而非直接引入 @radix-ui/react-dialog 重写弹窗`,
        fix: `请从 products/${productId}/components/feedback.tsx 导入并复用 ProductDialog。`,
        snippet: mIdx >= 0 ? lines[mIdx].trim().slice(0, 120) : '@radix-ui/react-dialog',
      });
    }
    if (resolvedShellMeta.hasProductSelect && /from\s+["']@radix-ui\/react-select["']/.test(content)) {
      const mIdx = lines.findIndex((l) => /from\s+["']@radix-ui\/react-select["']/.test(l));
      findings.push({
        severity: 'P1',
        rule: 'bypass-product-component',
        file: filePath,
        line: mIdx >= 0 ? mIdx + 1 : 1,
        message: `产品档案「${productId}」已提供 ProductSelect，建议优先复用而非直接引入 @radix-ui/react-select 重写选择器`,
        fix: `请从 products/${productId}/components/forms.tsx 导入并复用 ProductSelect。`,
        snippet: mIdx >= 0 ? lines[mIdx].trim().slice(0, 120) : '@radix-ui/react-select',
      });
    }
  }

  // P0/P1-6：旁路相对 CSS 文件巡检（兼容 JS import 与 HTML <link rel="stylesheet" href="./*.css">，以及 Vue <style> 块）
  const BRIDGE_CSS_BASENAMES = new Set(['vanilla-tokens.css', 'element-plus.css', 'semantic.css', 'fonts.css', 'primitives.css']);
  if (absFilePath && fs.existsSync(absFilePath)) {
    const cssImports = [
      ...[...content.matchAll(/^\s*import\s+["'](\.[^"']+\.css)["']\s*;?/gm)].map((m) => m[1]),
      ...[...content.matchAll(/<link\b[^>]*rel\s*=\s*["']stylesheet["'][^>]*href\s*=\s*["'](\.[^"']+\.css)["']/gi)].map((m) => m[1]),
      ...[...content.matchAll(/<link\b[^>]*href\s*=\s*["'](\.[^"']+\.css)["'][^>]*rel\s*=\s*["']stylesheet["']/gi)].map((m) => m[1]),
    ];
    const uniqueCssImports = Array.from(new Set(cssImports));
    const baseDir = path.dirname(absFilePath);
    for (const relCss of uniqueCssImports) {
      if (BRIDGE_CSS_BASENAMES.has(path.basename(relCss).toLowerCase())) continue;
      const cssAbs = path.resolve(baseDir, relCss);
      if (!fs.existsSync(cssAbs)) continue;
      const cssRelLabel = path.relative(process.cwd(), cssAbs) || relCss;
      const cssLines = fs.readFileSync(cssAbs, 'utf8').split(/\r?\n/);
      const cssHardcodedColors = [];
      const cssHardcodedFontSizes = [];
      const cssLayoutBypassHits = [];
      const cssImportantHits = [];
      const cssHackSelectorHits = [];
      let cssEffectiveLines = 0;
      let cssEffectiveChars = 0;
      const cssCleanLines = [];
      const cssCommentState = { inComment: false };
      cssLines.forEach((rawCssLine, idx) => {
        const lineNo = idx + 1;
        const clean = stripBlockComments(rawCssLine, cssCommentState);
        cssCleanLines.push(clean);
        const trimmed = clean.trim();
        if (trimmed) {
          cssEffectiveLines++;
          cssEffectiveChars += trimmed.length;
        }
        for (const vm of clean.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)\s*(?:,|\))/g)) {
          const tok = vm[1];
          if (!isAllowedCssVar(tok, tokenPool, allowedCssVarPrefixes)) {
            findings.push({
              severity: 'P0',
              rule: 'ghost-css-var',
              file: cssRelLabel,
              line: lineNo,
              message: `旁路样式 ${relCss} 引用了未注册的幽灵 CSS 变量: ${tok}`,
              fix: `请从 products/${productId}/generated/semantic.css 选取已注册语义变量。`,
              snippet: rawCssLine.trim().slice(0, 120),
            });
          }
        }
        if (/#[0-9a-fA-F]{3,8}\b|rgba?\s*\(\s*\d/.test(clean)) {
          cssHardcodedColors.push({ lineNo, snippet: rawCssLine.trim().slice(0, 120) });
        }
        const fsMatches = clean.match(/font-size\s*:\s*\d+(?:\.\d+)?px/gi);
        if (fsMatches) {
          for (let k = 0; k < fsMatches.length; k++) {
            cssHardcodedFontSizes.push({ lineNo, snippet: rawCssLine.trim().slice(0, 120) });
          }
        }
        const layoutMatches = clean.match(
          /\b(?:display\s*:\s*(?:grid|flex)|grid-template-columns\s*:|position\s*:\s*(?:fixed|sticky)|(?:min-|max-)?(?:width|height)\s*:\s*\d{3,}px)\b/gi
        );
        if (layoutMatches) {
          for (let k = 0; k < layoutMatches.length; k++) {
            cssLayoutBypassHits.push({ lineNo, snippet: rawCssLine.trim().slice(0, 120) });
          }
        }
        const importantMatches = clean.match(/!important\b/gi);
        if (importantMatches) {
          for (let k = 0; k < importantMatches.length; k++) {
            cssImportantHits.push({ lineNo, snippet: rawCssLine.trim().slice(0, 120) });
          }
        }
        if (/(?:\[class\s*\*=|#root\s+|body\s+[.#a-zA-Z])/.test(clean) && /\{/.test(clean)) {
          cssHackSelectorHits.push({ lineNo, snippet: rawCssLine.trim().slice(0, 120) });
        }
      });
      if (cssHardcodedColors.length > 0) {
        findings.push({
          severity: 'P1',
          rule: 'sidecar-css-hardcoded-color',
          file: cssRelLabel,
          line: cssHardcodedColors[0].lineNo,
          message: `旁路样式 ${relCss} 存在 ${cssHardcodedColors.length} 处硬编码色值（#hex / rgb）`,
          fix: '请改用 hsl(var(--...)) 语义变量，严禁在旁路 CSS 中硬写颜色。',
          snippet: cssHardcodedColors[0].snippet,
        });
      }
      if (cssHardcodedFontSizes.length > 6 && !isHtmlFile) {
        findings.push({
          severity: 'P1',
          rule: 'sidecar-css-hardcoded-typography',
          file: cssRelLabel,
          line: cssHardcodedFontSizes[0].lineNo,
          message: `旁路样式 ${relCss} 硬编码了 ${cssHardcodedFontSizes.length} 处像素字号（绕过产品字号语义 Token）`,
          fix: '请优先使用 Tailwind 语义字号类（text-display/heading/title/body/label/caption）或 var(--text-*)。',
          snippet: cssHardcodedFontSizes[0].snippet,
        });
      }
      // 跨行检测高权重/源站克隆覆盖选择器（避免选择器和 `{` 换行绕过）
      const cssCleanFull = cssCleanLines.join('\n');
      if (cssHackSelectorHits.length === 0) {
        const multiHackRe = /(?:^|[\r\n}])([^{}@]*(?:\[class\s*\*=|#root\s+|body\s+[.#a-zA-Z])[^{}]*)\{/g;
        let hm;
        while ((hm = multiHackRe.exec(cssCleanFull)) !== null) {
          const lineNo = cssCleanFull.slice(0, hm.index).split(/\r?\n/).length;
          cssHackSelectorHits.push({ lineNo, snippet: hm[1].replace(/\s+/g, ' ').trim().slice(0, 120) });
        }
      }
      if (
        !isHtmlFile &&
        ((isOutputPage && (cssEffectiveLines > 120 || cssEffectiveChars > 4000)) ||
        (!isOutputPage && (cssEffectiveLines > 160 || cssEffectiveChars > 6000)))
      ) {
        findings.push({
          severity: isOutputPage ? 'P0' : 'P1',
          rule: 'sidecar-css-bloat',
          file: cssRelLabel,
          line: 1,
          message: `旁路样式 ${relCss} 体量过大（${cssEffectiveLines} 行 / ${cssEffectiveChars} 字符，疑似绕过 Tailwind 语义系统或直接拷贝源站 CSS）`,
          fix: '请将页面布局与组件样式迁移回 Tailwind 语义类名与产品组件库，仅保留极少量无法由原子类表达的局部 keyframes/伪元素样式（建议 <= 60 行）。',
          snippet: `(${cssEffectiveLines} effective lines, ${cssEffectiveChars} chars)`,
        });
      } else if (!isHtmlFile && isOutputPage && (cssEffectiveLines > 60 || cssEffectiveChars > 2000)) {
        findings.push({
          severity: 'P1',
          rule: 'sidecar-css-bloat',
          file: cssRelLabel,
          line: 1,
          message: `交付页旁路样式 ${relCss} 体量偏高（${cssEffectiveLines} 行 / ${cssEffectiveChars} 字符）`,
          fix: '请尽量收敛旁路 CSS，优先使用产品语义 Token 与 Tailwind 工具类表达布局与视觉。',
          snippet: `(${cssEffectiveLines} effective lines, ${cssEffectiveChars} chars)`,
        });
      }
      if (!isHtmlFile && isOutputPage && cssLayoutBypassHits.length >= 5) {
        findings.push({
          severity: cssLayoutBypassHits.length >= 10 ? 'P0' : 'P1',
          rule: 'sidecar-css-layout-bypass',
          file: cssRelLabel,
          line: cssLayoutBypassHits[0].lineNo,
          message: `交付页旁路样式 ${relCss} 包含 ${cssLayoutBypassHits.length} 处页面布局/固定尺寸声明（疑似绕过 Tailwind 响应式与设计系统约束）`,
          fix: '请将 grid/flex/fixed/sticky 与容器尺寸迁回 TSX 中的 Tailwind 响应式类与 max-w-container。',
          snippet: cssLayoutBypassHits[0].snippet,
        });
      }
      if (cssImportantHits.length >= 3 || cssHackSelectorHits.length > 0) {
        const hit = cssHackSelectorHits[0] || cssImportantHits[0];
        const reasonParts = [
          cssImportantHits.length >= 3 && `${cssImportantHits.length} 处 !important`,
          cssHackSelectorHits.length > 0 && `${cssHackSelectorHits.length} 处高权重/类名模糊覆盖选择器`,
        ].filter(Boolean);
        findings.push({
          severity: isOutputPage ? 'P0' : 'P1',
          rule: 'sidecar-css-specificity-hack',
          file: cssRelLabel,
          line: hit.lineNo,
          message: `旁路样式 ${relCss} 存在样式权重覆盖或源站克隆 hack（${reasonParts.join('、')}）`,
          fix: '严禁整段拷贝源站生产 CSS 或使用 !important / [class*=...] / #root 强行覆写组件库样式，请改用语义 Token 与组件 Props。',
          snippet: hit.snippet,
        });
      }
    }
  }

  // Vue <style> 块超长裸布局检测（vue-tailwind / vue-element-plus / vue-antd）
  if (vueSfc && vueSfc.styles.length > 0) {
    for (const styleBlock of vueSfc.styles) {
      const styleLines = styleBlock.content
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const importantCount = (styleBlock.content.match(/!important\b/gi) || []).length;
      if (styleLines.length > 120) {
        findings.push({
          severity: isOutputPage ? 'P0' : 'P1',
          rule: 'sidecar-css-bloat',
          file: filePath,
          line: styleBlock.startLine,
          message: `Vue <style> 块体量过大（${styleLines.length} 行，疑似绕过 Tailwind/UI 库语义体系）`,
          fix: '请将布局与主题样式回归 Tailwind 语义类、element-plus.css 或 antd-theme.json，仅保留极少量局部样式。',
          snippet: `(<style> ${styleLines.length} effective lines)`,
        });
      }
      if (importantCount >= 3) {
        findings.push({
          severity: isOutputPage ? 'P0' : 'P1',
          rule: 'sidecar-css-specificity-hack',
          file: filePath,
          line: styleBlock.startLine,
          message: `Vue <style> 块包含 ${importantCount} 处 !important 暴力样式覆写`,
          fix: '请改用语义 CSS 变量或组件 Props，严禁堆砌 !important。',
          snippet: `(<style> ${importantCount}x !important)`,
        });
      }
    }
  }

  // P1-4：默认语言一致性检查（英文产品档案默认输出英文文案，除非显式传 --locale 覆盖）
  if (effectiveLocale && /^en\b/i.test(effectiveLocale)) {
    const totalCjkChars = cjkUiHits.reduce((sum, h) => sum + h.count, 0);
    if (totalCjkChars >= 6 && cjkUiHits.length > 0) {
      findings.push({
        severity: 'P1',
        rule: 'locale-mismatch',
        file: filePath,
        line: cjkUiHits[0].lineNo,
        message: `产品档案「${productId}」默认语言为 ${effectiveLocale}，但检测到页面包含 ${totalCjkChars} 个中文字符（易与英文壳层产生中英割裂）`,
        fix: '新生成页面默认应跟随源站语言使用英文界面文案；若用户明确指定生成中文页面，可在质检时传入 --locale zh-CN 显式豁免。',
        snippet: cjkUiHits[0].snippet,
      });
    }
  }

  // P0 硬门禁：产品存在必验壳层快照（requiredForGate / app-shell / footer）时，校验业务页面前必须具备有效且哈希匹配的 verify-receipts.json 凭证
  if (!skipRenderGate && !_skipShellGateCheck) {
    const productsDir = path.join(repoRoot, 'products');
    const shellGate = checkShellSnapshotGate({
      productId,
      productsDir,
      repoRoot,
      targetFileAbs: absFilePath,
      targetFilePath: filePath,
    });
    if (!shellGate.passed) {
      for (const fail of shellGate.failures) {
        findings.push({
          severity: 'P0',
          rule: 'unverified-product-shell-snapshot',
          file: filePath,
          line: 1,
          message: `${fail.detail}（产品 "${productId}" 必验壳层快照未通过三联对比验收前，禁止放行业务页面）`,
          fix: `请先执行：${fail.command} ，并用 read_file 亲自审阅 ${fail.sideBySideHint} 修复至 0 P0 且 PASS（自动签发 verify-receipts.json 后再复验本页）`,
          snippet: `snapshot=${fail.snapshotId} (${fail.reason})`,
        });
      }
    }
  }

  const p0Count = findings.filter((f) => f.severity === 'P0').length;
  const p1Count = findings.filter((f) => f.severity === 'P1').length;

  return {
    file: filePath,
    productId,
    stack: stackId,
    stackSource,
    verdict: p0Count > 0 ? 'BLOCKED' : p1Count > 0 ? 'WARN' : 'PASS',
    p0Count,
    p1Count,
    findings,
  };
}

function collectTargetFiles(targetPath) {
  const abs = path.resolve(process.cwd(), targetPath);
  if (!fs.existsSync(abs)) {
    throw new Error(`找不到目标路径: ${targetPath}`);
  }
  const stat = fs.statSync(abs);
  if (stat.isFile()) return [abs];

  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', '.git', 'dist', 'storybook-static', 'preview'].includes(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(tsx|jsx|vue|html|htm)$/i.test(entry.name)) files.push(full);
    }
  };
  walk(abs);
  return files.sort();
}

function verifyTarget(
  targetPath,
  {
    productId = 'moark',
    repoRoot = REPO_ROOT,
    locale = null,
    allowCustomShell = false,
    skipRenderGate = false,
    stack = null,
  } = {}
) {
  const resolvedExplicitStack = stack ? resolveStack(stack).id : null;
  const files = collectTargetFiles(targetPath);
  const allowedTokens = loadAllowedTokens(productId, repoRoot);
  const interactionExpectations = loadProductInteractionExpectations(productId, repoRoot);
  const shellMeta = loadProductShellMeta(productId, repoRoot);
  const effectiveLocale = locale || loadProductDefaultLocale(productId, repoRoot);
  let shellGateApplied = false;
  const results = files.map((f) => {
    const content = fs.readFileSync(f, 'utf8');
    const res = verifyPageContent(content, {
      filePath: path.relative(process.cwd(), f) || f,
      absFilePath: f,
      productId,
      repoRoot,
      allowedTokens,
      interactionExpectations,
      shellMeta,
      locale: effectiveLocale,
      allowCustomShell,
      skipRenderGate,
      _skipShellGateCheck: shellGateApplied,
      stack: resolvedExplicitStack,
    });
    if (res.findings.some((item) => item.rule === 'unverified-product-shell-snapshot')) {
      shellGateApplied = true;
    }
    return res;
  });

  const totalP0 = results.reduce((s, r) => s + r.p0Count, 0);
  const totalP1 = results.reduce((s, r) => s + r.p1Count, 0);
  const detectedStack = resolvedExplicitStack || (results[0] && results[0].stack) || 'react-tailwind';
  const stackSource = resolvedExplicitStack ? 'explicit' : (results[0] && results[0].stackSource) || 'inferred';
  return {
    productId,
    stack: detectedStack,
    stackSource,
    filesChecked: results.length,
    verdict: totalP0 > 0 ? 'BLOCKED' : totalP1 > 0 ? 'WARN' : 'PASS',
    totalP0,
    totalP1,
    results,
  };
}

function inferProductIdFromTargetPath(targetPath, repoRoot = REPO_ROOT) {
  if (!targetPath) return null;
  const candidates = [
    String(targetPath).replace(/\\/g, '/'),
    path.resolve(process.cwd(), targetPath).replace(/\\/g, '/'),
  ];
  for (const p of candidates) {
    const m = p.match(/(?:^|\/)(?:output|products)\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/|$)/i);
    if (!m) continue;
    const id = m[1].toLowerCase();
    if (fs.existsSync(path.join(repoRoot, 'products', id, 'manifest.json'))) {
      return id;
    }
  }
  return null;
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
      console.log(`
🛡️ MDSS Verify Page — 页面级自动质检员

用法:
  node scripts/verify-page.js <文件或目录> [--product <id>] [--stack <id>] [--json] [--strict] [--skip-render-gate]

说明:
  - 支持 TSX / JSX / Vue (.vue) / HTML (.html) 多技术栈页面质检；
  - 发现 P0（红牌）阻断项以退出码 1 结束；
  - 加上 --strict 时，存在 P1（黄牌）建议项也以退出码 1 结束。
`);
      process.exit(0);
    }

    let productId = null;
    let stackOverride = null;
    let localeOverride = null;
    let asJson = false;
    let strict = false;
    let allowCustomShell = false;
    let skipRenderGate = false;
    let renderCheck = false;
    let snapshotId = null;
    let renderState = 'rest';
    let renderExport = null;
    let target = null;

    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--product' || args[i] === '-p') {
        productId = args[++i];
      } else if (args[i] === '--stack') {
        stackOverride = args[++i];
      } else if (args[i].startsWith('--stack=')) {
        stackOverride = args[i].split('=')[1];
      } else if (args[i] === '--locale') {
        localeOverride = args[++i];
      } else if (args[i] === '--json') {
        asJson = true;
      } else if (args[i] === '--strict') {
        strict = true;
      } else if (args[i] === '--allow-custom-shell') {
        allowCustomShell = true;
      } else if (args[i] === '--skip-render-gate') {
        skipRenderGate = true;
      } else if (args[i] === '--render') {
        renderCheck = true;
      } else if (args[i] === '--snapshot' || args[i] === '-s') {
        snapshotId = args[++i];
      } else if (args[i] === '--state') {
        renderState = args[++i];
      } else if (args[i] === '--export') {
        renderExport = args[++i];
      } else if (!args[i].startsWith('-')) {
        target = args[i];
      }
    }

    if (!target) {
      throw new Error('请指定待质检的页面文件或目录路径');
    }

    if (!productId) {
      productId = inferProductIdFromTargetPath(target, REPO_ROOT) || 'moark';
    }

    const report = verifyTarget(target, {
      productId,
      locale: localeOverride,
      allowCustomShell,
      skipRenderGate,
      stack: stackOverride,
    });
    if (asJson && !renderCheck) {
      console.log(JSON.stringify(report, null, 2));
    } else if (!asJson) {
      const stackTag = `${report.stack} (${report.stackSource === 'explicit' ? '显式指定' : '自动推断'})`;
      console.log(`\n🛡️ MDSS 页面质检报告 | 产品档案: ${report.productId} | 技术栈: ${stackTag} | 扫描文件: ${report.filesChecked}`);
      console.log('====================================================');
      for (const r of report.results) {
        const icon = r.verdict === 'PASS' ? '✅' : r.verdict === 'WARN' ? '⚠️' : '❌';
        console.log(`${icon} [${r.verdict}] ${r.file} [${r.stack}] (P0: ${r.p0Count}, P1: ${r.p1Count})`);
        for (const f of r.findings) {
          console.log(`   - [${f.severity}:${f.rule}] L${f.line}: ${f.message}`);
          console.log(`     片段: ${f.snippet}`);
          console.log(`     修复: ${f.fix}`);
        }
      }
      console.log('====================================================');
      console.log(`🏁 总评: ${report.verdict} (P0 红牌: ${report.totalP0}, P1 黄牌: ${report.totalP1})\n`);
    }

    let failed = report.totalP0 > 0 || (strict && report.totalP1 > 0);

    if (renderCheck) {
      if (!snapshotId) {
        throw new Error('开启 --render 时必须同时指定 --snapshot <snapshot-id>');
      }
      const { spawnSync } = require('child_process');
      const renderScript = path.join(__dirname, 'verify-render.js');
      const rArgs = [renderScript, target, '--product', productId, '--snapshot', snapshotId, '--state', renderState];
      if (renderExport) rArgs.push('--export', renderExport);
      if (asJson) rArgs.push('--json');
      const rRes = spawnSync(process.execPath, rArgs, { encoding: 'utf8', stdio: asJson ? 'pipe' : 'inherit' });
      if (asJson) {
        let renderReport = null;
        try {
          renderReport = JSON.parse(rRes.stdout || '{}');
        } catch {
          renderReport = { error: rRes.stderr || 'verify-render 输出解析失败' };
        }
        console.log(JSON.stringify({ static: report, render: renderReport }, null, 2));
      }
      if (rRes.status !== 0) failed = true;
    }

    if (failed) {
      process.exit(1);
    }
  } catch (err) {
    console.error(`❌ 质检执行失败: ${err.message}`);
    process.exit(1);
  }
}

module.exports = {
  loadAllowedTokens,
  loadSemanticTokenKinds,
  loadProductChartingPolicy,
  inferProductIdFromTargetPath,
  verifyPageContent,
  verifyTarget,
};
