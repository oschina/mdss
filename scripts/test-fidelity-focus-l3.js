#!/usr/bin/env node

/**
 * MDSS 视觉保真与全 Token 化 Focus 引擎专项离线测试
 * ============================================================
 * 覆盖模块 1~3 核心能力与边界：
 *   1. 3 种产品风格 Focus 态（细框微光 / 粗框实心 / 纯细边无光晕）按 Token 自动切换（真实 Tailwind + 无头 Playwright）
 *   2. 仓库几何/字号/边框/Focus 提取 + --primary 联动 --ring & dark.--primary + 防字号倒挂 + human 锁保护
 *   3. Storybook L3 默认开启 + Input 真实 click() 聚焦采样推导 official Token + --no-storybook-probe 跳过 + 裸样式防御
 *   4. 纯 URL 线上 inputFocus 真实点击采样与 measured 落盘
 *   5. [P1:redacted-placeholder-in-ui] 静态门禁（拦截 + 注释/自然占位零误报）
 *   6. 脚手架与组件零 ring-2 硬编码 + ProductCard border-border-hairline 校验
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

function runNodeAsync(args, opts = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, {
      cwd: opts.cwd || REPO_ROOT,
      encoding: 'utf8',
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('close', (code) => resolve({ status: code, stdout, stderr }));
  });
}

const REPO_ROOT = path.resolve(__dirname, '..');
const {
  extractThemeConfigTokens,
  mapResolvedTokensToMdss,
} = require('./lib/repo-extractors.js');
const {
  fetchStorybookIndex,
  probeStorybookComponents,
  deriveTokensFromStorybookProbe,
} = require('./lib/storybook-provider.js');
const { syncRepoToProduct } = require('./lib/sync-repo-to-product.js');
const { scanRepositoryAsync } = require('./scan-repo.js');
const { probeUrlWithBrowser, loadPlaywrightCore, findChromeExecutable } = require('./browser-probe.js');
const { onboardProduct } = require('./onboard-product.js');
const { verifyPageContent, loadAllowedTokens } = require('./verify-page.js');
const { generateAppShellTsx } = require('./scaffold-product-layers.js');

let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (cond) {
    passed++;
    console.log(`  ✅ PASS: ${msg}`);
  } else {
    failed++;
    console.error(`  ❌ FAIL: ${msg}`);
  }
}

function writeFileEnsure(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

function createStyledMockStorybookServer() {
  const entries = {
    'atoms-button--primary': {
      id: 'atoms-button--primary',
      title: 'Atoms/Button 按钮',
      name: 'Primary',
      importPath: './common/components/atoms/Button/Button.stories.tsx',
      type: 'story',
    },
    'atoms-input--default': {
      id: 'atoms-input--default',
      title: 'Atoms/Input 输入框',
      name: 'Default',
      importPath: './common/components/atoms/Input/Input.stories.tsx',
      type: 'story',
    },
    'atoms-select--default': {
      id: 'atoms-select--default',
      title: 'Atoms/Select 选择器',
      name: 'Default',
      importPath: './common/components/atoms/Select/Select.stories.tsx',
      type: 'story',
    },
    'atoms-card--default': {
      id: 'atoms-card--default',
      title: 'Atoms/Card 卡片',
      name: 'Default',
      importPath: './common/components/atoms/Card/Card.stories.tsx',
      type: 'story',
    },
    'atoms-tag--default': {
      id: 'atoms-tag--default',
      title: 'Atoms/Tag 标签',
      name: 'Default',
      importPath: './common/components/atoms/Tag/Tag.stories.tsx',
      type: 'story',
    },
  };

  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const u = new URL(req.url, 'http://127.0.0.1');
      if (u.pathname === '/index.json') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ v: 5, entries }));
        return;
      }
      if (u.pathname === '/iframe.html') {
        const id = u.searchParams.get('id') || '';
        let bodyHtml = '<button class="ant-btn ant-btn-primary">Submit</button>';
        if (id.includes('input')) {
          bodyHtml = '<input class="ant-input" placeholder="Search..." />';
        } else if (id.includes('select')) {
          // 模拟 AntD v5/v6 Select（无 .ant-select-selector 只有外层 .ant-select 与内部 22px <input role="combobox">）
          bodyHtml = '<div class="ant-select"><span class="ant-select-selection-search"><input role="combobox" class="ant-select-selection-search-input" /></span><span>请选择</span></div>';
        } else if (id.includes('card')) {
          bodyHtml = '<div class="ant-card">Card Content</div>';
        } else if (id.includes('tag')) {
          bodyHtml = '<span class="ant-tag">Active</span>';
        }
        const html = `<!doctype html><html><head><style>
          * { box-sizing: border-box; }
          .ant-btn { height: 32px; padding: 0 15px; border-radius: 6px; font-size: 14px; font-weight: 400; background: #2f54eb; color: #fff; border: 1px solid #2f54eb; }
          .ant-input { height: 32px; width: 240px; padding: 4px 11px; border-radius: 6px; font-size: 14px; border: 1px solid #d9d9d9; background: #fff; color: #1f2328; outline: none; }
          .ant-input:focus { border-color: #2f54eb; box-shadow: 0 0 0 2px rgba(5, 88, 255, 0.06); }
          .ant-select { display: inline-flex; align-items: center; height: 32px; width: 200px; padding: 0 11px; border-radius: 6px; font-size: 14px; border: 1px solid #d9d9d9; background: #fff; position: relative; }
          .ant-select-selection-search-input { height: 22px; width: 40px; border: 0; border-radius: 0; padding: 0; background: transparent; outline: none; }
          .ant-card { width: 320px; padding: 16px; border-radius: 8px; border: 1px solid #f0f0f0; background: #fff; }
          .ant-tag { display: inline-flex; align-items: center; height: 22px; padding: 0 8px; border-radius: 4px; font-size: 12px; border: 1px solid #d9d9d9; background: #fafafa; }
        </style></head><body><div id="storybook-root">${bodyHtml}</div></body></html>`;
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
        return;
      }
      res.writeHead(404);
      res.end('Not Found');
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

function createLiveProbeServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const html = `<!doctype html>
      <html lang="zh-CN">
      <head>
        <meta charset="utf-8" />
        <title>FocusStyleDemo</title>
        <style>
          body { margin: 0; font-family: Inter, sans-serif; background: #ffffff; color: #111827; }
          header { height: 56px; display: flex; align-items: center; justify-content: space-between; padding: 0 24px; border-bottom: 1px solid #e5e7eb; }
          .search-input { width: 260px; height: 32px; border-radius: 6px; border: 1px solid #d1d5db; padding: 0 10px; font-size: 14px; outline: none; }
          .search-input:focus { border-color: rgb(37, 99, 235); box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12); }
          .cta { height: 32px; padding: 0 14px; border-radius: 6px; background: #2563eb; color: #fff; border: 0; }
        </style>
      </head>
      <body>
        <header>
          <a href="/">FocusStyleDemo</a>
          <input class="search-input" type="text" placeholder="搜索项目..." />
          <button class="cta" type="button">新建</button>
        </header>
        <main style="padding: 24px;"><h1>Workspace</h1></main>
      </body>
      </html>`;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

async function testThreeFocusStylesInBrowser() {
  console.log('\n[1/6] 验证 3 种不同产品 Focus 风格按 Token 自动切换（真实 Tailwind 编译 + 无头浏览器）...');
  const focusRingTs = fs.readFileSync(path.join(REPO_ROOT, 'core', 'components-kit', 'focus-ring.ts'), 'utf8');
  const dataDisplayTs = fs.readFileSync(path.join(REPO_ROOT, 'core', 'components-kit', 'data-display.tsx'), 'utf8');

  const extractConst = (name) => {
    const m = focusRingTs.match(new RegExp(`export const ${name}\\s*=\\s*"([^"]+)"`));
    return m ? m[1] : '';
  };
  const controlClass = extractConst('CONTROL_FOCUS_RING');
  const controlWithinClass = extractConst('CONTROL_FOCUS_WITHIN_RING');
  const actionClass = extractConst('ACTION_FOCUS_RING');
  assert(
    controlClass.includes('var(--focus-border-color)') &&
      controlClass.includes('var(--focus-input-shadow)') &&
      actionClass.includes('var(--focus-ring-width)') &&
      actionClass.includes('var(--focus-ring-offset)') &&
      !/ring-2|ring-ring/.test(focusRingTs),
    'focus-ring.ts 彻底消费 4 项 Focus 语义变量且零 ring-2/ring-ring 硬编码'
  );
  assert(dataDisplayTs.includes('border-border-hairline'), 'ProductCard 使用 border-border-hairline 细浅边框');

  const postcss = require(path.join(REPO_ROOT, 'workbench', 'node_modules', 'postcss'));
  const tailwindcss = require(path.join(REPO_ROOT, 'workbench', 'node_modules', 'tailwindcss'));
  const twConfigMod = await import(require('url').pathToFileURL(path.join(REPO_ROOT, 'workbench', 'tailwind.config.js')).href);
  const twConfig = {
    ...(twConfigMod.default || twConfigMod),
    content: [
      {
        raw: `<input class="border border-border ${controlClass}" /><form class="border border-border ${controlWithinClass}"><input /></form><button class="${actionClass}"></button><div class="border border-border-hairline"></div>`,
        extension: 'html',
      },
    ],
  };
  const compiledCss = (await postcss([tailwindcss(twConfig)]).process('@tailwind utilities;', { from: undefined })).css;

  const pw = loadPlaywrightCore ? loadPlaywrightCore() : null;
  const chromium = pw && pw.chromium ? pw.chromium : null;
  const executablePath = findChromeExecutable ? findChromeExecutable() : null;
  assert(Boolean(chromium && executablePath), '本机具备无头 Chromium (playwright-core + 系统 Chrome) 运行 Focus 实测');
  if (!chromium) return;

  const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    const html = `<!doctype html><html><head><style>
      :root {
        --ring: 228 82% 55%;
        --border: 0 0% 85%;
        --border-hairline: 0 0% 94%;
        --focus-border-color: hsl(var(--ring));
        --focus-input-shadow: 0 0 0 2px rgba(5, 88, 255, 0.06);
        --focus-ring-width: 1px;
        --focus-ring-offset: 2px;
      }
      ${compiledCss}
    </style></head><body>
      <input id="inp" class="border border-border ${controlClass}" data-force-focus="true" />
      <form id="frm" class="border border-border ${controlWithinClass}" data-force-focus="true"><input /></form>
      <button id="btn" class="${actionClass}" data-force-focus="true">Action</button>
      <div id="card" class="border border-border-hairline">Card</div>
    </body></html>`;
    await page.setContent(html);

    const readStyles = () =>
      page.evaluate(() => {
        const inp = getComputedStyle(document.getElementById('inp'));
        const frm = getComputedStyle(document.getElementById('frm'));
        const btn = getComputedStyle(document.getElementById('btn'));
        const card = getComputedStyle(document.getElementById('card'));
        return {
          inpBorder: inp.borderTopColor,
          inpShadow: inp.boxShadow,
          frmShadow: frm.boxShadow,
          btnOutlineW: btn.outlineWidth,
          btnOutlineOff: btn.outlineOffset,
          cardBorder: card.borderTopColor,
        };
      });

    // 风格 A：细框微光（AntD / Gitee 风格）
    const styleA = await readStyles();
    assert(
      styleA.inpShadow.includes('rgba(5, 88, 255, 0.06)') &&
        styleA.frmShadow.includes('rgba(5, 88, 255, 0.06)') &&
        styleA.btnOutlineW === '1px' &&
        styleA.btnOutlineOff === '2px' &&
        styleA.cardBorder === 'rgb(240, 240, 240)',
      `风格 A（细框微光 + hairline 卡片）生效: shadow=${styleA.inpShadow}, outline=${styleA.btnOutlineW}/${styleA.btnOutlineOff}, cardBorder=${styleA.cardBorder}`
    );

    // 风格 B：高对比粗框实心
    await page.evaluate(() => {
      const r = document.documentElement.style;
      r.setProperty('--focus-border-color', 'rgb(220, 38, 38)');
      r.setProperty('--focus-input-shadow', '0 0 0 3px rgb(220, 38, 38)');
      r.setProperty('--focus-ring-width', '3px');
      r.setProperty('--focus-ring-offset', '3px');
    });
    const styleB = await readStyles();
    assert(
      styleB.inpBorder === 'rgb(220, 38, 38)' &&
        styleB.inpShadow.includes('rgb(220, 38, 38)') &&
        styleB.inpShadow.includes('3px') &&
        styleB.btnOutlineW === '3px' &&
        styleB.btnOutlineOff === '3px',
      `风格 B（粗框实心）零改代码按 Token 自动切换: border=${styleB.inpBorder}, shadow=${styleB.inpShadow}, outline=${styleB.btnOutlineW}`
    );

    // 风格 C：极简纯细边无光晕
    await page.evaluate(() => {
      const r = document.documentElement.style;
      r.setProperty('--focus-border-color', 'rgb(17, 24, 39)');
      r.setProperty('--focus-input-shadow', 'none');
      r.setProperty('--focus-ring-width', '1px');
      r.setProperty('--focus-ring-offset', '0px');
    });
    const styleC = await readStyles();
    assert(
      styleC.inpBorder === 'rgb(17, 24, 39)' &&
        styleC.inpShadow === 'none' &&
        styleC.frmShadow === 'none' &&
        styleC.btnOutlineW === '1px' &&
        styleC.btnOutlineOff === '0px',
      `风格 C（纯细边无光晕）零改代码按 Token 自动切换: border=${styleC.inpBorder}, shadow=${styleC.inpShadow}, offset=${styleC.btnOutlineOff}`
    );
  } finally {
    await browser.close();
  }
}

async function testRepoExtractionAndSync(tmpDir) {
  console.log('\n[2/6] 验证仓库非色彩 Token 提取、--primary 联动 --ring/dark.--primary、防字号倒挂与 human 锁保护...');
  const themeSrc = `
    export const themeConfig = {
      token: {
        colorPrimary: '#2f54eb',
        colorBorder: '#d9d9d9',
        colorBorderSecondary: '#f0f0f0',
        borderRadius: 3,
        controlOutline: 'rgba(5, 88, 255, 0.06)',
        controlOutlineWidth: 2,
      },
      components: {
        Button: { borderRadius: 6, controlHeight: 32, fontSize: 14 },
        Input: { borderRadius: 6, controlHeight: 32, fontSize: 14, activeShadow: '0 0 0 2px rgba(5, 88, 255, 0.06)' },
        Select: { borderRadius: 6, controlHeight: 32 },
        Card: { borderRadiusLG: 8 },
        Tag: { borderRadiusSM: 4 },
        Table: { cellFontSize: 14 },
        Form: { labelFontSize: 14 },
        Badge: { textFontSize: 12 },
      },
    };
  `;
  const rawTokens = extractThemeConfigTokens(themeSrc, 'styles/themeConfig.ts');
  const resolved = Object.fromEntries(
    Object.entries(rawTokens).map(([k, v]) => [k, { raw: v.value, resolved: v.value, file: v.file }])
  );
  const { mdssTokenUpdates } = mapResolvedTokensToMdss(resolved, {});

  assert(mdssTokenUpdates['defaults.layout.--radius-control'] === '6px', '组件级 Button/Input.borderRadius=6 覆盖全局兜底 borderRadius=3');
  assert(mdssTokenUpdates['required.radius.--radius'] === '6px', 'required.radius.--radius 同步取 6px');
  assert(mdssTokenUpdates['defaults.layout.--radius-card'] === '8px', 'Card.borderRadiusLG 映射 --radius-card=8px');
  assert(mdssTokenUpdates['defaults.layout.--radius-chip'] === '4px', 'Tag.borderRadiusSM 映射 --radius-chip=4px');
  assert(mdssTokenUpdates['defaults.layout.--control-height'] === '32px' && mdssTokenUpdates['defaults.layout.--button-height'] === '32px', 'Button/Input.controlHeight 映射 32px');
  assert(mdssTokenUpdates['defaults.layout.--text-label'] === '14px' && mdssTokenUpdates['defaults.layout.--text-body'] === '14px' && mdssTokenUpdates['defaults.layout.--text-caption'] === '12px', '字号提取准确且无倒挂 (label=14px, body=14px, caption=12px)');
  assert(mdssTokenUpdates['optional.light.--border-hairline'] === '0 0% 94%', `colorBorderSecondary (#f0f0f0) 映射 --border-hairline (${mdssTokenUpdates['optional.light.--border-hairline']})`);
  assert(
    mdssTokenUpdates['defaults.layout.--focus-input-shadow'] === '0 0 0 2px rgba(5, 88, 255, 0.06)' &&
      mdssTokenUpdates['defaults.layout.--focus-ring-width'] === '2px',
    'Input.activeShadow 与 controlOutlineWidth 映射至 Focus 语义变量'
  );

  // 边界测试：验证 caption > label 防倒挂自动纠偏
  const invertedMap = {
    'theme.components.Input.fontSize': { raw: '13', resolved: '13', file: 't.ts' },
    'theme.components.Badge.textFontSize': { raw: '15', resolved: '15', file: 't.ts' },
  };
  const invRes = mapResolvedTokensToMdss(invertedMap, {});
  assert(invRes.mdssTokenUpdates['defaults.layout.--text-caption'] === '11px', `防字号倒挂保护将 15px(>13px) 自动收敛为 ${invRes.mdssTokenUpdates['defaults.layout.--text-caption']}`);

  // 构造旧站点残留档案并同步（验证 --ring 与 inferred dark.--primary 自动联动 + 老 caption 倒挂修正）
  const productsDir = path.join(tmpDir, 'products-sync');
  const seedPack = (pid, humanLocks = {}) => {
    const dir = path.join(productsDir, pid);
    writeFileEnsure(
      path.join(dir, 'manifest.json'),
      JSON.stringify(
        {
          schemaVersion: '1.0.0',
          id: pid,
          name: pid,
          category: 'dev-platform',
          status: 'draft',
          updatedAt: '2026-12-28',
          sources: [{ type: 'url', label: 'old-site', trustLevel: 'measured' }],
          provenance: {
            'required.light.--primary': 'measured',
            'optional.light.--ring': 'measured',
            'required.dark.--primary': 'inferred',
            'required.dark.--primary-foreground': 'inferred',
            'defaults.layout.--radius-control': 'measured',
            'defaults.layout.--text-caption': 'measured',
            ...humanLocks,
          },
          files: { tokens: 'tokens.json', domain: 'domain.md', rules: 'rules.md' },
        },
        null,
        2
      )
    );
    writeFileEnsure(
      path.join(dir, 'tokens.json'),
      JSON.stringify(
        {
          schemaVersion: '1.0.0',
          productId: pid,
          required: {
            light: {
              '--background': '0 0% 100%',
              '--foreground': '222 47% 11%',
              '--primary': '27 100% 50%',
              '--primary-foreground': '0 0% 100%',
              '--border': '0 0% 85%',
            },
            dark: {
              '--background': '0 0% 8%',
              '--foreground': '0 0% 96%',
              '--primary': '27 100% 50%',
              '--primary-foreground': '0 0% 100%',
            },
            fonts: { '--font-sans': 'Inter, sans-serif' },
            radius: { '--radius': '2px' },
          },
          defaults: {
            layout: {
              '--radius-control': '2px',
              '--text-label': '13px',
              '--text-caption': '15px',
            },
          },
          optional: {
            light: { '--ring': '212 100% 40%' },
            dark: {},
          },
        },
        null,
        2
      )
    );
    writeFileEnsure(path.join(dir, 'domain.md'), '# domain\n');
    writeFileEnsure(path.join(dir, 'rules.md'), '# rules\n');
    return dir;
  };

  const scanStub = {
    meta: { provider: 'local', canonicalUrl: 'local:demo', repoName: 'demo', commitSha: 'sha1' },
    workspace: { stack: {}, mdssStack: 'react-antd', isMonorepo: false, packages: [] },
    tokens: { mdssTokenUpdates, mappedDetails: [], rawTokens: {}, darkTokens: {}, scannedStyleFiles: 1, totalLightTokens: 10, totalDarkTokens: 0 },
    components: { totalComponents: 0, components: [], storybook: { detected: false, storyCount: 0, coveredComponents: [] } },
    routes: { modes: [], totalRoutes: 0, routes: [] },
    docsHints: { detected: false, files: [], highlights: [], bytes: 0 },
  };

  const dirNormal = seedPack('sync-normal');
  syncRepoToProduct({ productId: 'sync-normal', scanResult: scanStub, productsDir, force: true });
  const tokNormal = JSON.parse(fs.readFileSync(path.join(dirNormal, 'tokens.json'), 'utf8'));
  assert(
    tokNormal.required.light['--primary'] === tokNormal.optional.light['--ring'] &&
      tokNormal.required.light['--primary'] === tokNormal.required.dark['--primary'],
    `official --primary 升级自动联动 --ring (${tokNormal.optional.light['--ring']}) 与 inferred dark.--primary (${tokNormal.required.dark['--primary']})`
  );
  assert(tokNormal.defaults.layout['--radius-control'] === '6px', 'official 组件圆角 6px 覆盖老站 measured 2px');

  const dirHuman = seedPack('sync-human', {
    'optional.light.--ring': 'human',
    'defaults.layout.--radius-control': 'human',
  });
  const resHuman = syncRepoToProduct({ productId: 'sync-human', scanResult: scanStub, productsDir, force: true });
  const tokHuman = JSON.parse(fs.readFileSync(path.join(dirHuman, 'tokens.json'), 'utf8'));
  assert(
    tokHuman.optional.light['--ring'] === '212 100% 40%' &&
      tokHuman.defaults.layout['--radius-control'] === '2px' &&
      resHuman.mergeReport.conflicts.length >= 1,
    'human 锁定的 --ring 与 --radius-control 永不被 official 覆盖并记录冲突'
  );

  // 边界回归 1：纯亮色产品（无 required.dark）同步仓库 --primary 绝不凭空注入残缺 required.dark
  const dirLightOnly = seedPack('sync-light-only');
  const lightOnlyTokPath = path.join(dirLightOnly, 'tokens.json');
  const lightOnlyTokSeed = JSON.parse(fs.readFileSync(lightOnlyTokPath, 'utf8'));
  delete lightOnlyTokSeed.required.dark;
  fs.writeFileSync(lightOnlyTokPath, JSON.stringify(lightOnlyTokSeed, null, 2));
  syncRepoToProduct({ productId: 'sync-light-only', scanResult: scanStub, productsDir, force: true });
  const tokLightOnly = JSON.parse(fs.readFileSync(lightOnlyTokPath, 'utf8'));
  assert(
    !tokLightOnly.required.dark || Object.keys(tokLightOnly.required.dark).length === 0,
    '纯亮色产品同步 official --primary 不凭空注入残缺 required.dark'
  );

  // 边界回归 2：当 required.light.--primary 被 human 锁定时，不错误联动改写 --ring 与 dark.--primary
  const dirHumanPrimary = seedPack('sync-human-primary', {
    'required.light.--primary': 'human',
  });
  syncRepoToProduct({ productId: 'sync-human-primary', scanResult: scanStub, productsDir, force: true });
  const tokHumanPrimary = JSON.parse(fs.readFileSync(path.join(dirHumanPrimary, 'tokens.json'), 'utf8'));
  assert(
    tokHumanPrimary.required.light['--primary'] === '27 100% 50%' &&
      tokHumanPrimary.optional.light['--ring'] === '212 100% 40%' &&
      tokHumanPrimary.required.dark['--primary'] === '27 100% 50%',
    'human 锁定的 required.light.--primary 被拒时不误联动篡改 --ring 与 dark.--primary'
  );

  // 边界回归 3：负偏移 activeShadow（如 inset 0 -2px #2f54eb）正确映射
  const negShadowMap = mapResolvedTokensToMdss(
    { 'theme.components.Input.activeShadow': { raw: 'inset 0 -2px #2f54eb', resolved: 'inset 0 -2px #2f54eb', file: 't.ts' } },
    {}
  );
  assert(
    negShadowMap.mdssTokenUpdates['defaults.layout.--focus-input-shadow'] === 'inset 0 -2px #2f54eb',
    '负偏移 activeShadow (inset 0 -2px #2f54eb) 正确通过校验并映射'
  );
}

async function testStorybookL3AndDefaultToggle(tmpDir) {
  console.log('\n[3/6] 验证 Storybook L3 默认开启、真实 click() 聚焦推导 official Token 与 --no-storybook-probe 跳过...');
  const sbServer = await createStyledMockStorybookServer();
  const repoDir = path.join(tmpDir, 'sb-l3-repo');
  writeFileEnsure(
    path.join(repoDir, 'package.json'),
    JSON.stringify({ name: 'sb-l3-web', dependencies: { react: '^18.2.0', antd: '^5.12.0' } })
  );
  const productsRoot = path.join(tmpDir, 'sb-l3-products');

  try {
    // 3.1 默认开启 L3（未传 storybookProbe）
    const resDefault = await scanRepositoryAsync(repoDir, {
      storybookUrl: sbServer.url,
      deep: true,
      syncProduct: 'l3-auto',
      productsRoot,
    });
    const probed = (resDefault.storybookCatalog && resDefault.storybookCatalog.probedStyles) || [];
    const inputProbe = probed.find((p) => String(p.name).toLowerCase() === 'input');
    const selectProbe = probed.find((p) => String(p.name).toLowerCase() === 'select');
    assert(probed.length >= 5, `传入 storybookUrl 默认开启 L3 采样（实测采样 ${probed.length} 个核心原子）`);
    assert(
      selectProbe && selectProbe.metrics.height === 32 && selectProbe.metrics.borderRadius === '6px',
      `L3 Select 命中外层 .ant-select 壳体 (height=${selectProbe && selectProbe.metrics.height}, radius=${selectProbe && selectProbe.metrics.borderRadius}) 而非内部 22px <input>`
    );
    assert(
      inputProbe &&
        inputProbe.metrics.focusState &&
        inputProbe.metrics.focusState.focusBoxShadow.includes('rgba(5, 88, 255, 0.06)'),
      `L3 对 Input 执行真实 click() 聚焦态采样: ${inputProbe && inputProbe.metrics.focusState && inputProbe.metrics.focusState.focusBoxShadow}`
    );

    const l3Tokens = JSON.parse(fs.readFileSync(path.join(productsRoot, 'l3-auto', 'tokens.json'), 'utf8'));
    const l3Manifest = JSON.parse(fs.readFileSync(path.join(productsRoot, 'l3-auto', 'manifest.json'), 'utf8'));
    assert(
      l3Tokens.defaults.layout['--radius-control'] === '6px' &&
        l3Tokens.defaults.layout['--button-height'] === '32px' &&
        l3Tokens.defaults.layout['--control-height'] === '32px' &&
        l3Tokens.defaults.layout['--radius-card'] === '8px' &&
        l3Tokens.defaults.layout['--radius-chip'] === '4px' &&
        l3Tokens.defaults.layout['--focus-input-shadow'].includes('rgba(5, 88, 255, 0.06)') &&
        l3Tokens.optional.light['--border-hairline'] === '0 0% 94%' &&
        l3Manifest.provenance['defaults.layout.--focus-input-shadow'] === 'official',
      'L3 推导出的圆角/高度/聚焦态/细边框全部以 official 级别合入 tokens.json'
    );

    // 3.2 显式 --no-storybook-probe 跳过 L3（使用异步 spawn 避免阻塞同进程 Mock HTTP 服务）
    const cliNoProbe = await runNodeAsync([
      path.join(REPO_ROOT, 'scripts', 'scan-repo.js'),
      '--repo',
      repoDir,
      '--storybook-url',
      sbServer.url,
      '--no-storybook-probe',
      '--deep',
      '--sync-product',
      'l3-skipped',
      '--products-root',
      productsRoot,
      '--json',
    ]);
    assert(cliNoProbe.status === 0, `scan-repo.js --no-storybook-probe 退出码 0${cliNoProbe.stderr ? ` (${cliNoProbe.stderr.trim().slice(0, 120)})` : ''}`);
    const parsedSkip = JSON.parse(cliNoProbe.stdout);
    assert(
      parsedSkip.storybookCatalog &&
        Array.isArray(parsedSkip.storybookCatalog.probedStyles) &&
        parsedSkip.storybookCatalog.probedStyles.length === 0,
      '--no-storybook-probe 准确跳过 L3 无头浏览器采样 (probedStyles=0)'
    );

    // 3.3 单元测试：纯细边无光晕产品推导 + 裸原生控件过滤防御
    const minimalDerived = deriveTokensFromStorybookProbe([
      {
        name: 'Input',
        role: 'input',
        metrics: {
          tag: 'input',
          height: 36,
          borderRadius: '4px',
          fontSize: '14px',
          focusState: {
            focusBorderColor: 'rgb(17, 24, 39)',
            focusBorderWidth: '1px',
            focusBoxShadow: 'none',
            focusOutline: 'none',
            borderChanged: true,
            shadowChanged: false,
          },
        },
      },
      {
        name: 'Button',
        role: 'button',
        metrics: { tag: 'button', height: 21, borderRadius: '0px', backgroundColor: 'rgb(239, 239, 239)' },
      },
    ]);
    assert(
      minimalDerived.updates['defaults.layout.--focus-input-shadow'] === 'none' &&
        minimalDerived.updates['defaults.layout.--focus-border-color'] === 'rgb(17, 24, 39)' &&
        minimalDerived.updates['defaults.layout.--button-height'] === undefined,
      'deriveTokensFromStorybookProbe 精准推导纯细边无光晕(none)并过滤裸浏览器默认按钮样式'
    );

    // 3.4 边界回归：静态未变灰边框不污染 --focus-border-color + 多重逗号阴影规整 + 直角 0px 产品兼容
    const edgeDerived = deriveTokensFromStorybookProbe([
      {
        name: 'Input',
        role: 'input',
        metrics: {
          tag: 'input',
          height: 36,
          borderRadius: '0px',
          fontSize: '14px',
          backgroundColor: 'rgb(255, 255, 255)',
          focusState: {
            focusBorderColor: 'rgb(217, 217, 217)',
            focusBorderWidth: '1px',
            focusBoxShadow: 'rgba(0, 0, 0, 0.05) 0px 1px 2px 0px, rgba(5, 88, 255, 0.12) 0px 0px 0px 2px',
            focusOutline: 'none',
            borderChanged: false,
            shadowChanged: true,
          },
        },
      },
    ]);
    assert(
      edgeDerived.updates['defaults.layout.--focus-border-color'] === undefined &&
        edgeDerived.updates['defaults.layout.--radius-control'] === '0px' &&
        edgeDerived.updates['defaults.layout.--focus-input-shadow'] ===
          '0 1px 2px 0 rgba(0, 0, 0, 0.05), 0 0 0 2px rgba(5, 88, 255, 0.12)',
      '未变色静态灰边框不污染 --focus-border-color，直角 0px 保留且多重 box-shadow 逐层规整'
    );

    // 3.5 无 Playwright/Chrome 环境优雅静默降级单测（子进程屏蔽 playwright 加载）
    const noBrowserCheck = await runNodeAsync([
      '-e',
      `
        const Module = require('module');
        const origLoad = Module._load;
        Module._load = function (request, parent, isMain) {
          if (request === 'playwright-core' || request === 'playwright' || request.includes('playwright')) {
            throw new Error('MOCK_NO_PLAYWRIGHT');
          }
          return origLoad.apply(this, arguments);
        };
        const { fetchStorybookIndex, probeStorybookComponents } = require('./scripts/lib/storybook-provider.js');
        (async () => {
          const catalog = await fetchStorybookIndex(${JSON.stringify(sbServer.url)});
          const res = await probeStorybookComponents(catalog);
          console.log(JSON.stringify({ compCount: catalog.components.length, probedLen: res.length }));
        })().catch((e) => { console.error(e); process.exit(1); });
      `,
    ]);
    const parsedNoBrowser = noBrowserCheck.status === 0 ? JSON.parse(noBrowserCheck.stdout.trim()) : null;
    assert(
      Boolean(parsedNoBrowser) && parsedNoBrowser.compCount >= 5 && parsedNoBrowser.probedLen === 0,
      '无 Playwright/Chrome 隔离环境下 probeStorybookComponents 优雅静默降级返回 [] 且 L1 正常完成'
    );
  } finally {
    await sbServer.close();
  }
}

async function testLiveUrlInputFocusProbe(tmpDir) {
  console.log('\n[4/6] 验证纯 URL browser-probe.js 输入框真实聚焦采集与 onboard-product.js measured 落盘...');
  const server = await createLiveProbeServer();
  const productsDir = path.join(tmpDir, 'url-products');
  try {
    const probe = await probeUrlWithBrowser(server.url, { timeoutMs: 12000, proxy: false });
    const probeData = (probe && probe.data) || probe;
    const inputFocus = probeData && probeData.interactions && probeData.interactions.focusVisible && probeData.interactions.focusVisible.inputFocus;
    assert(
      Boolean(inputFocus) &&
        inputFocus.borderColor === 'rgb(37, 99, 235)' &&
        String(inputFocus.boxShadow || '').includes('rgba(37, 99, 235, 0.12)'),
      `browser-probe 准确捕获可见 <input> 真实点击聚焦态: border=${inputFocus && inputFocus.borderColor}, shadow=${inputFocus && inputFocus.boxShadow}`
    );

    const ob = await onboardProduct({
      id: 'url-focus-demo',
      name: 'UrlFocusDemo',
      url: server.url,
      crawl: false,
      productsDir,
    });
    const tokens = JSON.parse(fs.readFileSync(path.join(ob.packDir, 'tokens.json'), 'utf8'));
    const manifest = JSON.parse(fs.readFileSync(path.join(ob.packDir, 'manifest.json'), 'utf8'));
    assert(
      tokens.defaults &&
        tokens.defaults.layout &&
        tokens.defaults.layout['--focus-border-color'] === 'rgb(37, 99, 235)' &&
        String(tokens.defaults.layout['--focus-input-shadow'] || '').includes('rgba(37, 99, 235, 0.12)') &&
        manifest.provenance['defaults.layout.--focus-input-shadow'] === 'measured',
      'onboard-product.js 将线上 inputFocus 以 measured 级写入 --focus-border-color 与 --focus-input-shadow'
    );

    // 边界回归：无聚焦变化的静态输入框绝不误把静息灰边框写入 inputFocus
    const staticServer = await new Promise((resolve) => {
      const s = http.createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<!doctype html><html><head><style>
          .plain { width: 220px; height: 32px; border: 1px solid rgb(210, 210, 210); outline: none; box-shadow: none; }
          .plain:focus { outline: none; }
        </style></head><body><input class="plain" placeholder="Static" /></body></html>`);
      });
      s.listen(0, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise((r) => s.close(r)) }));
    });
    try {
      const staticProbe = await probeUrlWithBrowser(staticServer.url, { timeoutMs: 10000, proxy: false });
      const spData = (staticProbe && staticProbe.data) || staticProbe;
      const staticInputFocus = spData && spData.interactions && spData.interactions.focusVisible && spData.interactions.focusVisible.inputFocus;
      assert(
        !staticInputFocus,
        '无聚焦变化的静态 <input> 不产生静息灰边框假阳性 inputFocus'
      );
    } finally {
      await staticServer.close();
    }
  } finally {
    await server.close();
  }
}

function testRedactedPlaceholderGate() {
  console.log('\n[5/6] 验证 verify-page.js [P1:redacted-placeholder-in-ui] 静态门禁...');
  const allowedTokens = loadAllowedTokens('moark');

  const dirtyUi = `
    export function FooterDemo() {
      return (
        <footer>
          <span>邮箱：[REDACTED_EMAIL]</span>
          <span>赖经理 [REDACTED_PHONE]</span>
        </footer>
      );
    }
  `;
  const vDirty = verifyPageContent(dirtyUi, { filePath: 'blocks/app-shell.tsx', productId: 'moark', allowedTokens });
  assert(
    vDirty.findings.some((f) => f.severity === 'P1' && f.rule === 'redacted-placeholder-in-ui'),
    '拦截 UI 中直接渲染 [REDACTED_EMAIL] / [REDACTED_PHONE] (P1: redacted-placeholder-in-ui)'
  );

  const dirtyIdCard = `export default function Profile() { return <div>证件：[REDACTED_ID_CARD]</div>; }`;
  const vIdCard = verifyPageContent(dirtyIdCard, { filePath: 'Profile.tsx', productId: 'moark', allowedTokens });
  assert(
    vIdCard.findings.some((f) => f.severity === 'P1' && f.rule === 'redacted-placeholder-in-ui'),
    '拦截 UI 中直接渲染 [REDACTED_ID_CARD] (P1: redacted-placeholder-in-ui)'
  );

  const cleanUi = `
    // 说明注释中提及 [REDACTED_EMAIL] 不应触发误报
    export function FooterClean() {
      return (
        <footer>
          <span>contact@example.com</span>
          <span>400-000-0000</span>
        </footer>
      );
    }
  `;
  const vClean = verifyPageContent(cleanUi, { filePath: 'blocks/app-shell.tsx', productId: 'moark', allowedTokens });
  assert(
    !vClean.findings.some((f) => f.rule === 'redacted-placeholder-in-ui'),
    '注释说明与自然占位（contact@example.com / 400-000-0000）零误报'
  );
}

function testScaffoldZeroHardcodedRing() {
  console.log('\n[6/6] 验证脚手架生成的顶栏搜索框与产品组件零 ring-2 硬编码并通过严格质检...');
  const appShellCode = generateAppShellTsx(
    {
      id: 'clean-shell',
      name: 'Clean Shell',
      layout: {
        archetype: 'top-only',
        navAlignment: 'left',
        headerSearch: { placeholder: '搜索代码库...', width: '240px', height: '32px' },
      },
    },
    [{ label: '开源', href: '/explore' }]
  );
  assert(
    !/ring-2|ring-ring/.test(appShellCode) &&
      appShellCode.includes('focus-within:[border-color:var(--focus-border-color)]') &&
      appShellCode.includes('focus-within:[box-shadow:var(--focus-input-shadow)]'),
    '顶栏搜索框与 AppShell 脚手架完全移除 ring-2/ring-ring 硬编码并消费 Focus 语义变量'
  );
  const allowedTokens = loadAllowedTokens('moark');
  const vShell = verifyPageContent(appShellCode, { filePath: 'blocks/app-shell.tsx', productId: 'moark', allowedTokens });
  assert(vShell.p0Count === 0 && vShell.p1Count === 0, `生成的顶栏搜索 AppShell 通过 verify-page --strict (P0=${vShell.p0Count}, P1=${vShell.p1Count})`);

  // 验证 --font-weight-button L3 推导
  const derivedBtn = deriveTokensFromStorybookProbe([
    {
      role: 'button',
      name: 'Button',
      metrics: { tag: 'button', height: 32, borderRadius: '6px', backgroundColor: 'rgb(47, 84, 235)', fontSize: '14px', fontWeight: '400' },
    },
  ]);
  assert(
    derivedBtn.updates['defaults.layout.--font-weight-button'] === '400',
    'deriveTokensFromStorybookProbe 自动推导 Button fontWeight 至 defaults.layout.--font-weight-button'
  );

  // 验证 [P1:demo-state-toolbar-pollution]：业务工具栏中放「状态预览」触发 P1，右下角悬浮 Pill 放行
  const pollutedPage = `
    export default function DemoPage() {
      return (
        <main>
          <div className="flex items-center gap-2">
            <span>状态预览</span>
            <button type="button" onClick={() => {}}>正常</button>
          </div>
        </main>
      );
    }
  `;
  const vPolluted = verifyPageContent(pollutedPage, { filePath: 'output/moark/demo/page.tsx', productId: 'moark', allowedTokens });
  assert(
    vPolluted.findings.some((f) => f.severity === 'P1' && f.rule === 'demo-state-toolbar-pollution'),
    '业务工具栏主位放置「状态预览」切换器被 [P1:demo-state-toolbar-pollution] 拦截'
  );

  const cleanFloatingPage = `
    export default function DemoPage() {
      return (
        <main>
          <div className="fixed bottom-4 right-4 z-40 rounded-full border border-border bg-background px-2 py-1">
            <span>状态预览</span>
          </div>
        </main>
      );
    }
  `;
  const vCleanFloat = verifyPageContent(cleanFloatingPage, { filePath: 'output/moark/demo/page.tsx', productId: 'moark', allowedTokens });
  assert(
    !vCleanFloat.findings.some((f) => f.rule === 'demo-state-toolbar-pollution'),
    '收纳在右下角 fixed bottom-4 right-4 悬浮 Pill 的状态切换器零误报放行'
  );

  // 验证 AGENTS.md 包含宿主机浏览器 Cookies 安全红线
  const agentsContent = fs.readFileSync(path.join(REPO_ROOT, 'AGENTS.md'), 'utf8');
  assert(
    agentsContent.includes('宿主机隐私与凭据边界红线') && agentsContent.includes('Cookies'),
    'AGENTS.md 已明文写入禁止读取宿主机浏览器 Cookies 数据库的 P0 安全红线'
  );
}

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-fidelity-test-'));
  console.log('====================================================');
  console.log('🚀 开始执行 MDSS 全 Token 化 Focus + L3 视觉保真专项测试');
  console.log('====================================================');
  try {
    await testThreeFocusStylesInBrowser();
    await testRepoExtractionAndSync(tmpDir);
    await testStorybookL3AndDefaultToggle(tmpDir);
    await testLiveUrlInputFocusProbe(tmpDir);
    testRedactedPlaceholderGate();
    testScaffoldZeroHardcodedRing();

    console.log('\n====================================================');
    console.log(`🏁 专项测试汇总: ${passed} 通过, ${failed} 失败`);
    console.log('====================================================');
    if (failed > 0) process.exit(1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('❌ 专项测试执行异常:', err);
  process.exit(1);
});
