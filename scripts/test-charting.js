#!/usr/bin/env node

/**
 * MDSS 图表组件策略改造专项自动化测试套件（零浏览器进程）
 * ============================================================
 * 覆盖：
 *   1. scan-repo.js 图表库识别、默认回退 echarts 与 --emit-pack 输出
 *   2. browser-probe.js 远程脚本地址 / DOM 指纹 / 源站固定色盘 vs Token 模式识别
 *   3. onboard-product.js 静态 HTML 图表探测透传
 *   4. verify-page.js 源站固定色盘放行 vs 未声明野 Hex 拦截双向校验
 *   5. preview-page.js --build 多栈打包（react-tailwind + ProductChart、--repo 异构宿主依赖挂载、html 本地 echarts.min.js 兜底）
 *   6. core/adapters/registry.json 4 个缓存运行时预置 echarts 校验
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const { scanRepository, detectStackFromPackageJson } = require('./scan-repo');
const { detectChartingFromSignals, detectChartingFromHtml } = require('./browser-probe');
const { verifyPageContent, loadProductChartingPolicy } = require('./verify-page');
const { parseArgs, resolveHostRepoNodeModules, buildStaticHtmlPreview } = require('./preview-page');
const adapters = require('./lib/adapters');

let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (cond) {
    console.log(`  ✅ PASS: ${msg}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${msg}`);
    failed++;
  }
}

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

console.log('====================================================');
console.log('🚀 开始执行 MDSS 图表组件策略专项测试（无浏览器模式）');
console.log('====================================================\n');

// ---------------------------------------------------------------------------
// 1. scan-repo.js 图表库识别与 --emit-pack
// ---------------------------------------------------------------------------
console.log('[1/6] 测试 scan-repo.js 图表库识别与宿主档案生成...');
{
  const det1 = detectStackFromPackageJson({
    name: 'biz-dashboard',
    dependencies: {
      react: '^18.2.0',
      recharts: '^2.12.0',
      '@ant-design/charts': '^2.0.0',
      '@nivo/line': '^0.87.0',
    },
  });
  assert(
    det1.chartLibraries.includes('recharts') &&
      det1.chartLibraries.includes('@ant-design/charts') &&
      det1.chartLibraries.includes('@nivo'),
    `识别多款宿主图表库 (${det1.chartLibraries.join(', ')})`
  );

  const det2 = detectStackFromPackageJson({
    name: 'plain-app',
    dependencies: { vue: '^3.5.0' },
  });
  assert(det2.chartLibraries.length === 0, '无图表库时 chartLibraries 为空数组');

  const tmpRepo = makeTempDir('mdss-test-scan-chart-');
  try {
    fs.writeFileSync(
      path.join(tmpRepo, 'package.json'),
      JSON.stringify({ name: 'host-echarts-app', dependencies: { react: '^18.3.1', 'chart.js': '^4.4.0' } }),
      'utf8'
    );
    const { profile, emittedDir } = scanRepository(tmpRepo, { emitPack: true });
    assert(profile.charting.library === 'chart.js' && !profile.charting.isFallback, 'scanRepository 准确记录宿主主图表库 chart.js');
    const hostMd = fs.readFileSync(path.join(emittedDir, 'host-components.md'), 'utf8');
    const rulesMd = fs.readFileSync(path.join(emittedDir, 'rules.md'), 'utf8');
    assert(hostMd.includes('chart.js') && hostMd.includes('--repo'), 'host-components.md 写入宿主图表库与 --repo 提示');
    assert(rulesMd.includes('严禁手写 SVG 统计图表'), 'rules.md 写入图表库优先铁律');
  } finally {
    fs.rmSync(tmpRepo, { recursive: true, force: true });
  }

  const tmpFallbackRepo = makeTempDir('mdss-test-scan-fallback-');
  try {
    fs.writeFileSync(
      path.join(tmpFallbackRepo, 'package.json'),
      JSON.stringify({ name: 'no-chart-app', dependencies: { react: '^18.3.1' } }),
      'utf8'
    );
    const { profile } = scanRepository(tmpFallbackRepo, { emitPack: false });
    assert(profile.charting.library === 'echarts' && profile.charting.isFallback === true, '无图表库时默认回退 echarts 且 isFallback=true');
  } finally {
    fs.rmSync(tmpFallbackRepo, { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------------------
// 2. browser-probe.js 远程脚本地址、DOM 指纹与源站固定色盘识别
// ---------------------------------------------------------------------------
console.log('\n[2/6] 测试 browser-probe.js 图表库指纹与固定色盘探测...');
{
  const sig1 = detectChartingFromSignals({
    scriptUrls: [
      'https://cdn.example.com/vendor/jquery.min.js',
      'https://cdn.jsdelivr.net/npm/echarts@5.6.0/dist/echarts.min.js',
    ],
    globals: ['echarts'],
    domFingerprints: ['[_echarts_instance_]'],
    chartColors: ['#2563EB', 'rgb(16, 185, 129)', '#ffffff', '#000000', '#2563eb', '#f59e0b'],
    usesCssVars: false,
  });
  assert(sig1.library === 'echarts', `识别主库 echarts (实际: ${sig1.library})`);
  assert(
    sig1.scriptUrl === 'https://cdn.jsdelivr.net/npm/echarts@5.6.0/dist/echarts.min.js',
    '精准提取源站远程图表脚本 URL'
  );
  assert(sig1.colorMode === 'fixed', '检测到非变量写死图表色号时 colorMode=fixed');
  assert(
    JSON.stringify(sig1.fixedPalette) === JSON.stringify(['#2563eb', '#10b981', '#f59e0b']),
    `固定色盘过滤中性黑白并去重归一化 (${JSON.stringify(sig1.fixedPalette)})`
  );

  const sig2 = detectChartingFromSignals({
    scriptUrls: ['https://code.highcharts.com/highcharts.js'],
    domFingerprints: ['.highcharts-container'],
    chartColors: ['#3b82f6'],
    usesCssVars: true,
  });
  assert(sig2.library === 'highcharts', '识别 Highcharts 脚本与容器指纹');
  assert(sig2.colorMode === 'token' && sig2.fixedPalette.length === 0, '图表使用 CSS 变量时归类为 token 模式');

  const sigEmpty = detectChartingFromSignals({});
  assert(sigEmpty.library === null && sigEmpty.colorMode === 'token', '无图表页面返回 library=null, colorMode=token');

  const htmlRes = detectChartingFromHtml(
    `<html><head><script src="/assets/vendor/chart.umd.min.js"></script></head><body><div class="recharts-wrapper"></div></body></html>`,
    'https://analytics.example.com/dashboard'
  );
  assert(
    htmlRes.detectedLibraries.includes('chart.js') && htmlRes.detectedLibraries.includes('recharts'),
    `静态 HTML 回退同时识别脚本 chart.js 与 DOM 指纹 recharts (${htmlRes.detectedLibraries.join(', ')})`
  );
  assert(
    htmlRes.scriptUrl === 'https://analytics.example.com/assets/vendor/chart.umd.min.js',
    '静态 HTML 相对路径 script src 正确解析为绝对远程 URL'
  );
}

// ---------------------------------------------------------------------------
// 3. verify-page.js 双向颜色门禁（源站固定色盘放行 vs 野 Hex 拦截）
// ---------------------------------------------------------------------------
console.log('\n[3/6] 测试 verify-page.js 源站固定色盘放行与野 Hex 拦截...');
{
  const chartPageWithFixedHex = `
import * as React from "react";
import { ProductChart } from "@/components/ui/chart";
export default function AnalyticsPage() {
  const option = {
    color: ["#1a73e8", "#34a853"],
    series: [{ type: "line", data: [10, 20, 30] }],
  };
  return (
    <main className="p-6 bg-background text-foreground">
      <h1 className="text-heading font-emphasis">流量趋势</h1>
      <ProductChart option={option} fixedPalette={["#1a73e8", "#34a853"]} />
    </main>
  );
}
`;

  // 3.1 源站固定色盘模式 + 色号在白名单内 -> 放行
  const resAllowFixed = verifyPageContent(chartPageWithFixedHex, {
    filePath: 'page.tsx',
    productId: 'moark',
    stack: 'react-tailwind',
    allowCustomShell: true,
    chartPolicy: { colorMode: 'fixed', fixedPalette: ['#1a73e8', '#34a853'] },
  });
  const hexFindingsAllow = resAllowFixed.findings.filter((f) => f.rule === 'raw-hex-color');
  assert(hexFindingsAllow.length === 0, '源站固定色盘模式放行已登记的 fixedPalette 色号');

  // 3.2 Token 模式（默认）下出现硬编码图表 Hex -> 拦截
  const resBlockToken = verifyPageContent(chartPageWithFixedHex, {
    filePath: 'page.tsx',
    productId: 'moark',
    stack: 'react-tailwind',
    allowCustomShell: true,
    chartPolicy: { colorMode: 'token', fixedPalette: [] },
  });
  const hexFindingsBlockToken = resBlockToken.findings.filter((f) => f.rule === 'raw-hex-color');
  assert(hexFindingsBlockToken.length > 0, 'Token 模式下精准拦截图表配置中的硬编码野 Hex');

  // 3.3 源站固定色盘模式下混入未登记的野 Hex -> 拦截
  const chartPageWithRogueHex = chartPageWithFixedHex.replace('#34a853', '#ff00aa');
  const resBlockRogue = verifyPageContent(chartPageWithRogueHex, {
    filePath: 'page.tsx',
    productId: 'moark',
    stack: 'react-tailwind',
    allowCustomShell: true,
    chartPolicy: { colorMode: 'fixed', fixedPalette: ['#1a73e8', '#34a853'] },
  });
  const hexFindingsRogue = resBlockRogue.findings.filter((f) => f.rule === 'raw-hex-color');
  assert(
    hexFindingsRogue.length > 0 && hexFindingsRogue[0].message.includes('#ff00aa'),
    '源站固定色盘模式下依然精准拦截未登记的野 Hex (#ff00aa)'
  );

  // 3.4 从模拟产品目录 manifest.json 加载策略
  const tmpProductsRoot = makeTempDir('mdss-test-policy-');
  try {
    const prodDir = path.join(tmpProductsRoot, 'products', 'demo-fixed');
    fs.mkdirSync(prodDir, { recursive: true });
    fs.writeFileSync(
      path.join(prodDir, 'manifest.json'),
      JSON.stringify({
        id: 'demo-fixed',
        chartLibrary: 'echarts',
        charting: { colorMode: 'fixed', fixedPalette: ['#2563EB', '#10B981'] },
      }),
      'utf8'
    );
    const loaded = loadProductChartingPolicy('demo-fixed', tmpProductsRoot);
    assert(
      loaded.colorMode === 'fixed' && loaded.fixedPalette.has('#2563eb') && loaded.fixedPalette.has('#10b981'),
      'loadProductChartingPolicy 正确从 manifest.json 加载并归一化固定色盘'
    );
  } finally {
    fs.rmSync(tmpProductsRoot, { recursive: true, force: true });
  }

  // 3.5 8位/3位 Hex、Recharts/Chart.js 常见颜色属性与同行多色值检测
  const advancedHexCases = `
import React from "react";
export default function ChartEdgePage() {
  const colors = [
    '#ff00aa', '#00ffaa',
  ];
  const cfg = {
    areaStyle: { color: '#2563eb80' },
    pointBackgroundColor: '#f0a',
  };
  return <Line stroke="#1a73e8" fill="#1a73e833" />;
}
`;
  const resAdvToken = verifyPageContent(advancedHexCases, {
    filePath: 'edge.tsx',
    productId: 'moark',
    stack: 'react-tailwind',
    allowCustomShell: true,
    chartPolicy: { colorMode: 'token', fixedPalette: [] },
  });
  const advTokenFinding = resAdvToken.findings.find((f) => f.rule === 'raw-hex-color');
  assert(
    Boolean(advTokenFinding && /发现 4 处/.test(advTokenFinding.message)),
    `Token 模式精准拦截 8位/3位 Hex、stroke/fill/pointBackgroundColor 与同行多色值 (${advTokenFinding ? advTokenFinding.message : 'none'})`
  );

  // 源站固定色盘下，已登记色号的 8 位透明度衍生（#2563eb80 / #1a73e833）放行，未登记的 #ff00aa / #f0a 仍拦截
  const resAdvFixed = verifyPageContent(advancedHexCases, {
    filePath: 'edge.tsx',
    productId: 'moark',
    stack: 'react-tailwind',
    allowCustomShell: true,
    chartPolicy: { colorMode: 'fixed', fixedPalette: ['#2563eb', '#1a73e8'] },
  });
  const advFixedFinding = resAdvFixed.findings.find((f) => f.rule === 'raw-hex-color');
  assert(
    Boolean(advFixedFinding && /发现 2 处/.test(advFixedFinding.message)),
    `Fixed 模式放行已登记基色的 8 位透明度变体，同时拦截未登记的 3/6 位野 Hex (${advFixedFinding ? advFixedFinding.message : 'none'})`
  );

  // 3.6 browser-probe 版本号脚本 URL、8位 Hex 与 CSS4 空格 rgb() 识别
  const probeEdge = detectChartingFromSignals({
    scriptUrls: ['https://static.example.com/vendor/echarts-5.6.0.esm.min.js'],
    chartColors: ['#2563ebcc', 'rgb(16 185 129 / 0.9)', '#ff00aa10'],
    usesCssVars: false,
  });
  assert(
    probeEdge.library === 'echarts' && probeEdge.scriptUrl === 'https://static.example.com/vendor/echarts-5.6.0.esm.min.js',
    'browser-probe 识别带版本号与 .esm.min.js 的远程图表脚本'
  );
  assert(
    JSON.stringify(probeEdge.fixedPalette) === JSON.stringify(['#2563eb', '#10b981']),
    `browser-probe 归一化 8位 Hex 与空格 rgb() 并过滤低透明度 (${JSON.stringify(probeEdge.fixedPalette)})`
  );
}

// ---------------------------------------------------------------------------
// 4. core/adapters/registry.json 缓存运行时预置 echarts 校验
// ---------------------------------------------------------------------------
console.log('\n[4/6] 校验 core/adapters/registry.json 缓存运行时预置 echarts...');
{
  const cachedStacks = ['vue-tailwind', 'vue-element-plus', 'vue-antd', 'react-antd'];
  for (const sid of cachedStacks) {
    const meta = adapters.resolveStack(sid);
    assert(
      Boolean(meta.previewRuntime && meta.previewRuntime.packages && meta.previewRuntime.packages.echarts),
      `${sid} 缓存运行时已预置 echarts (${meta.previewRuntime?.packages?.echarts})`
    );
  }
}

// ---------------------------------------------------------------------------
// 5. preview-page.js 参数解析、HTML 本地 echarts.min.js 兜底与 --repo 宿主挂载
// ---------------------------------------------------------------------------
console.log('\n[5/6] 测试 preview-page.js --repo 解析与 HTML 栈离线兜底...');
{
  const parsed1 = parseArgs(['node', 'preview-page.js', 'page.tsx', '--product', 'moark', '--repo', '/tmp/host-app', '--build']);
  assert(parsed1.repo === '/tmp/host-app' && parsed1.build === true, 'parseArgs 支持 --repo <dir>');
  const parsed2 = parseArgs(['node', 'preview-page.js', 'page.tsx', '--repo=/tmp/host-app2']);
  assert(parsed2.repo === '/tmp/host-app2', 'parseArgs 支持 --repo=<dir>');

  const tmpHtmlDir = makeTempDir('mdss-test-html-chart-');
  try {
    const htmlFile = path.join(tmpHtmlDir, 'index.html');
    fs.writeFileSync(
      htmlFile,
      `<!DOCTYPE html><html><head><link rel="stylesheet" href="./vanilla-tokens.css" /><script src="https://cdn.example.com/custom-chart.js"></script><script src="./echarts.min.js"></script></head><body><div id="chart"></div></body></html>`,
      'utf8'
    );
    const built = buildStaticHtmlPreview({ file: htmlFile, product: 'moark' });
    assert(fs.existsSync(built.indexHtml), 'html 栈 --build 产出 preview/index.html');
    assert(
      fs.existsSync(path.join(built.outDir, 'echarts.min.js')),
      'html 栈引用 ./echarts.min.js 时自动复制 workbench 预置离线兜底副本'
    );
    const builtHtml = fs.readFileSync(built.indexHtml, 'utf8');
    assert(
      builtHtml.includes('https://cdn.example.com/custom-chart.js'),
      'html 栈完整保留远程图表库脚本地址'
    );
    // 5.2 纯远程 CDN 引用不应冗余复制本地 echarts.min.js
    const tmpRemoteOnly = makeTempDir('mdss-test-html-remote-only-');
    try {
      const remoteHtml = path.join(tmpRemoteOnly, 'index.html');
      fs.writeFileSync(
        remoteHtml,
        `<!DOCTYPE html><html><head><script src="https://cdn.jsdelivr.net/npm/echarts@5/dist/echarts.min.js"></script></head><body><div id="chart"></div></body></html>`,
        'utf8'
      );
      const builtRemote = buildStaticHtmlPreview({ file: remoteHtml, product: 'moark' });
      assert(
        !fs.existsSync(path.join(builtRemote.outDir, 'echarts.min.js')),
        'html 栈仅引用远程 CDN echarts.min.js 时不冗余复制本地副本'
      );
    } finally {
      fs.rmSync(tmpRemoteOnly, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(tmpHtmlDir, { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------------------
// 6. preview-page.js --build 真实 Vite 编译验证（ProductChart + --repo 异构包）
// ---------------------------------------------------------------------------
console.log('\n[6/6] 测试 preview-page.js --build 真实打包（零浏览器启动）...');
{
  const tmpWork = makeTempDir('mdss-test-preview-build-');
  try {
    // 6.1 模拟一个含异构图表库（含 package.json exports 子路径）与 monorepo 子包的 Brownfield 宿主仓库
    const mockHostRepo = path.join(tmpWork, 'mock-host-repo');
    const mockSubApp = path.join(mockHostRepo, 'apps', 'web');
    const mockPkgDir = path.join(mockHostRepo, 'node_modules', 'mock-host-chartlib');
    fs.mkdirSync(path.join(mockPkgDir, 'dist'), { recursive: true });
    fs.mkdirSync(mockSubApp, { recursive: true });
    fs.writeFileSync(
      path.join(mockHostRepo, 'package.json'),
      JSON.stringify({ name: 'mock-host-repo', dependencies: { 'mock-host-chartlib': '1.0.0' } }),
      'utf8'
    );
    fs.writeFileSync(
      path.join(mockPkgDir, 'package.json'),
      JSON.stringify({
        name: 'mock-host-chartlib',
        type: 'module',
        exports: {
          '.': './dist/index.mjs',
          './auto': './dist/auto-entry.mjs',
        },
      }),
      'utf8'
    );
    fs.writeFileSync(
      path.join(mockPkgDir, 'dist', 'index.mjs'),
      `export function getChartLabel() { return "MockHostChartLib-OK"; }\n`,
      'utf8'
    );
    fs.writeFileSync(
      path.join(mockPkgDir, 'dist', 'auto-entry.mjs'),
      `export const autoChartTag = "SubpathExports-OK";\n`,
      'utf8'
    );

    const resolvedHost = resolveHostRepoNodeModules(mockHostRepo);
    assert(Boolean(resolvedHost && resolvedHost.nmDir.endsWith('node_modules')), 'resolveHostRepoNodeModules 正确定位宿主 node_modules');
    const resolvedMonorepoSub = resolveHostRepoNodeModules(mockSubApp);
    assert(
      Boolean(resolvedMonorepoSub && resolvedMonorepoSub.nmDir === resolvedHost.nmDir),
      'resolveHostRepoNodeModules 支持 monorepo 子包向上定位根 node_modules'
    );

    // 6.2 页面同时使用 MDSS 默认 <ProductChart /> 与宿主异构包（含 exports 子路径 ./auto）
    const pageDir = path.join(tmpWork, 'chart-page');
    fs.mkdirSync(pageDir, { recursive: true });
    const pageFile = path.join(pageDir, 'page.tsx');
    fs.writeFileSync(
      pageFile,
      `import * as React from "react";
import { ProductChart } from "@/components/ui/chart";
import { getChartLabel } from "mock-host-chartlib";
import { autoChartTag } from "mock-host-chartlib/auto";

export default function ChartVerifyPage() {
  const option = {
    xAxis: { type: "category", data: ["Mon", "Tue", "Wed"] },
    yAxis: { type: "value" },
    series: [{ type: "bar", data: [120, 200, 150] }],
  };
  return (
    <main className="p-6 bg-background text-foreground">
      <h1>{getChartLabel()} - {autoChartTag}</h1>
      <ProductChart option={option} height={240} />
    </main>
  );
}
`,
      'utf8'
    );

    const buildRes = spawnSync(
      process.execPath,
      [
        path.join(REPO_ROOT, 'scripts', 'preview-page.js'),
        pageFile,
        '--product',
        'moark',
        '--stack',
        'react-tailwind',
        '--repo',
        mockSubApp,
        '--build',
      ],
      { encoding: 'utf8', cwd: REPO_ROOT }
    );
    assert(
      buildRes.status === 0,
      `preview-page.js --build --repo (monorepo + exports 子路径) 编译打包通过 (exit=${buildRes.status}${buildRes.status !== 0 ? ', err=' + (buildRes.stderr || buildRes.stdout).slice(0, 200) : ''})`
    );
    const outHtml = path.join(pageDir, 'preview', 'index.html');
    assert(fs.existsSync(outHtml), 'preview-page.js --build 产出 preview/index.html');
  } finally {
    fs.rmSync(tmpWork, { recursive: true, force: true });
  }
}

console.log('\n====================================================');
console.log(`🏁 图表策略专项测试结果: ${passed} 通过, ${failed} 失败`);
console.log('====================================================');
process.exit(failed > 0 ? 1 : 0);
