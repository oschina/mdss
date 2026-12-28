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
const { parseTsPropsBlock } = require('./repo-extractors.js');

const DEFAULT_STORY_CONCURRENCY = 6;
const DEFAULT_MAX_STORY_FILES = 36;
const DEFAULT_MAX_PROBE_COMPONENTS = 6;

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
 * 可选 L3（--storybook-probe）：使用无头 Playwright 访问精选核心组件 /iframe.html 采样纯净样式
 */
async function probeStorybookComponents(catalog, opts = {}) {
  if (!catalog || !Array.isArray(catalog.components) || catalog.components.length === 0) {
    return [];
  }
  const maxProbe = opts.maxProbe || DEFAULT_MAX_PROBE_COMPONENTS;
  const preferredNames = ['button', 'input', 'select', 'tag', 'tabs', 'listfilterbar'];

  const picked = [];
  const usedTitles = new Set();
  for (const pref of preferredNames) {
    const found = catalog.components.find(
      (c) => !usedTitles.has(c.title) && c.defaultIframeUrl && String(c.name || '').toLowerCase() === pref
    );
    if (found) {
      picked.push(found);
      usedTitles.add(found.title);
    }
    if (picked.length >= maxProbe) break;
  }
  if (picked.length < maxProbe) {
    for (const c of catalog.components) {
      if (picked.length >= maxProbe) break;
      if (!usedTitles.has(c.title) && c.defaultIframeUrl && !/^design\s*system$/i.test(c.category)) {
        picked.push(c);
        usedTitles.add(c.title);
      }
    }
  }

  let chromium = null;
  try {
    const { getPlaywrightChromium } = require('../browser-probe.js');
    chromium = getPlaywrightChromium ? getPlaywrightChromium() : null;
  } catch {
    chromium = null;
  }
  if (!chromium) {
    try {
      const wbPlaywright = path.resolve(__dirname, '..', '..', 'workbench', 'node_modules', 'playwright');
      chromium = require(wbPlaywright).chromium;
    } catch {
      return [];
    }
  }

  const proxyInfo = resolveProxyConfig(catalog.storybookUrl, { proxy: opts.proxy || null });
  const launchOpts = { headless: true };
  if (proxyInfo && proxyInfo.server) {
    launchOpts.proxy = toPlaywrightProxy(proxyInfo.server);
  }

  let browser = null;
  const results = [];
  try {
    browser = await chromium.launch(launchOpts);
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, ignoreHTTPSErrors: true });
    const page = await context.newPage();

    for (const comp of picked) {
      try {
        await page.goto(comp.defaultIframeUrl, { waitUntil: 'domcontentloaded', timeout: opts.timeoutMs || 15000 });
        await page.waitForSelector('#storybook-root > *', { timeout: 6000 }).catch(() => {});
        await page.waitForTimeout(300);

        const metrics = await page.evaluate(() => {
          const root = document.querySelector('#storybook-root');
          if (!root) return null;
          const target =
            root.querySelector('button, input, [role="tab"], [role="combobox"], .ant-btn, .ant-input, .ant-select, .ant-tag') ||
            root.firstElementChild;
          if (!target) return null;
          const cs = window.getComputedStyle(target);
          const rect = target.getBoundingClientRect();
          return {
            tag: target.tagName.toLowerCase(),
            height: Math.round(rect.height),
            width: Math.round(rect.width),
            fontSize: cs.fontSize,
            fontWeight: cs.fontWeight,
            borderRadius: cs.borderRadius,
            backgroundColor: cs.backgroundColor,
            color: cs.color,
            borderColor: cs.borderColor,
          };
        });

        if (metrics) {
          results.push({
            title: comp.title,
            name: comp.name,
            storyId: comp.defaultStoryId,
            iframeUrl: comp.defaultIframeUrl,
            metrics,
          });
        }
      } catch {
        // 单组件采样失败静默跳过，不阻塞其余组件
      }
    }
  } finally {
    if (browser) await browser.close().catch(() => {});
  }

  catalog.probedStyles = results;
  return results;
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
  detectPromotedToOfficial,
  matchStorybookComponentsForQuery,
};
