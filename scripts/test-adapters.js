#!/usr/bin/env node

/**
 * MDSS Multi-Stack Output Adapters 端到端自动化测试套件
 * ============================================================
 * 覆盖：
 *   1. 注册表与别名归一化 (core/adapters/registry.json + scripts/lib/adapters.js)
 *   2. 递归 Token 解析与 4 种桥接产物编译 + --check 漂移校验 (compile-pack.js)
 *   3. 存量仓库技术栈推断 (scan-repo.js)
 *   4. 单入口多栈检索与 --dense <= 35 行门禁 + bundle 拦截 (mdss-build.js)
 *   5. 多栈静态质检（合规放行 + 精准拦截 + preview/ 排除 + Vue 泛型零误报）(verify-page.js)
 *   6. 多栈预览适配（html 静态构建 / nextjs alias 构建 / vue & antd 优雅降级）(preview-page.js)
 *   7. 单一参考栈真源守卫 (evolve-pack.js) + init-agent --stack + mcp-server stack 透传
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const adapters = require('./lib/adapters');
const { compileProductPack, resolveTokenValue } = require('./compile-pack');
const { scanRepository } = require('./scan-repo');
const { verifyTarget, verifyPageContent } = require('./verify-page');
const { promoteAsset } = require('./evolve-pack');
const { generateRulesContent } = require('./init-agent');
const { handleToolCall } = require('./mcp-server');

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

function assertThrows(fn, expectedSubstring, msg) {
  try {
    fn();
    console.error(`  ❌ FAIL: ${msg} (未抛出预期异常)`);
    failed++;
  } catch (err) {
    const text = String(err && err.message ? err.message : err);
    if (!expectedSubstring || text.includes(expectedSubstring)) {
      console.log(`  ✅ PASS: ${msg}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${msg} (异常信息不含 "${expectedSubstring}"，实际: ${text})`);
      failed++;
    }
  }
}

function copyDirSync(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDirSync(s, d);
    else fs.copyFileSync(s, d);
  }
}

const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-test-adapters-'));

try {
  console.log('====================================================');
  console.log('🚀 开始执行 MDSS 多技术栈输出适配器端到端自动化测试');
  console.log('====================================================');

  // ------------------------------------------------------------------
  // [1/7] 注册表与别名归一化
  // ------------------------------------------------------------------
  console.log('\n[1/7] 测试适配器注册表与别名归一化...');
  const stacks = adapters.listStacks();
  assert(stacks.length === 7, `注册表包含全部 7 个标准技术栈 (实际: ${stacks.length})`);
  assert(adapters.resolveStack('react').id === 'react-tailwind', '别名 react -> react-tailwind');
  assert(adapters.resolveStack('next').id === 'nextjs', '别名 next -> nextjs');
  assert(adapters.resolveStack('vanilla').id === 'html', '别名 vanilla -> html');
  assert(adapters.resolveStack('vue3').id === 'vue-tailwind', '别名 vue3 -> vue-tailwind');
  assert(adapters.resolveStack('element-plus').id === 'vue-element-plus', '别名 element-plus -> vue-element-plus');
  assert(adapters.resolveStack('antdv').id === 'vue-antd', '别名 antdv -> vue-antd');
  assert(adapters.resolveStack('antd').id === 'react-antd', '别名 antd -> react-antd');
  assertThrows(
    () => adapters.resolveStack('angular-material'),
    '不支持的技术栈',
    '非法技术栈名抛出清晰报错'
  );

  // ------------------------------------------------------------------
  // [2/7] 递归 Token 解析与 4 种桥接产物编译 + --check 漂移校验
  // ------------------------------------------------------------------
  console.log('\n[2/7] 测试递归 Token 解析、桥接编译与漂移校验...');
  const tmpProducts = path.join(tmpBase, 'products');
  copyDirSync(path.join(REPO_ROOT, 'products', 'moark'), path.join(tmpProducts, 'moark'));
  copyDirSync(path.join(REPO_ROOT, 'products', 'accordee'), path.join(tmpProducts, 'accordee'));

  const moarkRes = compileProductPack('moark', { productsDir: tmpProducts, stack: 'all' });
  const moarkAdaptersDir = path.join(tmpProducts, 'moark', 'generated', 'adapters');
  assert(Boolean(moarkRes.outputs.adapters), 'compile-pack --stack all 返回 adapters 产物映射');

  // 2.1 antd-theme.json
  const antdJsonRaw = fs.readFileSync(path.join(moarkAdaptersDir, 'antd-theme.json'), 'utf8');
  const antdTheme = JSON.parse(antdJsonRaw);
  assert(!antdJsonRaw.includes('var('), 'antd-theme.json 不含任何未展开的 var() 引用');
  assert(/^#[0-9a-f]{6}$/i.test(antdTheme.light.token.colorPrimary), `antd light.colorPrimary 为合法静态 Hex (${antdTheme.light.token.colorPrimary})`);
  assert(/^#[0-9a-f]{6}$/i.test(antdTheme.light.token.colorSuccess), `antd light.colorSuccess 已从 var(--green-600) 递归展开为静态 Hex (${antdTheme.light.token.colorSuccess})`);
  assert(typeof antdTheme.light.token.borderRadius === 'number', `antd borderRadius 为纯数字 (${antdTheme.light.token.borderRadius})`);
  assert(Boolean(antdTheme.dark && /^#[0-9a-f]{6}$/i.test(antdTheme.dark.token.colorBgBase)), 'antd-theme.json 包含 dark 模式且色值为静态 Hex');

  // 2.2 element-plus.css
  const epCss = fs.readFileSync(path.join(moarkAdaptersDir, 'element-plus.css'), 'utf8');
  assert(epCss.includes('--el-color-primary:'), 'element-plus.css 包含 --el-color-primary');
  assert(
    epCss.includes('--el-color-primary-light-3:') &&
      epCss.includes('--el-color-primary-light-5:') &&
      epCss.includes('--el-color-primary-light-7:') &&
      epCss.includes('--el-color-primary-light-8:') &&
      epCss.includes('--el-color-primary-light-9:') &&
      epCss.includes('--el-color-primary-dark-2:'),
    'element-plus.css 包含完整 -light-3/5/7/8/9 与 -dark-2 派生色阶'
  );
  assert(epCss.includes('html.dark {'), 'element-plus.css 包含 html.dark 暗色覆写块');
  assert(!epCss.includes('var(--green-600)'), 'element-plus.css 零未展开基元变量');

  // 2.3 vanilla-tokens.css
  const vanillaCss = fs.readFileSync(path.join(moarkAdaptersDir, 'vanilla-tokens.css'), 'utf8');
  assert(!vanillaCss.includes('var(--green-600)') && !vanillaCss.includes('var(--radius-sm)'), 'vanilla-tokens.css 零未展开的外部基元变量引用');
  assert(vanillaCss.includes('--primary: hsl('), 'vanilla-tokens.css 已将裸 HSL 三元组转为标准 hsl() 语法');

  // 2.4 shell-config.json (用 accordee 测真实导航提取)
  compileProductPack('accordee', { productsDir: tmpProducts, stack: 'vue-element-plus' });
  const accShell = JSON.parse(
    fs.readFileSync(path.join(tmpProducts, 'accordee', 'generated', 'adapters', 'shell-config.json'), 'utf8')
  );
  assert(Boolean(accShell.layout && accShell.layout.archetype), `shell-config.json 包含真实 archetype (${accShell.layout.archetype})`);
  assert(Array.isArray(accShell.navItems) && accShell.navItems.length > 0, `shell-config.json 提取到真实导航项 (${accShell.navItems.length} 项)`);

  // 2.5 --check 漂移校验
  compileProductPack('moark', { productsDir: tmpProducts, checkOnly: true });
  assert(true, 'compile-pack --check 对未篡改的已生成适配器产物放行');
  fs.appendFileSync(path.join(moarkAdaptersDir, 'element-plus.css'), '\n/* drift */\n', 'utf8');
  assertThrows(
    () => compileProductPack('moark', { productsDir: tmpProducts, checkOnly: true }),
    '产物漂移',
    'compile-pack --check 精准捕获已存在适配器产物的漂移'
  );

  // 2.6 resolveTokenValue 嵌套括号 fallback 与循环引用边界
  assert(
    resolveTokenValue('var(--exists, hsl(221 83% 53%))', { '--exists': '#ff0000' }) === '#ff0000',
    'resolveTokenValue 正确处理含嵌套括号的 fallback 且不残留多余右括号'
  );
  assert(
    resolveTokenValue('var(--missing, var(--green-600))', { '--green-600': '142 76% 36%' }) === '142 76% 36%',
    'resolveTokenValue 正确递归展开嵌套 var() fallback'
  );
  assert(
    resolveTokenValue('var(--a)', { '--a': 'var(--b)', '--b': 'var(--a)' }) === 'var(--a)',
    'resolveTokenValue 遇到循环引用安全中止不死循环'
  );

  // ------------------------------------------------------------------
  // [3/7] scan-repo.js 仓库技术栈推断
  // ------------------------------------------------------------------
  console.log('\n[3/7] 测试 scan-repo.js 多技术栈自动推断...');
  const mockRepos = [
    { name: 'mock-vue-ep', deps: { vue: '^3.4.0', 'element-plus': '^2.7.0' }, expected: 'vue-element-plus' },
    { name: 'mock-vue-antd', deps: { vue: '^3.4.0', 'ant-design-vue': '^4.2.0' }, expected: 'vue-antd' },
    { name: 'mock-vue-tw', deps: { vue: '^3.4.0', tailwindcss: '^3.4.0' }, expected: 'vue-tailwind' },
    { name: 'mock-react-antd', deps: { react: '^18.2.0', antd: '^5.18.0' }, expected: 'react-antd' },
    { name: 'mock-next', deps: { next: '^14.2.0', react: '^18.2.0', tailwindcss: '^3.4.0' }, expected: 'nextjs' },
    { name: 'mock-react-tw', deps: { react: '^18.2.0', tailwindcss: '^3.4.0' }, expected: 'react-tailwind' },
    { name: 'mock-html', deps: {}, expected: 'html' },
  ];
  for (const mr of mockRepos) {
    const dir = path.join(tmpBase, mr.name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: mr.name, dependencies: mr.deps }), 'utf8');
    const { profile } = scanRepository(dir, { emitPack: false });
    assert(profile.mdssStack === mr.expected, `${mr.name} 准确推断为 ${mr.expected} (实际: ${profile.mdssStack})`);
  }

  // ------------------------------------------------------------------
  // [4/7] mdss-build.js --dense --stack <id> 与 bundle 拦截
  // ------------------------------------------------------------------
  console.log('\n[4/7] 测试 mdss-build.js --dense --stack 输出约束与 bundle 拦截...');
  for (const st of stacks) {
    const r = spawnSync(
      process.execPath,
      [path.join(REPO_ROOT, 'scripts', 'mdss-build.js'), '账单明细列表', '--product', 'accordee', '--stack', st.id, '--dense'],
      { cwd: REPO_ROOT, encoding: 'utf8' }
    );
    const out = r.stdout.trim();
    const lineCount = out.split('\n').length;
    assert(r.status === 0 && lineCount <= 35, `mdss-build --dense --stack ${st.id} 成功且 <= 35 行 (实际: ${lineCount} 行)`);
    assert(out.includes(`Stack: ${st.id}`), `mdss-build --dense --stack ${st.id} 包含 Stack 元信息`);
    if (!st.requiresReactShellImport) {
      assert(!out.includes('Must Reuse: ProductAppShell'), `${st.id} 不再输出 React 专属 Must Reuse: ProductAppShell`);
      assert(out.includes('Shell Config: products/accordee/generated/adapters/shell-config.json'), `${st.id} 输出 Shell Config 路径`);
    }
  }
  const badBundle = spawnSync(
    process.execPath,
    [
      path.join(REPO_ROOT, 'scripts', 'mdss-build.js'),
      'template',
      'console-overview',
      '--scaffold',
      path.join(tmpBase, 'bad-bundle'),
      '--bundle',
      '--stack',
      'vue-element-plus',
    ],
    { cwd: REPO_ROOT, encoding: 'utf8' }
  );
  assert(badBundle.status !== 0 && badBundle.stderr.includes('仅支持 React + Tailwind'), 'template --scaffold --bundle 组合非 React 栈时清晰拦截');

  // ------------------------------------------------------------------
  // [5/7] verify-page.js 多栈静态质检
  // ------------------------------------------------------------------
  console.log('\n[5/7] 测试 verify-page.js 多栈静态质检（放行与拦截）...');
  const samplesDir = path.join(tmpBase, 'samples');
  fs.mkdirSync(samplesDir, { recursive: true });

  // 5.1 合规 Vue Element Plus（含 TS 泛型与 --el-* 变量）
  const goodVueEp = `<template>
  <el-container>
    <el-aside width="224px"><el-menu default-active="1"><el-menu-item index="1">账单</el-menu-item></el-menu></el-aside>
    <el-main style="background: var(--el-bg-color-page)">
      <el-button type="primary" @click="onCreate">新建账单</el-button>
      <el-button @click="onExport">导出</el-button>
      <el-table :data="rows"><el-table-column prop="id" label="编号" /></el-table>
      <el-skeleton v-if="loading" :rows="3" />
      <el-empty v-else-if="rows.length === 0" description="暂无数据" />
    </el-main>
  </el-container>
</template>
<script setup lang="ts">
import { ref } from 'vue';
interface Row { id: string; }
const rows = ref<Array<Row>>([]);
const loading = ref<boolean>(false);
const onCreate = () => {};
const onExport = () => {};
</script>
`;
  const repGoodVueEp = verifyPageContent(goodVueEp, { filePath: 'output/moark/billing/Page.vue', productId: 'moark' });
  assert(
    repGoodVueEp.stack === 'vue-element-plus' && repGoodVueEp.p0Count === 0 && repGoodVueEp.p1Count === 0,
    `合规 Vue+Element Plus 通过严格质检 (stack=${repGoodVueEp.stack}, P0=${repGoodVueEp.p0Count}, P1=${repGoodVueEp.p1Count})`
  );

  // 5.2 违规 Vue Element Plus（多行换行 Primary + 裸 Hex）
  const badVueEp = `<template>
  <div style="color: #123456">
    <!-- <el-button type="primary">注释里的按钮不应误计</el-button> -->
    <el-button
      type="primary"
      @click="a"
    >主按钮1</el-button>
    <el-button
      type="primary"
      @click="b"
    >主按钮2</el-button>
  </div>
</template>
<script setup lang="ts">const a=()=>{}; const b=()=>{};</script>
`;
  const repBadVueEp = verifyPageContent(badVueEp, { filePath: 'bad.vue', productId: 'moark' });
  assert(
    repBadVueEp.findings.some((f) => f.rule === 'multi-primary-button') &&
      repBadVueEp.findings.some((f) => f.rule === 'raw-hex-color'),
    '违规 Vue+Element Plus 精准拦截多行换行 Primary 与裸 Hex'
  );

  // 5.2b 合规与违规 Vue Ant Design Vue v4（vue-antd 自动推断 + --ant-* 放行 + 多行 <a-button> 拦截）
  const goodVueAntd = `<template>
  <a-config-provider :theme="antdTheme.light">
    <a-layout style="background: var(--ant-color-bg-layout)">
      <a-layout-sider><a-menu /></a-layout-sider>
      <a-layout-content>
        <!-- <a-button type="primary">注释按钮</a-button> -->
        <a-button type="primary" @click="onCreate">新建</a-button>
        <a-button @click="onExport">导出</a-button>
        <a-skeleton v-if="loading" active />
        <a-empty v-else-if="rows.length === 0" description="暂无数据" />
        <a-table v-else :data-source="rows" />
      </a-layout-content>
    </a-layout>
  </a-config-provider>
</template>
<script setup lang="ts">
import { ref } from 'vue';
import antdTheme from './antd-theme.json';
const loading = ref<boolean>(false);
const rows = ref<Array<{ id: string }>>([]);
const onCreate = () => {};
const onExport = () => {};
</script>
`;
  const repGoodVueAntd = verifyPageContent(goodVueAntd, { filePath: 'output/moark/billing/Page.vue', productId: 'moark' });
  assert(
    repGoodVueAntd.stack === 'vue-antd' && repGoodVueAntd.p0Count === 0 && repGoodVueAntd.p1Count === 0,
    `合规 Vue+Ant Design Vue 自动推断为 vue-antd 并通过严格质检 (stack=${repGoodVueAntd.stack}, P0=${repGoodVueAntd.p0Count}, P1=${repGoodVueAntd.p1Count})`
  );
  const badVueAntd = `<template>
  <a-layout>
    <a-button
      type="primary"
    >新建</a-button>
    <a-button
      type="primary"
    >提交</a-button>
  </a-layout>
</template>`;
  const repBadVueAntd = verifyPageContent(badVueAntd, { filePath: 'bad-antdv.vue', productId: 'moark' });
  assert(
    repBadVueAntd.stack === 'vue-antd' && repBadVueAntd.findings.some((f) => f.rule === 'multi-primary-button'),
    '违规 Vue+Ant Design Vue 精准拦截多行换行 <a-button type="primary">'
  );

  // 5.3 合规 React AntD（放行 --ant-* 与 <Button type="primary">）
  const goodAntd = `import * as React from 'react';
import { ConfigProvider, Layout, Button, Table, Skeleton, Empty } from 'antd';
export default function BillingPage() {
  const [loading] = React.useState(false);
  return (
    <ConfigProvider>
      <Layout style={{ background: 'var(--ant-color-bg-layout)' }}>
        <Button type="primary" onClick={() => {}}>新建</Button>
        <Button onClick={() => {}}>导出</Button>
        {loading ? <Skeleton active /> : <Table dataSource={[]} locale={{ emptyText: <Empty /> }} />}
      </Layout>
    </ConfigProvider>
  );
}
`;
  const repGoodAntd = verifyPageContent(goodAntd, { filePath: 'output/moark/billing/Page.tsx', productId: 'moark' });
  assert(
    repGoodAntd.stack === 'react-antd' && repGoodAntd.p0Count === 0 && repGoodAntd.p1Count === 0,
    `合规 React+AntD 通过严格质检 (stack=${repGoodAntd.stack}, P0=${repGoodAntd.p0Count}, P1=${repGoodAntd.p1Count})`
  );

  // 5.4 合规原生 HTML + 排除 preview/ 目录
  const htmlDir = path.join(samplesDir, 'html-demo');
  const htmlPreviewDir = path.join(htmlDir, 'preview');
  fs.mkdirSync(htmlPreviewDir, { recursive: true });
  const goodHtmlPath = path.join(htmlDir, 'index.html');
  fs.writeFileSync(
    goodHtmlPath,
    `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>对账单</title>
  <link rel="stylesheet" href="./vanilla-tokens.css" />
</head>
<body>
  <header><nav><a href="#list" aria-current="page">对账单</a></nav></header>
  <main>
    <button id="btn-create" type="button" class="btn btn-primary" data-variant="primary">新建对账</button>
    <button id="tab-all" type="button" role="tab" aria-selected="true">全部</button>
  </main>
  <script>
    document.getElementById('tab-all').addEventListener('click', () => {});
  </script>
</body>
</html>
`,
    'utf8'
  );
  // 在 preview/ 目录故意放一个有裸 Hex 的编译产物，验证目录扫描会自动排除 preview/
  fs.writeFileSync(path.join(htmlPreviewDir, 'index.html'), '<div style="color:#ff0000">compiled</div>', 'utf8');
  const repHtmlDir = verifyTarget(htmlDir, { productId: 'moark' });
  assert(
    repHtmlDir.filesChecked === 1 && repHtmlDir.totalP0 === 0 && repHtmlDir.totalP1 === 0,
    `verifyTarget 精准放行合规 HTML 且排除 preview/ 编译产物 (files=${repHtmlDir.filesChecked}, P0=${repHtmlDir.totalP0}, P1=${repHtmlDir.totalP1})`
  );

  // ------------------------------------------------------------------
  // [6/7] preview-page.js 多栈验证
  // ------------------------------------------------------------------
  console.log('\n[6/7] 测试 preview-page.js 多栈预览与优雅降级...');
  // 6.1 HTML 零 Vite 静态预览构建 + Playwright 无头 --verify-states 探活
  const htmlPreviewOut = path.join(tmpBase, 'html-preview-out');
  const htmlQaOut = path.join(tmpBase, 'html-qa-out');
  fs.copyFileSync(path.join(moarkAdaptersDir, 'vanilla-tokens.css'), path.join(htmlDir, 'vanilla-tokens.css'));
  const htmlPrevRes = spawnSync(
    process.execPath,
    [
      path.join(REPO_ROOT, 'scripts', 'preview-page.js'),
      goodHtmlPath,
      '--product',
      'moark',
      '--stack',
      'html',
      '--build',
      '--verify-states',
      '--out',
      htmlPreviewOut,
      '--qa-out',
      htmlQaOut,
    ],
    { cwd: REPO_ROOT, encoding: 'utf8' }
  );
  const htmlQaReportPath = path.join(htmlQaOut, 'qa-report.json');
  const htmlQaReport = fs.existsSync(htmlQaReportPath) ? JSON.parse(fs.readFileSync(htmlQaReportPath, 'utf8')) : null;
  assert(
    htmlPrevRes.status === 0 &&
      fs.existsSync(path.join(htmlPreviewOut, 'index.html')) &&
      fs.existsSync(path.join(htmlQaOut, 'desktop.png')) &&
      fs.existsSync(path.join(htmlQaOut, 'mobile.png')) &&
      htmlQaReport &&
      htmlQaReport.verdict === 'PASS' &&
      htmlQaReport.stack === 'html',
    `preview-page.js --stack html --build --verify-states 无头双视口探活通过 (verdict=${htmlQaReport && htmlQaReport.verdict})`
  );

  // 6.2 Next.js alias 预览构建 + Playwright 无头 --verify-states 探活
  const nextPagePath = path.join(samplesDir, 'next-page.tsx');
  fs.writeFileSync(
    nextPagePath,
    `'use client';
import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';

export default function NextDemoPage() {
  const pathname = usePathname();
  return (
    <main className="p-6 bg-background text-foreground">
      <h1>Next Demo ({pathname})</h1>
      <Link href="/billing" className="text-primary">Billing</Link>
      <Image src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width={16} height={16} alt="dot" />
    </main>
  );
}
`,
    'utf8'
  );
  const nextPreviewOut = path.join(tmpBase, 'next-preview-out');
  const nextQaOut = path.join(tmpBase, 'next-qa-out');
  const nextPrevRes = spawnSync(
    process.execPath,
    [
      path.join(REPO_ROOT, 'scripts', 'preview-page.js'),
      nextPagePath,
      '--product',
      'moark',
      '--stack',
      'nextjs',
      '--build',
      '--verify-states',
      '--out',
      nextPreviewOut,
      '--qa-out',
      nextQaOut,
    ],
    { cwd: REPO_ROOT, encoding: 'utf8' }
  );
  const nextQaReportPath = path.join(nextQaOut, 'qa-report.json');
  const nextQaReport = fs.existsSync(nextQaReportPath) ? JSON.parse(fs.readFileSync(nextQaReportPath, 'utf8')) : null;
  assert(
    nextPrevRes.status === 0 &&
      fs.existsSync(path.join(nextPreviewOut, 'index.html')) &&
      fs.existsSync(path.join(nextQaOut, 'desktop.png')) &&
      fs.existsSync(path.join(nextQaOut, 'mobile.png')) &&
      nextQaReport &&
      nextQaReport.verdict === 'PASS' &&
      nextQaReport.stack === 'nextjs',
    `preview-page.js --stack nextjs --build --verify-states 无头双视口探活通过 (verdict=${nextQaReport && nextQaReport.verdict})`
  );

  // 6.3 Vue / AntD 优雅降级不崩溃
  const vueFilePath = path.join(samplesDir, 'Page.vue');
  fs.writeFileSync(vueFilePath, goodVueEp, 'utf8');
  const vuePrevRes = spawnSync(
    process.execPath,
    [path.join(REPO_ROOT, 'scripts', 'preview-page.js'), vueFilePath, '--product', 'moark', '--build', '--json'],
    { cwd: REPO_ROOT, encoding: 'utf8' }
  );
  const vuePrevJson = JSON.parse(vuePrevRes.stdout || '{}');
  assert(
    vuePrevRes.status === 0 && vuePrevJson.supported === false && vuePrevJson.stack === 'vue-element-plus',
    'preview-page.js 对 vue-element-plus 返回结构化优雅提示且不崩溃'
  );

  // ------------------------------------------------------------------
  // [7/7] evolve-pack 真源守卫 + init-agent --stack + mcp-server 透传
  // ------------------------------------------------------------------
  console.log('\n[7/7] 测试真源守卫、init-agent --stack 与 MCP 透传...');
  assertThrows(
    () =>
      promoteAsset({
        kind: 'template',
        productId: 'moark',
        name: 'vue-billing',
        source: vueFilePath,
        productsDir: tmpProducts,
        skipVerify: true,
      }),
    '真源守卫拦截',
    'evolve-pack.js 拦截 .vue 文件晋升入官方产品档案库'
  );
  assertThrows(
    () =>
      promoteAsset({
        kind: 'template',
        productId: 'moark',
        name: 'html-billing',
        source: goodHtmlPath,
        productsDir: tmpProducts,
        skipVerify: true,
      }),
    '真源守卫拦截',
    'evolve-pack.js 拦截 .html 文件晋升入官方产品档案库'
  );

  const rulesWithStack = generateRulesContent(path.join(tmpBase, 'mock-vue-ep'), 'moark', null);
  assert(
    rulesWithStack.includes('--stack vue-element-plus') && rulesWithStack.includes('core/adapters/vue-element-plus.md'),
    'init-agent.js 对外部 Vue+EP 仓库自动推断并注入 --stack vue-element-plus'
  );

  const mcpPlan = handleToolCall('mdss_plan_page', { query: '账单明细', product: 'moark', stack: 'react-antd' });
  assert(
    mcpPlan.content[0].text.includes('Stack: react-antd'),
    'mcp-server mdss_plan_page 正确透传 stack 参数'
  );
  const mcpVerify = handleToolCall('mdss_verify_page', { targetPath: vueFilePath, product: 'moark', stack: 'vue-element-plus' });
  const mcpVerifyData = JSON.parse(mcpVerify.content[0].text);
  assert(
    mcpVerifyData.stack === 'vue-element-plus' && mcpVerifyData.verdict === 'PASS',
    'mcp-server mdss_verify_page 正确透传 stack 参数并精准放行'
  );

  console.log('\n====================================================');
  console.log(`🏁 多技术栈输出适配器测试结果: ${passed} 通过, ${failed} 失败`);
  console.log('====================================================\n');
  process.exit(failed > 0 ? 1 : 0);
} finally {
  fs.rmSync(tmpBase, { recursive: true, force: true });
}
