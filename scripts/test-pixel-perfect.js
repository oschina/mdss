#!/usr/bin/env node

/**
 * MDSS Pixel-Perfect 通用架构单元测试（纯离线零网络依赖）
 * ============================================================
 * 覆盖：
 *   1. Schema 契约（snapshot.schema.json / manifest.schema.json）与 Tailwind max-w-container 配置
 *   2. SVG 资产清洗与按内容 hash 重写内部 id / url(#...) / href="#..."
 *   3. compile-pack.js 策略 A 字体编译（开源 / 本地授权 / 商业度量校准回退）
 *   4. generateProductIconsTsx & generateAppShellTsx（有 Snapshot / 无 Snapshot 双路径）+ verify-page --strict
 *   5. verify-render.js 离线 L1 DOM / L2 ComputedStyle / L3 Pixel Diff Fixture 测试
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const {
  rewriteSvgIds,
  extractCleanSvgAsset,
  extractSurfaceLayerStack,
  extractFullAuditNodesInDom,
  captureStaticSectionSnapshots,
  classifyColorRole,
  diffHoverSubtreeSnapshots,
  computeColorDeltaE,
} = require('./browser-probe');
const { renderFontsCss, compileProductPack } = require('./compile-pack');
const {
  generateProductIconsTsx,
  generateAppShellTsx,
  resolveTypographyClass,
  resolveIconSizeClass,
} = require('./scaffold-product-layers');
const { verifyPageContent, loadAllowedTokens } = require('./verify-page');
const {
  evaluateL1DomStructure,
  evaluateL2ComputedStyles,
  evaluateFullNodeAudit,
  evaluateL4Motion,
  computePixelDiff,
  composeSideBySidePng,
  parseCliArgs: parseVerifyRenderArgs,
  buildAllStatesSummary,
} = require('./verify-render');
const { parseArgs: parsePreviewPageArgs } = require('./preview-page');

const REPO_ROOT = path.resolve(__dirname, '..');
const WORKBENCH_DIR = path.join(REPO_ROOT, 'workbench');
const { PNG } = require(path.join(WORKBENCH_DIR, 'node_modules', 'pngjs'));

let passed = 0;
let failed = 0;

function assert(cond, label) {
  if (cond) {
    console.log(`  ✅ PASS: ${label}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${label}`);
    failed++;
  }
}

function writeSolidPng(filePath, width, height, rgba, drawBlock = null) {
  const png = new PNG({ width, height });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      let px = rgba;
      if (drawBlock && x >= drawBlock.x && x < drawBlock.x + drawBlock.w && y >= drawBlock.y && y < drawBlock.y + drawBlock.h) {
        px = drawBlock.rgba;
      }
      png.data[idx] = px[0];
      png.data[idx + 1] = px[1];
      png.data[idx + 2] = px[2];
      png.data[idx + 3] = px[3];
    }
  }
  fs.writeFileSync(filePath, PNG.sync.write(png));
}

async function run() {
  console.log('====================================================');
  console.log('🔬 开始执行 MDSS Pixel-Perfect 通用架构单元测试');
  console.log('====================================================\n');

  // 1. Schema 与 Tailwind 配置
  console.log('[1/5] 校验 Schema 契约与 Tailwind max-w-container...');
  const snapSchemaPath = path.join(REPO_ROOT, 'core', 'schemas', 'snapshot.schema.json');
  const manifestSchemaPath = path.join(REPO_ROOT, 'core', 'schemas', 'manifest.schema.json');
  const twConfigPath = path.join(WORKBENCH_DIR, 'tailwind.config.js');
  const snapSchema = JSON.parse(fs.readFileSync(snapSchemaPath, 'utf8'));
  const manifestSchema = JSON.parse(fs.readFileSync(manifestSchemaPath, 'utf8'));
  const twConfigText = fs.readFileSync(twConfigPath, 'utf8');

  assert(
    snapSchema.properties &&
      snapSchema.properties.states &&
      snapSchema.properties.slots &&
      snapSchema.properties.transitions &&
      snapSchema.properties.typography &&
      snapSchema.$defs &&
      snapSchema.$defs.surfaceLayers &&
      snapSchema.$defs.interactionDiffs &&
      snapSchema.$defs.transitions &&
      snapSchema.$defs.typography,
    'snapshot.schema.json 结构合法且包含 states/slots/typography 及 surfaceLayers/interactionDiffs/transitions'
  );
  assert(
    /surface:\s*\{[\s\S]*hover:\s*["']hsl\(var\(--surface-hover,\s*var\(--surface-subtle\)\)\)["']/.test(twConfigText),
    'tailwind.config.js 已注册 surface.hover 语义色（带 --surface-subtle 优雅回退）'
  );
  assert(
    manifestSchema.properties.defaultTheme &&
      manifestSchema.properties.layout.properties.headerContainerMaxWidth &&
      manifestSchema.properties.assets.properties.snapshotsIndex &&
      manifestSchema.properties.assets.properties.fontsCss &&
      manifestSchema.properties.files.properties.snapshots &&
      manifestSchema.properties.files.properties.fonts,
    'manifest.schema.json 已补齐 defaultTheme / headerContainerMaxWidth / snapshots / fonts 字段'
  );
  assert(/maxWidth:\s*\{[\s\S]*container:\s*["']var\(--container-max-width\)["']/.test(twConfigText), 'tailwind.config.js 已注册 maxWidth.container');

  // 2. SVG 资产清洗与 ID 重写
  console.log('\n[2/5] 校验 SVG 清洗与内部 id / url(#...) 命名空间重写...');
  const rawSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><defs><linearGradient id="g1"><stop offset="0%" stop-color="#f6821f"/></linearGradient><clipPath id="clip0"><rect width="24" height="24"/></clipPath></defs><g clip-path="url(#clip0)"><path fill="url(#g1)" d="M0 0h24v24H0z"/><use href="#g1"/></g><script>alert(1)</script></svg>`;
  const r1 = rewriteSvgIds(rawSvg);
  assert(r1.svgHtml.includes(`id="svg_${r1.hash}_g1"`), 'rewriteSvgIds 重写 linearGradient id');
  assert(r1.svgHtml.includes(`url(#svg_${r1.hash}_g1)`), 'rewriteSvgIds 同步重写 fill="url(#...)"');
  assert(r1.svgHtml.includes(`url(#svg_${r1.hash}_clip0)`), 'rewriteSvgIds 同步重写 clip-path="url(#...)"');
  assert(r1.svgHtml.includes(`href="#svg_${r1.hash}_g1"`), 'rewriteSvgIds 同步重写 href="#..."');
  const asset1 = extractCleanSvgAsset(rawSvg, { nameHint: 'AI Platform' });
  const asset2 = extractCleanSvgAsset(rawSvg, { nameHint: 'AI Platform' });
  assert(asset1 && !asset1.svgHtml.includes('<script>'), 'extractCleanSvgAsset 剔除不安全 <script> 节点');
  assert(asset1.id === asset2.id && asset1.hash === asset2.hash, 'extractCleanSvgAsset 对相同 SVG 生成确定性去重 ID');

  // 3. compile-pack 策略 A 字体编译
  console.log('\n[3/5] 校验 compile-pack 策略 A 字体编译...');
  const tmpPackDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-font-test-'));
  try {
    const manifestStub = { id: 'demo-pack', name: 'Demo Pack' };
    const fontFacesStub = {
      families: [
        { family: 'STK Bureau Sans', licenseTier: 'commercial-or-custom', weights: ['400', '600'], styles: ['normal'], faces: [] },
        { family: 'Inter', licenseTier: 'open-source', weights: ['400', '500'], styles: ['normal'], faces: [] },
        { family: 'Arial', licenseTier: 'system', weights: ['400'], styles: ['normal'], faces: [] },
      ],
    };
    const cssFallback = renderFontsCss(manifestStub, fontFacesStub, tmpPackDir);
    assert(cssFallback && cssFallback.includes('size-adjust:') && cssFallback.includes('ascent-override:'), '商业字体无本地文件时生成带度量校准的开源回退 @font-face');
    assert(cssFallback.includes('fonts.googleapis.com/css2?family=Inter'), '开源字体自动生成 Google Fonts 加载声明');

    // 放入本地授权 woff2 文件后，应优先加载本地文件
    const localFontsDir = path.join(tmpPackDir, 'source', 'fonts');
    fs.mkdirSync(localFontsDir, { recursive: true });
    fs.writeFileSync(path.join(localFontsDir, 'stk-bureau-sans.woff2'), 'dummy-woff2');
    const cssLocal = renderFontsCss(manifestStub, fontFacesStub, tmpPackDir);
    assert(cssLocal.includes('url("../source/fonts/stk-bureau-sans.woff2") format("woff2")'), '存在本地授权 .woff2 时优先加载本地字体文件');
  } finally {
    fs.rmSync(tmpPackDir, { recursive: true, force: true });
  }

  // 4. Snapshot 驱动生成（有 Snapshot vs 无 Snapshot）+ verify-page --strict
  console.log('\n[4/5] 校验 ProductIcons & AppShell 双路径生成与 verify-page --strict...');
  const mockManifest = {
    id: 'cloudflare-plans',
    name: 'Cloudflare Plans',
    layout: {
      archetype: 'top-only',
      headerHeight: '72px',
      navAlignment: 'left',
      hasHeaderSearch: true,
      hasHeaderCta: true,
    },
  };
  const mockNavItems = [
    {
      id: '/solutions',
      label: 'Solutions',
      children: [
        { label: 'AI', description: 'Build and deploy AI apps', href: '/solutions/ai/' },
        { label: 'Security', description: 'Protect websites and APIs', href: '/solutions/security/' },
      ],
    },
    { id: '/plans', label: 'Pricing' },
  ];
  const mockNavGroups = [{ collapsible: false, items: mockNavItems }];
  const mockSnapshot = {
    schemaVersion: '1.0.0',
    id: 'app-shell',
    kind: 'block',
    viewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
    svgRefs: [asset1.id],
    fontAudit: { usedFamilies: ['STK Bureau Sans'], hasCommercialFallback: true },
    states: {
      rest: { boundingBox: { x: 0, y: 0, width: 1440, height: 72 } },
      'open:Solutions': { boundingBox: { x: 0, y: 0, width: 1440, height: 420 } },
    },
    slots: {
      container: { maxWidth: '1480px', height: '72px', paddingX: '24px', borderBottom: 'none' },
      navTrigger: {
        label: 'Solutions',
        hasIcon: true,
        iconRef: asset1.id,
        activeStyles: { borderWidth: '1px', borderColor: 'rgb(220, 220, 220)' },
      },
      headerActions: [
        { kind: 'link', label: 'Login', href: '/login', variant: 'outline' },
        {
          kind: 'icon-button',
          label: 'Search',
          ariaLabel: 'Search Cloudflare',
          variant: 'icon',
          iconRef: asset1.id,
          styles: { borderWidth: '1px', borderColor: 'rgb(240, 240, 240)', borderRadius: '9999px' },
        },
        { kind: 'link', label: 'Start building', href: '/signup', variant: 'primary' },
      ],
      submenuPanels: {
        Solutions: {
          mode: 'floating-card',
          panelStyles: { maxWidth: '780px', borderRadius: '16px', boxShadow: '0 12px 32px rgba(0,0,0,0.12)', hasInnerFrame: true },
          itemHoverStyles: { titleColorChanged: false },
          columns: [
            { hasDividerRight: true, items: [{ label: 'AI', description: 'Build AI apps', href: '/solutions/ai/', iconRef: asset1.id }] },
            { hasDividerRight: true, items: [{ label: 'Security', description: 'Protect apps', href: '/solutions/security/', iconRef: asset1.id }] },
            { hasDividerRight: false, items: [{ label: 'Network', description: 'Connect clouds', href: '/solutions/network/', iconRef: asset1.id }] },
          ],
        },
      },
    },
  };

  const strokeSvgAsset = extractCleanSvgAsset(
    '<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="m21 21-6-6"></path></svg>',
    { nameHint: 'search' }
  );
  const iconsTsx = generateProductIconsTsx(mockManifest, { svgAssets: [asset1, strokeSvgAsset] });
  assert(iconsTsx.includes('export const PRODUCT_ICONS') && iconsTsx.includes(asset1.id), 'generateProductIconsTsx 正确导出去重 SVG 映射与 ProductIcon');
  assert(
    iconsTsx.includes('"fill": "none"') && iconsTsx.includes('"stroke": "currentColor"') && iconsTsx.includes('strokeWidth={asset.strokeWidth}'),
    'generateProductIconsTsx 保留根 <svg> 的 fill/stroke/strokeWidth 属性，避免描边图标退化为实心黑点'
  );

  const appShellWithSnap = generateAppShellTsx(mockManifest, mockNavItems, mockNavGroups, { snapshots: [mockSnapshot] });
  assert(appShellWithSnap.includes('max-w-container') && !appShellWithSnap.includes('max-w-6xl'), '有 Snapshot 路径已将 max-w-6xl 替换为 max-w-container');
  assert(appShellWithSnap.includes('DEFAULT_HEADER_ACTIONS') && appShellWithSnap.includes('Start building'), '有 Snapshot 路径生成 DEFAULT_HEADER_ACTIONS');
  assert(appShellWithSnap.includes('floating-card') && appShellWithSnap.includes('md:border-r') && appShellWithSnap.includes('PANEL_GRID_COLS') && appShellWithSnap.includes('lg:grid-cols-6'), '有 Snapshot 路径包含浮卡模式、1~6 列静态映射与列间分割线');
  assert(appShellWithSnap.includes('"hasBorder": true') && appShellWithSnap.includes('"isPill": true'), 'icon-button 透传实测圆形边框属性 hasBorder / isPill');
  assert(appShellWithSnap.includes('defaultOpenMenuId'), 'AppShell 支持 defaultOpenMenuId 受控展开属性');

  const appShellNoSnap = generateAppShellTsx(mockManifest, mockNavItems, mockNavGroups, null);
  assert(appShellNoSnap.includes('max-w-container') && appShellNoSnap.includes('DEFAULT_SUBMENU_PANELS: Record<string, ShellSubmenuPanelSpec> = {}'), '无 Snapshot 路径可安全降级且不崩溃');

  const allowedTokens = loadAllowedTokens('cloudflare-plans', REPO_ROOT);
  const vSnap = verifyPageContent(appShellWithSnap, { filePath: 'blocks/app-shell.tsx', productId: 'cloudflare-plans', allowedTokens });
  const vNoSnap = verifyPageContent(appShellNoSnap, { filePath: 'blocks/app-shell.tsx', productId: 'cloudflare-plans', allowedTokens });
  assert(vSnap.p0Count === 0 && vSnap.p1Count === 0, `有 Snapshot 生成的 app-shell.tsx 通过 verify-page --strict (P0=${vSnap.p0Count}, P1=${vSnap.p1Count})`);
  assert(vNoSnap.p0Count === 0 && vNoSnap.p1Count === 0, `无 Snapshot 降级生成的 app-shell.tsx 通过 verify-page --strict (P0=${vNoSnap.p0Count}, P1=${vNoSnap.p1Count})`);

  // 5. verify-render.js 离线三层门禁测试
  console.log('\n[5/5] 校验 verify-render.js 离线 L1 DOM / L2 ComputedStyle / L3 Pixel Diff...');
  const l1Pass = evaluateL1DomStructure(mockSnapshot, {
    rootPresent: true,
    panelVisible: true,
    panelColumnCount: 3,
    panelItemCount: 3,
    panelIconCount: 3,
  }, 'open:Solutions');
  assert(l1Pass.passed && l1Pass.p0Count === 0, 'L1 DOM 门禁在列数/项数/图标齐全时通过');

  const l1Fail = evaluateL1DomStructure(mockSnapshot, {
    rootPresent: true,
    panelVisible: true,
    panelColumnCount: 2,
    panelItemCount: 3,
    panelIconCount: 0,
  }, 'open:Solutions');
  assert(!l1Fail.passed && l1Fail.p0Count >= 2, 'L1 DOM 门禁精准拦截列数不符与 SVG 图标缺失');

  const l2Pass = evaluateL2ComputedStyles(mockSnapshot, {
    rootPresent: true,
    panelVisible: true,
    panelWidth: 780,
    panelBorderRadius: '16px',
    panelBoxShadow: '0px 12px 32px rgba(0, 0, 0, 0.12)',
    itemHoverCheck: { titleColorChanged: false },
  }, 'open:Solutions');
  assert(l2Pass.passed && l2Pass.p0Count === 0, 'L2 ComputedStyle 门禁在浮卡宽/圆角/阴影/Hover 一致时通过');

  const l2Fail = evaluateL2ComputedStyles(mockSnapshot, {
    rootPresent: true,
    panelVisible: true,
    panelWidth: 1440,
    panelBorderRadius: '0px',
    panelBoxShadow: 'none',
    itemHoverCheck: { titleColorChanged: true },
  }, 'open:Solutions');
  assert(!l2Fail.passed && l2Fail.p0Count >= 2, 'L2 ComputedStyle 门禁精准拦截通栏错配与 Hover 标题误染橙');

  // L3 Pixel Diff 离线 PNG 测试
  const tmpPngDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-pixel-diff-'));
  try {
    const expPng = path.join(tmpPngDir, 'expected.png');
    const actSame = path.join(tmpPngDir, 'actual-same.png');
    const actDiff = path.join(tmpPngDir, 'actual-diff.png');
    const diffOut = path.join(tmpPngDir, 'diff.png');

    writeSolidPng(expPng, 100, 50, [255, 255, 255, 255]);
    writeSolidPng(actSame, 100, 50, [255, 255, 255, 255]);
    // 写入 10% 面积的红色差异块 (50x10 = 500 / 5000 = 0.10)
    writeSolidPng(actDiff, 100, 50, [255, 255, 255, 255], { x: 0, y: 0, w: 50, h: 10, rgba: [246, 130, 31, 255] });

    const diffZero = computePixelDiff(expPng, actSame, diffOut, { hasCommercialFallback: false });
    assert(diffZero.available && diffZero.diffRatio === 0 && diffZero.passed && fs.existsSync(diffOut), 'L3 Pixel Diff 完全一致图 diffRatio=0 且输出 diff.png');

    const diffStrict = computePixelDiff(expPng, actDiff, diffOut, { hasCommercialFallback: false });
    assert(diffStrict.diffRatio >= 0.09 && !diffStrict.passed, `L3 Pixel Diff 10% 差异在严格阈值 (8%) 下被拦截 (diff=${diffStrict.diffPercent})`);

    const diffCommercial = computePixelDiff(expPng, actDiff, diffOut, { hasCommercialFallback: true });
    assert(diffCommercial.passed && diffCommercial.threshold === 0.22, `L3 Pixel Diff 10% 差异在商业字体回退阈值 (22%) 下分级通过`);
  } finally {
    fs.rmSync(tmpPngDir, { recursive: true, force: true });
  }

  // 6. 二期新增：Surface 层叠提取、色差计算、--surface-hover 编译、motion.tsx、双层框与 L4 动效门禁
  console.log('\n[6/6] 校验二期通用能力（Surface 层叠 / Hover ΔE / --surface-hover / motion.tsx / L4 动效门禁）...');

  // 6.1 extractSurfaceLayerStack 离线多层嵌套 + 伪元素测试
  const mockInner = {
    tagName: 'DIV',
    children: [],
    getBoundingClientRect: () => ({ left: 8, top: 8, right: 772, bottom: 392, width: 764, height: 384 }),
  };
  const mockOuter = {
    tagName: 'DIV',
    children: [mockInner],
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 780, bottom: 400, width: 780, height: 400 }),
  };
  mockInner.parentElement = mockOuter;

  const mockStyleMap = new Map([
    [
      mockOuter,
      {
        null: {
          backgroundColor: 'rgb(253, 253, 252)',
          borderTopWidth: '1px',
          borderTopStyle: 'solid',
          borderTopColor: 'rgb(240, 240, 240)',
          borderRadius: '12px',
          boxShadow: '0px 12px 32px rgba(0, 0, 0, 0.12)',
          padding: '8px',
        },
        '::before': { content: 'none' },
        '::after': { content: 'none' },
      },
    ],
    [
      mockInner,
      {
        null: {
          backgroundColor: 'rgb(255, 255, 255)',
          borderTopWidth: '1px',
          borderTopStyle: 'solid',
          borderTopColor: 'rgb(235, 235, 235)',
          borderRadius: '8px',
          boxShadow: 'none',
          padding: '12px',
        },
        '::before': {
          content: '""',
          display: 'block',
          visibility: 'visible',
          opacity: '1',
          width: '764px',
          height: '384px',
          backgroundColor: 'rgba(0, 0, 0, 0)',
          borderTopWidth: '1px',
          borderTopStyle: 'solid',
          borderTopColor: 'rgb(230, 230, 230)',
          borderRadius: '8px',
          boxShadow: 'none',
        },
        '::after': { content: 'none' },
      },
    ],
  ]);
  const extractedLayers = extractSurfaceLayerStack(mockOuter, mockInner, (el, pseudo) => {
    const entry = mockStyleMap.get(el);
    return entry ? entry[pseudo || 'null'] || {} : {};
  });
  assert(
    extractedLayers.length === 3 && extractedLayers[0].source === 'element' && extractedLayers[1].source === 'element' && extractedLayers[2].source === '::before',
    `extractSurfaceLayerStack 精准提取双层元素壳层 + ::before 伪元素层 (count=${extractedLayers.length})`
  );

  // 6.2 色差计算
  const deWarmGray = computeColorDeltaE('#ffffff', '#f5f5f4');
  const deSame = computeColorDeltaE('#ffffff', '#ffffff');
  assert(deWarmGray >= 2.0 && deSame === 0, `computeColorDeltaE 准确区分浅暖灰与纯白 (ΔE=${deWarmGray})`);

  // 6.3 motion.tsx 存在且通过 verify-page --strict
  const motionPath = path.join(REPO_ROOT, 'core', 'components-kit', 'motion.tsx');
  assert(fs.existsSync(motionPath), 'core/components-kit/motion.tsx 已创建');
  const motionSrc = fs.readFileSync(motionPath, 'utf8');
  assert(
    motionSrc.includes('export function AnimatedPresenceSurface') &&
      motionSrc.includes('export function SharedViewportMorph') &&
      motionSrc.includes('prefers-reduced-motion'),
    'motion.tsx 导出 AnimatedPresenceSurface & SharedViewportMorph 并支持 prefers-reduced-motion'
  );
  const vMotion = verifyPageContent(motionSrc, { filePath: 'components/motion.tsx', productId: 'cloudflare-plans', allowedTokens });
  assert(vMotion.p0Count === 0 && vMotion.p1Count === 0, `motion.tsx 通过 verify-page --strict (P0=${vMotion.p0Count}, P1=${vMotion.p1Count})`);

  // 6.4 generateAppShellTsx 二期特性检查（双层框 + hover:bg-surface-hover + rounded-popover + motion 原语）
  assert(
    appShellWithSnap.includes('AnimatedPresenceSurface') &&
      appShellWithSnap.includes('SharedViewportMorph') &&
      appShellWithSnap.includes('hover:bg-surface-hover') &&
      appShellWithSnap.includes('data-surface-layers') &&
      appShellWithSnap.includes('rounded-popover'),
    'generateAppShellTsx 完整接入双层框、rounded-popover、hover:bg-surface-hover 与 motion 动效原语'
  );

  // 6.5 L2 双层框 & Hover ΔE & 9999px 圆角拦截 + L4 动效门禁离线测试
  const mockSnapV2 = JSON.parse(JSON.stringify(mockSnapshot));
  mockSnapV2.slots.submenuPanels.Solutions.surfaceLayers = [
    { depth: 0, source: 'element', borderRadius: '12px', backgroundColor: 'rgb(253, 253, 252)' },
    { depth: 1, source: 'element', borderRadius: '8px', backgroundColor: 'rgb(255, 255, 255)' },
  ];
  mockSnapV2.slots.submenuPanels.Solutions.interactionDiffs = {
    menuItemHover: {
      method: 'real-mouse-move',
      changedNodeRole: 'self',
      backgroundColor: 'rgb(245, 245, 244)',
      backgroundColorHex: '#f5f5f4',
      borderRadius: '6px',
      titleColorChanged: false,
      deltaE: 3.5,
    },
  };
  mockSnapV2.transitions = {
    enter: { durationMs: 200, easing: 'cubic-bezier(0.19, 1, 0.22, 1)', properties: ['opacity', 'transform'], detected: true },
    exit: { durationMs: 150, easing: 'ease-out', properties: ['opacity', 'transform'], detected: true },
    switch: { sharedViewportMorph: true, morphProperties: ['width', 'height'], directionalSlide: true, durationMs: 220, detected: true },
  };

  const l2V2Pass = evaluateL2ComputedStyles(
    mockSnapV2,
    {
      rootPresent: true,
      panelVisible: true,
      panelWidth: 780,
      panelBorderRadius: '12px',
      panelBoxShadow: '0px 12px 32px rgba(0, 0, 0, 0.12)',
      panelSurfaceLayerCount: 2,
      itemHoverCheck: {
        titleColorChanged: false,
        backgroundColorHex: '#f4f4f2',
        borderRadius: '6px',
        deltaE: 3.6,
      },
    },
    'open:Solutions'
  );
  assert(l2V2Pass.passed && l2V2Pass.p0Count === 0, 'L2 二期门禁在双层框 + 真实 Hover ΔE + 6px 圆角一致时通过');

  const l2V2Fail = evaluateL2ComputedStyles(
    mockSnapV2,
    {
      rootPresent: true,
      panelVisible: true,
      panelWidth: 780,
      panelBorderRadius: '12px',
      panelBoxShadow: '0px 12px 32px rgba(0, 0, 0, 0.12)',
      panelSurfaceLayerCount: 1,
      itemHoverCheck: {
        titleColorChanged: false,
        backgroundColorHex: '#ffffff',
        borderRadius: '9999px',
        deltaE: 0.2,
      },
    },
    'open:Solutions'
  );
  assert(
    !l2V2Fail.passed && l2V2Fail.p0Count >= 3,
    `L2 二期门禁精准拦截单层框降级 + Hover 无变化 + 9999px 药丸圆角错用 (P0=${l2V2Fail.p0Count})`
  );

  const l4Pass = evaluateL4Motion(mockSnapV2, {
    enter: { detected: true, properties: ['opacity', 'transform'], durationMs: 200 },
    exit: { detected: true, properties: ['opacity', 'transform'], durationMs: 150 },
    switch: {
      tested: true,
      viewportPreserved: true,
      sharedViewportMorph: true,
      morphProperties: ['width', 'height'],
      directionalSlide: true,
      properties: ['width', 'height', 'transform', 'opacity'],
    },
  });
  assert(l4Pass.available && l4Pass.passed && l4Pass.p0Count === 0, 'L4 动效门禁在 enter/exit/switch 全量生效时通过');

  const l4Fail = evaluateL4Motion(mockSnapV2, {
    enter: { detected: false, properties: [], durationMs: 0 },
    exit: { detected: false, properties: [], durationMs: 0 },
    switch: {
      tested: true,
      viewportPreserved: false,
      sharedViewportMorph: false,
      morphProperties: [],
      directionalSlide: false,
      properties: [],
    },
  });
  assert(!l4Fail.passed && l4Fail.p0Count === 4, `L4 动效门禁精准拦截缺失入退场与横向切换动效 (P0=${l4Fail.p0Count})`);

  // 6.6 验证 tokens-defaults.json 未被污染，且 compile-pack.js 正确编译 extensions.light["--surface-hover"]
  const defaultsText = fs.readFileSync(path.join(REPO_ROOT, 'core', 'defaults', 'tokens-defaults.json'), 'utf8');
  assert(!defaultsText.includes('--surface-hover'), 'tokens-defaults.json 未被污染，不包含 --surface-hover');

  const tmpProductsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-hover-ext-'));
  const tmpPackSubDir = path.join(tmpProductsDir, 'hover-test');
  fs.mkdirSync(tmpPackSubDir, { recursive: true });
  try {
    fs.writeFileSync(
      path.join(tmpPackSubDir, 'manifest.json'),
      JSON.stringify(
        {
          schemaVersion: '1.0.0',
          id: 'hover-test',
          name: 'Hover Test',
          status: 'draft',
          category: 'saas',
          updatedAt: '2026-11-30',
          defaultTheme: 'light',
          sources: [{ type: 'preset', trustLevel: 'measured', label: 'unit-test', capturedAt: '2026-11-30' }],
          provenance: { 'extensions.light.--surface-hover': 'measured' },
          layout: { archetype: 'top-only' },
        },
        null,
        2
      )
    );
    fs.writeFileSync(
      path.join(tmpPackSubDir, 'tokens.json'),
      JSON.stringify(
        {
          schemaVersion: '1.0.0',
          productId: 'hover-test',
          required: {
            light: { '--background': '0 0% 100%', '--foreground': '0 0% 9%', '--primary': '24 95% 53%', '--primary-foreground': '0 0% 100%' },
            dark: { '--background': '0 0% 8%', '--foreground': '0 0% 96%', '--primary': '24 95% 53%', '--primary-foreground': '0 0% 100%' },
            fonts: { '--font-sans': 'Inter, sans-serif' },
          },
          defaults: { light: {}, dark: {}, layout: {} },
          optional: { light: { '--surface-subtle': '60 20% 99%' }, dark: {} },
          extensions: { light: { '--surface-hover': '60 9% 96%' }, dark: { '--surface-hover': '0 0% 18%' } },
        },
        null,
        2
      )
    );
    const compileRes = compileProductPack('hover-test', { productsDir: tmpProductsDir, checkOnly: false });
    const semCss = fs.readFileSync(path.join(tmpPackSubDir, 'generated', 'semantic.css'), 'utf8');
    assert(
      Boolean(compileRes) && semCss.includes('--surface-hover: 60 9% 96%;') && semCss.includes('--surface-hover: 0 0% 18%;'),
      'compile-pack.js 正确编译 extensions.light/dark["--surface-hover"] 到 semantic.css'
    );
  } finally {
    fs.rmSync(tmpProductsDir, { recursive: true, force: true });
  }

  // 6.8 验证 diffHoverSubtreeSnapshots 在 hover 新出现 ::before 伪元素时按 nodeKey 精确对齐不发生下标错位
  const pseudoHoverDiff = diffHoverSubtreeSnapshots(
    {
      opaqueBackdrop: 'rgb(255, 255, 255)',
      titleColor: 'rgb(17, 17, 17)',
      entries: [
        { nodeKey: 'self', role: 'self', pseudo: null, backgroundColor: 'rgba(0, 0, 0, 0)', borderColor: 'rgba(0,0,0,0)', borderWidth: '0px', borderRadius: '6px', boxShadow: 'none', color: 'rgb(17,17,17)' },
        { nodeKey: 'parent', role: 'parent', pseudo: null, backgroundColor: 'rgb(255, 255, 255)', borderColor: 'rgba(0,0,0,0)', borderWidth: '0px', borderRadius: '0px', boxShadow: 'none', color: 'rgb(17,17,17)' },
      ],
    },
    {
      opaqueBackdrop: 'rgb(255, 255, 255)',
      titleColor: 'rgb(17, 17, 17)',
      entries: [
        { nodeKey: 'self', role: 'self', pseudo: null, backgroundColor: 'rgba(0, 0, 0, 0)', borderColor: 'rgba(0,0,0,0)', borderWidth: '0px', borderRadius: '6px', boxShadow: 'none', color: 'rgb(17,17,17)' },
        { nodeKey: 'self::before', role: '::before', pseudo: '::before', backgroundColor: 'rgb(245, 244, 242)', borderColor: 'rgba(0,0,0,0)', borderWidth: '0px', borderRadius: '6px', boxShadow: 'none', color: 'rgb(17,17,17)' },
        { nodeKey: 'parent', role: 'parent', pseudo: null, backgroundColor: 'rgb(255, 255, 255)', borderColor: 'rgba(0,0,0,0)', borderWidth: '0px', borderRadius: '0px', boxShadow: 'none', color: 'rgb(17,17,17)' },
      ],
    }
  );
  assert(
    Boolean(pseudoHoverDiff) &&
      pseudoHoverDiff.changedNodeRole === '::before' &&
      pseudoHoverDiff.backgroundColorHex === '#f5f4f2' &&
      pseudoHoverDiff.borderRadius === '6px' &&
      pseudoHoverDiff.deltaE >= 3.0,
    `diffHoverSubtreeSnapshots 精准捕获 hover 新增 ::before 伪元素且不发生下标错位 (ΔE=${pseudoHoverDiff && pseudoHoverDiff.deltaE})`
  );

  // 6.9 验证 evaluateL4Motion 在 required=true 且探针返回 null 时拒绝静默放行
  const l4NullFail = evaluateL4Motion({ transitions: { enter: { durationMs: 200 } } }, null, { required: true });
  assert(
    !l4NullFail.passed && l4NullFail.p0Count === 1 && l4NullFail.checks.some((c) => c.id === 'motion-probe-failed'),
    'L4 动效门禁在 required=true 且探针返回 null 时阻断（拒绝静默放行）'
  );

  // 6.10 验证 motion.tsx 使用 useLayoutEffect 防切换首帧闪跳 & prevOpenRef 防重复闪烁
  const motionSrcForRegression = fs.readFileSync(path.join(REPO_ROOT, 'core', 'components-kit', 'motion.tsx'), 'utf8');
  assert(
    motionSrcForRegression.includes('prevOpenRef') && (motionSrcForRegression.match(/React\.useLayoutEffect/g) || []).length >= 2,
    'motion.tsx 已内置 prevOpenRef 防重复闪烁与 useLayoutEffect 防切换首帧闪跳'
  );

  // 7. 通用槽位排版与图标尺寸闭环测试（resolveTypographyClass / resolveIconSizeClass / AppShell 生成 / L2 门禁）
  console.log('\n[7/7] 校验通用槽位排版与图标尺寸闭环（resolveTypographyClass + L2 字号/图标门禁）...');
  const cfTokenSizes = { micro: 10, caption: 14, label: 16, body: 16, title: 19 };
  assert(
    resolveTypographyClass('14px', cfTokenSizes, { lineHeight: '20px' }) === 'text-caption leading-5',
    'resolveTypographyClass 在误差 <= 0.5px 时优先匹配精确语义 Token (14px -> text-caption leading-5)'
  );
  assert(
    resolveTypographyClass('16px', cfTokenSizes) === 'text-label',
    'resolveTypographyClass 在 16px 时匹配 text-label'
  );
  assert(
    resolveTypographyClass('13px', cfTokenSizes, { lineHeight: '18px' }) === 'text-[13px] leading-[18px]',
    'resolveTypographyClass 在无误差 <= 0.5px 语义 Token 时输出精确 Tailwind 静态类名 (13px -> text-[13px] leading-[18px])'
  );
  assert(
    resolveTypographyClass('12px', cfTokenSizes, { lineHeight: '16px' }) === 'text-xs leading-4',
    'resolveTypographyClass 在 12px 无语义匹配时输出 text-xs leading-4'
  );
  assert(
    resolveTypographyClass('', cfTokenSizes, { fallback: 'text-sm' }) === 'text-sm',
    'resolveTypographyClass 在空输入时安全回退 fallback'
  );
  assert(
    resolveIconSizeClass(16) === 'h-4 w-4' &&
      resolveIconSizeClass(18) === 'h-[18px] w-[18px]' &&
      resolveIconSizeClass(20) === 'h-5 w-5',
    'resolveIconSizeClass 精确映射 16/18/20px 图标尺寸类名'
  );

  const mockSnapTypo = JSON.parse(JSON.stringify(mockSnapV2));
  mockSnapTypo.slots.navTrigger.restStyles = { fontSize: '16px', fontWeight: '500' };
  mockSnapTypo.slots.submenuPanels.Solutions.itemTypography = {
    titleFontSize: '14px',
    titleLineHeight: '20px',
    titleFontWeight: '500',
    descFontSize: '13px',
    descLineHeight: '18px',
    iconSize: 16,
  };
  const appShellTypo = generateAppShellTsx(mockManifest, mockNavItems, mockNavGroups, {
    snapshots: [mockSnapTypo],
    tokenSizes: cfTokenSizes,
  });
  assert(
    appShellTypo.includes('"itemTitleClass": "text-caption leading-5"') &&
      appShellTypo.includes('"itemDescClass": "text-[13px] leading-[18px]"') &&
      appShellTypo.includes('"itemIconClass": "h-4 w-4"') &&
      !appShellTypo.includes('h-8 w-8'),
    'generateAppShellTsx 按 itemTypography 精准输出菜单项标题/描述字号与紧凑图标类（无 h-8 w-8 大方盒）'
  );
  const vTypo = verifyPageContent(appShellTypo, {
    filePath: 'blocks/app-shell.tsx',
    productId: 'cloudflare-plans',
    allowedTokens,
  });
  assert(
    vTypo.p0Count === 0 && vTypo.p1Count === 0,
    `含 itemTypography 静态字号类名的 app-shell.tsx 通过 verify-page --strict (P0=${vTypo.p0Count}, P1=${vTypo.p1Count})`
  );

  const l2TypoPass = evaluateL2ComputedStyles(
    mockSnapTypo,
    {
      rootPresent: true,
      panelVisible: true,
      panelWidth: 780,
      panelBorderRadius: '12px',
      panelBoxShadow: '0px 12px 32px rgba(0, 0, 0, 0.12)',
      panelSurfaceLayerCount: 2,
      itemHoverCheck: {
        titleColorChanged: false,
        backgroundColorHex: '#f5f5f4',
        borderRadius: '6px',
        deltaE: 3.5,
      },
      itemTypography: {
        titleFontSize: '14px',
        descFontSize: '13px',
        iconSize: 16,
      },
    },
    'open:Solutions'
  );
  assert(
    l2TypoPass.passed &&
      l2TypoPass.p0Count === 0 &&
      l2TypoPass.checks.some((c) => c.id === 'item-title-font-size' && c.passed) &&
      l2TypoPass.checks.some((c) => c.id === 'item-desc-font-size' && c.passed) &&
      l2TypoPass.checks.some((c) => c.id === 'item-icon-size' && c.passed),
    'L2 槽位排版门禁在标题/描述字号与图标尺寸一致时全部通过'
  );

  const l2TypoFail = evaluateL2ComputedStyles(
    mockSnapTypo,
    {
      rootPresent: true,
      panelVisible: true,
      panelWidth: 780,
      panelBorderRadius: '12px',
      panelBoxShadow: '0px 12px 32px rgba(0, 0, 0, 0.12)',
      panelSurfaceLayerCount: 2,
      itemHoverCheck: {
        titleColorChanged: false,
        backgroundColorHex: '#f5f5f4',
        borderRadius: '6px',
        deltaE: 3.5,
      },
      itemTypography: {
        titleFontSize: '16px',
        descFontSize: '14.5px',
        iconSize: 20,
      },
    },
    'open:Solutions'
  );
  assert(
    !l2TypoFail.passed &&
      l2TypoFail.p0Count === 3 &&
      l2TypoFail.checks.some((c) => c.id === 'item-title-font-size' && !c.passed) &&
      l2TypoFail.checks.some((c) => c.id === 'item-desc-font-size' && !c.passed) &&
      l2TypoFail.checks.some((c) => c.id === 'item-icon-size' && !c.passed),
    `L2 槽位排版门禁精准拦截标题/描述字号偏差 > 1px 与图标尺寸偏差 > 3px (P0=${l2TypoFail.p0Count})`
  );

  // 通用 Block/Component 快照的 L2 typography 门禁测试
  const genericCardSpec = {
    schemaVersion: '1.0.0',
    id: 'feature-card',
    kind: 'component',
    viewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
    states: {
      rest: {
        boundingBox: { x: 0, y: 0, width: 320, height: 140 },
        typography: { titleFontSize: '14px', descFontSize: '12px', iconSize: 16 },
      },
    },
  };
  const l2GenericFail = evaluateL2ComputedStyles(
    genericCardSpec,
    { rootPresent: true, rootHeight: '140px', typography: { titleFontSize: '18px', descFontSize: '12px', iconSize: 16 } },
    'rest'
  );
  assert(
    !l2GenericFail.passed && l2GenericFail.checks.some((c) => c.id === 'item-title-font-size' && !c.passed),
    'L2 槽位排版门禁同样适用于非 app-shell 的通用 Component / Block 快照'
  );

  // 拒绝静默放行：spec 声明了 typography 但本地完全缺失或丢图标/丢描述时必须报 P0 阻断
  const l2GenericMissing = evaluateL2ComputedStyles(
    genericCardSpec,
    { rootPresent: true, rootHeight: '140px' },
    'rest'
  );
  assert(
    !l2GenericMissing.passed && l2GenericMissing.checks.some((c) => c.id === 'item-typography-missing' && !c.passed),
    'L2 槽位排版门禁在本地未采集到 typography 时拒绝静默放行 (P0)'
  );

  const l2PartialMissing = evaluateL2ComputedStyles(
    genericCardSpec,
    { rootPresent: true, rootHeight: '140px', typography: { titleFontSize: '14px' } },
    'rest'
  );
  assert(
    !l2PartialMissing.passed &&
      l2PartialMissing.checks.some((c) => c.id === 'item-desc-font-size' && !c.passed) &&
      l2PartialMissing.checks.some((c) => c.id === 'item-icon-size' && !c.passed),
    'L2 槽位排版门禁在本地缺失描述或主图标时精准报 P0 拦截'
  );

  // rest 态顶栏 navTrigger 与 headerActions 字号校验（通过 & 拦截）
  const restTypoSpec = {
    schemaVersion: '1.0.0',
    id: 'app-shell',
    kind: 'block',
    viewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
    states: { rest: { boundingBox: { x: 0, y: 0, width: 1440, height: 72 } } },
    slots: {
      container: { height: '72px', maxWidth: '1440px' },
      navTrigger: { restStyles: { fontSize: '14px' } },
      headerActions: [{ kind: 'link', label: 'Login', styles: { fontSize: '14px' } }],
    },
  };
  const l2RestTypoPass = evaluateL2ComputedStyles(
    restTypoSpec,
    { rootPresent: true, headerHeight: '72px', containerWidth: '1440px', navTriggerFontSize: '14px', headerActionFontSize: '14px' },
    'rest'
  );
  const l2RestTypoFail = evaluateL2ComputedStyles(
    restTypoSpec,
    { rootPresent: true, headerHeight: '72px', containerWidth: '1440px', navTriggerFontSize: '16px', headerActionFontSize: '16px' },
    'rest'
  );
  assert(
    l2RestTypoPass.passed &&
      l2RestTypoPass.checks.some((c) => c.id === 'nav-trigger-font-size' && c.passed) &&
      l2RestTypoPass.checks.some((c) => c.id === 'header-action-font-size' && c.passed) &&
      !l2RestTypoFail.passed &&
      l2RestTypoFail.p0Count === 2,
    'L2 rest 态顶栏 navTrigger 与 headerActions 字号校验支持通过与偏差拦截'
  );

  // resolveTypographyClass 边界输入：0px/负数/normal/rem/小数像素
  assert(
    resolveTypographyClass('0px', cfTokenSizes, { fallback: 'text-sm' }) === 'text-sm' &&
      resolveTypographyClass('-4px', cfTokenSizes, { fallback: 'text-sm' }) === 'text-sm' &&
      resolveTypographyClass('normal', cfTokenSizes, { fallback: 'text-sm' }) === 'text-sm' &&
      resolveTypographyClass('0.875rem', cfTokenSizes) === 'text-caption' &&
      resolveTypographyClass('12.5px', cfTokenSizes) === 'text-[12.5px]',
    'resolveTypographyClass 正确处理 0px/负数/normal/rem/小数像素边界输入'
  );

  // 8. 三期：6 维全量节点 1:1 审计 + 前景掩码与 3×3 分区热力 + 三联图合成 + panelFooter & 列头色彩层次生成
  console.log('\n[8/8] 校验三期能力（全量节点 1:1 审计 / 前景分区热力 / 三联图 / panelFooter & 色彩层次）...');
  assert(
    snapSchema.$defs.auditNodes &&
      snapSchema.$defs.siblingGroups &&
      snapSchema.$defs.panelFooter &&
      snapSchema.$defs.typography.properties.titleColorHex &&
      snapSchema.$defs.typography.properties.descColorHex &&
      snapSchema.$defs.typography.properties.headingColorHex,
    'snapshot.schema.json 已扩展 auditNodes / siblingGroups / panelFooter 与 typography 色彩字段'
  );

  assert(
    classifyColorRole('#ff5e1f', { primaryHex: '#ff5e1f', foregroundHex: '#262626' }) === 'primary' &&
      classifyColorRole('#262626', { primaryHex: '#ff5e1f', foregroundHex: '#262626' }) === 'foreground' &&
      classifyColorRole('#666666', { primaryHex: '#ff5e1f', foregroundHex: '#262626' }) === 'muted',
    'classifyColorRole 精准区分品牌橙 CTA (primary) / 深黑标题 (foreground) / 中浅灰 (muted)'
  );

  // 8.1 全量节点 1:1 审计（通过 vs 拦截漏项/竖排/列头变黑/橙色CTA变黑/字号偏差/缺失分割线）
  const expAuditNodes = [
    { kind: 'text', text: 'Compute', role: 'group-heading', relBox: { x: 24, y: 20, w: 60, h: 18 }, styles: { colorHex: '#666666', fontSize: '13px', lineCount: 1, borderTop: 'none' } },
    { kind: 'text', text: 'Workers', role: 'item-title', relBox: { x: 24, y: 50, w: 70, h: 20 }, styles: { colorHex: '#262626', fontSize: '14px', lineCount: 1, borderTop: 'none' } },
    { kind: 'text', text: 'Global serverless functions', role: 'item-desc', relBox: { x: 24, y: 72, w: 160, h: 18 }, styles: { colorHex: '#666666', fontSize: '13px', lineCount: 1, borderTop: 'none' } },
    { kind: 'text', text: 'See all products', role: 'footer-cta', relBox: { x: 24, y: 360, w: 120, h: 18 }, styles: { colorHex: '#ff5e1f', fontSize: '13px', lineCount: 1, borderTop: 'none' } },
    { kind: 'text', text: 'Enterprise', role: 'footer-link', relBox: { x: 600, y: 360, w: 70, h: 18 }, styles: { colorHex: '#666666', fontSize: '13px', lineCount: 1, borderTop: 'none' } },
    { kind: 'text', text: '1.1.1.1', role: 'footer-link', relBox: { x: 740, y: 360, w: 40, h: 18 }, styles: { colorHex: '#666666', fontSize: '13px', lineCount: 1, borderTop: 'none' } },
  ];
  const expSiblingGroups = [
    {
      y: 360,
      spanWidth: 756,
      spanRatio: 0.82,
      hasTopDivider: true,
      items: [
        { text: 'See all products', x: 24, y: 360, w: 120, h: 18, colorHex: '#ff5e1f' },
        { text: 'Enterprise', x: 600, y: 360, w: 70, h: 18, colorHex: '#666666' },
        { text: '1.1.1.1', x: 740, y: 360, w: 40, h: 18, colorHex: '#666666' },
      ],
    },
  ];
  const auditPass = evaluateFullNodeAudit(expAuditNodes, expAuditNodes, expSiblingGroups, expSiblingGroups);
  assert(
    auditPass.available && auditPass.passed && auditPass.p0Count === 0 && auditPass.matchedCount === 6,
    'evaluateFullNodeAudit 在全量节点色彩/字号/水平底栏/顶部分割线一致时 0 P0 通过'
  );

  // 构造缺陷样本：漏掉 1.1.1.1 + 列头 Compute 变黑 + 橙色 CTA 变黑 + 字号漂移 + 水平底栏变竖排 + 缺失顶部分割线
  const brokenAuditNodes = [
    { kind: 'text', text: 'Compute', role: 'group-heading', relBox: { x: 24, y: 20, w: 60, h: 18 }, styles: { colorHex: '#111111', fontSize: '13px', lineCount: 1, borderTop: 'none' } },
    { kind: 'text', text: 'Workers', role: 'item-title', relBox: { x: 24, y: 50, w: 70, h: 20 }, styles: { colorHex: '#262626', fontSize: '17px', lineCount: 1, borderTop: 'none' } },
    { kind: 'text', text: 'Global serverless functions', role: 'item-desc', relBox: { x: 24, y: 72, w: 160, h: 18 }, styles: { colorHex: '#666666', fontSize: '13px', lineCount: 1, borderTop: 'none' } },
    { kind: 'text', text: 'See all products', role: 'footer-cta', relBox: { x: 24, y: 360, w: 120, h: 18 }, styles: { colorHex: '#262626', fontSize: '13px', lineCount: 1, borderTop: 'none' } },
    { kind: 'text', text: 'Enterprise', role: 'footer-link', relBox: { x: 24, y: 400, w: 70, h: 18 }, styles: { colorHex: '#666666', fontSize: '13px', lineCount: 1, borderTop: 'none' } },
  ];
  const brokenSiblingGroups = [{ y: 360, spanWidth: 120, spanRatio: 0.15, hasTopDivider: false, items: [] }];
  const auditFail = evaluateFullNodeAudit(expAuditNodes, brokenAuditNodes, expSiblingGroups, brokenSiblingGroups);
  assert(
    !auditFail.passed &&
      auditFail.checks.some((c) => c.id === 'audit-missing-nodes' && !c.passed) &&
      auditFail.checks.some((c) => c.id === 'audit-text-color-mismatch' && !c.passed) &&
      auditFail.checks.some((c) => c.id === 'audit-font-size-mismatch' && !c.passed) &&
      auditFail.checks.some((c) => c.id === 'audit-sibling-layout-mismatch' && !c.passed) &&
      auditFail.checks.some((c) => c.id === 'audit-divider-missing' && !c.passed),
    `evaluateFullNodeAudit 精准拦截漏项/列头变黑/橙色CTA变黑/字号偏差/底栏变竖排/缺失分割线 (P0=${auditFail.p0Count})`
  );

  // 8.1b 多余项 P0 与四向边框缺失 P0 拦截
  const extraAndBorderExp = [
    {
      kind: 'text',
      text: 'Contact sales',
      role: 'action',
      relBox: { x: 800, y: 16, w: 96, h: 32 },
      styles: {
        colorHex: '#262626',
        fontSize: '14px',
        lineCount: 1,
        borderTop: '1px solid rgb(229, 229, 229)',
        borderRight: '1px solid rgb(229, 229, 229)',
        borderBottom: '1px solid rgb(229, 229, 229)',
        borderLeft: '1px solid rgb(229, 229, 229)',
      },
    },
  ];
  const extraAndBorderAct = [
    {
      kind: 'text',
      text: 'Contact sales',
      role: 'action',
      relBox: { x: 800, y: 16, w: 96, h: 32 },
      styles: {
        colorHex: '#262626',
        fontSize: '14px',
        lineCount: 1,
        borderTop: 'none',
        borderRight: 'none',
        borderBottom: 'none',
        borderLeft: 'none',
      },
    },
    {
      kind: 'text',
      text: 'Unexpected Extra Item',
      role: 'text',
      relBox: { x: 920, y: 16, w: 120, h: 20 },
      styles: { colorHex: '#262626', fontSize: '14px', lineCount: 1 },
    },
  ];
  const extraBorderAudit = evaluateFullNodeAudit(extraAndBorderExp, extraAndBorderAct, [], []);
  assert(
    !extraBorderAudit.passed &&
      extraBorderAudit.checks.some((c) => c.id === 'audit-extra-nodes' && c.severity === 'P0' && !c.passed) &&
      extraBorderAudit.checks.some((c) => c.id === 'audit-border-missing' && c.severity === 'P0' && !c.passed),
    `evaluateFullNodeAudit 精准将多余节点与四向边框缺失拦截为 P0 (P0=${extraBorderAudit.p0Count})`
  );

  // 8.2 前景掩码 Pixel Diff + 3×3 分区热力网格 + 三联图合成
  const tmpVisDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-phase3-vis-'));
  try {
    const expP = path.join(tmpVisDir, 'expected.png');
    const actP = path.join(tmpVisDir, 'actual.png');
    const diffP = path.join(tmpVisDir, 'diff.png');
    const sbsP = path.join(tmpVisDir, 'side-by-side.png');

    // 120x90 白底图：源站仅在右下角 (bottom-right) 有一块 20x15 深色底栏元素（占整图面积仅 2.78%），本地缺失该块
    writeSolidPng(expP, 120, 90, [255, 255, 255, 255], { x: 90, y: 68, w: 20, h: 15, rgba: [40, 40, 40, 255] });
    writeSolidPng(actP, 120, 90, [255, 255, 255, 255]);

    const visRes = computePixelDiff(expP, actP, diffP, { hasCommercialFallback: false });
    assert(
      visRes.available &&
        visRes.diffRatio < 0.05 &&
        visRes.foregroundDiffRatio >= 0.9 &&
        visRes.hotspotCell === 'bottom-right' &&
        visRes.gridHeatmap['bottom-right'] >= 0.9 &&
        visRes.gridHeatmap['top-left'] === 0,
      `前景掩码与 3×3 热力网格精准暴露局部差异（整图=${visRes.diffPercent}, 前景=${visRes.foregroundDiffPercent}, 热点=${visRes.hotspotCell}）`
    );

    const sbsRes = composeSideBySidePng(expP, actP, diffP, sbsP);
    const sbsDecoded = sbsRes && fs.existsSync(sbsP) ? PNG.sync.read(fs.readFileSync(sbsP)) : null;
    assert(
      Boolean(sbsRes && sbsDecoded && sbsDecoded.width === 120 && sbsDecoded.height === 90 * 3 + 8),
      `composeSideBySidePng 合成合法垂直三联对比图 (${sbsDecoded ? `${sbsDecoded.width}x${sbsDecoded.height}` : 'missing'})`
    );
  } finally {
    fs.rmSync(tmpVisDir, { recursive: true, force: true });
  }

  // 8.3 panelFooter 与列头色彩层次生成 + verify-page --strict
  const footerSnap = {
    ...mockSnapshot,
    slots: {
      ...mockSnapshot.slots,
      submenuPanels: {
        Products: {
          mode: 'floating-card',
          panelStyles: { width: '1120px', maxWidth: '1120px', borderRadius: '12px', hasInnerFrame: true },
          surfaceLayers: [{ depth: 0, source: 'element' }, { depth: 1, source: 'element' }],
          itemTypography: {
            titleFontSize: '14px',
            titleColorHex: '#262626',
            descFontSize: '13px',
            descColorHex: '#666666',
            headingFontSize: '13px',
            headingFontWeight: '400',
            headingColorHex: '#666666',
          },
          panelFooter: {
            hasTopDivider: true,
            leftItems: [{ label: 'See all products', href: '/products', iconRef: asset1.id, colorRole: 'primary', colorHex: '#ff5e1f' }],
            rightItems: [
              { label: 'Enterprise', href: '/enterprise/', colorRole: 'muted', colorHex: '#666666' },
              { label: '1.1.1.1', href: '/dns/', colorRole: 'muted', colorHex: '#666666' },
            ],
          },
          columns: [
            {
              heading: 'Compute',
              headingHref: '/compute/',
              hasDividerRight: true,
              items: [{ label: 'Workers', description: 'Global serverless functions', href: '/workers/' }],
            },
            {
              heading: 'Storage',
              headingHref: '/storage/',
              hasDividerRight: false,
              items: [{ label: 'R2', description: 'Egress-free storage', href: '/r2/' }],
            },
          ],
        },
      },
    },
  };
  const footerAppShellTsx = generateAppShellTsx(
    mockManifest,
    [{ id: '/products', label: 'Products' }],
    [{ collapsible: false, items: [{ id: '/products', label: 'Products' }] }],
    { snapshots: [footerSnap] }
  );
  const footerStrictCheck = verifyPageContent(footerAppShellTsx, 'app-shell-footer.tsx', allowedTokens, true);
  assert(
    footerAppShellTsx.includes('data-slot="submenu-footer"') &&
      footerAppShellTsx.includes('border-t border-border/80') &&
      footerAppShellTsx.includes('text-primary hover:text-primary-hover') &&
      footerAppShellTsx.includes('col.headingHref') &&
      footerAppShellTsx.includes('px-2.5 pb-1 pt-0.5 text-muted-foreground') &&
      !footerAppShellTsx.includes('px-2.5 pb-1 pt-0.5 font-mono text-micro uppercase') &&
      footerStrictCheck.p0Count === 0 &&
      footerStrictCheck.p1Count === 0,
    `generateAppShellTsx 正确生成 panelFooter 与浅灰可点击列头，且通过 verify-page --strict (P0=${footerStrictCheck.p0Count}, P1=${footerStrictCheck.p1Count})`
  );

  // 9. 四期：Color 4 Alpha / 祖先隐藏过滤 / clip-path 重叠去重 / 表格重复 "—" 消歧 / 批量复用与单页自检参数
  console.log('\n[9/9] 校验四期能力（Bug 回流 / --all-states & --batch / --verify-states）...');

  // 9.1 在受控模拟 DOM 环境中真实执行 extractFullAuditNodesInDom，验证 Color 4 Alpha、祖先隐藏过滤与 clip-path 重叠文字去重及 pointer-events 还原
  {
    const makeStyleObj = (init = {}) => {
      const map = new Map(Object.entries(init));
      return {
        getPropertyValue: (k) => (map.has(k) ? map.get(k)[0] : ''),
        getPropertyPriority: (k) => (map.has(k) ? map.get(k)[1] : ''),
        setProperty: (k, v, p = '') => map.set(k, [String(v), String(p)]),
        removeProperty: (k) => map.delete(k),
      };
    };
    const makeEl = (tag, { rect, cs, parent = null, styleInit = {} } = {}) => {
      const el = {
        nodeType: 1,
        tagName: tag.toUpperCase(),
        parentElement: parent,
        children: [],
        style: makeStyleObj(styleInit),
        _cs: {
          display: 'block',
          visibility: 'visible',
          opacity: '1',
          color: 'rgb(38, 38, 38)',
          backgroundColor: 'rgba(0, 0, 0, 0)',
          fontSize: '14px',
          fontWeight: '400',
          lineHeight: '20px',
          borderTopWidth: '0px',
          borderTopStyle: 'none',
          borderTopColor: 'rgba(0, 0, 0, 0)',
          borderRightWidth: '0px',
          borderRightStyle: 'none',
          borderRightColor: 'rgba(0, 0, 0, 0)',
          borderBottomWidth: '0px',
          borderBottomStyle: 'none',
          borderBottomColor: 'rgba(0, 0, 0, 0)',
          borderLeftWidth: '0px',
          borderLeftStyle: 'none',
          borderLeftColor: 'rgba(0, 0, 0, 0)',
          borderRadius: '0px',
          boxShadow: 'none',
          overflow: 'visible',
          overflowY: 'visible',
          clip: 'auto',
          clipPath: 'none',
          ...(cs || {}),
        },
        _rect: rect || { left: 0, top: 0, width: 100, height: 20, right: 100, bottom: 20 },
        textContent: '',
        getBoundingClientRect() {
          return this._rect;
        },
        closest() {
          return null;
        },
        contains(other) {
          let cur = other;
          while (cur) {
            if (cur === this) return true;
            cur = cur.parentElement;
          }
          return false;
        },
        querySelectorAll() {
          return [];
        },
      };
      if (parent) parent.children.push(el);
      return el;
    };

    const body = makeEl('body', { rect: { left: 0, top: 0, width: 1440, height: 900, right: 1440, bottom: 900 }, cs: { backgroundColor: 'rgb(255, 255, 255)' } });
    const container = makeEl('div', { parent: body, rect: { left: 0, top: 0, width: 600, height: 300, right: 600, bottom: 300 }, cs: { backgroundColor: 'rgb(255, 255, 255)' } });

    // (a) CSS Color 4 oklch 半透明节点（模拟 Canvas 返回 rgb(0,0,0) alpha=0.5 合成在白底上应为 #808080）
    const oklchSpan = makeEl('span', {
      parent: container,
      rect: { left: 20, top: 20, width: 90, height: 20, right: 110, bottom: 40 },
      cs: { color: 'oklch(0.2 0 0 / 0.5)' },
    });
    oklchSpan.textContent = 'Color4 Label';

    // (b) 隐藏祖先下的子元素（祖先 opacity: 0，子元素自身 opacity: 1，应被过滤）
    const hiddenAnc = makeEl('div', {
      parent: container,
      rect: { left: 20, top: 60, width: 120, height: 24, right: 140, bottom: 84 },
      cs: { opacity: '0' },
    });
    const leakedChild = makeEl('span', {
      parent: hiddenAnc,
      rect: { left: 20, top: 60, width: 120, height: 24, right: 140, bottom: 84 },
      cs: { opacity: '1', color: 'rgb(17, 17, 17)' },
    });
    leakedChild.textContent = 'Hidden Ghost';

    // (c) 受 clip-path 裁剪的重叠选中态双层文字（同文本同坐标，底层为灰、顶层为白，且被 clip-path 裁切掉的层会被 elementFromPoint 剔除）
    const baseTab = makeEl('span', {
      parent: container,
      rect: { left: 200, top: 20, width: 80, height: 20, right: 280, bottom: 40 },
      cs: { color: 'rgb(102, 102, 102)' },
      styleInit: { 'pointer-events': ['none', ''] },
    });
    baseTab.textContent = 'Monthly';

    const clipWrap = makeEl('div', {
      parent: container,
      rect: { left: 200, top: 20, width: 80, height: 20, right: 280, bottom: 40 },
      cs: { clipPath: 'inset(0px 0px 0px 0px)' },
    });
    const overlaySelectedTab = makeEl('span', {
      parent: clipWrap,
      rect: { left: 201, top: 20, width: 80, height: 20, right: 281, bottom: 40 },
      cs: { color: 'rgb(255, 255, 255)' },
    });
    overlaySelectedTab.textContent = 'Monthly';

    const clippedOutWrap = makeEl('div', {
      parent: container,
      rect: { left: 320, top: 20, width: 80, height: 20, right: 400, bottom: 40 },
      cs: { clipPath: 'inset(0px 100% 0px 0px)' },
    });
    const clippedOutTab = makeEl('span', {
      parent: clippedOutWrap,
      rect: { left: 320, top: 20, width: 80, height: 20, right: 400, bottom: 40 },
      cs: { color: 'rgb(255, 255, 255)' },
    });
    clippedOutTab.textContent = 'Yearly';
    const visibleYearlyBase = makeEl('span', {
      parent: container,
      rect: { left: 320, top: 20, width: 80, height: 20, right: 400, bottom: 40 },
      cs: { color: 'rgb(80, 80, 80)' },
    });
    visibleYearlyBase.textContent = 'Yearly';

    const textNodes = [
      { nodeValue: 'Color4 Label', parentElement: oklchSpan },
      { nodeValue: 'Hidden Ghost', parentElement: leakedChild },
      { nodeValue: 'Monthly', parentElement: baseTab },
      { nodeValue: 'Monthly', parentElement: overlaySelectedTab },
      { nodeValue: 'Yearly', parentElement: clippedOutTab },
      { nodeValue: 'Yearly', parentElement: visibleYearlyBase },
    ];

    const savedGlobals = {
      document: global.document,
      window: global.window,
      getComputedStyle: global.getComputedStyle,
      NodeFilter: global.NodeFilter,
    };
    try {
      global.NodeFilter = { SHOW_TEXT: 4 };
      global.window = { innerWidth: 1440, innerHeight: 900 };
      global.getComputedStyle = (el) => (el && el._cs) || {};
      global.document = {
        body,
        documentElement: body,
        createTreeWalker: () => {
          let idx = 0;
          return {
            nextNode: () => (idx < textNodes.length ? textNodes[idx++] : null),
          };
        },
        createRange: () => {
          let targetNode = null;
          return {
            selectNodeContents: (n) => {
              targetNode = n;
            },
            getClientRects: () => [targetNode && targetNode._rect ? targetNode._rect : { left: 0, top: 0, width: 80, height: 20 }],
            getBoundingClientRect: () => (targetNode && targetNode._rect ? targetNode._rect : { left: 0, top: 0, width: 80, height: 20 }),
          };
        },
        createElement: (tag) => {
          if (tag === 'canvas') {
            let fill = '';
            return {
              width: 1,
              height: 1,
              getContext: () => ({
                clearRect: () => {},
                set fillStyle(v) {
                  fill = v;
                },
                get fillStyle() {
                  return fill;
                },
                fillRect: () => {},
                getImageData: () => {
                  if (fill.startsWith('oklch(')) {
                    // 模拟 oklch(0.2 0 0 / 0.5) 解析后带 50% Alpha
                    return { data: new Uint8ClampedArray([0, 0, 0, 128]) };
                  }
                  return { data: new Uint8ClampedArray([0, 0, 0, 0]) };
                },
              }),
            };
          }
          return makeEl(tag);
        },
        elementFromPoint: (x, y) => {
          if (x >= 200 && x <= 281 && y >= 20 && y <= 40) return overlaySelectedTab;
          if (x >= 320 && x <= 400 && y >= 20 && y <= 40) return visibleYearlyBase;
          return container;
        },
      };

      const res = extractFullAuditNodesInDom(container, { maxNodes: 50 });
      const color4Node = res.auditNodes.find((n) => n.text === 'Color4 Label');
      const hiddenNode = res.auditNodes.find((n) => n.text === 'Hidden Ghost');
      const monthlyNodes = res.auditNodes.filter((n) => n.text === 'Monthly');
      const yearlyNodes = res.auditNodes.filter((n) => n.text === 'Yearly');

      assert(
        Boolean(color4Node) && color4Node.styles.colorHex === '#7f7f7f',
        `extractFullAuditNodesInDom 通过 1×1 Canvas 解析 CSS Color 4 并保留真实 Alpha 合成 (got=${color4Node && color4Node.styles.colorHex})`
      );
      assert(
        !hiddenNode,
        'extractFullAuditNodesInDom 递归过滤祖先 opacity < 0.05 / display:none / visibility:hidden 隐藏子元素'
      );
      assert(
        monthlyNodes.length === 1 &&
          monthlyNodes[0].styles.colorHex === '#ffffff' &&
          yearlyNodes.length === 1 &&
          yearlyNodes[0].styles.colorHex === '#505050' &&
          baseTab.style.getPropertyValue('pointer-events') === 'none',
        'extractFullAuditNodesInDom 精准去重 clip-path 重叠文字层（保留真实最后绘制层）并在结束后恢复 pointer-events'
      );
    } finally {
      global.document = savedGlobals.document;
      global.window = savedGlobals.window;
      global.getComputedStyle = savedGlobals.getComputedStyle;
      global.NodeFilter = savedGlobals.NodeFilter;
    }
  }

  // 9.2 表格重复 "—" 坐标最近邻消歧（兼容 item.relBox || item 平铺坐标）
  {
    const tableExpNodes = [
      { kind: 'text', text: 'Feature A', role: 'text', relBox: { x: 20, y: 100, w: 80, h: 18 }, styles: { colorHex: '#262626', fontSize: '14px', lineCount: 1 } },
      { kind: 'text', text: '—', role: 'text', relBox: { x: 260, y: 100, w: 14, h: 18 }, styles: { colorHex: '#666666', fontSize: '14px', lineCount: 1 } },
      { kind: 'text', text: '✓', role: 'text', relBox: { x: 460, y: 100, w: 14, h: 18 }, styles: { colorHex: '#262626', fontSize: '14px', lineCount: 1 } },
      { kind: 'text', text: 'Feature B', role: 'text', relBox: { x: 20, y: 180, w: 80, h: 18 }, styles: { colorHex: '#262626', fontSize: '14px', lineCount: 1 } },
      { kind: 'text', text: '—', role: 'text', relBox: { x: 260, y: 180, w: 14, h: 18 }, styles: { colorHex: '#666666', fontSize: '14px', lineCount: 1 } },
      { kind: 'text', text: '—', role: 'text', relBox: { x: 460, y: 180, w: 14, h: 18 }, styles: { colorHex: '#666666', fontSize: '14px', lineCount: 1 } },
    ];
    // 使用平铺坐标 { text, x, y }（不带 relBox）模拟真实 browser-probe.js 输出的 siblingGroups
    const tableGroups = [
      {
        y: 100,
        spanWidth: 454,
        spanRatio: 0.75,
        hasTopDivider: false,
        items: [
          { text: 'Feature A', x: 20, y: 100, w: 80, h: 18 },
          { text: '—', x: 260, y: 100, w: 14, h: 18 },
          { text: '✓', x: 460, y: 100, w: 14, h: 18 },
        ],
      },
      {
        y: 180,
        spanWidth: 454,
        spanRatio: 0.75,
        hasTopDivider: false,
        items: [
          { text: 'Feature B', x: 20, y: 180, w: 80, h: 18 },
          { text: '—', x: 260, y: 180, w: 14, h: 18 },
          { text: '—', x: 460, y: 180, w: 14, h: 18 },
        ],
      },
    ];
    const tableAudit = evaluateFullNodeAudit(tableExpNodes, tableExpNodes, tableGroups, tableGroups);
    assert(
      tableAudit.passed && tableAudit.p0Count === 0,
      `evaluateFullNodeAudit 精准按坐标最近邻消歧表格多行重复 "—"（兼容平铺 x/y 与 relBox，P0=${tableAudit.p0Count}）`
    );
  }

  // 9.3 verify-render.js --all-states / --batch 参数解析与多态汇总结构
  {
    const parsedAll = parseVerifyRenderArgs([
      'node',
      'verify-render.js',
      'blocks/app-shell.tsx',
      '--product',
      'cf-verify',
      '--snapshot',
      'app-shell',
      '--all-states',
      '--verify-motion',
      '--out',
      '/tmp/out',
    ]);
    const parsedBatch = parseVerifyRenderArgs([
      'node',
      'verify-render.js',
      '--batch',
      'manifest.json',
      '--product',
      'cf-verify',
      '--json',
    ]);
    const mockSummary = buildAllStatesSummary({
      product: 'cf-verify',
      snapshot: 'app-shell',
      file: 'blocks/app-shell.tsx',
      baseOutDir: '/tmp/out',
      elapsedMs: 4200,
      reports: [
        {
          state: 'rest',
          verdict: 'PASS',
          passed: true,
          layers: {
            l1: { p0Count: 0 },
            l2: { p0Count: 0 },
            audit: { p0Count: 0 },
            l3: { available: true, diffPercent: '1.20%', foregroundDiffPercent: '3.40%' },
            l4: { available: false },
          },
          artifacts: { outDir: '/tmp/out/rest', sideBySidePng: '/tmp/out/rest/side-by-side.png' },
        },
        {
          state: 'open:Products',
          verdict: 'WARN',
          passed: false,
          layers: {
            l1: { p0Count: 0 },
            l2: { p0Count: 0 },
            audit: { p0Count: 0 },
            l3: { available: true, diffPercent: '12.50%', foregroundDiffPercent: '18.20%' },
            l4: { available: true, passed: true },
          },
          artifacts: { outDir: '/tmp/out/open-products', sideBySidePng: '/tmp/out/open-products/side-by-side.png' },
        },
      ],
    });
    assert(
      parsedAll.allStates === true &&
        parsedAll.verifyMotion === true &&
        parsedAll.snapshot === 'app-shell' &&
        parsedBatch.batchFile === 'manifest.json' &&
        parsedBatch.json === true &&
        mockSummary.mode === 'all-states' &&
        mockSummary.totalStates === 2 &&
        mockSummary.passedCount === 1 &&
        mockSummary.warnCount === 1 &&
        mockSummary.blockedCount === 0 &&
        mockSummary.verdict === 'WARN' &&
        mockSummary.states[1].l4Verdict === 'PASS',
      'verify-render.js 正确解析 --all-states / --batch 参数并输出结构化多态 summary'
    );
  }

  // 9.4 preview-page.js --verify-states 参数解析与 --bare / --qa-out 自动联动
  {
    const parsedVerify = parsePreviewPageArgs([
      'node',
      'preview-page.js',
      'output/cf-verify/edge-ai-status/page.tsx',
      '--product',
      'cf-verify',
      '--build',
      '--verify-states',
      '--qa-out',
      '/tmp/qa-out',
    ]);
    const parsedPlain = parsePreviewPageArgs([
      'node',
      'preview-page.js',
      'output/cf-verify/edge-ai-status/page.tsx',
      '--product',
      'cf-verify',
      '--build',
    ]);
    assert(
      parsedVerify.verifyStates === true &&
        parsedVerify.bare === false &&
        parsedVerify.build === true &&
        parsedVerify.qaOutDir === '/tmp/qa-out' &&
        parsedPlain.verifyStates === false &&
        parsedPlain.bare === false,
      'preview-page.js --build --verify-states 保持 opts.bare=false（不杀死交付 HTML 动效），并支持 --qa-out 输出目录'
    );

    // 校验防贴边 P0 审计与 submenu-footer 自包含 py-3 留白
    const flushExp = [{ kind: 'text', text: 'See Upcoming Events', role: 'footer-cta', relBox: { x: 20, y: 300, w: 120, h: 18 }, insets: { top: 12, right: 12, bottom: 12, left: 20 }, styles: { colorHex: '#d63c01', fontSize: '14px', lineCount: 1 } }];
    const flushAct = [{ kind: 'text', text: 'See Upcoming Events', role: 'footer-cta', relBox: { x: 20, y: 312, w: 120, h: 18 }, insets: { top: 12, right: 12, bottom: 0, left: 20 }, styles: { colorHex: '#d63c01', fontSize: '14px', lineCount: 1 } }];
    const flushAudit = evaluateFullNodeAudit(flushExp, flushAct, [], []);
    assert(
      !flushAudit.passed && flushAudit.checks.some((c) => c.id === 'audit-edge-flush' && c.severity === 'P0' && !c.passed),
      'evaluateFullNodeAudit 精准将底栏文本紧贴容器底边 (bottomInset: 12px -> 0px) 拦截为 P0 (audit-edge-flush)'
    );
    const scaffoldSrc = fs.readFileSync(path.join(REPO_ROOT, 'scripts', 'scaffold-product-layers.js'), 'utf8');
    assert(
      scaffoldSrc.includes('data-slot="submenu-footer"') && scaffoldSrc.includes('px-3 py-3'),
      'scaffold-product-layers.js 生成的 submenu-footer 自包含 px-3 py-3 上下左右留白，不再贴边'
    );
  }

  // 9.5 干净采集顺序契约：browser-probe.js 导出 captureStaticSectionSnapshots 且静态采集位于交互探针之前
  {
    const probeSrc = fs.readFileSync(path.join(REPO_ROOT, 'scripts', 'browser-probe.js'), 'utf8');
    const preStaticIdx = probeSrc.indexOf('captureStaticSectionSnapshots(page, context');
    const interactIdx = probeSrc.indexOf('1.5 主动交互态与动效实测');
    assert(
      typeof captureStaticSectionSnapshots === 'function' && preStaticIdx > 0 && interactIdx > preStaticIdx,
      'browser-probe.js 将静态区块快照采集前置到交互探针之前执行，防止脏状态污染'
    );
  }

  // 9.6 verifyRenderAllStates 拒绝未知状态键（防止 --batch 清单拼错状态被静默跳过）
  {
    const { verifyRenderAllStates } = require('./verify-render');
    const tmpPackDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-p4-unknown-state-'));
    try {
      const snapDir = path.join(tmpPackDir, 'demo', 'source', 'snapshots', 'app-shell');
      fs.mkdirSync(snapDir, { recursive: true });
      fs.writeFileSync(
        path.join(snapDir, 'spec.json'),
        JSON.stringify({ id: 'app-shell', states: { rest: { boundingBox: { width: 100, height: 40 } } } }),
        'utf8'
      );
      let rejectedMsg = '';
      try {
        await verifyRenderAllStates({
          file: path.join(tmpPackDir, 'dummy.tsx'),
          product: 'demo',
          snapshot: 'app-shell',
          states: ['rest', 'open:NonExistent'],
          productsDir: tmpPackDir,
        });
      } catch (err) {
        rejectedMsg = err && err.message ? err.message : String(err);
      }
      assert(
        rejectedMsg.includes('open:NonExistent') && rejectedMsg.includes('不包含指定状态'),
        `verifyRenderAllStates 显式拒绝未知状态键，避免静默跳过 (${rejectedMsg || '未抛错'})`
      );
    } finally {
      fs.rmSync(tmpPackDir, { recursive: true, force: true });
    }
  }

  // 10. 五期新增：分层 Focus 契约 / 自绘 ProductSelect / Story 全状态矩阵 / 静动态防呆门禁
  console.log('\n[10/10] 校验五期能力（分层 Focus 契约 / 自绘 ProductSelect / Story 全状态矩阵 / 静动态防呆门禁）...');
  {
    const focusRingPath = path.join(REPO_ROOT, 'core', 'components-kit', 'focus-ring.ts');
    const primitivesPath = path.join(REPO_ROOT, 'core', 'components-kit', 'primitives.tsx');
    const formsPath = path.join(REPO_ROOT, 'core', 'components-kit', 'forms.tsx');
    const actionsPath = path.join(REPO_ROOT, 'core', 'components-kit', 'actions.tsx');
    const feedbackPath = path.join(REPO_ROOT, 'core', 'components-kit', 'feedback.tsx');
    const a11yPath = path.join(REPO_ROOT, 'core', 'craft', 'accessibility-basics.md');

    const focusRingSrc = fs.readFileSync(focusRingPath, 'utf8');
    const primitivesSrc = fs.readFileSync(primitivesPath, 'utf8');
    const formsSrc = fs.readFileSync(formsPath, 'utf8');
    const actionsSrc = fs.readFileSync(actionsPath, 'utf8');
    const feedbackSrc = fs.readFileSync(feedbackPath, 'utf8');
    const a11ySrc = fs.readFileSync(a11yPath, 'utf8');

    assert(
      focusRingSrc.includes('export const CONTROL_FOCUS_RING') &&
        focusRingSrc.includes('export const CONTROL_OPEN_RING') &&
        focusRingSrc.includes('export const ACTION_FOCUS_RING') &&
        focusRingSrc.includes('export const OVERLAY_SURFACE_CLASS') &&
        focusRingSrc.includes('focus:ring-offset-0') &&
        focusRingSrc.includes('data-[force-focus=true]') &&
        primitivesSrc.includes('export * from "./focus-ring"'),
      'focus-ring.ts 导出 4 项规范常量（含 ring-offset-0 与 data-[force-focus=true]）并由 primitives.tsx 统一 re-export'
    );

    assert(
      formsSrc.includes('@radix-ui/react-select') &&
        !/<select\b/.test(formsSrc) &&
        formsSrc.includes('sideOffset={4}') &&
        formsSrc.includes('OVERLAY_SURFACE_CLASS') &&
        formsSrc.includes('CONTROL_OPEN_RING') &&
        formsSrc.includes('data-[highlighted]:bg-surface-hover') &&
        actionsSrc.includes('ACTION_FOCUS_RING') &&
        feedbackSrc.includes('OVERLAY_SURFACE_CLASS'),
      'forms.tsx 升级 ProductSelect 为 @radix-ui/react-select 自绘浮层（零裸 <select>），actions/feedback 统一接入焦点环与浮层常量'
    );

    const vForms = verifyPageContent(formsSrc, { filePath: 'components/forms.tsx', productId: 'moark', allowedTokens });
    assert(
      vForms.p0Count === 0 &&
        !vForms.findings.some((f) => f.rule === 'native-select-element' || f.rule === 'form-control-focus-offset'),
      `core/components-kit/forms.tsx 零 P0 且零原生 select / 焦点外扩告警 (P0=${vForms.p0Count}, P1=${vForms.p1Count})`
    );

    // Story 全状态矩阵校验
    const { generateAllComponentStories } = require('./scaffold-components-stories');
    const stories = generateAllComponentStories({ components: [] }, { id: 'demo', defaultLocale: 'zh-CN' });
    const textInputStory = stories['stories/components/TextInput.stories.tsx'] || '';
    const textAreaStory = stories['stories/components/TextArea.stories.tsx'] || '';
    const fieldStory = stories['stories/components/Field.stories.tsx'] || '';
    const selectStory = stories['stories/components/Select.stories.tsx'] || '';
    const comboboxStory = stories['stories/components/Combobox.stories.tsx'] || '';
    const buttonStory = stories['stories/components/Button.stories.tsx'] || '';
    assert(
      textInputStory.includes('data-force-focus="true"') &&
        textAreaStory.includes('data-force-focus="true"') &&
        fieldStory.includes('data-force-focus="true"') &&
        buttonStory.includes('data-force-focus="true"') &&
        selectStory.includes('export const OpenMenu') &&
        selectStory.includes('defaultOpen') &&
        comboboxStory.includes('export const OpenMenu') &&
        comboboxStory.includes('defaultOpen'),
      'scaffold-components-stories.js 生成的 TextInput/TextArea/Field/Button/Select/Combobox Story 包含 Focus 与 OpenMenu 全状态矩阵'
    );

    // verify-page.js 新增 2 条 P1 静态门禁精准校验（拦截脏代码 + 不误报合规代码与动作按钮）
    const badFormPage = `
      export default function BadForm() {
        return (
          <div>
            <select value="a" onChange={() => {}}><option value="a">A</option></select>
            <input className="focus:ring-2 focus:ring-offset-2" />
            <ProductTextInput className="focus:outline-offset-2" />
          </div>
        );
      }
    `;
    const vBadForm = verifyPageContent(badFormPage, { filePath: 'BadForm.tsx', productId: 'moark', allowedTokens });
    assert(
      vBadForm.findings.some((f) => f.severity === 'P1' && f.rule === 'native-select-element') &&
        vBadForm.findings.some((f) => f.severity === 'P1' && f.rule === 'form-control-focus-offset'),
      'verify-page.js 精准拦截裸 <select> (native-select-element) 与表单焦点外扩 (form-control-focus-offset)'
    );

    const goodFormPage = `
      export default function GoodForm() {
        return (
          <div>
            <ProductSelect value="a" onChange={() => {}} options={[{ value: "a", label: "A" }]} />
            <ProductTextInput className="focus:ring-2 focus:ring-offset-0" />
            <button type="button" className="h-button px-4 rounded-control transition-colors hover:bg-surface-panel focus-visible:ring-2 focus-visible:ring-offset-2">OK</button>
          </div>
        );
      }
    `;
    const vGoodForm = verifyPageContent(goodFormPage, { filePath: 'GoodForm.tsx', productId: 'moark', allowedTokens });
    assert(
      vGoodForm.p0Count === 0 && vGoodForm.p1Count === 0,
      `verify-page.js 对合规 ProductSelect + ring-offset-0 输入框 + ring-offset-2 动作按钮零误报 (P0=${vGoodForm.p0Count}, P1=${vGoodForm.p1Count})`
    );

    // preview-page.js nativeSelectCount 检查、Escape 弹窗复位与 accessibility-basics.md 规范沉淀校验
    const previewSrc = fs.readFileSync(path.join(REPO_ROOT, 'scripts', 'preview-page.js'), 'utf8');
    assert(
      previewSrc.includes('nativeSelectCount') &&
        previewSrc.includes('nativeSelect:') &&
        previewSrc.includes("keyboard.press('Escape')") &&
        a11ySrc.includes('CONTROL_FOCUS_RING') &&
        a11ySrc.includes('ACTION_FOCUS_RING') &&
        a11ySrc.includes('OVERLAY_SURFACE_CLASS'),
      'preview-page.js 已接入 nativeSelectCount 渲染巡检与 Escape 弹窗复位，且 accessibility-basics.md 已沉淀分层 Focus 与自绘浮层规范'
    );

    // 默认语言一致性检查：英文档案混入中文报 P1 locale-mismatch，显式 --locale zh-CN 可豁免，纯英文通过
    const cnInEnPage = `
      export default function MixedLocalePage() {
        return <main><h1>服务运行状态监控</h1><p>查看边缘服务的可用性与响应表现</p></main>;
      }
    `;
    const vLocaleWarn = verifyPageContent(cnInEnPage, {
      filePath: 'MixedLocalePage.tsx',
      productId: 'moark',
      allowedTokens,
      locale: 'en',
    });
    assert(
      vLocaleWarn.findings.some((f) => f.severity === 'P1' && f.rule === 'locale-mismatch'),
      'verify-page.js 在默认语言为 en 时精准拦截混入的中文界面文案 (P1: locale-mismatch)'
    );

    const vLocaleOverride = verifyPageContent(cnInEnPage, {
      filePath: 'MixedLocalePage.tsx',
      productId: 'moark',
      allowedTokens,
      locale: 'zh-CN',
    });
    assert(
      !vLocaleOverride.findings.some((f) => f.rule === 'locale-mismatch'),
      'verify-page.js 在显式指定 locale="zh-CN" 时正确豁免中文界面文案'
    );

    const pureEnPage = `
      // 中文注释不应触发 locale-mismatch
      export default function PureEnPage() {
        return <main><h1>Edge AI Service Status</h1><p>Monitor global availability and p95 latency.</p></main>;
      }
    `;
    const vPureEn = verifyPageContent(pureEnPage, {
      filePath: 'PureEnPage.tsx',
      productId: 'moark',
      allowedTokens,
      locale: 'en',
    });
    assert(
      vPureEn.p0Count === 0 && vPureEn.p1Count === 0,
      'verify-page.js 对纯英文页面（含中文注释）零误报 (P0=0, P1=0)'
    );

    // 18. 壳层/页脚防覆写门禁、字号内联 Token 时序、Footer 实测还原与旁路 CSS 巡检回归测试
    console.log('\n[18] 测试壳层/页脚防覆写门禁、内联 Token 字号时序与 Footer 实测还原...');
    const inlineCloudflareTokens = {
      defaults: {
        layout: {
          '--text-caption': '14px',
          '--text-label': '16px',
          '--text-body': '16px',
          '--text-title': '19px',
        },
      },
    };
    const mockCfAnalysis = {
      footer: {
        groups: [
          { title: 'Getting started', links: [{ label: 'Plans', href: '/plans/' }] },
          { title: 'Resources', links: [{ label: 'Docs', href: '/docs/' }] },
          { title: 'Support', links: [{ label: 'Help', href: '/help/' }] },
          { title: 'Company', links: [{ label: 'About', href: '/about/' }] },
        ],
        flatLinks: [],
        legalLinks: [
          { label: 'Privacy policy', href: '/privacy/' },
          { label: 'Terms of use', href: '/terms/' },
        ],
        copyright: '© 2026 Cloudflare, Inc.',
      },
      snapshots: [
        {
          id: 'app-shell',
          slots: {
            navTrigger: { restStyles: { fontSize: '16px' } },
            submenuPanels: {
              Products: {
                columns: [{ heading: 'Core', items: [{ label: 'Workers', desc: 'Edge compute', href: '/workers' }] }],
                itemTypography: {
                  titleFontSize: '14px',
                  titleLineHeight: '16px',
                  descFontSize: '14px',
                  descLineHeight: '16px',
                  headingFontSize: '14px',
                },
              },
            },
          },
        },
        {
          id: 'footer',
          states: {
            rest: {
              dom: { styles: { backgroundColor: 'rgba(0, 0, 0, 0)' } },
              auditNodes: [
                { kind: 'text', text: 'Getting started', relBox: { x: 295, y: 75 }, styles: { fontSize: '14px', colorHex: '#727272' } },
                { kind: 'text', text: 'Resources', relBox: { x: 520, y: 75 }, styles: { fontSize: '14px', colorHex: '#727272' } },
                { kind: 'text', text: 'Plans', relBox: { x: 295, y: 107 }, styles: { fontSize: '16px', colorHex: '#262626' } },
                { kind: 'text', text: '|', relBox: { x: 893, y: 867 }, styles: { fontSize: '14px', colorHex: '#727272' } },
              ],
            },
          },
        },
      ],
    };
    const cfShellCode = generateAppShellTsx(
      { id: 'cf-demo', name: 'Cloudflare', layout: { archetype: 'top-only', navAlignment: 'center', headerHeight: '72px' } },
      [{ id: 'products', label: 'Products', href: '/products' }],
      [{ items: [{ id: 'products', label: 'Products', href: '/products' }] }],
      mockCfAnalysis,
      null,
      inlineCloudflareTokens
    );
    assert(
      cfShellCode.includes('"itemTitleClass": "text-caption leading-4"') &&
        !cfShellCode.includes('"itemTitleClass": "text-label"'),
      'generateAppShellTsx 在 tokens.json 尚未落盘时通过 inlineTokens 准确将 14px 映射为 text-caption'
    );
    const footerSectionCode = cfShellCode.slice(cfShellCode.indexOf('export function ProductFooter'));
    assert(
      footerSectionCode.includes('bg-background text-foreground') &&
        footerSectionCode.includes('text-caption font-medium text-muted-foreground') &&
        footerSectionCode.includes('text-label text-foreground') &&
        footerSectionCode.includes('<span aria-hidden="true">|</span>') &&
        !footerSectionCode.includes('min-h-screen'),
      'ProductFooter 自动消费 footer 快照实测样式（浅底、浅灰标题、深色链接、| 分隔符、无 min-h-screen）'
    );

    const badOutputPage = `
      import * as Dialog from "@radix-ui/react-dialog";
      import { ProductAppShell, ProductFooter } from "../../../products/demo/blocks/app-shell";
      export default function BadPage() {
        return (
          <ProductAppShell navGroups={[{ items: [{ id: "a", label: "Overview" }] }]} showFooter={false}>
            <main><h1>Status</h1></main>
            <ProductFooter groups={[]} />
          </ProductAppShell>
        );
      }
    `;
    const badCheck = verifyPageContent(badOutputPage, {
      filePath: 'output/demo/status/page.tsx',
      productId: 'demo',
      allowedTokens,
      locale: 'en',
      shellMeta: { archetype: 'top-only', hasAppShell: true, hasProductDialog: true, hasProductSelect: true },
    });
    assert(
      badCheck.findings.some((f) => f.severity === 'P0' && f.rule === 'top-nav-overridden') &&
        badCheck.findings.some((f) => f.severity === 'P0' && f.rule === 'shell-footer-disabled') &&
        badCheck.findings.some((f) => f.severity === 'P1' && f.rule === 'bypass-product-component'),
      'verify-page.js 精准拦截交付页覆写 top-only 顶栏导航、关闭/清空 Footer 与绕过 ProductDialog'
    );

    const goodOutputPage = `
      import { ProductAppShell } from "../../../products/demo/blocks/app-shell";
      export default function GoodPage() {
        return <ProductAppShell><main><h1>Status</h1></main></ProductAppShell>;
      }
    `;
    const goodCheck = verifyPageContent(goodOutputPage, {
      filePath: 'output/demo/status/page.tsx',
      productId: 'demo',
      allowedTokens,
      locale: 'en',
      shellMeta: { archetype: 'top-only', hasAppShell: true, hasProductDialog: true, hasProductSelect: true },
    });
    assert(
      goodCheck.p0Count === 0 && goodCheck.p1Count === 0,
      'verify-page.js 对零覆写复用 <ProductAppShell> 的合规交付页放行 (P0=0, P1=0)'
    );

    const hackedFooterCode = `export function ProductFooter() { return <footer className="min-h-screen bg-background" />; }`;
    const hackedFooterCheck = verifyPageContent(hackedFooterCode, {
      filePath: 'products/demo/blocks/app-shell.tsx',
      productId: 'demo',
      allowedTokens,
      locale: 'en',
    });
    assert(
      hackedFooterCheck.findings.some((f) => f.severity === 'P0' && f.rule === 'footer-viewport-hack'),
      'verify-page.js 精准拦截 <footer> 上的 min-h-screen 单体截图撑高 hack'
    );

    const previewAliasSrc = fs.readFileSync(path.join(REPO_ROOT, 'scripts', 'preview-page.js'), 'utf8');
    assert(
      previewAliasSrc.includes('wbPkg.dependencies') && previewAliasSrc.includes('@radix-ui/react-dialog'),
      'preview-page.js 已动态映射 workbench/package.json 全部依赖并包含 @radix-ui/react-dialog 兜底'
    );

    // L3 前景掩码差异门禁：大白底稀释整图差异 (<8%)，但前景区域错位率 (>20%) 必须拦截为 passed=false
    const { PNG } = require(path.join(REPO_ROOT, 'workbench', 'node_modules', 'pngjs'));
    const makeWhitePngWithBar = (barY) => {
      const png = new PNG({ width: 400, height: 400 });
      for (let i = 0; i < png.data.length; i += 4) {
        png.data[i] = 255; png.data[i + 1] = 255; png.data[i + 2] = 255; png.data[i + 3] = 255;
      }
      for (let y = barY; y < barY + 20; y++) {
        for (let x = 40; x < 160; x++) {
          const idx = (y * 400 + x) * 4;
          png.data[idx] = 20; png.data[idx + 1] = 40; png.data[idx + 2] = 80; png.data[idx + 3] = 255;
        }
      }
      return PNG.sync.write(png);
    };
    const fgTmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-fg-gate-'));
    try {
      const expP = path.join(fgTmpDir, 'exp.png');
      const actP = path.join(fgTmpDir, 'act.png');
      fs.writeFileSync(expP, makeWhitePngWithBar(60));
      fs.writeFileSync(actP, makeWhitePngWithBar(70)); // 向下偏移 10px，整图差异约 1.5%，前景差异 > 50%
      const fgRes = computePixelDiff(expP, actP, null);
      assert(
        fgRes.diffRatio < 0.08 && fgRes.foregroundDiffRatio > 0.20 && fgRes.foregroundExceeded === true && fgRes.passed === false,
        `L3 前景掩码门禁拦截大留白下的前景错位 (整图=${fgRes.diffPercent}, 前景=${fgRes.foregroundDiffPercent})`
      );
    } finally {
      fs.rmSync(fgTmpDir, { recursive: true, force: true });
    }
  }

  console.log('\n====================================================');
  console.log(`🏁 Pixel-Perfect 单元测试结果: ${passed} 通过, ${failed} 失败`);
  console.log('====================================================');
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('❌ 测试执行异常:', err);
  process.exit(1);
});
