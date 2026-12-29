#!/usr/bin/env node

/**
 * MDSS Storybook Provider — 标准在线 Storybook 真源采集器 (L1 + L2 + 可选 L3)
 * ============================================================
 * 纯原生 Node.js（零新增第三方依赖），适用于任意 Storybook v7/v8（/index.json）
 * 或旧版（/stories.json）站点：
 *   - L1：一次 HTTP 请求拉取全量组件目录、中英文名、分类层级、Story 变体与 importPath/componentPath；
 *         计算稳定 catalogHash 用于增量快检，复用 proxy-utils.js 支持系统代理与 --proxy。
 *   - L2：按分类均衡预算联动 RepoProvider 回查 *.stories.tsx（提取 parameters.docs.description.component
 *         规范摘要、args 与调用样例）及同目录 types.ts / componentPath 补齐 Props，缺文件静默降级。
 *   - L3（可选 --storybook-probe）：无头 Playwright 按需访问精选核心组件的 /iframe.html?id=...，
 *         采样纯净单组件真实样式，零业务页弹窗与登录墙干扰。
 */

const crypto = require('crypto');
const path = require('path');
const { resolveProxyConfig, fetchTextViaProxy, toPlaywrightProxy } = require('./proxy-utils.js');
const { parseTsPropsBlock, colorToMdssHsl } = require('./repo-extractors.js');

const DEFAULT_STORY_CONCURRENCY = 6;
const DEFAULT_MAX_STORY_FILES = 36;
const DEFAULT_MAX_PROBE_COMPONENTS = 7;

const CORE_PROBE_ATOMS = ['button', 'input', 'select', 'tag', 'tabs', 'switch', 'card'];

const CORE_ATOM_PRIORITY = [
  'button',
  'input',
  'select',
  'form',
  'table',
  'tabs',
  'modal',
  'drawer',
  'alert',
  'tag',
  'badge',
  'dropdown',
  'switch',
  'tooltip',
  'popover',
  'card',
  'checkbox',
  'radio',
  'pagination',
  'empty',
];

function normalizeStorybookUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return null;
  let parsed;
  try {
    parsed = new URL(s);
  } catch {
    throw new Error(`非法的 --storybook-url: "${rawUrl}"`);
  }
  if (!/^https?:$/i.test(parsed.protocol)) {
    throw new Error(`--storybook-url 仅支持 http/https 协议: "${rawUrl}"`);
  }
  // 强制剥离 URL 中可能夹带的凭据
  parsed.username = '';
  parsed.password = '';
  parsed.hash = '';
  parsed.search = '';
  // 去掉尾部多余斜杠与 /index.json /stories.json /iframe.html
  const cleanPath = parsed.pathname
    .replace(/\/+$/, '')
    .replace(/\/(?:index\.json|stories\.json|iframe\.html)$/i, '')
    .replace(/\/+$/, '');
  parsed.pathname = cleanPath || '/';
  return parsed.toString().replace(/\/+$/, '');
}

async function fetchJsonWithProxy(url, opts = {}) {
  const timeoutMs = opts.timeoutMs || 15000;
  const proxyInfo = resolveProxyConfig(url, { proxy: opts.proxy || null });
  if (proxyInfo && proxyInfo.server && !/^socks/i.test(proxyInfo.server)) {
    const res = await fetchTextViaProxy(url, proxyInfo.server, timeoutMs);
    if (!res.ok) {
      return { ok: false, status: res.status || 0, error: res.error || `HTTP ${res.status}`, proxy: proxyInfo };
    }
    try {
      return { ok: true, status: res.status || 200, data: JSON.parse(res.text), rawText: res.text, proxy: proxyInfo };
    } catch (err) {
      return { ok: false, status: res.status || 200, error: `JSON 解析失败: ${err.message}`, proxy: proxyInfo };
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const text = await res.text();
    if (!res.ok) {
      return { ok: false, status: res.status, error: `HTTP ${res.status}`, proxy: proxyInfo };
    }
    return { ok: true, status: res.status, data: JSON.parse(text), rawText: text, proxy: proxyInfo };
  } catch (err) {
    return { ok: false, status: 0, error: err.message, proxy: proxyInfo };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 将 Storybook title 拆分为分类、英文组件名与中文语义名
 * 例: "Common/ListFilterBar 列表筛选条" -> { category: "Common", fullCategory: "Common", name: "ListFilterBar", zhName: "列表筛选条" }
 *     "Atoms · 通用 General/Button 按钮" -> { category: "Atoms", fullCategory: "Atoms · 通用 General", name: "Button", zhName: "按钮" }
 */
function parseStoryTitle(title = '') {
  const clean = String(title || '').trim();
  const segments = clean.split('/').map((s) => s.trim()).filter(Boolean);
  const leaf = segments[segments.length - 1] || clean || 'Unknown';
  const fullCategory = segments.length > 1 ? segments.slice(0, -1).join('/') : 'General';
  const topSegment = segments[0] || 'General';
  const topCategory = topSegment.split(/[·•\-—|]/)[0].trim() || topSegment;

  // 拆分叶节点 "ListFilterBar 列表筛选条" 或 "GVP 徽章" 或 "SideBar 仓库设置侧边栏"
  let name = leaf;
  let zhName = '';
  const bilingual = leaf.match(/^([A-Za-z][A-Za-z0-9._\-\s]*?)\s+([^\x00-\x7F].*)$/);
  if (bilingual) {
    name = bilingual[1].trim();
    zhName = bilingual[2].trim();
  } else if (/[\u4e00-\u9fff]/.test(leaf)) {
    zhName = leaf;
  }

  return {
    category: topCategory,
    fullCategory,
    name,
    zhName,
    leaf,
  };
}

function normalizeComponentNameKey(name = '') {
  return String(name || '')
    .replace(/^(?:Product|Repo|Gitee|App|Ui|Base)/i, '')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase();
}

function buildStoryIframeUrl(baseUrl, storyId) {
  return `${baseUrl}/iframe.html?id=${encodeURIComponent(storyId)}&viewMode=story`;
}

function buildStoryDocsUrl(baseUrl, storyId) {
  return `${baseUrl}/?path=/story/${encodeURIComponent(storyId)}`;
}

/**
 * L1：拉取标准 Storybook /index.json（自动降级 /stories.json）并聚合全量组件目录
 */
async function fetchStorybookIndex(rawUrl, opts = {}) {
  const baseUrl = normalizeStorybookUrl(rawUrl);
  const candidates = [`${baseUrl}/index.json`, `${baseUrl}/stories.json`];

  let fetched = null;
  let indexUrl = candidates[0];
  let lastError = '未知错误';

  for (const url of candidates) {
    const res = await fetchJsonWithProxy(url, opts);
    if (res.ok && res.data && (res.data.entries || res.data.stories)) {
      fetched = res;
      indexUrl = url;
      break;
    }
    lastError = `${url} -> ${res.error || `HTTP ${res.status}`}`;
  }

  if (!fetched) {
    throw new Error(`无法读取 Storybook 索引 (${lastError})`);
  }

  const rawEntriesMap = fetched.data.entries || fetched.data.stories || {};
  const rawEntries = Object.values(rawEntriesMap).filter((e) => e && typeof e === 'object');

  const storiesEntries = rawEntries.filter((e) => !e.type || e.type === 'story');
  const docsEntries = rawEntries.filter((e) => e.type === 'docs');

  const byTitle = new Map();
  for (const entry of rawEntries) {
    const title = String(entry.title || '').trim();
    if (!title) continue;
    if (!byTitle.has(title)) {
      const parsed = parseStoryTitle(title);
      byTitle.set(title, {
        title,
        name: parsed.name,
        zhName: parsed.zhName,
        category: parsed.category,
        fullCategory: parsed.fullCategory,
        importPath: entry.importPath || null,
        componentPath: entry.componentPath || null,
        hasDocs: false,
        tags: new Set(),
        stories: [],
        docsDescription: null,
        props: [],
        storyArgs: [],
        usageSnippet: null,
        sourceEnriched: false,
      });
    }
    const group = byTitle.get(title);
    if (!group.importPath && entry.importPath) group.importPath = entry.importPath;
    if (!group.componentPath && entry.componentPath) group.componentPath = entry.componentPath;
    if (Array.isArray(entry.tags)) {
      for (const t of entry.tags) group.tags.add(String(t));
    }
    if (entry.type === 'docs') {
      group.hasDocs = true;
    } else {
      group.stories.push({
        id: entry.id,
        name: entry.name || entry.exportName || 'Default',
        exportName: entry.exportName || null,
        iframeUrl: buildStoryIframeUrl(baseUrl, entry.id),
        storyUrl: buildStoryDocsUrl(baseUrl, entry.id),
      });
    }
  }

  const components = Array.from(byTitle.values()).map((g) => ({
    ...g,
    tags: Array.from(g.tags).sort(),
    storyCount: g.stories.length,
    defaultStoryId: (g.stories[0] && g.stories[0].id) || null,
    defaultIframeUrl: (g.stories[0] && g.stories[0].iframeUrl) || null,
    defaultStoryUrl: (g.stories[0] && g.stories[0].storyUrl) || null,
  }));

  const categoryCounts = {};
  for (const c of components) {
    categoryCounts[c.category] = (categoryCounts[c.category] || 0) + 1;
  }

  // 稳定哈希：基于排序后的 id + title + importPath + componentPath，忽略构建时间抖动
  const fingerprintPayload = rawEntries
    .map((e) => `${e.id || ''}|${e.type || 'story'}|${e.title || ''}|${e.importPath || ''}|${e.componentPath || ''}`)
    .sort()
    .join('\n');
  const catalogHash = crypto.createHash('sha256').update(fingerprintPayload).digest('hex');

  return {
    schemaVersion: '1.0.0',
    fetchedAt: new Date().toISOString(),
    storybookUrl: baseUrl,
    indexUrl,
    indexVersion: fetched.data.v || null,
    catalogHash,
    totalEntries: rawEntries.length,
    totalStories: storiesEntries.length,
    totalDocs: docsEntries.length,
    totalComponents: components.length,
    categoryCounts,
    components,
    probedStyles: [],
  };
}

/**
 * 解析 Story 文件中的 parameters.docs.description.component（支持字符串字面量 + 拼接与模板字符串）
 */
function parseStoryDocsDescription(content = '') {
  if (!content) return null;
  const anchor = /description\s*:\s*\{[\s\S]{0,120}?component\s*:\s*/;
  const m = anchor.exec(content);
  if (!m) return null;

  let i = m.index + m[0].length;
  const parts = [];
  const maxEnd = Math.min(content.length, i + 4000);

  while (i < maxEnd) {
    while (i < maxEnd && /[\s+]/.test(content[i])) i++;
    const quote = content[i];
    if (quote !== "'" && quote !== '"' && quote !== '`') break;
    i++;
    let buf = '';
    while (i < maxEnd) {
      const ch = content[i];
      if (ch === '\\' && i + 1 < maxEnd) {
        const next = content[i + 1];
        if (next === 'n') buf += '\n';
        else if (next === 't') buf += '  ';
        else buf += next;
        i += 2;
        continue;
      }
      if (ch === quote) {
        i++;
        break;
      }
      buf += ch;
      i++;
    }
    parts.push(buf);
    while (i < maxEnd && /\s/.test(content[i])) i++;
    if (content[i] === '+') {
      i++;
      continue;
    }
    break;
  }

  const joined = parts.join('').replace(/\r\n/g, '\n').trim();
  if (!joined) return null;
  return joined.slice(0, 800);
}

/**
 * 从 *.stories.tsx 提取导出的 Story args 键与代表性 JSX/args 片段
 */
function parseStoryArgsAndSnippet(content = '') {
  if (!content) return { storyArgs: [], usageSnippet: null };
  const argKeys = new Set();
  const storyArgBlocks = [];

  // 匹配 export const Xxx: Story = { ... args: { ... } }
  const argsRegex = /\bargs\s*:\s*\{/g;
  let m;
  while ((m = argsRegex.exec(content)) !== null) {
    const openIdx = m.index + m[0].length - 1;
    let depth = 0;
    let endIdx = -1;
    for (let i = openIdx; i < Math.min(content.length, openIdx + 2000); i++) {
      if (content[i] === '{') depth++;
      else if (content[i] === '}') {
        depth--;
        if (depth === 0) {
          endIdx = i;
          break;
        }
      }
    }
    if (endIdx !== -1) {
      const body = content.slice(openIdx + 1, endIdx);
      storyArgBlocks.push(body.trim());
      for (const km of body.matchAll(/(?:^|[,{\n])\s*([a-zA-Z_$][a-zA-Z0-9_$]*)\s*:/g)) {
        argKeys.add(km[1]);
      }
    }
  }

  let usageSnippet = null;
  if (storyArgBlocks.length > 0) {
    const compact = storyArgBlocks[0].replace(/\s+/g, ' ').trim();
    if (compact.length > 0) {
      usageSnippet = `{ ${compact.slice(0, 220)}${compact.length > 220 ? ' ...' : ''} }`;
    }
  }
  return {
    storyArgs: Array.from(argKeys).slice(0, 20),
    usageSnippet,
  };
}

/**
 * 从同目录 types.ts 或组件源码解析 *Props 接口（优先精确匹配 <Name>Props）
 */
function parsePropsFromTypeFile(content = '', compName = '') {
  if (!content) return [];
  const escaped = compName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const candidates = [
    new RegExp(`(?:export\\s+)?(?:interface|type)\\s+${escaped}Props\\b[^{=]*?(?:=\\s*)?\\{`),
    /(?:export\s+)?(?:interface|type)\s+[A-Z][A-Za-z0-9_]*Props\b[^{=]*?(?:=\s*)?\{/,
  ];

  for (const re of candidates) {
    const m = re.exec(content);
    if (!m) continue;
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
    if (endIdx !== -1) {
      const props = parseTsPropsBlock(content.slice(openIdx + 1, endIdx));
      if (props.length > 0) return props;
    }
  }
  return [];
}

/**
 * 分类均衡配额筛选：为核心 Atoms（Button/Input/Select/Table/Tabs/Modal 等）预留固定配额，
 * 同时覆盖高频 Common / Project / Pull Requests 业务组件，避免单分类挤占或按字母序截断
 */
function selectBalancedComponentsForEnrichment(components = [], maxFiles = DEFAULT_MAX_STORY_FILES) {
  const eligible = components.filter(
    (c) => c.importPath && c.storyCount > 0 && !/^design\s*system$/i.test(c.category)
  );
  if (eligible.length <= maxFiles) return eligible;

  const coreAtomQuota = Math.min(10, Math.max(2, Math.floor(maxFiles * 0.3)));
  const coreAtoms = eligible
    .filter((c) => String(c.category || '').toLowerCase() === 'atoms' && CORE_ATOM_PRIORITY.includes(String(c.name || '').toLowerCase()))
    .sort((a, b) => {
      const ia = CORE_ATOM_PRIORITY.indexOf(String(a.name || '').toLowerCase());
      const ib = CORE_ATOM_PRIORITY.indexOf(String(b.name || '').toLowerCase());
      return ia - ib || b.storyCount - a.storyCount;
    })
    .slice(0, coreAtomQuota);

  const pickedTitles = new Set(coreAtoms.map((c) => c.title));
  const remaining = eligible
    .filter((c) => !pickedTitles.has(c.title))
    .map((c) => {
      const catLower = String(c.category || '').toLowerCase();
      const nameLower = String(c.name || '').toLowerCase();
      let score = 10;
      if (catLower === 'common') score += 100;
      else if (catLower === 'project' || catLower === 'pull requests' || catLower === 'issues') score += 95;
      else if (catLower === 'atoms') {
        const atomIdx = CORE_ATOM_PRIORITY.indexOf(nameLower);
        score += atomIdx !== -1 ? 90 - atomIdx : 30;
      } else {
        score += 40;
      }
      if (c.storyCount >= 3) score += 5;
      return { comp: c, score };
    })
    .sort((a, b) => b.score - a.score || a.comp.title.localeCompare(b.comp.title))
    .slice(0, Math.max(0, maxFiles - coreAtoms.length))
    .map((x) => x.comp);

  return [...coreAtoms, ...remaining];
}

function joinSubpath(subpath, relImportPath) {
  const cleanRel = String(relImportPath || '').replace(/^\.\//, '').replace(/^\/+/, '');
  const cleanSub = String(subpath || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  if (!cleanSub) return cleanRel;
  if (cleanRel === cleanSub || cleanRel.startsWith(`${cleanSub}/`)) return cleanRel;
  return `${cleanSub}/${cleanRel}`;
}

async function mapWithConcurrency(items, worker, limit = DEFAULT_STORY_CONCURRENCY) {
  const results = new Array(items.length);
  let cursor = 0;
  async function runNext() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => runNext()));
  return results;
}

/**
 * L2：联动 RepoProvider 读取精选组件的 *.stories.tsx 与同目录 types.ts / componentPath
 */
async function enrichCatalogFromRepo(catalog, provider, opts = {}) {
  if (!catalog || !Array.isArray(catalog.components) || !provider) {
    return { enrichedCount: 0, missingFiles: 0, propsRecoveredCount: 0 };
  }
  const subpath = opts.subpath || '';
  const maxStoryFiles = opts.maxStoryFiles || DEFAULT_MAX_STORY_FILES;
  const targets = selectBalancedComponentsForEnrichment(catalog.components, maxStoryFiles);

  let enrichedCount = 0;
  let missingFiles = 0;
  let propsRecoveredCount = 0;

  await mapWithConcurrency(
    targets,
    async (comp) => {
      const storyRepoPath = joinSubpath(subpath, comp.importPath);
      const storyContent = await provider.readFile(storyRepoPath).catch(() => null);
      if (!storyContent) {
        missingFiles++;
        return;
      }

      const docsDesc = parseStoryDocsDescription(storyContent);
      const { storyArgs, usageSnippet } = parseStoryArgsAndSnippet(storyContent);
      if (docsDesc) comp.docsDescription = docsDesc;
      if (storyArgs.length > 0) comp.storyArgs = storyArgs;
      if (usageSnippet) comp.usageSnippet = usageSnippet;
      comp.sourceEnriched = true;
      enrichedCount++;

      // 优先查同目录 types.ts（解决 AntD 封装组件 index.tsx propsCount=0 问题），再兜底 componentPath
      const storyDir = path.posix.dirname(storyRepoPath);
      const typeCandidates = [];
      if (/from\s+['"]\.\/types['"]/.test(storyContent)) {
        typeCandidates.push(`${storyDir}/types.ts`);
      }
      if (comp.componentPath) {
        const compRepoPath = joinSubpath(subpath, comp.componentPath);
        const compDir = path.posix.dirname(compRepoPath);
        if (!typeCandidates.includes(`${compDir}/types.ts`)) {
          typeCandidates.push(`${compDir}/types.ts`);
        }
        typeCandidates.push(compRepoPath);
      } else {
        if (!typeCandidates.includes(`${storyDir}/types.ts`)) {
          typeCandidates.push(`${storyDir}/types.ts`);
        }
      }

      for (const candidate of typeCandidates) {
        const txt = await provider.readFile(candidate).catch(() => null);
        if (!txt) continue;
        const props = parsePropsFromTypeFile(txt, comp.name);
        if (props.length > 0) {
          comp.props = props;
          comp.typesFile = candidate;
          propsRecoveredCount++;
          break;
        }
      }
    },
    opts.concurrency || DEFAULT_STORY_CONCURRENCY
  );

  return { enrichedCount, missingFiles, propsRecoveredCount };
}

/**
 * 为组件选择最适合采样的基础 Story（优先 Default/Basic/Primary，避免误采 Disabled/Loading/Mini 变体）
 */
function pickRepresentativeStory(comp) {
  const stories = Array.isArray(comp && comp.stories) ? comp.stories : [];
  if (stories.length === 0) {
    return comp && comp.defaultIframeUrl
      ? { id: comp.defaultStoryId, name: 'Default', iframeUrl: comp.defaultIframeUrl }
      : null;
  }
  const preferred = stories.find((s) =>
    /^(?:default|basic|base|primary|standard|normal|outlined|默认|基础|基本|主按钮|基础用法)$/i.test(
      String(s.name || '').trim()
    )
  );
  if (preferred) return preferred;
  const nonExtreme = stories.find(
    (s) => !/(?:disabled|loading|error|danger|ghost|link|icon|mini|small|large|group|size|compact|禁用|加载|错误)/i.test(String(s.name || ''))
  );
  return nonExtreme || stories[0];
}

/**
 * L3（传入 --storybook-url 时默认开启，可由 --no-storybook-probe 跳过）：
 * 使用无头 Playwright 访问精选核心原子组件 /iframe.html 采样真实计算样式与 Input 真实 click() 聚焦态；
 * 无 Playwright/Chrome 时优雅静默降级返回 []。
 */
async function probeStorybookComponents(catalog, opts = {}) {
  if (!catalog || !Array.isArray(catalog.components) || catalog.components.length === 0) {
    return [];
  }
  const maxProbe = opts.maxProbe || DEFAULT_MAX_PROBE_COMPONENTS;

  const picked = [];
  const usedTitles = new Set();
  for (const pref of CORE_PROBE_ATOMS) {
    // 优先匹配 Atoms 分类下精确同名的原子组件，再兜底全目录同名组件
    const candidates = catalog.components.filter(
      (c) => !usedTitles.has(c.title) && c.defaultIframeUrl && String(c.name || '').toLowerCase() === pref
    );
    const found =
      candidates.find((c) => /^atoms$/i.test(String(c.category || ''))) ||
      candidates[0] ||
      null;
    if (found) {
      picked.push({ comp: found, role: pref });
      usedTitles.add(found.title);
    }
    if (picked.length >= maxProbe) break;
  }
  if (picked.length < maxProbe) {
    for (const c of catalog.components) {
      if (picked.length >= maxProbe) break;
      if (!usedTitles.has(c.title) && c.defaultIframeUrl && !/^design\s*system$/i.test(c.category)) {
        picked.push({ comp: c, role: String(c.name || '').toLowerCase() });
        usedTitles.add(c.title);
      }
    }
  }

  let chromium = null;
  let executablePath = null;
  try {
    const bp = require('../browser-probe.js');
    const pw = bp && bp.loadPlaywrightCore ? bp.loadPlaywrightCore() : null;
    if (pw && pw.chromium) {
      chromium = pw.chromium;
      executablePath = bp.findChromeExecutable ? bp.findChromeExecutable() : null;
    }
  } catch {
    chromium = null;
  }
  if (!chromium) {
    for (const pkgName of ['playwright-core', 'playwright']) {
      try {
        const mod = require(path.resolve(__dirname, '..', '..', 'workbench', 'node_modules', pkgName));
        if (mod && mod.chromium) {
          chromium = mod.chromium;
          break;
        }
      } catch {
        // try next
      }
    }
  }
  if (!chromium) return [];

  const proxyInfo = resolveProxyConfig(catalog.storybookUrl, { proxy: opts.proxy || null });
  const launchOpts = {
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  };
  if (proxyInfo && proxyInfo.server) {
    launchOpts.proxy = toPlaywrightProxy(proxyInfo.server);
  }

  let browser = null;
  const results = [];
  try {
    browser = await chromium.launch(launchOpts);
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, ignoreHTTPSErrors: true });
    const page = await context.newPage();

    for (const { comp, role } of picked) {
      const story = pickRepresentativeStory(comp);
      if (!story || !story.iframeUrl) continue;
      try {
        await page.goto(story.iframeUrl, { waitUntil: 'domcontentloaded', timeout: opts.timeoutMs || 15000 });
        await page.waitForSelector('#storybook-root > *', { timeout: 6000 }).catch(() => {});
        await page.waitForTimeout(350);

        const baseInfo = await page.evaluate((compRole) => {
          const root = document.querySelector('#storybook-root');
          if (!root) return null;

          const selectorByRole = {
            button: ['.ant-btn-primary', '.ant-btn', 'button'],
            input: [
              '.ant-input-affix-wrapper',
              'input.ant-input',
              'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"])',
              'textarea',
            ],
            select: ['.ant-select-selector', '.ant-select', '[class*="select-trigger" i]', 'select', '[role="combobox"]'],
            tag: ['.ant-tag', '[class*="tag" i]', '[class*="badge" i]'],
            tabs: ['[role="tab"]', '.ant-tabs-tab'],
            switch: ['[role="switch"]', '.ant-switch', 'button[aria-checked]'],
            card: ['.ant-card', '[class*="card" i]'],
          };

          const isVisible = (el) => {
            if (!el) return false;
            const r = el.getBoundingClientRect();
            const cs = window.getComputedStyle(el);
            return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
          };

          const selectors = selectorByRole[compRole] || [
            'button, input, [role="tab"], [role="combobox"], .ant-btn, .ant-input, .ant-select, .ant-tag, .ant-card',
          ];

          let target = null;
          for (const sel of selectors) {
            const list = Array.from(root.querySelectorAll(sel));
            const visible = list.find((el) => isVisible(el) && !el.disabled && el.getAttribute('aria-disabled') !== 'true');
            if (visible) {
              target = visible;
              break;
            }
          }
          // 防御 AntD v5/v6 Select 内部搜索 <input role="combobox">（约 22px, 0px 圆角）误命中，提升至外层可见壳体
          if (compRole === 'select' && target) {
            const tr = target.getBoundingClientRect();
            const isInnerInput = target.tagName.toLowerCase() === 'input' || tr.height < 26;
            if (isInnerInput) {
              const shell = target.closest('.ant-select-selector, .ant-select, [class*="select-trigger" i]');
              if (shell && isVisible(shell) && shell.getBoundingClientRect().height >= 26) {
                target = shell;
              }
            }
          }
          if (!target) target = root.firstElementChild;
          if (!target) return null;

          const cs = window.getComputedStyle(target);
          const rect = target.getBoundingClientRect();

          // 定位真实可点击的输入元素及其样式承载节点（如 .ant-input-affix-wrapper）
          let focusTargetPoint = null;
          if (compRole === 'input') {
            const inputEl =
              target.tagName.toLowerCase() === 'input' || target.tagName.toLowerCase() === 'textarea'
                ? target
                : target.querySelector('input:not([type="hidden"]):not([disabled]), textarea:not([disabled])');
            if (inputEl && isVisible(inputEl)) {
              const ir = inputEl.getBoundingClientRect();
              focusTargetPoint = {
                x: Math.round(ir.left + Math.min(ir.width / 2, 40)),
                y: Math.round(ir.top + ir.height / 2),
              };
            }
          }

          return {
            metrics: {
              tag: target.tagName.toLowerCase(),
              height: Math.round(rect.height),
              width: Math.round(rect.width),
              fontSize: cs.fontSize,
              fontWeight: cs.fontWeight,
              borderRadius: cs.borderRadius,
              backgroundColor: cs.backgroundColor,
              color: cs.color,
              borderColor: cs.borderTopColor || cs.borderColor,
              borderWidth: cs.borderTopWidth || cs.borderWidth,
              boxShadow: cs.boxShadow,
            },
            focusTargetPoint,
          };
        }, role);

        if (!baseInfo || !baseInfo.metrics) continue;

        let focusState = null;
        if (role === 'input' && baseInfo.focusTargetPoint) {
          try {
            const restBorder = baseInfo.metrics.borderColor;
            const restShadow = baseInfo.metrics.boxShadow;
            await page.mouse.click(baseInfo.focusTargetPoint.x, baseInfo.focusTargetPoint.y);
            await page.waitForTimeout(280);

            focusState = await page.evaluate(
              ({ prevBorder, prevShadow }) => {
                const root = document.querySelector('#storybook-root');
                if (!root) return null;
                let active = document.activeElement;
                if (!active || active === document.body || !root.contains(active)) {
                  const fallbackInput = root.querySelector('input:not([type="hidden"]):not([disabled]), textarea:not([disabled])');
                  if (fallbackInput) {
                    fallbackInput.focus();
                    active = fallbackInput;
                  }
                }
                if (!active || active === document.body) return null;

                // 候选视觉载体：输入元素本身 + 常见包裹容器（如 .ant-input-affix-wrapper）
                const candidates = [active];
                const wrapper = active.closest('.ant-input-affix-wrapper, .ant-input-outlined, [data-slot="header-search"]');
                if (wrapper && wrapper !== active) candidates.unshift(wrapper);

                const readFocus = (el) => {
                  const cs = window.getComputedStyle(el);
                  const borderColor = cs.borderTopColor || cs.borderColor || null;
                  const borderWidth = cs.borderTopWidth || cs.borderWidth || null;
                  const boxShadow = cs.boxShadow || 'none';
                  const outlineStyle = cs.outlineStyle || 'none';
                  const outlineWidth = cs.outlineWidth || '0px';
                  const outlineColor = cs.outlineColor || null;
                  const outlineOffset = cs.outlineOffset || '0px';
                  const hasOutline = outlineStyle !== 'none' && parseFloat(outlineWidth) > 0;
                  const hasShadow = Boolean(boxShadow && boxShadow !== 'none');
                  const borderChanged = Boolean(borderColor && prevBorder && borderColor !== prevBorder);
                  const shadowChanged = Boolean(boxShadow && prevShadow && boxShadow !== prevShadow);
                  return {
                    focusBorderColor: borderColor,
                    focusBorderWidth: borderWidth,
                    focusBoxShadow: boxShadow,
                    focusOutline: hasOutline ? `${outlineWidth} ${outlineStyle} ${outlineColor}` : 'none',
                    focusOutlineWidth: hasOutline ? outlineWidth : '0px',
                    focusOutlineOffset: hasOutline ? outlineOffset : null,
                    borderChanged,
                    shadowChanged,
                    score: (shadowChanged ? 4 : 0) + (hasShadow ? 3 : 0) + (borderChanged ? 2 : 0) + (hasOutline ? 2 : 0),
                  };
                };

                const measured = candidates.map(readFocus).sort((a, b) => b.score - a.score);
                const best = measured[0];
                if (!best) return null;
                return {
                  focusBorderColor: best.focusBorderColor,
                  focusBorderWidth: best.focusBorderWidth,
                  focusBoxShadow: best.focusBoxShadow,
                  focusOutline: best.focusOutline,
                  focusOutlineWidth: best.focusOutlineWidth,
                  focusOutlineOffset: best.focusOutlineOffset,
                  borderChanged: best.borderChanged,
                  shadowChanged: best.shadowChanged,
                };
              },
              { prevBorder: restBorder, prevShadow: restShadow }
            );
          } catch {
            focusState = null;
          }
        }

        results.push({
          title: comp.title,
          name: comp.name,
          role,
          storyId: story.id,
          storyName: story.name,
          iframeUrl: story.iframeUrl,
          metrics: {
            ...baseInfo.metrics,
            ...(focusState ? { focusState } : {}),
          },
        });
      } catch {
        // 单组件采样失败静默跳过，不阻塞其余组件
      }
    }
  } catch {
    // 浏览器不可用或启动失败时优雅静默降级
    return [];
  } finally {
    if (browser) await browser.close().catch(() => {});
  }

  catalog.probedStyles = results;
  return results;
}

function parseComputedPx(raw, min = 0, max = 9999) {
  if (raw === null || raw === undefined) return null;
  const first = String(raw).trim().split(/\s+/)[0];
  const m = first.match(/^(\d+(?:\.\d+)?)px$/i);
  if (!m) return null;
  const val = parseFloat(m[1]);
  if (!Number.isFinite(val) || val < min || val > max) return null;
  return Math.round(val);
}

function splitTopLevelCommas(raw) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '(') depth++;
    else if (ch === ')' && depth > 0) depth--;
    else if (ch === ',' && depth === 0) {
      parts.push(raw.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(raw.slice(start).trim());
  return parts.filter(Boolean);
}

function normalizeSingleBoxShadowLayer(layer) {
  const s = String(layer || '').trim();
  if (!s || /^none$/i.test(s)) return null;
  // 将浏览器常见 "rgba(...) 0px 0px 0px 2px [inset]" 规整为标准 "[inset] 0 0 0 2px rgba(...)"
  const colorFirst = s.match(/^(rgba?\([^)]+\)|hsla?\([^)]+\)|#[0-9a-fA-F]{3,8})\s+([-\d.]+px(?:\s+[-\d.]+px){1,3})(?:\s+(inset))?$/i);
  if (colorFirst) {
    const color = colorFirst[1].trim();
    const lengths = colorFirst[2]
      .trim()
      .split(/\s+/)
      .map((t) => {
        if (t === '0px') return '0';
        const pm = t.match(/^(-?\d+(?:\.\d+)?)px$/i);
        if (pm) {
          const n = parseFloat(pm[1]);
          if (Math.abs(n - Math.round(n)) < 0.08) return `${Math.round(n)}px`;
        }
        return t;
      })
      .join(' ');
    const inset = colorFirst[3] ? 'inset ' : '';
    return `${inset}${lengths} ${color}`.trim();
  }
  return s;
}

function normalizeComputedBoxShadow(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s || /^none$/i.test(s)) return null;
  if (s.length > 320) return null;
  const layers = splitTopLevelCommas(s)
    .map(normalizeSingleBoxShadowLayer)
    .filter(Boolean);
  if (layers.length === 0) return null;
  return layers.join(', ');
}

function extractColorFromOutline(outlineStr) {
  if (typeof outlineStr !== 'string') return null;
  const s = outlineStr.trim();
  if (!s || /^none$/i.test(s)) return null;
  const m = s.match(/(rgba?\([^)]+\)|hsla?\([^)]+\)|#[0-9a-fA-F]{3,8})/i);
  return m ? m[1].trim() : null;
}

function isTransparentOrEmptyColor(raw) {
  if (!raw || typeof raw !== 'string') return true;
  const s = raw.trim().toLowerCase();
  return s === 'transparent' || s === 'none' || /^rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*0(?:\.0+)?\s*\)$/.test(s);
}

/**
 * 将 Storybook L3 实测样式（probedStyles）归一化为 official 级 MDSS Token 更新集。
 * 由 sync-repo-to-product.js 经 4 级可信度合并（永不覆盖 human 锁定项）。
 */
function deriveTokensFromStorybookProbe(probedStyles = []) {
  const updates = {};
  const details = [];
  if (!Array.isArray(probedStyles) || probedStyles.length === 0) {
    return { updates, details };
  }

  const byRole = new Map();
  for (const item of probedStyles) {
    if (!item || !item.metrics) continue;
    const role = String(item.role || item.name || '').toLowerCase();
    if (role && !byRole.has(role)) byRole.set(role, item);
  }

  const setDerived = (slot, value, sourceComp, metricKey, overwrite = false) => {
    if (!value) return;
    if (!overwrite && updates[slot] !== undefined) return;
    updates[slot] = value;
    details.push({ slot, value, source: `storybook-l3:${sourceComp}.${metricKey}` });
  };

  // 判断是否为明显未加载组件库 CSS 的浏览器原生裸控件（例如未加样式的裸 <button> 或 21px 裸 <input>）
  const isUnstyledNativeFallback = (m) => {
    if (!m) return true;
    const h = Number(m.height) || 0;
    const br = parseComputedPx(m.borderRadius, 0, 9999);
    const bg = String(m.backgroundColor || '').replace(/\s+/g, '');
    if (h < 18) return true;
    if (m.tag === 'button' && br === 0 && (bg === 'rgb(239,239,239)' || bg === 'rgba(0,0,0,0)')) return true;
    if (m.tag === 'input' && br === 0 && h <= 22) return true;
    return false;
  };

  const btnItem = byRole.get('button');
  const inputItem = byRole.get('input');
  const selectItem = byRole.get('select');
  const cardItem = byRole.get('card');
  const tagItem = byRole.get('tag');

  // 1. Button 几何实测（高度 / 圆角，兼容直角 0px 风格）
  if (btnItem && !isUnstyledNativeFallback(btnItem.metrics)) {
    const m = btnItem.metrics;
    const h = Number(m.height);
    if (Number.isFinite(h) && h >= 24 && h <= 52) {
      setDerived('defaults.layout.--button-height', `${Math.round(h)}px`, btnItem.name, 'height');
    }
    const br = parseComputedPx(m.borderRadius, 0, 24);
    if (br !== null) {
      setDerived('defaults.layout.--radius-control', `${br}px`, btnItem.name, 'borderRadius');
      setDerived('required.radius.--radius', `${br}px`, btnItem.name, 'borderRadius');
    }
    const fw = parseInt(String(m.fontWeight || ''), 10);
    if (Number.isFinite(fw) && fw >= 300 && fw <= 800) {
      setDerived('defaults.layout.--font-weight-button', String(fw), btnItem.name, 'fontWeight');
    }
  }

  // 2. Input 几何 + 字号 + 真实 click() 聚焦态实测
  if (inputItem && !isUnstyledNativeFallback(inputItem.metrics)) {
    const m = inputItem.metrics;
    const h = Number(m.height);
    if (Number.isFinite(h) && h >= 24 && h <= 52) {
      setDerived('defaults.layout.--control-height', `${Math.round(h)}px`, inputItem.name, 'height');
    }
    const br = parseComputedPx(m.borderRadius, 0, 24);
    if (br !== null) {
      setDerived('defaults.layout.--radius-control', `${br}px`, inputItem.name, 'borderRadius');
      setDerived('required.radius.--radius', `${br}px`, inputItem.name, 'borderRadius');
    }
    const fs = parseComputedPx(m.fontSize, 12, 18);
    if (fs !== null) {
      setDerived('defaults.layout.--text-label', `${fs}px`, inputItem.name, 'fontSize');
      setDerived('defaults.layout.--text-body', `${fs}px`, inputItem.name, 'fontSize');
    }

    const f = m.focusState;
    if (f) {
      // 仅当边框色在聚焦时真正发生变化（或旧夹具未显式标记 borderChanged=false 且非静息态）才写入 --focus-border-color；
      // 若边框未变色，回退尝试提取 focusOutline 颜色，否则不覆写（保留默认 hsl(var(--ring)) 自动跟随品牌主色）
      if (f.borderChanged !== false && f.focusBorderColor && !isTransparentOrEmptyColor(f.focusBorderColor)) {
        setDerived('defaults.layout.--focus-border-color', f.focusBorderColor.trim(), inputItem.name, 'focusState.focusBorderColor');
      } else {
        const outlineColor = extractColorFromOutline(f.focusOutline);
        if (outlineColor && !isTransparentOrEmptyColor(outlineColor)) {
          setDerived('defaults.layout.--focus-border-color', outlineColor, inputItem.name, 'focusState.focusOutline');
        }
      }
      const normShadow = normalizeComputedBoxShadow(f.focusBoxShadow);
      if (normShadow) {
        setDerived('defaults.layout.--focus-input-shadow', normShadow, inputItem.name, 'focusState.focusBoxShadow');
      } else if (f.focusBoxShadow === 'none' && (!f.focusOutline || f.focusOutline === 'none') && f.borderChanged) {
        // 明确测出“纯细边无光晕”产品风格
        setDerived('defaults.layout.--focus-input-shadow', 'none', inputItem.name, 'focusState.focusBoxShadow');
      }
      if (f.focusOutline && f.focusOutline !== 'none') {
        const ow = parseComputedPx(f.focusOutlineWidth, 1, 6);
        if (ow !== null) setDerived('defaults.layout.--focus-ring-width', `${ow}px`, inputItem.name, 'focusState.focusOutlineWidth');
        const off = parseComputedPx(f.focusOutlineOffset, 0, 6);
        if (off !== null) setDerived('defaults.layout.--focus-ring-offset', `${off}px`, inputItem.name, 'focusState.focusOutlineOffset');
      } else if (f.focusBorderWidth) {
        const bw = parseComputedPx(f.focusBorderWidth, 1, 6);
        if (bw !== null) setDerived('defaults.layout.--focus-ring-width', `${bw}px`, inputItem.name, 'focusState.focusBorderWidth');
      }
    }
  }

  // 3. Select 补齐控件高度与圆角
  if (selectItem && !isUnstyledNativeFallback(selectItem.metrics)) {
    const m = selectItem.metrics;
    const h = Number(m.height);
    if (Number.isFinite(h) && h >= 24 && h <= 52) {
      setDerived('defaults.layout.--control-height', `${Math.round(h)}px`, selectItem.name, 'height');
    }
    const br = parseComputedPx(m.borderRadius, 0, 24);
    if (br !== null) {
      setDerived('defaults.layout.--radius-control', `${br}px`, selectItem.name, 'borderRadius');
      setDerived('required.radius.--radius', `${br}px`, selectItem.name, 'borderRadius');
    }
  }

  // 4. Card 卡片圆角 + 细浅边框色（--border-hairline）
  if (cardItem && !isUnstyledNativeFallback(cardItem.metrics)) {
    const m = cardItem.metrics;
    const br = parseComputedPx(m.borderRadius, 0, 28);
    if (br !== null) {
      setDerived('defaults.layout.--radius-card', `${br}px`, cardItem.name, 'borderRadius');
    }
    if (m.borderColor && !isTransparentOrEmptyColor(m.borderColor)) {
      const bw = parseComputedPx(m.borderWidth, 1, 4);
      if (bw !== null && bw >= 1) {
        const hsl = colorToMdssHsl(m.borderColor);
        if (hsl) {
          const lMatch = hsl.match(/\s(\d+)%$/);
          const lVal = lMatch ? Number(lMatch[1]) : 50;
          // 排除纯白/纯黑无意义默认边框，只采纳真实卡片浅灰/中性边框
          if (lVal >= 70 && lVal <= 97) {
            setDerived('optional.light.--border-hairline', hsl, cardItem.name, 'borderColor');
          }
        }
      }
    }
  }

  // 5. Tag 标签圆角与辅助字号（防 caption > label 倒挂）
  if (tagItem && !isUnstyledNativeFallback(tagItem.metrics)) {
    const m = tagItem.metrics;
    const br = parseComputedPx(m.borderRadius, 0, 20);
    if (br !== null) {
      setDerived('defaults.layout.--radius-chip', `${br}px`, tagItem.name, 'borderRadius');
    }
    const fs = parseComputedPx(m.fontSize, 10, 15);
    if (fs !== null) {
      const labelPx = parseComputedPx(updates['defaults.layout.--text-label'], 11, 20);
      const safeFs = labelPx !== null && fs > labelPx ? Math.max(11, labelPx - 2) : fs;
      setDerived('defaults.layout.--text-caption', `${safeFs}px`, tagItem.name, 'fontSize');
    }
  }

  // 若 Button 已有高度而未测出 Input/Select，且 Button 字号有效则补齐 label
  if (btnItem && !isUnstyledNativeFallback(btnItem.metrics)) {
    const fs = parseComputedPx(btnItem.metrics.fontSize, 11, 18);
    if (fs !== null) {
      setDerived('defaults.layout.--text-label', `${fs}px`, btnItem.name, 'fontSize');
    }
  }

  return { updates, details };
}

/**
 * 检测 products/<id>/blocks/*.tsx 中本地孵化的组件是否已被官方 Storybook 收录（promotedToOfficial）
 */
function detectPromotedToOfficial(packDir, storybookCatalog) {
  const fs = require('fs');
  if (!storybookCatalog || !Array.isArray(storybookCatalog.components) || !packDir) return [];
  const blocksDir = path.join(packDir, 'blocks');
  if (!fs.existsSync(blocksDir)) return [];

  const officialByKey = new Map();
  for (const comp of storybookCatalog.components) {
    const key = normalizeComponentNameKey(comp.name);
    if (key && key.length >= 3 && !officialByKey.has(key)) {
      officialByKey.set(key, comp);
    }
  }

  const promoted = [];
  const blockFiles = fs
    .readdirSync(blocksDir)
    .filter((f) => /\.(tsx|jsx)$/i.test(f) && !/^(?:app-shell|core-blocks)\.(tsx|jsx)$/i.test(f));

  for (const file of blockFiles) {
    const full = path.join(blocksDir, file);
    const content = fs.readFileSync(full, 'utf8');
    const exportsSet = new Set();
    for (const m of content.matchAll(/export\s+(?:default\s+)?(?:function|const|class)\s+([A-Z][A-Za-z0-9_]*)/g)) {
      exportsSet.add(m[1]);
    }
    for (const localName of exportsSet) {
      const key = normalizeComponentNameKey(localName);
      const match = officialByKey.get(key);
      if (match) {
        promoted.push({
          localComponent: localName,
          localFile: `blocks/${file}`,
          officialTitle: match.title,
          officialName: match.name,
          officialImportPath: match.componentPath || match.importPath || null,
          storybookUrl: match.defaultStoryUrl || null,
        });
      }
    }
  }

  return promoted;
}

/**
 * 按用户查询词检索最匹配的官方 Storybook 组件（供 mdss-build.js 使用）
 */
function matchStorybookComponentsForQuery(storybookCatalog, query = '', limit = 8) {
  if (!storybookCatalog || !Array.isArray(storybookCatalog.components)) return [];
  const q = String(query || '').toLowerCase();
  const terms = q
    .replace(/[「」【】()（）,，。.:：/\\\-_]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  // 中文双字切片增强中文业务需求召回（如 "仓库列表筛选与设置侧边栏" -> 仓库/列表/筛选/设置/侧边）
  const zhChunks = [];
  for (const m of q.matchAll(/[\u4e00-\u9fff]{2,}/g)) {
    const w = m[0];
    zhChunks.push(w);
    for (let i = 0; i <= w.length - 2; i++) {
      zhChunks.push(w.slice(i, i + 2));
    }
  }
  const allTerms = Array.from(new Set([...terms, ...zhChunks]));

  const scored = storybookCatalog.components
    .filter((c) => !/^design\s*system$/i.test(c.category))
    .map((c) => {
      const hay = `${c.title} ${c.name} ${c.zhName || ''} ${c.docsDescription || ''} ${c.importPath || ''}`.toLowerCase();
      let score = 0;
      for (const t of allTerms) {
        if (!t) continue;
        if (String(c.name || '').toLowerCase() === t || String(c.zhName || '').toLowerCase() === t) {
          score += 24;
        } else if (String(c.title || '').toLowerCase().includes(t)) {
          score += 12;
        } else if (hay.includes(t)) {
          score += 5;
        }
      }
      // Common / Project 业务组件加权
      if (/^(?:common|project|pull requests|issues)$/i.test(c.category) && score > 0) {
        score += 6;
      }
      if (c.sourceEnriched && score > 0) score += 2;
      return { comp: c, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || b.comp.storyCount - a.comp.storyCount || a.comp.title.localeCompare(b.comp.title));

  if (scored.length > 0) {
    return scored.slice(0, limit).map((s) => s.comp);
  }
  // 无关键词命中时返回高优先级 Common + 核心 Atoms
  return selectBalancedComponentsForEnrichment(storybookCatalog.components, limit);
}

module.exports = {
  normalizeStorybookUrl,
  parseStoryTitle,
  parseStoryDocsDescription,
  parseStoryArgsAndSnippet,
  parsePropsFromTypeFile,
  selectBalancedComponentsForEnrichment,
  fetchStorybookIndex,
  enrichCatalogFromRepo,
  probeStorybookComponents,
  deriveTokensFromStorybookProbe,
  detectPromotedToOfficial,
  matchStorybookComponentsForQuery,
};
