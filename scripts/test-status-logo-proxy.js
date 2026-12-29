#!/usr/bin/env node

/**
 * MDSS 专项回归与离线单元测试 (test-status-logo-proxy.js)
 * ============================================================
 * 全离线、零外网依赖，覆盖 4 项核心修复：
 *   1. --status-* / --promo-* 编译规范化 + verify-page.js P0 颜色包装错配拦截 + stripBlockComments 字符串安全
 *   2. 品牌 Logo 提取器（extractBrandLogo / applyBrowserProbeToAnalysis）过滤业务小图标、优先导航栏品牌 <img>/<svg>
 *   3. --proxy / 环境变量 / macOS 系统代理自动感知 + 本地代理端到端转发 + onboard-product.js 抓站失败显式报错
 *   4. 所有已有产品 .storybook/main.ts 完整包含 @radix-ui/react-select 与 echarts alias
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const net = require('net');
const { spawn, spawnSync, execFileSync } = require('child_process');

const { normalizeDirectColorTokens, mergeFourLayers } = require('./compile-pack.js');
const { loadSemanticTokenKinds, verifyPageContent } = require('./verify-page.js');
const {
  extractBrandLogo,
  isUtilityBrandSvg,
  applyBrowserProbeToAnalysis,
  onboardProduct,
  parseCliArgs,
} = require('./onboard-product.js');
const {
  parseProbeCliArgs,
  probeUrlWithBrowser,
  isBrowserProbeAvailable,
} = require('./browser-probe.js');
const {
  normalizeProxyUrl,
  toPlaywrightProxy,
  parseMacOsSystemProxy,
  isHostBypassed,
  resolveProxyConfig,
  fetchTextViaProxy,
} = require('./lib/proxy-utils.js');

const REPO_ROOT = path.resolve(__dirname, '..');

let passCount = 0;
let failCount = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passCount++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failCount++;
  }
}

async function runTests() {
  console.log('====================================================');
  console.log('🧪 开始执行 MDSS 专项离线测试 (status / logo / proxy / storybook)');
  console.log('====================================================\n');

  // ==========================================================
  // 1. --status-* Token 格式归一化 + verify-page.js P0 静态门禁
  // ==========================================================
  console.log('[1/4] 测试 --status-* 规范化与 verify-page.js P0 颜色包装拦截...');

  const sampleMap = {
    '--primary': '228 82% 55%',
    '--status-success-fg': '142 76% 36%',
    '--status-warning-bg': '38 92% 50% / 0.12',
    '--status-danger-fg': 'var(--red-600)',
    '--status-info-bg': '#f0f9ff',
    '--promo-bg': '24 95% 53%',
  };
  const sampleMeta = {};
  for (const [k, v] of Object.entries(sampleMap)) sampleMeta[k] = { light: v };
  normalizeDirectColorTokens(sampleMap, sampleMeta, 'light');
  assert(sampleMap['--primary'] === '228 82% 55%', '普通裸 HSL 三元组 --primary 保持不变');
  assert(sampleMap['--status-success-fg'] === 'hsl(142 76% 36%)', '误写为裸 HSL 的 --status-success-fg 自动包装为 hsl(...)');
  assert(sampleMap['--status-warning-bg'] === 'hsl(38 92% 50% / 0.12)', '带透明度的裸 HSL --status-warning-bg 自动包装为 hsl(...)');
  assert(sampleMap['--status-danger-fg'] === 'var(--red-600)', '已是 var(--red-600) 的 --status-danger-fg 原样保留零漂移');
  assert(sampleMap['--status-info-bg'] === '#f0f9ff', '已是 Hex 的 --status-info-bg 原样保留零漂移');
  assert(sampleMap['--promo-bg'] === 'hsl(24 95% 53%)', '误写为裸 HSL 的 --promo-bg 自动包装为 hsl(...)');

  const baseDefaults = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'core', 'defaults', 'tokens-defaults.json'), 'utf8')
  );
  const mergedTest = mergeFourLayers(
    {
      schemaVersion: '1.0.0',
      productId: 'tmp-status-check',
      required: {
        light: {
          '--background': '0 0% 100%',
          '--foreground': '0 0% 9%',
          '--primary': '221 83% 53%',
          '--primary-foreground': '0 0% 100%',
        },
        fonts: { '--font-sans': 'Inter, sans-serif' },
      },
      defaults: {
        light: { '--status-success-bg': '138 76% 97%' },
      },
    },
    baseDefaults
  );
  assert(
    mergedTest.light['--status-success-bg'] === 'hsl(138 76% 97%)',
    'mergeFourLayers 端到端将产品覆盖的裸 HSL 状态色规范化为合法 CSS 色值'
  );

  const giteeKinds = loadSemanticTokenKinds('gitee-comm', REPO_ROOT);
  assert(
    giteeKinds['--status-success-bg'] && giteeKinds['--status-success-bg'].kind === 'css-color',
    `loadSemanticTokenKinds 识别 --status-success-bg 为 css-color (${giteeKinds['--status-success-bg'] && giteeKinds['--status-success-bg'].resolved})`
  );
  assert(
    giteeKinds['--primary'] && giteeKinds['--primary'].kind === 'hsl-triplet',
    `loadSemanticTokenKinds 识别 --primary 为 hsl-triplet (${giteeKinds['--primary'] && giteeKinds['--primary'].resolved})`
  );
  assert(
    giteeKinds['--radius'] && giteeKinds['--radius'].kind === 'other',
    'loadSemanticTokenKinds 识别 --radius 为 other（非颜色）'
  );

  // 含 "/*" 的字符串字面量 + 非法 hsl(var(--status-*)) + 反向裸 var(--primary)
  const buggyPage = `'use client';
import * as React from 'react';
const GLOB = 'tests/**, **/*.spec.ts';
const BRANCH = 'master, release/*';
export default function Demo() {
  return (
    <div className="bg-[var(--primary)]">
      <span className="bg-[hsl(var(--status-success-bg))] text-[hsl(var(--status-success-fg))] border-[hsl(var(--status-success-border))]">通过</span>
      <span className="text-[rgba(var(--status-danger-fg))]">失败</span>
    </div>
  );
}
`;
  const buggyRes = verifyPageContent(buggyPage, {
    filePath: 'demo/page.tsx',
    productId: 'gitee-comm',
    repoRoot: REPO_ROOT,
    stack: 'nextjs',
    allowCustomShell: true,
  });
  const wrapperFindings = buggyRes.findings.filter((f) => f.rule === 'invalid-css-var-color-wrapper');
  assert(
    wrapperFindings.length === 5 && wrapperFindings.every((f) => f.severity === 'P0'),
    `verify-page.js 精准捕获全部 5 处非法包装且不受前文 "/*" 字符串干扰 (实际: ${wrapperFindings.length})`
  );
  assert(
    wrapperFindings.some((f) => f.fix.includes('bg-status-success-bg')),
    'P0 修复指引精确推荐 Tailwind 语义类 bg-status-success-bg'
  );
  assert(
    wrapperFindings.some((f) => f.message.includes('--primary') && f.message.includes('未包裹 hsl')),
    'P0 同时反向拦截裸 HSL 三元组 bg-[var(--primary)]'
  );

  const cleanPage = `'use client';
import * as React from 'react';
const GLOB = 'tests/**, **/*.spec.ts';
export default function CleanDemo() {
  return (
    <div className="bg-background text-foreground border-[hsl(var(--border))]">
      <span className="bg-status-success-bg text-status-success-fg border-status-success-border">通过</span>
      <span className="bg-[var(--status-info-bg)] text-[var(--status-info-fg)]">运行中</span>
    </div>
  );
}
`;
  const cleanRes = verifyPageContent(cleanPage, {
    filePath: 'demo/clean.tsx',
    productId: 'gitee-comm',
    repoRoot: REPO_ROOT,
    stack: 'nextjs',
    allowCustomShell: true,
  });
  const cleanWrapperFindings = cleanRes.findings.filter((f) => f.rule === 'invalid-css-var-color-wrapper');
  assert(cleanWrapperFindings.length === 0, '合规语义类与正确包装写法 0 误报');

  // html 栈（vanilla-tokens.css 中 --primary 为完整 hex）不应误报反向规则
  const vanillaHtml = `<style>.btn { background-color: var(--primary); color: var(--status-success-fg); }</style><button class="btn">OK</button>`;
  const vanillaRes = verifyPageContent(vanillaHtml, {
    filePath: 'demo/index.html',
    productId: 'gitee-comm',
    repoRoot: REPO_ROOT,
    stack: 'html',
    allowCustomShell: true,
  });
  assert(
    vanillaRes.findings.filter((f) => f.rule === 'invalid-css-var-color-wrapper').length === 0,
    'html 栈原生 var(--primary) 不被 Tailwind HSL 规则误报'
  );

  // 对裸 HSL 三元组错误套用 rgb() / rgba() 必须被拦截
  const wrongRgbRes = verifyPageContent(
    `'use client';
export default function WrongRgb() {
  return <div className="bg-[rgb(var(--primary))]" style={{ color: "rgba(var(--primary), 0.5)" }}>Hi</div>;
}`,
    {
      filePath: 'demo/wrong-rgb.tsx',
      productId: 'gitee-comm',
      repoRoot: REPO_ROOT,
      stack: 'nextjs',
      allowCustomShell: true,
    }
  );
  const wrongRgbFindings = wrongRgbRes.findings.filter((f) => f.rule === 'invalid-css-var-color-wrapper');
  assert(
    wrongRgbFindings.length === 2 && wrongRgbFindings.every((f) => f.severity === 'P0'),
    `verify-page.js 精准拦截对裸 HSL 三元组误套 rgb()/rgba() (实际: ${wrongRgbFindings.length})`
  );

  // JSX 文本英文缩写撇号后的同行注释不应产生误报
  const apostropheCommentRes = verifyPageContent(
    `'use client';
export default function ApostropheDemo() {
  return <p>It's fine</p>; {/* hsl(var(--status-success-bg)) */}
}`,
    {
      filePath: 'demo/apostrophe.tsx',
      productId: 'gitee-comm',
      repoRoot: REPO_ROOT,
      stack: 'nextjs',
      allowCustomShell: true,
    }
  );
  assert(
    apostropheCommentRes.findings.filter((f) => f.rule === 'invalid-css-var-color-wrapper').length === 0,
    'JSX 文本英文撇号 (It\'s) 后的同行注释正确剥离，0 误报'
  );

  // ==========================================================
  // 2. 品牌 Logo 提取器防误抓业务小图标
  // ==========================================================
  console.log('\n[2/4] 测试品牌 Logo 提取器过滤业务小图标与优先品牌 <img>/<svg>...');

  const giteeLikeHtml = `<!doctype html><html><body>
    <header class="site-header">
      <nav class="top-nav">
        <a href="/" class="brand-link">
          <img src="/_next/static/media/logo-black.25dljn.svg" alt="gitee logo" width="108" height="34" />
        </a>
        <a href="/explore">开源</a>
      </nav>
      <div class="repo-actions">
        <img src="/_next/static/media/notification-star.svg" alt="notification star" width="12" height="12" />
        <a href="/star"><svg class="size-4 shrink-0 iconify iconify--gitee icon-star" width="1em" height="1em" viewBox="0 0 16 16"><path d="M0 0h16v16H0z"/></svg> Star 12</a>
        <a href="/watch"><svg class="size-4 shrink-0 iconify iconify--gitee icon-eye" width="1em" height="1em" viewBox="0 0 16 16"><path d="M0 0h16v16H0z"/></svg> Watch 3</a>
      </div>
    </header>
  </body></html>`;
  const giteeLogo = extractBrandLogo(giteeLikeHtml, 'https://refact-baseline.runjs.cn/git/demo');
  assert(
    giteeLogo &&
      giteeLogo.kind === 'image' &&
      giteeLogo.src === 'https://refact-baseline.runjs.cn/_next/static/media/logo-black.25dljn.svg',
    `Gitee 结构页面精准提取导航栏左上角品牌 <img> Logo: ${giteeLogo && giteeLogo.src}`
  );

  const onlyNoiseIconsHtml = `<!doctype html><html><body>
    <header>
      <a href="/star"><svg class="size-4 iconify iconify--gitee icon-star" width="1em" height="1em" viewBox="0 0 16 16"><path d="M1 1h14"/></svg></a>
      <a href="/watch"><svg class="size-4 iconify iconify--gitee icon-eye" width="1em" height="1em" viewBox="0 0 16 16"><path d="M1 1h14"/></svg></a>
      <button aria-label="Search"><svg class="lucide lucide-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/></svg></button>
      <button aria-label="Close"><svg class="icon-close" viewBox="0 0 16 16"><path d="M0 0L16 16"/></svg></button>
      <img src="/avatars/user1.png" alt="user avatar" width="24" height="24" />
      <img src="/icons/notification-star.svg" alt="notification star" width="12" height="12" />
    </header>
  </body></html>`;
  const noiseLogo = extractBrandLogo(onlyNoiseIconsHtml, 'https://example.com/repo');
  assert(noiseLogo === null, '仅含 icon-star/icon-eye/search/close/avatar 时返回 null，绝不误抓业务图标');

  assert(
    isUtilityBrandSvg('<svg class="size-4 iconify iconify--gitee icon-star" width="1em" height="1em"></svg>') === true,
    'isUtilityBrandSvg 精准识别 iconify--gitee icon-star 为业务图标'
  );
  assert(
    isUtilityBrandSvg('<svg class="size-4 iconify iconify--gitee icon-eye" width="1em" height="1em"></svg>') === true,
    'isUtilityBrandSvg 精准识别 iconify--gitee icon-eye 为业务图标'
  );
  assert(
    isUtilityBrandSvg('<svg viewBox="0 0 76 65" aria-label="Brand Logo"><path d="M37.5 0L75 65H0z"/></svg>') === false,
    'isUtilityBrandSvg 正常放行真实内联品牌矢量 Logo'
  );

  const inlineSvgHtml = `<!doctype html><html><body>
    <header><a href="/"><svg viewBox="0 0 76 65"><path d="M37.5 0L75 65H0z"/></svg></a></header>
  </body></html>`;
  const inlineLogo = extractBrandLogo(inlineSvgHtml, 'https://vercel.com');
  assert(
    inlineLogo && inlineLogo.kind === 'inline-svg' && inlineLogo.rawSvgs.length === 1,
    '导航栏品牌 <a> 内的真实内联 SVG Logo 正常提取'
  );

  // 驼峰 brandLogo / 下划线 gitee_logo.svg 位于 <nav> 内也能正常识别
  const camelUnderscoreHtml = `<header><nav><a href="/dashboard" class="brandLogo"><img src="/assets/gitee_logo.svg" width="108" height="34"/></a></nav></header>`;
  const camelLogo = extractBrandLogo(camelUnderscoreHtml, 'https://example.com');
  assert(
    camelLogo && camelLogo.kind === 'image' && camelLogo.src === 'https://example.com/assets/gitee_logo.svg',
    'extractBrandLogo 正确识别 <nav> 内驼峰 brandLogo 与下划线 gitee_logo.svg'
  );

  // 无类名的 16x16 <svg> 放在 <button> 或搜索 <form> 中绝不被误抓
  const buttonAndFormNoiseHtml = `<header><a href="/dashboard">Gitee</a><button aria-label="Star"><svg width="16" height="16" viewBox="0 0 16 16"><path d="M8 1l2 5h5z"/></svg></button><form role="search"><svg width="16" height="16" viewBox="0 0 16 16"><circle cx="7" cy="7" r="5"/></svg><input type="search"/></form></header>`;
  assert(
    extractBrandLogo(buttonAndFormNoiseHtml, 'https://example.com') === null,
    'extractBrandLogo 过滤 <button> 与 <form> 内的无类名小尺寸 <svg>'
  );

  // applyBrowserProbeToAnalysis：browser-probe 抓到 media.brandLogos.light 时，覆盖静态误抓
  const mockAnalysis = {
    title: 'Gitee 社区版',
    measured: {},
    logos: [{ kind: 'inline-header-svg', ref: 'old' }],
    brandLogo: { kind: 'inline-svg', rawSvgs: ['<svg></svg>'], jsxSvgs: ['<svg />'] },
    layout: {},
  };
  applyBrowserProbeToAnalysis(mockAnalysis, {
    brandLogoSvgs: [
      { html: '<svg class="iconify icon-star" width="1em" height="1em"></svg>', width: 16, height: 16 },
    ],
    media: {
      brandLogos: {
        light: 'https://refact-baseline.runjs.cn/_next/static/media/logo-black.svg',
        dark: null,
        cssBackgroundLogos: [],
      },
    },
  });
  assert(
    mockAnalysis.brandLogo &&
      mockAnalysis.brandLogo.kind === 'image' &&
      mockAnalysis.brandLogo.src === 'https://refact-baseline.runjs.cn/_next/static/media/logo-black.svg',
    'applyBrowserProbeToAnalysis 过滤业务 SVG 后自动升级采用实测 media.brandLogos.light 品牌图'
  );

  // ==========================================================
  // 3. --proxy / 系统代理感知 + 本地代理转发 + 抓站失败显式报错
  // ==========================================================
  console.log('\n[3/4] 测试代理配置解析、本地代理转发与抓站失败显式报错...');

  assert(normalizeProxyUrl('127.0.0.1:7890') === 'http://127.0.0.1:7890', 'normalizeProxyUrl 自动补全裸 host:port 为 http://');
  assert(normalizeProxyUrl('socks5://127.0.0.1:1080/') === 'socks5://127.0.0.1:1080', 'normalizeProxyUrl 支持 socks5://');
  assert(normalizeProxyUrl('ftp://127.0.0.1:21') === null, 'normalizeProxyUrl 拒绝非法协议');

  const pwProxyAuth = toPlaywrightProxy('http://alice:p%40ss@127.0.0.1:7890');
  assert(
    pwProxyAuth &&
      pwProxyAuth.server === 'http://127.0.0.1:7890' &&
      pwProxyAuth.username === 'alice' &&
      pwProxyAuth.password === 'p@ss',
    'toPlaywrightProxy 将带认证代理 URL 拆分为 Playwright 规范 { server, username, password }'
  );
  const pwProxyPlain = toPlaywrightProxy('http://127.0.0.1:7890');
  assert(
    pwProxyPlain && pwProxyPlain.server === 'http://127.0.0.1:7890' && !('username' in pwProxyPlain),
    'toPlaywrightProxy 无认证代理仅输出 { server }'
  );

  const macScutilSample = `<dictionary> {
  ExceptionsList : <array> {
    0 : 127.0.0.1
    1 : localhost
    2 : *.local
    3 : 169.254/16
  }
  HTTPEnable : 1
  HTTPPort : 7890
  HTTPProxy : 127.0.0.1
  HTTPSEnable : 1
  HTTPSPort : 7890
  HTTPSProxy : 127.0.0.1
  SOCKSEnable : 1
  SOCKSPort : 7891
  SOCKSProxy : 127.0.0.1
}`;
  const parsedMac = parseMacOsSystemProxy(macScutilSample);
  assert(
    parsedMac &&
      parsedMac.httpProxy === 'http://127.0.0.1:7890' &&
      parsedMac.httpsProxy === 'http://127.0.0.1:7890' &&
      parsedMac.socksProxy === 'socks5://127.0.0.1:7891' &&
      parsedMac.exceptions.includes('*.local'),
    'parseMacOsSystemProxy 准确解析 scutil --proxy 的 HTTP/HTTPS/SOCKS 与 ExceptionsList'
  );
  assert(parseMacOsSystemProxy('<dictionary> {\n  HTTPEnable : 0\n}') === null, '未开启系统代理时返回 null');

  assert(isHostBypassed('localhost', []) === true, 'localhost 默认绕过自动代理');
  assert(isHostBypassed('127.0.0.1', []) === true, '127.0.0.1 默认绕过自动代理');
  assert(isHostBypassed('printer.local', ['*.local']) === true, '*.local 命中绕过规则');
  assert(isHostBypassed('refact-baseline.runjs.cn', ['*.local']) === false, '目标业务域名正常走代理');

  const pCli = resolveProxyConfig({
    proxy: 'http://127.0.0.1:8888',
    targetUrl: 'http://127.0.0.1:3000',
    env: { HTTPS_PROXY: 'http://127.0.0.1:9999' },
    systemProxyInfo: parsedMac,
  });
  assert(pCli && pCli.server === 'http://127.0.0.1:8888' && pCli.source === 'cli', '显式 --proxy 优先级最高');

  const pLoopback = resolveProxyConfig({
    targetUrl: 'http://127.0.0.1:18080/page',
    env: { HTTP_PROXY: 'http://127.0.0.1:9999' },
    systemProxyInfo: parsedMac,
  });
  assert(pLoopback === null, '无显式 --proxy 时本地 127.0.0.1 自动跳过环境变量与系统代理（零副作用）');

  const pEnv = resolveProxyConfig({
    targetUrl: 'https://refact-baseline.runjs.cn/git/demo',
    env: { HTTPS_PROXY: 'http://127.0.0.1:7897' },
    systemProxyInfo: parsedMac,
  });
  assert(pEnv && pEnv.server === 'http://127.0.0.1:7897' && pEnv.source === 'env', '环境变量 HTTPS_PROXY 优先于系统代理');

  const pNoProxy = resolveProxyConfig({
    targetUrl: 'https://internal.corp.local/app',
    env: { HTTPS_PROXY: 'http://127.0.0.1:7897', NO_PROXY: '*.corp.local' },
    systemProxyInfo: parsedMac,
  });
  assert(pNoProxy === null, '命中 NO_PROXY 时自动绕过代理');

  const pSys = resolveProxyConfig({
    targetUrl: 'https://refact-baseline.runjs.cn/git/demo',
    env: {},
    systemProxyInfo: parsedMac,
  });
  assert(pSys && pSys.server === 'http://127.0.0.1:7890' && pSys.source === 'system-macos', '自动感知 macOS 系统代理');

  const cliParsed = parseCliArgs(['node', 'onboard-product.js', '--id', 'demo', '--proxy', 'http://127.0.0.1:7890']);
  assert(cliParsed.proxy === 'http://127.0.0.1:7890', 'onboard-product.js parseCliArgs 支持 --proxy');
  const probeParsed = parseProbeCliArgs(['node', 'browser-probe.js', 'https://example.com', '--proxy=http://127.0.0.1:7890']);
  assert(probeParsed.proxy === 'http://127.0.0.1:7890', 'browser-probe.js parseProbeCliArgs 支持 --proxy=');

  // 本地真实 HTTP Proxy 端到端测试 fetchTextViaProxy
  let proxyHitCount = 0;
  const targetServer = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<html><title>ProxyTarget</title><body>Hello via proxy</body></html>');
  });
  await new Promise((r) => targetServer.listen(0, '127.0.0.1', r));
  const targetPort = targetServer.address().port;

  const proxyServer = http.createServer((req, res) => {
    proxyHitCount++;
    const u = new URL(req.url);
    const forward = http.request(
      { host: u.hostname, port: u.port || 80, path: u.pathname + u.search, method: req.method },
      (upRes) => {
        res.writeHead(upRes.statusCode || 200, upRes.headers);
        upRes.pipe(res);
      }
    );
    forward.on('error', (err) => {
      res.writeHead(502);
      res.end(err.message);
    });
    forward.end();
  });
  await new Promise((r) => proxyServer.listen(0, '127.0.0.1', r));
  const proxyPort = proxyServer.address().port;

  // 找一个未监听的本地端口用于模拟连接拒绝
  const closedServer = http.createServer();
  await new Promise((r) => closedServer.listen(0, '127.0.0.1', r));
  const deadPort = closedServer.address().port;
  await new Promise((r) => closedServer.close(r));

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-proxy-test-'));
  const tmpProductsDir = path.join(tmpDir, 'products');
  fs.mkdirSync(tmpProductsDir, { recursive: true });
  const cliTestId = `tmp-fail-probe-${Date.now()}`;
  const cliPackDir = path.join(REPO_ROOT, 'products', cliTestId);

  try {
    const proxiedRes = await fetchTextViaProxy(
      `http://127.0.0.1:${targetPort}/index.html`,
      `http://127.0.0.1:${proxyPort}`,
      { timeoutMs: 5000 }
    );
    assert(
      proxiedRes.ok && proxiedRes.text.includes('ProxyTarget') && proxyHitCount === 1,
      'fetchTextViaProxy 真实经由本地 HTTP 代理转发并成功拉取目标页'
    );

    const socksRes = await fetchTextViaProxy(
      'https://example.com',
      'socks5://127.0.0.1:1080',
      { timeoutMs: 3000 }
    );
    assert(
      !socksRes.ok && socksRes.unsupportedForNodeFetch === true,
      'SOCKS5 代理标记 unsupportedForNodeFetch=true 以便无缝回退 Playwright 浏览器代理'
    );

    // 本地真实 HTTPS CONNECT 隧道测试（含 IP 地址不抛 ERR_INVALID_ARG_VALUE + Basic 鉴权 + 信任 CA 完整 200 往返）
    let hasOpenSsl = false;
    try {
      execFileSync('openssl', ['version'], { stdio: 'ignore' });
      hasOpenSsl = true;
    } catch {
      hasOpenSsl = false;
    }
    if (hasOpenSsl) {
      const keyPath = path.join(tmpDir, 'tls-key.pem');
      const certPath = path.join(tmpDir, 'tls-cert.pem');
      execFileSync(
        'openssl',
        [
          'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
          '-keyout', keyPath, '-out', certPath, '-days', '1',
          '-subj', '/CN=localhost',
          '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1',
        ],
        { stdio: 'ignore' }
      );
      const httpsTarget = https.createServer(
        { key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) },
        (req, res) => {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end('<html><body>HTTPS_CONNECT_TUNNEL_OK</body></html>');
        }
      );
      const connectProxy = http.createServer((req, res) => {
        res.writeHead(400);
        res.end();
      });
      connectProxy.on('connect', (req, clientSocket, head) => {
        const expectedAuth = `Basic ${Buffer.from('alice:secret').toString('base64')}`;
        if (req.headers['proxy-authorization'] !== expectedAuth) {
          clientSocket.write('HTTP/1.1 407 Proxy Authentication Required\r\n\r\n');
          clientSocket.end();
          return;
        }
        const [h, p] = String(req.url || '').split(':');
        const upstream = net.connect(Number(p), h === 'localhost' ? '127.0.0.1' : h, () => {
          clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
          if (head && head.length) upstream.write(head);
          upstream.pipe(clientSocket);
          clientSocket.pipe(upstream);
        });
        upstream.on('error', () => clientSocket.destroy());
      });
      await new Promise((r) => httpsTarget.listen(0, '127.0.0.1', r));
      await new Promise((r) => connectProxy.listen(0, '127.0.0.1', r));
      const httpsPort = httpsTarget.address().port;
      const connectProxyPort = connectProxy.address().port;
      try {
        // 1) IP 目标不抛未捕获 ERR_INVALID_ARG_VALUE 崩溃
        const ipRes = await fetchTextViaProxy(
          `https://127.0.0.1:${httpsPort}/ip`,
          `http://alice:secret@127.0.0.1:${connectProxyPort}`,
          { timeoutMs: 4000 }
        );
        assert(
          typeof ipRes === 'object' && ipRes !== null && ipRes.ok === false && Boolean(ipRes.error),
          'fetchTextViaProxy 访问 IP 形式 HTTPS 目标优雅返回错误，不抛 ERR_INVALID_ARG_VALUE 崩溃'
        );

        // 2) 代理认证失败时优雅返回 407 拒绝信息
        const badAuthRes = await fetchTextViaProxy(
          `https://localhost:${httpsPort}/test`,
          `http://wrong:cred@127.0.0.1:${connectProxyPort}`,
          { timeoutMs: 4000 }
        );
        assert(
          !badAuthRes.ok && String(badAuthRes.error || '').includes('407'),
          'fetchTextViaProxy 代理认证失败时优雅返回 HTTP 407 拒绝错误'
        );

        // 3) 异步子进程挂载 NODE_EXTRA_CA_CERTS 验证完整 HTTPS CONNECT + Basic Auth + 200 正文往返
        const tunnelChild = await new Promise((resolve) => {
          const child = spawn(
            process.execPath,
            [
              '-e',
              `const { fetchTextViaProxy } = require(${JSON.stringify(path.join(REPO_ROOT, 'scripts', 'lib', 'proxy-utils.js'))});
               fetchTextViaProxy("https://localhost:${httpsPort}/ok", "http://alice:secret@127.0.0.1:${connectProxyPort}", { timeoutMs: 5000 })
                 .then(r => process.stdout.write(JSON.stringify(r)));`,
            ],
            { env: { ...process.env, NODE_EXTRA_CA_CERTS: certPath } }
          );
          let stdout = '';
          let stderr = '';
          child.stdout.on('data', (d) => (stdout += d));
          child.stderr.on('data', (d) => (stderr += d));
          child.on('close', (code) => resolve({ code, stdout, stderr }));
        });
        let tunnelJson = null;
        try {
          tunnelJson = JSON.parse(tunnelChild.stdout);
        } catch {
          tunnelJson = null;
        }
        assert(
          tunnelChild.code === 0 &&
            tunnelJson &&
            tunnelJson.ok === true &&
            tunnelJson.status === 200 &&
            String(tunnelJson.text || '').includes('HTTPS_CONNECT_TUNNEL_OK'),
          'fetchTextViaProxy 真实经由带认证 HTTP 代理建立 HTTPS CONNECT 隧道并成功读取 200 正文'
        );
      } finally {
        httpsTarget.close();
        connectProxy.close();
      }
    }

    // 真实无头 Chromium 端到端测试：认证代理透传 + Gitee 结构 DOM 渲染态 Logo 过滤
    if (isBrowserProbeAvailable()) {
      const mockGiteeHtml = `<!doctype html><html><head><title>Gitee Mock</title></head><body>
        <header style="height:54px;display:flex;align-items:center;padding:0 24px;">
          <nav style="display:flex;align-items:center;gap:16px;">
            <a href="/"><img src="/logo-black.svg" alt="gitee logo" width="108" height="34"/></a>
            <a href="/explore">开源</a>
          </nav>
          <div style="margin-left:auto;display:flex;gap:8px;">
            <button aria-label="Star"><svg class="iconify iconify--gitee icon-star" width="1em" height="1em" viewBox="0 0 16 16"><path d="M8 1l2 5h5l-4 3 1 5-4-3-4 3 1-5-4-3h5z"/></svg> Star 12</button>
            <button aria-label="Watch"><svg class="iconify iconify--gitee icon-eye" width="1em" height="1em" viewBox="0 0 16 16"><circle cx="8" cy="8" r="4"/></svg> Watch 3</button>
          </div>
        </header>
        <main style="padding:24px;"><h1>Repository Settings</h1></main>
      </body></html>`;
      const mockLogoSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="108" height="34" viewBox="0 0 108 34"><rect width="108" height="34" fill="#c71d23"/></svg>';
      const bwTarget = http.createServer((req, res) => {
        if (req.url === '/logo-black.svg') {
          res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
          res.end(mockLogoSvg);
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(mockGiteeHtml);
      });
      let authProxyHits = 0;
      const bwAuthProxy = http.createServer((req, res) => {
        const expectedAuth = `Basic ${Buffer.from('alice:secret').toString('base64')}`;
        if (req.headers['proxy-authorization'] !== expectedAuth) {
          res.writeHead(407, { 'Proxy-Authenticate': 'Basic realm="mdss"' });
          res.end('Proxy Auth Required');
          return;
        }
        authProxyHits++;
        const u = new URL(req.url);
        const up = http.request({ host: u.hostname, port: u.port || 80, path: u.pathname + u.search, method: req.method }, (ures) => {
          res.writeHead(ures.statusCode || 200, ures.headers);
          ures.pipe(res);
        });
        up.on('error', (err) => {
          res.writeHead(502);
          res.end(err.message);
        });
        up.end();
      });
      await new Promise((r) => bwTarget.listen(0, '127.0.0.1', r));
      await new Promise((r) => bwAuthProxy.listen(0, '127.0.0.1', r));
      const bwTargetPort = bwTarget.address().port;
      const bwProxyPort = bwAuthProxy.address().port;
      try {
        const probeRes = await probeUrlWithBrowser(`http://127.0.0.1:${bwTargetPort}/git/demo`, {
          proxy: `http://alice:secret@127.0.0.1:${bwProxyPort}`,
          timeoutMs: 15000,
        });
        assert(
          probeRes.ok && authProxyHits > 0,
          `browser-probe.js 无头 Chromium 经由带认证 HTTP 代理成功抓站 (hits: ${authProxyHits})`
        );
        const svgs = (probeRes.data && probeRes.data.brandLogoSvgs) || [];
        const lightLogo = probeRes.data && probeRes.data.media && probeRes.data.media.brandLogos && probeRes.data.media.brandLogos.light;
        assert(
          svgs.length === 0 && lightLogo === `http://127.0.0.1:${bwTargetPort}/logo-black.svg`,
          `browser-probe.js 无头渲染态过滤 icon-star/icon-eye 并精准识别顶栏品牌 <img> (${lightLogo})`
        );
      } finally {
        bwTarget.close();
        bwAuthProxy.close();
      }
    }

    // 函数级 onboardProduct：抓站失败时默认 Fail-Fast 中止（aborted=true、不落盘半成品目录、返回 urlFetchStatus.ok === false）
    const failPack = await onboardProduct({
      id: 'unreachable-demo',
      name: '不可达测试',
      url: `http://127.0.0.1:${deadPort}/`,
      productsDir: tmpProductsDir,
    });
    assert(
      failPack.urlFetchStatus && failPack.urlFetchStatus.requested === true && failPack.urlFetchStatus.ok === false,
      'onboardProduct 返回显式 urlFetchStatus.ok === false 与失败原因'
    );
    assert(
      failPack.aborted === true &&
        Array.isArray(failPack.failedSources) &&
        failPack.failedSources.some((s) => s.type === 'url') &&
        !fs.existsSync(path.join(tmpProductsDir, 'unreachable-demo')),
      'URL 抓取失败默认 Fail-Fast 中止且不落盘半成品 products/<id>/ 目录'
    );

    // HTTP 404 站点 Fail-Fast：模拟用户提供了返回 404 的 URL
    const server404 = await new Promise((resolve) => {
      const s = http.createServer((req, res) => {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<html><body><h1>404 Not Found</h1></body></html>');
      });
      s.listen(0, '127.0.0.1', () => resolve({ server: s, port: s.address().port }));
    });
    try {
      const pack404 = await onboardProduct({
        id: 'http404-demo',
        name: '404测试',
        url: `http://127.0.0.1:${server404.port}/missing-repo`,
        productsDir: tmpProductsDir,
      });
      assert(
        pack404.aborted === true &&
          pack404.urlFetchStatus &&
          pack404.urlFetchStatus.ok === false &&
          !fs.existsSync(path.join(tmpProductsDir, 'http404-demo')),
        '目标 URL 返回 HTTP 404 时立即 Fail-Fast 阻断且不生成半成品目录'
      );
    } finally {
      server404.server.close();
    }

    // Storybook URL 不可达时同样 Fail-Fast 且回滚新建目录
    const sbFailPack = await onboardProduct({
      id: 'sb-fail-demo',
      name: 'Storybook失败测试',
      storybookUrl: `http://127.0.0.1:${deadPort}/`,
      productsDir: tmpProductsDir,
    });
    assert(
      sbFailPack.aborted === true &&
        Array.isArray(sbFailPack.failedSources) &&
        sbFailPack.failedSources.some((s) => s.type === 'storybook') &&
        !fs.existsSync(path.join(tmpProductsDir, 'sb-fail-demo')),
      '官方 Storybook URL 不可达时 Fail-Fast 阻断且自动回滚半成品目录'
    );

    // 显式授权 allowPartialSources: true 时允许跳过失效源继续建档
    const partialOkPack = await onboardProduct({
      id: 'partial-ok-demo',
      name: '授权降级测试',
      url: `http://127.0.0.1:${deadPort}/`,
      allowPartialSources: true,
      productsDir: tmpProductsDir,
    });
    assert(
      partialOkPack.aborted === false &&
        Array.isArray(partialOkPack.failedSources) &&
        partialOkPack.failedSources.length === 1 &&
        fs.existsSync(path.join(tmpProductsDir, 'partial-ok-demo', 'manifest.json')),
      '显式传入 allowPartialSources: true 时按用户授权降级完成建档'
    );

    // CLI 级 onboard-product.js：显式传 --url 但 0 页抓成功时，严禁报“🎉 新建成功”、必须输出 [STOP_AND_ASK_USER] 且非零退出 2
    const cliProc = spawnSync(
      process.execPath,
      [
        path.join(REPO_ROOT, 'scripts', 'onboard-product.js'),
        '--id',
        cliTestId,
        '--name',
        'CLI失败测试',
        '--url',
        `http://127.0.0.1:${deadPort}/`,
      ],
      {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        env: { ...process.env, MDSS_DISABLE_SYSTEM_PROXY: '1' },
      }
    );
    assert(cliProc.status === 2, `CLI 抓站完全失败返回非零退出码 2 (实际: ${cliProc.status})`);
    assert(
      !String(cliProc.stdout || '').includes('新建成功'),
      'CLI 抓站失败时 stdout 绝不输出误导性的“新建成功”'
    );
    assert(
      String(cliProc.stderr || '').includes('[STOP_AND_ASK_USER]') &&
        String(cliProc.stderr || '').includes('线上站点抓取失败') &&
        String(cliProc.stderr || '').includes('--proxy') &&
        String(cliProc.stderr || '').includes('--cdp-url') &&
        !fs.existsSync(cliPackDir),
      'CLI 抓站失败时 stderr 输出 [STOP_AND_ASK_USER] 与排查指引，且不残留半成品目录'
    );

    // CLI 级 scan-repo.js：--storybook-url 不可达时同样返回退出码 2 与 [STOP_AND_ASK_USER]
    const scanFailProc = spawnSync(
      process.execPath,
      [
        path.join(REPO_ROOT, 'scripts', 'scan-repo.js'),
        '--repo',
        tmpDir,
        '--deep',
        '--storybook-url',
        `http://127.0.0.1:${deadPort}/`,
      ],
      {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        env: { ...process.env, MDSS_DISABLE_SYSTEM_PROXY: '1' },
      }
    );
    assert(
      scanFailProc.status === 2 && String(scanFailProc.stderr || '').includes('[STOP_AND_ASK_USER]'),
      `scan-repo.js 遇到失效 --storybook-url 返回退出码 2 与 [STOP_AND_ASK_USER] (实际: ${scanFailProc.status})`
    );
  } finally {
    targetServer.close();
    proxyServer.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
    if (fs.existsSync(cliPackDir)) {
      fs.rmSync(cliPackDir, { recursive: true, force: true });
    }
  }

  // ==========================================================
  // 4. 所有产品 .storybook/main.ts 依赖 alias 完整性校验
  // ==========================================================
  console.log('\n[4/4] 检查所有产品档案 .storybook/main.ts 的 @radix-ui/react-select 与 echarts alias...');
  const productsRoot = path.join(REPO_ROOT, 'products');
  const sbMainFiles = fs
    .readdirSync(productsRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
    .map((d) => ({
      id: d.name,
      file: path.join(productsRoot, d.name, '.storybook', 'main.ts'),
    }))
    .filter((item) => fs.existsSync(item.file));

  assert(sbMainFiles.length >= 4, `扫描到 ${sbMainFiles.length} 个产品级 Storybook main.ts`);
  for (const item of sbMainFiles) {
    const src = fs.readFileSync(item.file, 'utf8');
    assert(
      src.includes('"@radix-ui/react-select"') && src.includes('echarts: wbMod("echarts")'),
      `products/${item.id}/.storybook/main.ts 已配置 @radix-ui/react-select 与 echarts alias`
    );
  }

  console.log('\n====================================================');
  console.log(`🏁 专项离线测试结果: ${passCount} 通过, ${failCount} 失败`);
  console.log('====================================================');
  if (failCount > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('❌ 测试执行异常:', err);
  process.exit(1);
});
