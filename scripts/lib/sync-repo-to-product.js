#!/usr/bin/env node

/**
 * MDSS Sync Repo To Product — 前端仓库提取结果反向同步引擎
 * ============================================================
 * 将 scanRepositoryAsync 的 5 维提取结果安全同步至产品档案包：
 *   1. commitSha 增量检测（相同 commit 且未传 --force 快速跳过）
 *   2. 强制脱敏（sanitize-probe.js + 二次凭据校验）
 *   3. 独立落盘三件套：source/repo-profile.json / repo-components.json / repo-routes.json
 *      （绝不破坏既有 source/site-map.json 与手写 components/README.md）
 *   4. 4 级可信度合并 tokens.json（official 覆盖 measured/inferred，严禁覆盖 human）+ driftWarnings
 *   5. 更新 manifest.json（sources[].type='repo' + files 指针 + 自动定栈 defaultStack）并自动重编译
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { createSanitizeStats, sanitizeObject, formatSanitizeSummary } = require('./sanitize-probe.js');
const { getValidStackIds } = require('./adapters.js');
const { compileProductPack } = require('../compile-pack.js');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_PRODUCTS_DIR = path.join(REPO_ROOT, 'products');
const VALID_STACK_SET = new Set(getValidStackIds());

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function getNestedToken(tokens, tokenPath) {
  const parts = tokenPath.split('.');
  let cur = tokens;
  for (const p of parts) {
    if (!cur || typeof cur !== 'object') return undefined;
    cur = cur[p];
  }
  return cur;
}

function parseHslTriplet(val) {
  if (typeof val !== 'string') return null;
  const m = val.trim().match(/^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/);
  if (!m) return null;
  return { h: Number(m[1]), s: Number(m[2]), l: Number(m[3]) };
}

function computeHslDelta(hslA, hslB) {
  const a = parseHslTriplet(hslA);
  const b = parseHslTriplet(hslB);
  if (!a || !b) return null;
  const rawDh = Math.abs(a.h - b.h);
  const dH = Math.min(rawDh, 360 - rawDh);
  const dS = Math.abs(a.s - b.s);
  const dL = Math.abs(a.l - b.l);
  return { dH: Math.round(dH), dS: Math.round(dS), dL: Math.round(dL) };
}

/**
 * 检测源码 official Token 与已有 measured / human Token 之间的明显色差漂移
 */
function detectTokenDriftWarnings(tokens, manifest, incomingUpdates) {
  const warnings = [];
  const provenance = (manifest && manifest.provenance) || {};

  for (const [tokenPath, repoVal] of Object.entries(incomingUpdates || {})) {
    const existingVal = getNestedToken(tokens, tokenPath);
    if (!existingVal || existingVal === repoVal) continue;
    const existingTrust = provenance[tokenPath] || 'inferred';
    if (existingTrust !== 'measured' && existingTrust !== 'human') continue;

    const delta = computeHslDelta(existingVal, repoVal);
    if (delta && (delta.dH >= 15 || delta.dS >= 12 || delta.dL >= 10)) {
      warnings.push({
        tokenPath,
        existingValue: existingVal,
        existingTrust,
        repoValue: repoVal,
        repoTrust: 'official',
        delta,
        message: `${tokenPath} 存在色差漂移：既有 ${existingTrust}="${existingVal}" vs 仓库 official="${repoVal}" (ΔH=${delta.dH}, ΔS=${delta.dS}, ΔL=${delta.dL})`,
      });
    }
  }
  return warnings;
}

/**
 * 若目标产品目录尚不存在（如沙箱目录独立同步），初始化最小合规产品骨架
 */
function ensureMinimalProductPack(packDir, productId, scanResult) {
  const manifestPath = path.join(packDir, 'manifest.json');
  const tokensPath = path.join(packDir, 'tokens.json');
  const rulesPath = path.join(packDir, 'rules.md');
  const domainPath = path.join(packDir, 'domain.md');

  fs.mkdirSync(packDir, { recursive: true });

  const repoName =
    (scanResult.workspace && scanResult.workspace.activePackage && scanResult.workspace.activePackage.name) ||
    (scanResult.meta && scanResult.meta.repoName) ||
    productId;
  const canonicalUrl = (scanResult.meta && scanResult.meta.canonicalUrl) || `local:${repoName}`;

  if (!fs.existsSync(manifestPath)) {
    const initialManifest = {
      schemaVersion: '1.0.0',
      id: productId,
      name: repoName,
      englishName: repoName,
      category: 'dev-platform',
      status: 'draft',
      defaultTheme: 'light',
      defaultLocale: 'zh-CN',
      updatedAt: todayStr(),
      summary: `通过前端仓库直连自动建档的产品档案 (${canonicalUrl})`,
      files: {
        tokens: 'tokens.json',
        domain: 'domain.md',
        rules: 'rules.md',
      },
      sources: [
        {
          type: 'repo',
          label: `前端仓库直连 (${canonicalUrl})`,
          url: canonicalUrl,
          trustLevel: 'official',
          capturedAt: todayStr(),
        },
      ],
      provenance: {
        'required.light.--primary': 'inferred',
        'required.light.--background': 'inferred',
        'required.light.--foreground': 'inferred',
        'required.light.--border': 'inferred',
        'required.radius.--radius': 'inferred',
      },
    };
    fs.writeFileSync(manifestPath, JSON.stringify(initialManifest, null, 2) + '\n', 'utf8');
  }

  if (!fs.existsSync(tokensPath)) {
    const initialTokens = {
      schemaVersion: '1.0.0',
      productId,
      required: {
        light: {
          '--background': '0 0% 100%',
          '--foreground': '222 47% 11%',
          '--primary': '221 83% 53%',
          '--primary-foreground': '0 0% 100%',
          '--border': '214 32% 91%',
        },
        fonts: {
          '--font-sans': 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        },
        radius: {
          '--radius': '6px',
        },
      },
      optional: {
        light: {},
        dark: {},
      },
    };
    fs.writeFileSync(tokensPath, JSON.stringify(initialTokens, null, 2) + '\n', 'utf8');
  }

  if (!fs.existsSync(rulesPath)) {
    fs.writeFileSync(
      rulesPath,
      `# ${repoName} — 产品专属规矩 (rules.md)\n\n> 由前端仓库直连初始化，请按需补充团队专属视觉与交互约束。\n`,
      'utf8'
    );
  }

  if (!fs.existsSync(domainPath)) {
    fs.writeFileSync(
      domainPath,
      `# ${repoName} — 业务词典与领域语境 (domain.md)\n\n> 由前端仓库直连初始化，请补充核心业务实体与术语。\n`,
      'utf8'
    );
  }
}

function assertNoTokenLeak(serialized, secretToken) {
  if (secretToken && secretToken.length >= 6 && serialized.includes(secretToken)) {
    throw new Error('安全拦截：检测到同步产物中包含未脱敏访问令牌，已中止写入');
  }
}

/**
 * 反向同步核心入口
 */
function syncRepoToProduct({
  productId,
  scanResult,
  storybookCatalog = null,
  productsDir = DEFAULT_PRODUCTS_DIR,
  force = false,
  compile = true,
  secretToken = null,
}) {
  const id = String(productId || '').trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    throw new Error(`非法产品 ID: "${productId}"（仅允许 kebab-case 小写英文、数字与连字符）`);
  }
  if (!scanResult || typeof scanResult !== 'object') {
    throw new Error('syncRepoToProduct 缺少 scanResult');
  }

  const resolvedSbCatalog = storybookCatalog || scanResult.storybookCatalog || null;
  const packDir = path.join(productsDir, id);
  const sourceDir = path.join(packDir, 'source');
  const repoProfilePath = path.join(sourceDir, 'repo-profile.json');
  const repoComponentsPath = path.join(sourceDir, 'repo-components.json');
  const repoRoutesPath = path.join(sourceDir, 'repo-routes.json');
  const storybookCatalogPath = path.join(sourceDir, 'storybook-catalog.json');

  // 1. 双指纹增量检测：commitSha + catalogHash + subpath 均未变化且未传 --force 快速跳过
  //    注意：若本次携带了新的 Storybook L3 实测数据而历史缓存尚未采集过 L3（probedCount === 0），不跳过以便补齐 L3 Token
  const incomingSha = scanResult.meta && scanResult.meta.commitSha;
  const incomingSubpath = (scanResult.meta && scanResult.meta.subpath) || null;
  const incomingCatalogHash = (resolvedSbCatalog && resolvedSbCatalog.catalogHash) || null;
  const incomingProbedCount = (resolvedSbCatalog && Array.isArray(resolvedSbCatalog.probedStyles))
    ? resolvedSbCatalog.probedStyles.length
    : 0;
  if (!force && (incomingSha || incomingCatalogHash) && fs.existsSync(repoProfilePath)) {
    try {
      const existingProfile = JSON.parse(fs.readFileSync(repoProfilePath, 'utf8'));
      const existingCatalogHash =
        (existingProfile && existingProfile.externalStorybook && existingProfile.externalStorybook.catalogHash) || null;
      const existingProbedCount =
        (existingProfile && existingProfile.externalStorybook && Number(existingProfile.externalStorybook.probedCount)) || 0;
      const shaMatch = incomingSha ? existingProfile.commitSha === incomingSha : true;
      const catalogMatch = incomingCatalogHash ? existingCatalogHash === incomingCatalogHash : true;
      const probeSatisfied = incomingProbedCount === 0 || existingProbedCount > 0;
      const subpathMatch = (existingProfile.subpath || null) === incomingSubpath;
      if (existingProfile && shaMatch && catalogMatch && probeSatisfied && subpathMatch) {
        return {
          productId: id,
          packDir,
          skipped: true,
          reason: incomingCatalogHash ? 'unchanged_commit_and_storybook' : 'unchanged_commit',
          commitSha: incomingSha || null,
          catalogHash: incomingCatalogHash || null,
        };
      }
    } catch {
      // 损坏的旧文件忽略并重新同步
    }
  }

  // 2. 确保目标产品档案目录与基础文件存在（绝不覆写既有文件）
  ensureMinimalProductPack(packDir, id, scanResult);
  fs.mkdirSync(sourceDir, { recursive: true });

  const manifestPath = path.join(packDir, 'manifest.json');
  const tokensPath = path.join(packDir, 'tokens.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const tokens = JSON.parse(fs.readFileSync(tokensPath, 'utf8'));

  // 3. 4 级可信度合并 + Storybook L3 实测归一化 + 漂移检测 + 联动校准
  const canonicalUrl = (scanResult.meta && scanResult.meta.canonicalUrl) || 'local:repo';
  const rawIncomingUpdates = (scanResult.tokens && scanResult.tokens.mdssTokenUpdates) || {};
  const sbDerived =
    resolvedSbCatalog && Array.isArray(resolvedSbCatalog.probedStyles) && resolvedSbCatalog.probedStyles.length > 0
      ? require('./storybook-provider.js').deriveTokensFromStorybookProbe(resolvedSbCatalog.probedStyles)
      : { updates: {}, details: [] };

  // 合并顺序：Storybook L3 official 实测为基底，仓库源码显式定义覆盖其上（二者均为 official，互补校准；永不覆盖 human）
  const incomingUpdates = { ...sbDerived.updates, ...rawIncomingUpdates };

  const parsePx = (v) => {
    if (v === null || v === undefined) return null;
    const s = String(v).trim().toLowerCase();
    if (!s) return null;
    if (s.endsWith('rem') || s.endsWith('em')) {
      const n = parseFloat(s);
      return Number.isFinite(n) ? n * 16 : null;
    }
    const m = s.match(/^(-?[\d.]+)(?:px)?$/);
    return m && Number.isFinite(parseFloat(m[1])) ? parseFloat(m[1]) : null;
  };

  // 仓库圆角校准 --radius-control（兜底修复 0px 或缺失采样）
  const repoBaseRadius = incomingUpdates['required.radius.--radius'];
  if (repoBaseRadius && !incomingUpdates['defaults.layout.--radius-control']) {
    const repoPx = parsePx(repoBaseRadius);
    const existingControl = getNestedToken(tokens, 'defaults.layout.--radius-control');
    const existingControlPx = parsePx(existingControl);
    const existingControlTrust = (manifest.provenance && manifest.provenance['defaults.layout.--radius-control']) || 'inferred';
    if (
      repoPx !== null &&
      repoPx >= 2 &&
      repoPx <= 24 &&
      existingControlTrust !== 'human' &&
      (existingControlPx === null || existingControlPx === 0 || existingControlTrust === 'inferred')
    ) {
      incomingUpdates['defaults.layout.--radius-control'] = repoBaseRadius;
    }
  }

  // 当 required.light.--primary 被 official 升级时（且未被 human 锁定），联动更新非 human 锁定的 optional.light.--ring
  // 以及既有暗色主题中仍为 inferred 的 required.dark.--primary（绝不为纯亮色产品凭空注入残缺 required.dark）
  const officialLightPrimary = incomingUpdates['required.light.--primary'];
  const lightPrimaryTrust = (manifest.provenance && manifest.provenance['required.light.--primary']) || 'inferred';
  if (officialLightPrimary && lightPrimaryTrust !== 'human') {
    const ringTrust = (manifest.provenance && manifest.provenance['optional.light.--ring']) || 'inferred';
    if (!incomingUpdates['optional.light.--ring'] && ringTrust !== 'human') {
      incomingUpdates['optional.light.--ring'] = officialLightPrimary;
    }
    const hasExistingDark = Boolean(
      tokens.required && tokens.required.dark && Object.keys(tokens.required.dark).length > 0
    );
    const darkPrimaryTrust = (manifest.provenance && manifest.provenance['required.dark.--primary']) || 'inferred';
    if (hasExistingDark && !incomingUpdates['required.dark.--primary'] && darkPrimaryTrust === 'inferred') {
      incomingUpdates['required.dark.--primary'] = officialLightPrimary;
      const darkPrimaryFgTrust = (manifest.provenance && manifest.provenance['required.dark.--primary-foreground']) || 'inferred';
      if (!incomingUpdates['required.dark.--primary-foreground'] && darkPrimaryFgTrust === 'inferred') {
        const parsed = parseHslTriplet(officialLightPrimary);
        if (parsed) {
          incomingUpdates['required.dark.--primary-foreground'] = parsed.l > 62 ? '222 47% 11%' : '0 0% 100%';
        }
      }
    }
  }

  const driftWarnings = detectTokenDriftWarnings(tokens, manifest, incomingUpdates);

  const { mergeTokenUpdates } = require('../onboard-product.js');
  const mergeReport = mergeTokenUpdates({
    tokens,
    manifest,
    updates: incomingUpdates,
    incomingTrust: 'official',
    sourceLabel: `repo:${canonicalUrl}`,
    forceOverride: false,
  });

  // 合并后防字号倒挂保护（避免老站采样残留的 --text-caption 大于官方更新后的 --text-label）
  const finalLabelPx = parsePx(getNestedToken(tokens, 'defaults.layout.--text-label'));
  const finalCaptionPx = parsePx(getNestedToken(tokens, 'defaults.layout.--text-caption'));
  const captionTrust = (manifest.provenance && manifest.provenance['defaults.layout.--text-caption']) || 'inferred';
  if (
    finalLabelPx !== null &&
    finalCaptionPx !== null &&
    finalCaptionPx > finalLabelPx &&
    captionTrust !== 'human'
  ) {
    const fixedCaption = `${Math.max(11, Math.round(finalLabelPx - 2))}px`;
    tokens.defaults = tokens.defaults || {};
    tokens.defaults.layout = tokens.defaults.layout || {};
    tokens.defaults.layout['--text-caption'] = fixedCaption;
    manifest.provenance = manifest.provenance || {};
    manifest.provenance['defaults.layout.--text-caption'] = 'official';
  }

  // 4. 构造独立落盘三件套（含可选 Storybook 全量目录与 promotedToOfficial 收口检测）并强制脱敏
  const sanitizeStats = createSanitizeStats();

  // 将 Storybook L2 补齐的 docsDescription / props / storyArgs / usageSnippet 融合进组件清单
  const baseComponents = (scanResult.components && Array.isArray(scanResult.components.components))
    ? scanResult.components.components.map((c) => ({ ...c }))
    : [];
  if (resolvedSbCatalog && Array.isArray(resolvedSbCatalog.components)) {
    const byNameLower = new Map(baseComponents.map((c) => [String(c.name || '').toLowerCase(), c]));
    for (const sbComp of resolvedSbCatalog.components) {
      if (/^design\s*system$/i.test(sbComp.category || '')) continue;
      const key = String(sbComp.name || '').toLowerCase();
      const existing = byNameLower.get(key);
      if (existing) {
        existing.hasStory = true;
        if (sbComp.zhName) existing.zhName = sbComp.zhName;
        if (sbComp.category) existing.category = sbComp.category;
        if (sbComp.defaultStoryUrl) existing.storybookUrl = sbComp.defaultStoryUrl;
        if (sbComp.docsDescription && !existing.docsDescription) existing.docsDescription = sbComp.docsDescription;
        if (Array.isArray(sbComp.props) && sbComp.props.length > 0 && (!existing.props || existing.props.length === 0)) {
          existing.props = sbComp.props;
        }
        if (Array.isArray(sbComp.storyArgs) && sbComp.storyArgs.length > 0) existing.storyArgs = sbComp.storyArgs;
        if (sbComp.usageSnippet) existing.usageSnippet = sbComp.usageSnippet;
      } else if (sbComp.sourceEnriched || /^(?:common|project|pull requests|issues)$/i.test(sbComp.category || '')) {
        const added = {
          name: sbComp.name,
          zhName: sbComp.zhName || null,
          category: sbComp.category || null,
          file: sbComp.componentPath || sbComp.importPath || null,
          storyFile: sbComp.importPath || null,
          storybookUrl: sbComp.defaultStoryUrl || null,
          hasStory: true,
          framework: 'react',
          props: Array.isArray(sbComp.props) ? sbComp.props : [],
          storyArgs: Array.isArray(sbComp.storyArgs) ? sbComp.storyArgs : [],
          docsDescription: sbComp.docsDescription || null,
          usageSnippet: sbComp.usageSnippet || null,
        };
        baseComponents.push(added);
        byNameLower.set(key, added);
      }
    }
  }

  let promotedToOfficial = [];
  if (resolvedSbCatalog) {
    const { detectPromotedToOfficial } = require('./storybook-provider.js');
    promotedToOfficial = detectPromotedToOfficial(packDir, resolvedSbCatalog);
  }

  const rawRepoProfile = {
    schemaVersion: '1.0.0',
    syncedAt: new Date().toISOString(),
    provider: (scanResult.meta && scanResult.meta.provider) || 'local',
    canonicalUrl,
    repoName: (scanResult.meta && scanResult.meta.repoName) || id,
    ref: (scanResult.meta && scanResult.meta.ref) || null,
    commitSha: incomingSha || null,
    subpath: incomingSubpath,
    totalIndexedFiles: scanResult.totalIndexedFiles || 0,
    mdssStack: (scanResult.workspace && scanResult.workspace.mdssStack) || null,
    compositeStackLabel: (scanResult.workspace && scanResult.workspace.compositeStackLabel) || null,
    stack: (scanResult.workspace && scanResult.workspace.stack) || {},
    isMonorepo: Boolean(scanResult.workspace && scanResult.workspace.isMonorepo),
    activePackage: (scanResult.workspace && scanResult.workspace.activePackage) || null,
    packages: (scanResult.workspace && scanResult.workspace.packages) || [],
    coverage: scanResult.coverage || {},
    storybook: (scanResult.components && scanResult.components.storybook) || { detected: false, storyCount: 0, coveredComponents: [] },
    externalStorybook: resolvedSbCatalog
      ? {
          storybookUrl: resolvedSbCatalog.storybookUrl,
          catalogHash: resolvedSbCatalog.catalogHash,
          totalComponents: resolvedSbCatalog.totalComponents,
          totalStories: resolvedSbCatalog.totalStories,
          totalDocs: resolvedSbCatalog.totalDocs || 0,
          categoryCounts: resolvedSbCatalog.categoryCounts || {},
          probedCount: Array.isArray(resolvedSbCatalog.probedStyles) ? resolvedSbCatalog.probedStyles.length : 0,
        }
      : null,
    promotedToOfficial,
    tokenStats: {
      scannedStyleFiles: (scanResult.tokens && scanResult.tokens.scannedStyleFiles) || 0,
      totalLightTokens: (scanResult.tokens && scanResult.tokens.totalLightTokens) || 0,
      totalDarkTokens: (scanResult.tokens && scanResult.tokens.totalDarkTokens) || 0,
      appliedToProduct: mergeReport.applied.length,
      protectedHumanConflicts: mergeReport.conflicts.length,
    },
    mappedTokenDetails: (scanResult.tokens && scanResult.tokens.mappedDetails) || [],
    storybookDerivedTokens: sbDerived.details || [],
    rawTokens: (scanResult.tokens && scanResult.tokens.rawTokens) || {},
    darkTokens: (scanResult.tokens && scanResult.tokens.darkTokens) || {},
    driftWarnings,
    docsHints: scanResult.docsHints || { detected: false, files: [], highlights: [], bytes: 0 },
  };

  const rawRepoComponents = {
    schemaVersion: '1.0.0',
    syncedAt: rawRepoProfile.syncedAt,
    canonicalUrl,
    subpath: incomingSubpath,
    storybook: rawRepoProfile.storybook,
    externalStorybookUrl: resolvedSbCatalog ? resolvedSbCatalog.storybookUrl : null,
    totalComponents: baseComponents.length,
    components: baseComponents,
  };

  const rawRepoRoutes = {
    schemaVersion: '1.0.0',
    syncedAt: rawRepoProfile.syncedAt,
    canonicalUrl,
    subpath: incomingSubpath,
    modes: (scanResult.routes && scanResult.routes.modes) || [],
    totalRoutes: (scanResult.routes && scanResult.routes.totalRoutes) || 0,
    routes: (scanResult.routes && scanResult.routes.routes) || [],
  };

  const repoProfile = sanitizeObject(rawRepoProfile, sanitizeStats);
  const repoComponents = sanitizeObject(rawRepoComponents, sanitizeStats);
  const repoRoutes = sanitizeObject(rawRepoRoutes, sanitizeStats);

  repoProfile.sanitization = {
    summary: formatSanitizeSummary(sanitizeStats),
    totalRedactions: sanitizeStats.totalRedactions,
  };

  const profileJson = JSON.stringify(repoProfile, null, 2) + '\n';
  const componentsJson = JSON.stringify(repoComponents, null, 2) + '\n';
  const routesJson = JSON.stringify(repoRoutes, null, 2) + '\n';

  assertNoTokenLeak(profileJson, secretToken);
  assertNoTokenLeak(componentsJson, secretToken);
  assertNoTokenLeak(routesJson, secretToken);

  fs.writeFileSync(repoProfilePath, profileJson, 'utf8');
  fs.writeFileSync(repoComponentsPath, componentsJson, 'utf8');
  fs.writeFileSync(repoRoutesPath, routesJson, 'utf8');

  const filesWritten = [
    'source/repo-profile.json',
    'source/repo-components.json',
    'source/repo-routes.json',
  ];

  if (resolvedSbCatalog) {
    const sanitizedSb = sanitizeObject(resolvedSbCatalog, sanitizeStats);
    const sbJson = JSON.stringify(sanitizedSb, null, 2) + '\n';
    assertNoTokenLeak(sbJson, secretToken);
    fs.writeFileSync(storybookCatalogPath, sbJson, 'utf8');
    filesWritten.push('source/storybook-catalog.json');
  }

  // 4.5 增量合并仓库第 6 维 SVG 图标入 source/icons/index.json，并立即刷新 components/product-icons.tsx
  let iconSync = { added: 0, total: 0, refreshedComponent: false };
  const repoIcons = (scanResult.icons && Array.isArray(scanResult.icons.icons)) ? scanResult.icons.icons : [];
  if (repoIcons.length > 0) {
    const iconsDir = path.join(sourceDir, 'icons');
    const iconsIndexPath = path.join(iconsDir, 'index.json');
    fs.mkdirSync(iconsDir, { recursive: true });

    let existingIndex = [];
    if (fs.existsSync(iconsIndexPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(iconsIndexPath, 'utf8'));
        if (Array.isArray(parsed.icons)) existingIndex = parsed.icons;
      } catch {
        existingIndex = [];
      }
    }

    const existingHashSet = new Set();
    const existingIdSet = new Set();
    for (const item of existingIndex) {
      if (!item) continue;
      if (item.id) existingIdSet.add(item.id);
      if (item.hash) {
        existingHashSet.add(item.hash);
      } else if (item.file) {
        const absSvg = path.join(packDir, item.file);
        if (fs.existsSync(absSvg)) {
          try {
            const raw = fs.readFileSync(absSvg, 'utf8').trim();
            existingHashSet.add(crypto.createHash('sha256').update(raw).digest('hex').slice(0, 12));
          } catch {
            // ignore
          }
        }
      }
    }

    let addedCount = 0;
    for (const icon of repoIcons) {
      if (!icon || !icon.id || !icon.svgHtml) continue;
      const hash = icon.hash || crypto.createHash('sha256').update(String(icon.svgHtml).trim()).digest('hex').slice(0, 12);
      if (existingHashSet.has(hash) || existingIdSet.has(icon.id)) continue;
      const svgFile = `${icon.id}.svg`;
      fs.writeFileSync(path.join(iconsDir, svgFile), icon.svgHtml.trim() + '\n', 'utf8');
      existingIndex.push({
        id: icon.id,
        hash,
        slug: icon.slug || 'icon',
        viewBox: icon.viewBox || `0 0 ${icon.width || 20} ${icon.height || 20}`,
        width: icon.width || 20,
        height: icon.height || 20,
        file: `source/icons/${svgFile}`,
        source: 'repo',
      });
      existingHashSet.add(hash);
      existingIdSet.add(icon.id);
      addedCount++;
    }

    fs.writeFileSync(
      iconsIndexPath,
      JSON.stringify(
        {
          schemaVersion: '1.0.0',
          updatedAt: new Date().toISOString(),
          count: existingIndex.length,
          icons: existingIndex,
        },
        null,
        2
      ) + '\n',
      'utf8'
    );
    filesWritten.push('source/icons/index.json');

    // 立即调用 generateProductIconsTsx 刷新 components/product-icons.tsx（修复阶段 5 vs 阶段 6.5 时序脱节）
    try {
      const { generateProductIconsTsx } = require('../scaffold-product-layers.js');
      const componentsDir = path.join(packDir, 'components');
      fs.mkdirSync(componentsDir, { recursive: true });
      const tsx = generateProductIconsTsx(manifest, null, packDir);
      fs.writeFileSync(path.join(componentsDir, 'product-icons.tsx'), tsx, 'utf8');
      manifest.assets = manifest.assets || {};
      manifest.assets.iconsComponent = 'components/product-icons.tsx';
      filesWritten.push('components/product-icons.tsx');
      iconSync = { added: addedCount, total: existingIndex.length, refreshedComponent: true };
    } catch {
      iconSync = { added: addedCount, total: existingIndex.length, refreshedComponent: false };
    }
  }

  // 5. 更新 manifest.json（sources + files 指针 + externalStorybookUrl + 自动定栈 defaultStack）
  manifest.files = manifest.files || {};
  manifest.files.repoProfile = 'source/repo-profile.json';
  manifest.files.repoComponents = 'source/repo-components.json';
  manifest.files.repoRoutes = 'source/repo-routes.json';
  if (resolvedSbCatalog) {
    manifest.files.storybookCatalog = 'source/storybook-catalog.json';
    manifest.externalStorybookUrl = resolvedSbCatalog.storybookUrl;
  }

  manifest.sources = Array.isArray(manifest.sources) ? manifest.sources : [];
  if (canonicalUrl && canonicalUrl !== 'storybook:external') {
    const repoSourceEntry = {
      type: 'repo',
      label: `前端仓库直连 (${canonicalUrl}${incomingSubpath ? ` @ ${incomingSubpath}` : ''})`,
      url: canonicalUrl,
      ...(repoProfile.ref ? { ref: repoProfile.ref } : {}),
      ...(incomingSubpath ? { subpath: incomingSubpath } : {}),
      ...(incomingSha ? { commitSha: incomingSha } : {}),
      trustLevel: 'official',
      capturedAt: todayStr(),
    };
    const existingRepoSrcIdx = manifest.sources.findIndex(
      (s) => s && s.type === 'repo' && s.url === canonicalUrl
    );
    if (existingRepoSrcIdx >= 0) {
      manifest.sources[existingRepoSrcIdx] = repoSourceEntry;
    } else {
      manifest.sources.push(repoSourceEntry);
    }
  }

  if (resolvedSbCatalog && resolvedSbCatalog.storybookUrl) {
    const sbSourceEntry = {
      type: 'storybook',
      label: `官方 Storybook 真源 (${resolvedSbCatalog.storybookUrl} · ${resolvedSbCatalog.totalComponents} 组件 / ${resolvedSbCatalog.totalStories} Stories)`,
      url: resolvedSbCatalog.storybookUrl,
      trustLevel: 'official',
      capturedAt: todayStr(),
    };
    const existingSbIdx = manifest.sources.findIndex(
      (s) => s && s.type === 'storybook' && s.url === resolvedSbCatalog.storybookUrl
    );
    if (existingSbIdx >= 0) {
      manifest.sources[existingSbIdx] = sbSourceEntry;
    } else {
      manifest.sources.push(sbSourceEntry);
    }
  }

  // 自动定栈：当仓库识别出有效栈且 manifest.defaultStack 未被人工锁定时自动对齐
  const detectedStack = repoProfile.mdssStack;
  if (detectedStack && VALID_STACK_SET.has(detectedStack) && !manifest.defaultStackLocked) {
    manifest.defaultStack = detectedStack;
  }

  manifest.updatedAt = todayStr();

  const manifestJson = JSON.stringify(manifest, null, 2) + '\n';
  const tokensJson = JSON.stringify(tokens, null, 2) + '\n';
  assertNoTokenLeak(manifestJson, secretToken);
  assertNoTokenLeak(tokensJson, secretToken);

  fs.writeFileSync(manifestPath, manifestJson, 'utf8');
  fs.writeFileSync(tokensPath, tokensJson, 'utf8');

  // 6. 自动重编译（若 manifest.defaultStack 非 react-tailwind，由 compileProductPack 自动连带编译其适配器产物）
  let compileResult = null;
  if (compile) {
    compileResult = compileProductPack(id, { productsDir });
  }

  return {
    productId: id,
    packDir,
    skipped: false,
    commitSha: incomingSha || null,
    catalogHash: incomingCatalogHash || null,
    externalStorybookUrl: resolvedSbCatalog ? resolvedSbCatalog.storybookUrl : null,
    promotedToOfficial,
    defaultStack: manifest.defaultStack || null,
    filesWritten,
    iconSync,
    mergeReport,
    driftWarnings,
    coverage: repoProfile.coverage,
    compileResult,
  };
}

module.exports = {
  detectTokenDriftWarnings,
  syncRepoToProduct,
};
