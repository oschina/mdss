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
 * 将 #RGB / #RRGGBB 转换为 Tailwind HSL 三元组字符串 ("H S% L%")
 */
function hexToHslTriplet(hexInput) {
  if (typeof hexInput !== 'string') return null;
  const trimmed = hexInput.trim();
  // 如果本身就是 HSL 三元组（如 "221 83% 53%"），原样返回
  if (/^\d+(?:\.\d+)?\s+\d+(?:\.\d+)?%\s+\d+(?:\.\d+)?%(?:\s*\/\s*[\d.]+)?$/.test(trimmed)) {
    return trimmed;
  }
  const m = trimmed.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
  if (!m) return null;

  let hex = m[1];
  if (hex.length === 3) {
    hex = hex.split('').map((c) => c + c).join('');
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

  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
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
 * 从 HTML 与 CSS 文本中做确定性样式实测分析（不靠 LLM 瞎猜）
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

  // 提取所有 Hex 颜色并统计频次
  const colorCounts = new Map();
  const hexMatches = combinedCss.match(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g) || [];
  for (const raw of hexMatches) {
    let norm = raw.toLowerCase();
    if (norm.length === 4) {
      norm = `#${norm[1]}${norm[1]}${norm[2]}${norm[2]}${norm[3]}${norm[3]}`;
    }
    colorCounts.set(norm, (colorCounts.get(norm) || 0) + 1);
  }

  const rankedColors = Array.from(colorCounts.entries())
    .map(([hex, count]) => {
      const hsl = hexToHslTriplet(hex);
      const metrics = getHslMetrics(hsl);
      return { hex, hsl, count, ...metrics };
    })
    .sort((a, b) => b.count - a.count);

  // 语义角色启发式归类
  // 1) 背景色：优先检测显式 body/--background，否则取频次最高的极浅或极深中性色
  let bgHex = null;
  const explicitBg =
    combinedCss.match(/--(?:background|bg)\s*:\s*(#[0-9a-fA-F]{3,6})\b/i) ||
    combinedCss.match(/body\s*\{[^}]*background(?:-color)?\s*:\s*(#[0-9a-fA-F]{3,6})\b/i);
  if (explicitBg) {
    bgHex = explicitBg[1].toLowerCase();
  } else {
    const neutralBg = rankedColors.find((c) => c.s <= 20 && (c.l >= 92 || c.l <= 14));
    if (neutralBg) bgHex = neutralBg.hex;
  }

  // 2) 主文字色：与背景形成高对比的中性色
  let fgHex = null;
  const explicitFg =
    combinedCss.match(/--(?:foreground|fg|text-primary)\s*:\s*(#[0-9a-fA-F]{3,6})\b/i) ||
    combinedCss.match(/body\s*\{[^}]*(?:^|;)\s*color\s*:\s*(#[0-9a-fA-F]{3,6})\b/i);
  if (explicitFg) {
    fgHex = explicitFg[1].toLowerCase();
  } else if (bgHex) {
    const bgL = getHslMetrics(hexToHslTriplet(bgHex)).l;
    const fgCandidate = rankedColors.find((c) =>
      c.s <= 25 && (bgL >= 50 ? c.l <= 25 : c.l >= 85)
    );
    if (fgCandidate) fgHex = fgCandidate.hex;
  }

  // 3) 品牌主色：优先显式 --primary/--accent/--brand，否则取饱和度 >= 35%、亮度 25%~68% 中频次最高者
  let primaryHex = null;
  const explicitPrimary = combinedCss.match(/--(?:primary|brand|accent)\s*:\s*(#[0-9a-fA-F]{3,6})\b/i);
  if (explicitPrimary) {
    primaryHex = explicitPrimary[1].toLowerCase();
  } else {
    const chromatic = rankedColors.find((c) => c.s >= 35 && c.l >= 22 && c.l <= 68);
    if (chromatic) primaryHex = chromatic.hex;
  }

  // 4) 字体声明提取
  const fontMatches = [];
  const fontRegex = /font-family\s*:\s*([^;}{]+)[;}]/gi;
  let fm;
  while ((fm = fontRegex.exec(combinedCss)) !== null) {
    const clean = fm[1].trim().replace(/\s+/g, ' ');
    if (clean && !clean.includes('inherit') && !clean.includes('monospace') && clean.length < 160) {
      fontMatches.push(clean);
    }
  }
  const primaryFont = fontMatches[0] || null;

  // 5) Logo 候选提取
  const logos = [];
  const iconMatch = html.match(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]+href=["']([^"']+)["']/i);
  if (iconMatch) logos.push({ kind: 'favicon', ref: iconMatch[1] });
  const ogImgMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
  if (ogImgMatch) logos.push({ kind: 'og:image', ref: ogImgMatch[1] });
  if (/<header[\s\S]*?<svg\b/i.test(html) || /<nav[\s\S]*?<svg\b/i.test(html)) {
    logos.push({ kind: 'inline-header-svg', ref: '页面顶部存在内联矢量 SVG Logo' });
  }

  return {
    sourceUrl,
    title: titleMatch ? titleMatch[1].trim() : null,
    description: descMatch ? descMatch[1].trim() : null,
    rankedColors: rankedColors.slice(0, 10),
    measured: {
      backgroundHex: bgHex,
      foregroundHex: fgHex,
      primaryHex,
      fontSans: primaryFont,
    },
    logos,
  };
}

/**
 * 通过原生 fetch 实测拉取目标 URL 的 HTML 与外链 CSS（8 秒超时，遇反爬优雅降级）
 */
async function extractFromUrl(targetUrl, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'MDSS-Product-Onboarder/2.0 (Design Token Inspector)',
        Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
      },
    });

    if (!res.ok) {
      return {
        ok: false,
        reason: `目标页面返回 HTTP ${res.status}（可能存在登录墙或防爬限制，已自动降级，请补充主色或截图）`,
      };
    }

    const html = await res.text();

    // 最多抓 3 个外链 CSS
    const cssLinks = [];
    const linkRe = /<link[^>]+rel=["']stylesheet["'][^>]+href=["']([^"']+)["']/gi;
    let lm;
    while ((lm = linkRe.exec(html)) !== null && cssLinks.length < 3) {
      try {
        cssLinks.push(new URL(lm[1], targetUrl).toString());
      } catch {
        // 忽略非法链接
      }
    }

    const cssChunks = [];
    for (const cssUrl of cssLinks) {
      try {
        const cssRes = await fetch(cssUrl, { signal: controller.signal });
        if (cssRes.ok) {
          cssChunks.push(await cssRes.text());
        }
      } catch {
        // 单个外链 CSS 失败不阻塞主流程
      }
    }

    const analysis = analyzeHtmlAndCss(html, cssChunks, targetUrl);
    return { ok: true, analysis };
  } catch (err) {
    return {
      ok: false,
      reason: `无法抓取目标网址 (${err.name === 'AbortError' ? '请求超时' : err.message})，已自动降级为预设方案`,
    };
  } finally {
    clearTimeout(timer);
  }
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

  lines.push('', '## 4. Logo 候选资产');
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

  // 2. 通道 A：单 URL 实测抓取
  if (url) {
    const res = await urlFetchFn(url);
    mergeReport.urlResult = res;

    if (res.ok && res.analysis) {
      const a = res.analysis;
      fs.writeFileSync(path.join(sourceDir, 'evidence.md'), renderEvidenceMarkdown(a), 'utf8');

      if (!summary && a.description && !update) {
        manifest.summary = a.description;
      }
      if (!name && a.title && !update) {
        manifest.name = a.title.split(/[|\-–—]/)[0].trim() || id;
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

  const blocksReadmePath = path.join(blocksDir, 'README.md');
  if (!fs.existsSync(blocksReadmePath)) {
    fs.writeFileSync(
      blocksReadmePath,
      [
        `# ${manifest.name} — 专属业务积木箱 (blocks/)`,
        '',
        '> 平时画页面验收满意的专属业务区块，可用 `node scripts/evolve-pack.js add-block` 收藏到这里，越用越多、越画越快。',
        '',
        '| 积木 ID | 源码文件 | 用途说明 | 收藏日期 |',
        '|---|---|---|---|',
        '',
      ].join('\n'),
      'utf8'
    );
  }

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
