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
const { compileProductPack, resolveTokenValue, buildCanonicalTokenIR } = require('./compile-pack');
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
  assert(
    stacks.every((s) => ['builtin-vite-react', 'builtin-static-html', 'cached-vite-runtime'].includes(adapters.getPreviewDriver(s))),
    '全部 7 大栈均声明了合法 previewDriver'
  );
  const externalStacks = ['vue-tailwind', 'vue-element-plus', 'vue-antd', 'react-antd'];
  assert(
    externalStacks.every((id) => {
      const rt = adapters.getPreviewRuntime(id);
      return adapters.getPreviewDriver(id) === 'cached-vite-runtime' && rt && rt.runtimeKey === id && rt.hostTemplate === id && rt.packages && rt.packages.vite;
    }),
    '4 个外部框架栈均声明了完整的 cached-vite-runtime 元数据与版本锁'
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

  // 2.0 Canonical Token IR 6 维语义与自动派生校验
  const sampleIr = buildCanonicalTokenIR(
    {
      '--background': '0 0% 100%',
      '--foreground': '222 47% 11%',
      '--muted-foreground': '215 16% 47%',
      '--primary': '221 83% 53%',
      '--border': '214 32% 91%',
    },
    false
  );
  assert(
    /^#[0-9a-f]{6}$/i.test(sampleIr.text.tertiary) &&
      /^#[0-9a-f]{6}$/i.test(sampleIr.text.quaternary) &&
      /^#[0-9a-f]{6}$/i.test(sampleIr.surface.bgHover) &&
      /^#[0-9a-f]{6}$/i.test(sampleIr.surface.fillSecondary) &&
      Array.isArray(sampleIr.metrics.charts) &&
      sampleIr.metrics.charts.length === 5,
    'buildCanonicalTokenIR 自动派生文字阶梯、表面填充阶梯与 5 色图表色板'
  );

  // 2.1 antd-theme.json (全 16 组件族 + charts + 6 维基础 Token)
  const antdJsonRaw = fs.readFileSync(path.join(moarkAdaptersDir, 'antd-theme.json'), 'utf8');
  const antdTheme = JSON.parse(antdJsonRaw);
  assert(!antdJsonRaw.includes('var('), 'antd-theme.json 不含任何未展开的 var() 引用');
  assert(/^#[0-9a-f]{6}$/i.test(antdTheme.light.token.colorPrimary), `antd light.colorPrimary 为合法静态 Hex (${antdTheme.light.token.colorPrimary})`);
  assert(/^#[0-9a-f]{6}$/i.test(antdTheme.light.token.colorSuccess), `antd light.colorSuccess 已从 var(--green-600) 递归展开为静态 Hex (${antdTheme.light.token.colorSuccess})`);
  assert(typeof antdTheme.light.token.borderRadius === 'number', `antd borderRadius 为纯数字 (${antdTheme.light.token.borderRadius})`);
  assert(Boolean(antdTheme.dark && /^#[0-9a-f]{6}$/i.test(antdTheme.dark.token.colorBgBase)), 'antd-theme.json 包含 dark 模式且色值为静态 Hex');
  assert(
    Array.isArray(antdTheme.charts) &&
      antdTheme.charts.length === 5 &&
      antdTheme.charts.every((c) => /^#[0-9a-f]{6}$/i.test(c)),
    'antd-theme.json 输出 5 色静态 Hex 图表色板 (charts)'
  );
  assert(
    Boolean(
      antdTheme.light.token.colorTextTertiary &&
        antdTheme.light.token.colorTextQuaternary &&
        antdTheme.light.token.colorFillSecondary &&
        antdTheme.light.token.colorFillTertiary &&
        antdTheme.light.token.colorBgTextHover &&
        antdTheme.light.token.colorLink &&
        antdTheme.light.token.boxShadowSecondary &&
        antdTheme.light.token.motionDurationFast
    ),
    'antd-theme.json token 完整覆盖文字/填充/交互/阴影/动效语义维度'
  );
  const expectedAntdComponents = [
    'Layout', 'Menu', 'Button', 'Input', 'Select', 'Table', 'Tabs', 'Card',
    'Tag', 'Modal', 'Drawer', 'Dropdown', 'Pagination', 'Alert', 'Tooltip', 'Segmented',
  ];
  assert(
    expectedAntdComponents.every((k) => Boolean(antdTheme.light.components && antdTheme.light.components[k])),
    `antd-theme.json 全量覆盖 16 个 B 端高频组件族 (${Object.keys(antdTheme.light.components || {}).length} 项)`
  );
  assert(
    Boolean(
      antdTheme.light.components.Menu.itemSelectedBg &&
        antdTheme.light.components.Menu.itemHoverBg &&
        antdTheme.light.components.Table.headerBg &&
        antdTheme.light.components.Table.rowHoverBg
    ),
    'antd-theme.json Menu 与 Table 组件 Token 完整'
  );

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
  assert(
    epCss.includes('--el-text-color-disabled:') &&
      epCss.includes('--el-fill-color-lighter:') &&
      epCss.includes('--el-border-color-hover:') &&
      epCss.includes('--el-menu-bg-color:') &&
      epCss.includes('--el-table-header-bg-color:') &&
      epCss.includes('--el-card-bg-color:') &&
      epCss.includes('--el-box-shadow-light:') &&
      epCss.includes('--mdss-chart-1:'),
    'element-plus.css 包含文字/填充/边框阶梯、Menu/Table/Card 组件变量与图表色'
  );
  assert(epCss.includes('html.dark {'), 'element-plus.css 包含 html.dark 暗色覆写块');
  assert(!epCss.includes('var(--green-600)'), 'element-plus.css 零未展开基元变量');

  // 2.3 vanilla-tokens.css
  const vanillaCss = fs.readFileSync(path.join(moarkAdaptersDir, 'vanilla-tokens.css'), 'utf8');
  assert(!vanillaCss.includes('var(--green-600)') && !vanillaCss.includes('var(--radius-sm)'), 'vanilla-tokens.css 零未展开的外部基元变量引用');
  assert(vanillaCss.includes('--primary: hsl('), 'vanilla-tokens.css 已将裸 HSL 三元组转为标准 hsl() 语法');
  assert(
    vanillaCss.includes('--text-tertiary:') &&
      vanillaCss.includes('--surface-hover:') &&
      vanillaCss.includes('--fill-secondary:') &&
      vanillaCss.includes('--chart-1:'),
    'vanilla-tokens.css 包含派生文字/表面/填充阶梯与图表色'
  );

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

  // 6.3 外部框架栈 --no-install 离线优雅降级不崩溃（隔离空缓存目录）
  const vueFilePath = path.join(samplesDir, 'Page.vue');
  fs.writeFileSync(vueFilePath, goodVueEp, 'utf8');
  const emptyCacheDir = path.join(tmpBase, 'empty-runtime-cache');
  const vueOfflineRes = spawnSync(
    process.execPath,
    [path.join(REPO_ROOT, 'scripts', 'preview-page.js'), vueFilePath, '--product', 'moark', '--build', '--no-install', '--json'],
    {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      env: { ...process.env, MDSS_PREVIEW_CACHE_DIR: emptyCacheDir },
    }
  );
  const vueOfflineJson = JSON.parse(vueOfflineRes.stdout || '{}');
  assert(
    vueOfflineRes.status === 0 &&
      vueOfflineJson.supported === false &&
      vueOfflineJson.degraded === true &&
      vueOfflineJson.driver === 'cached-vite-runtime' &&
      vueOfflineJson.stack === 'vue-element-plus',
    'preview-page.js --no-install 在缓存未命中时结构化优雅降级且不崩溃'
  );

  // 6.4 全部 4 个外部框架栈真实缓存安装 + 独立 preview/index.html 编译 + 无头 Playwright --verify-states 实测
  if (process.env.MDSS_SKIP_CACHED_E2E !== '1') {
    console.log('\n[6.4] 正在对全部 4 个外部框架栈执行本机缓存运行时编译与无头 Playwright 实测...');
    const extCases = [
      {
        stack: 'vue-tailwind',
        entryName: 'Page.vue',
        extraFiles: {
          'data.ts': `export interface BillingRow { id: string; plan: string; amount: string; status: string; }
export const ROWS: BillingRow[] = [
  { id: 'INV-101', plan: 'Pro Workspace', amount: '$29.00', status: 'Paid' },
  { id: 'INV-102', plan: 'Enterprise Addon', amount: '$99.00', status: 'Pending' },
];
`,
        },
        source: `<template>
  <main class="min-h-screen bg-background text-foreground p-4 sm:p-6">
    <div class="mx-auto max-w-4xl space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h1 class="text-xl font-semibold">Billing Console</h1>
        <button type="button" class="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground" @click="count++">
          <Plus class="h-4 w-4" />
          <span>New Invoice ({{ count }})</span>
        </button>
      </div>
      <div class="flex flex-wrap items-center gap-2" role="tablist">
        <button type="button" role="tab" :aria-selected="tab === 'all'" class="rounded border border-border px-3 py-1 text-sm" @click="tab = 'all'">All</button>
        <button type="button" role="tab" :aria-selected="tab === 'paid'" class="rounded border border-border px-3 py-1 text-sm" @click="tab = 'paid'">Paid</button>
        <input v-model="keyword" type="search" aria-label="Search invoices" placeholder="Search..." class="h-9 rounded-md border border-input bg-background px-3 text-sm" />
      </div>
      <div class="overflow-x-auto rounded-lg border border-border bg-card">
        <table class="w-full text-left text-sm">
          <thead><tr class="border-b border-border text-muted-foreground"><th class="p-3">ID</th><th class="p-3">Plan</th><th class="p-3 text-right">Amount</th></tr></thead>
          <tbody>
            <tr v-for="r in filtered" :key="r.id" class="border-b border-border last:border-0">
              <td class="p-3">{{ r.id }}</td><td class="p-3">{{ r.plan }}</td><td class="p-3 text-right">{{ r.amount }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </main>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue';
import { Plus } from 'lucide-vue-next';
import { ROWS } from './data';

const tab = ref<'all' | 'paid'>('all');
const keyword = ref('');
const count = ref(0);
const filtered = computed(() =>
  ROWS.filter((r) => (tab.value === 'all' || r.status === 'Paid') && r.plan.toLowerCase().includes(keyword.value.toLowerCase()))
);
</script>
`,
      },
      {
        stack: 'vue-element-plus',
        entryName: 'Page.vue',
        extraFiles: {
          'data.ts': `export const EP_ROWS = [
  { id: 'ORD-01', name: 'Compute Node', amount: '$120.00', status: 'Paid' },
  { id: 'ORD-02', name: 'Storage Tier', amount: '$45.00', status: 'Pending' },
];
`,
        },
        source: `<template>
  <el-container style="min-height: 100vh; background: var(--el-bg-color-page)">
    <el-main style="max-width: 960px; margin: 0 auto; width: 100%">
      <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 16px">
        <h1 style="margin: 0; font-size: 20px; color: var(--el-text-color-primary)">Element Plus Billing</h1>
        <el-button type="primary" @click="clicks++">Create ({{ clicks }})</el-button>
      </div>
      <div style="display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 16px">
        <el-input v-model="keyword" placeholder="Filter orders" style="max-width: 240px" clearable />
        <el-button @click="keyword = ''">Reset</el-button>
      </div>
      <el-tabs v-model="activeTab">
        <el-tab-pane label="All Orders" name="all" />
        <el-tab-pane label="Paid" name="paid" />
      </el-tabs>
      <el-card shadow="never">
        <el-table :data="filtered" style="width: 100%">
          <el-table-column prop="id" label="ID" width="110" />
          <el-table-column prop="name" label="Item" />
          <el-table-column prop="amount" label="Amount" align="right" width="110" />
        </el-table>
      </el-card>
    </el-main>
  </el-container>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue';
import { EP_ROWS } from './data';

const activeTab = ref('all');
const keyword = ref('');
const clicks = ref(0);
const filtered = computed(() =>
  EP_ROWS.filter((r) => (activeTab.value === 'all' || r.status === 'Paid') && r.name.toLowerCase().includes(keyword.value.toLowerCase()))
);
</script>
`,
      },
      {
        stack: 'vue-antd',
        entryName: 'Page.vue',
        extraFiles: {
          'data.ts': `export const ANTDV_ROWS = [
  { key: '1', id: 'INV-301', name: 'Speech Minutes', amount: '$64.00', status: 'Paid' },
  { key: '2', id: 'INV-302', name: 'Team Seats', amount: '$180.00', status: 'Pending' },
];
`,
        },
        source: `<template>
  <a-layout style="min-height: 100vh">
    <a-layout-content style="max-width: 960px; margin: 0 auto; width: 100%; padding: 16px">
      <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 16px">
        <h1 style="margin: 0; font-size: 20px">Ant Design Vue Billing</h1>
        <a-button type="primary" @click="clicks++">
          <template #icon><PlusOutlined /></template>
          New Record ({{ clicks }})
        </a-button>
      </div>
      <div style="display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 12px">
        <a-input v-model:value="keyword" placeholder="Search records" style="max-width: 240px" allow-clear />
        <a-button @click="keyword = ''">Reset</a-button>
      </div>
      <a-tabs v-model:activeKey="activeTab">
        <a-tab-pane key="all" tab="All" />
        <a-tab-pane key="paid" tab="Paid" />
      </a-tabs>
      <a-card>
        <a-table :columns="columns" :data-source="filtered" :pagination="false" :scroll="{ x: 'max-content' }" />
      </a-card>
    </a-layout-content>
  </a-layout>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue';
import { PlusOutlined } from '@ant-design/icons-vue';
import { ANTDV_ROWS } from './data';

const activeTab = ref('all');
const keyword = ref('');
const clicks = ref(0);
const columns = [
  { title: 'ID', dataIndex: 'id', key: 'id' },
  { title: 'Item', dataIndex: 'name', key: 'name' },
  { title: 'Amount', dataIndex: 'amount', key: 'amount', align: 'right' as const },
];
const filtered = computed(() =>
  ANTDV_ROWS.filter((r) => (activeTab.value === 'all' || r.status === 'Paid') && r.name.toLowerCase().includes(keyword.value.toLowerCase()))
);
</script>
`,
      },
      {
        stack: 'react-antd',
        entryName: 'Page.tsx',
        extraFiles: {
          'data.ts': `export const REACT_ANTD_ROWS = [
  { key: '1', id: 'BIL-501', name: 'GPU Cluster', amount: '$420.00', status: 'Paid' },
  { key: '2', id: 'BIL-502', name: 'Model Hosting', amount: '$150.00', status: 'Pending' },
];
`,
        },
        source: `import * as React from 'react';
import { Layout, Button, Input, Tabs, Card, Table } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { REACT_ANTD_ROWS } from './data';

export default function ReactAntdBillingPage() {
  const [activeTab, setActiveTab] = React.useState('all');
  const [keyword, setKeyword] = React.useState('');
  const [clicks, setClicks] = React.useState(0);

  const filtered = React.useMemo(
    () =>
      REACT_ANTD_ROWS.filter(
        (r) => (activeTab === 'all' || r.status === 'Paid') && r.name.toLowerCase().includes(keyword.toLowerCase())
      ),
    [activeTab, keyword]
  );

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Layout.Content style={{ maxWidth: 960, margin: '0 auto', width: '100%', padding: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <h1 style={{ margin: 0, fontSize: 20 }}>React AntD Billing</h1>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setClicks((c) => c + 1)}>
            New Bill ({clicks})
          </Button>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
          <Input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Search bills"
            allowClear
            style={{ maxWidth: 240 }}
          />
          <Button onClick={() => setKeyword('')}>Reset</Button>
        </div>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            { key: 'all', label: 'All' },
            { key: 'paid', label: 'Paid' },
          ]}
        />
        <Card>
          <Table
            columns={[
              { title: 'ID', dataIndex: 'id', key: 'id' },
              { title: 'Item', dataIndex: 'name', key: 'name' },
              { title: 'Amount', dataIndex: 'amount', key: 'amount', align: 'right' },
            ]}
            dataSource={filtered}
            pagination={false}
            scroll={{ x: 'max-content' }}
          />
        </Card>
      </Layout.Content>
    </Layout>
  );
}
`,
      },
    ];

    for (const tc of extCases) {
      const caseDir = path.join(samplesDir, `ext-${tc.stack}`);
      fs.mkdirSync(caseDir, { recursive: true });
      for (const [fname, content] of Object.entries(tc.extraFiles || {})) {
        fs.writeFileSync(path.join(caseDir, fname), content, 'utf8');
      }
      const entryPath = path.join(caseDir, tc.entryName);
      fs.writeFileSync(entryPath, tc.source, 'utf8');
      const outDir = path.join(tmpBase, `ext-preview-${tc.stack}`);
      const qaOutDir = path.join(tmpBase, `ext-qa-${tc.stack}`);

      const prevRes = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'preview-page.js'),
          entryPath,
          '--product',
          'moark',
          '--stack',
          tc.stack,
          '--build',
          '--verify-states',
          '--out',
          outDir,
          '--qa-out',
          qaOutDir,
        ],
        {
          cwd: REPO_ROOT,
          encoding: 'utf8',
          env: { ...process.env, MDSS_PRODUCTS_DIR: tmpProducts },
        }
      );
      const qaReportPath = path.join(qaOutDir, 'qa-report.json');
      const qaReport = fs.existsSync(qaReportPath) ? JSON.parse(fs.readFileSync(qaReportPath, 'utf8')) : null;
      if (prevRes.status !== 0 || !qaReport || qaReport.verdict !== 'PASS') {
        console.error(`  ⚠️ [${tc.stack}] stderr/stdout:`, (prevRes.stderr || prevRes.stdout || '').slice(-800));
      }
      assert(
        prevRes.status === 0 &&
          fs.existsSync(path.join(outDir, 'index.html')) &&
          fs.existsSync(path.join(qaOutDir, 'desktop.png')) &&
          fs.existsSync(path.join(qaOutDir, 'mobile.png')) &&
          qaReport &&
          qaReport.verdict === 'PASS' &&
          qaReport.stack === tc.stack &&
          qaReport.checks.zeroErrors.passed &&
          qaReport.checks.desktopViewport.passed &&
          qaReport.checks.mobileViewport.passed &&
          qaReport.checks.interactionProbe.passed,
        `preview-page.js --stack ${tc.stack} --build --verify-states 缓存运行时编译与无头双视口探活通过 (verdict=${qaReport && qaReport.verdict}, tabs=${qaReport && qaReport.checks.interactionProbe.tabsClicked}, btns=${qaReport && qaReport.checks.interactionProbe.buttonsClicked}, inputs=${qaReport && qaReport.checks.interactionProbe.inputsTyped})`
      );
    }
  }

  // ------------------------------------------------------------------
  // [6.5] 回归测试：暗色 Tooltip 对比度、缺失文件快速拦截、断网安装失败降级与多页 locale 透传
  // ------------------------------------------------------------------
  {
    // 1. 暗色浅主色产品 Tooltip 高对比度（防止黑底黑字）
    const tmpSkillsDir = path.join(tmpProducts, 'skills-sh');
    fs.cpSync(path.join(REPO_ROOT, 'products', 'skills-sh'), tmpSkillsDir, {
      recursive: true,
      filter: (src) => !src.includes(`${path.sep}generated${path.sep}adapters`),
    });
    compileProductPack('skills-sh', {
      productsDir: tmpProducts,
      stack: 'vue-antd',
    });
    const skillsAntdPath = path.join(tmpSkillsDir, 'generated', 'adapters', 'antd-theme.json');
    const skillsAntd = fs.existsSync(skillsAntdPath) ? JSON.parse(fs.readFileSync(skillsAntdPath, 'utf8')) : null;
    assert(
      skillsAntd &&
        skillsAntd.dark &&
        skillsAntd.dark.components &&
        skillsAntd.dark.components.Tooltip &&
        skillsAntd.dark.components.Tooltip.colorBgSpotlight === '#000000' &&
        skillsAntd.dark.components.Tooltip.colorTextLightSolid === '#ffffff',
      'skills-sh 暗色模式 Tooltip 在深黑底 (#000000) 下自动选配纯白对比文字 (#ffffff)'
    );

    // 2. 不存在的页面文件路径应快速非零失败，绝不触发 npm install 或返回 exit 0 降级
    const missingFileRes = spawnSync(
      process.execPath,
      [
        path.join(REPO_ROOT, 'scripts', 'preview-page.js'),
        path.join(tmpBase, 'does-not-exist-page.vue'),
        '--product',
        'moark',
        '--stack',
        'vue-tailwind',
        '--build',
        '--no-install',
        '--json',
      ],
      { cwd: REPO_ROOT, encoding: 'utf8', env: { ...process.env, MDSS_PRODUCTS_DIR: tmpProducts } }
    );
    assert(
      missingFileRes.status !== 0 && /找不到目标页面文件/.test(missingFileRes.stderr || ''),
      'preview-page.js 对不存在的目标文件快速非零退出而不误判为降级'
    );

    // 3. 断网/无效 registry 导致的真实 npm install 失败应平滑降级 (exit 0 + degraded=true)
    const offlineCacheDir = path.join(tmpBase, 'offline-runtime-cache');
    fs.mkdirSync(offlineCacheDir, { recursive: true });
    const offlineRes = spawnSync(
      process.execPath,
      [
        path.join(REPO_ROOT, 'scripts', 'preview-page.js'),
        vueFilePath,
        '--product',
        'moark',
        '--stack',
        'vue-element-plus',
        '--build',
        '--json',
      ],
      {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        env: {
          ...process.env,
          MDSS_PRODUCTS_DIR: tmpProducts,
          MDSS_PREVIEW_CACHE_DIR: offlineCacheDir,
          npm_config_registry: 'http://127.0.0.1:1',
          npm_config_fetch_retries: '0',
          npm_config_fetch_retry_mintimeout: '100',
          npm_config_fetch_retry_maxtimeout: '200',
          npm_config_cache: path.join(offlineCacheDir, '_npm_cache'),
        },
        timeout: 20000,
      }
    );
    const offlinePayload = offlineRes.stdout ? JSON.parse(offlineRes.stdout) : null;
    assert(
      offlineRes.status === 0 && offlinePayload && offlinePayload.supported === false && offlinePayload.degraded === true,
      'preview-page.js 在真实断网/坏源 npm install 失败时平滑降级且不崩溃'
    );

    // 4. browser-probe.js parseProbeCliArgs 兼容 --locale= 形式，且 probeMultiPagesSections 真实透传 Accept-Language
    const { parseProbeCliArgs } = require('./browser-probe');
    const parsedEqLocale = parseProbeCliArgs(['node', 'browser-probe.js', 'https://example.com', '--locale=en-US']);
    assert(parsedEqLocale.locale === 'en-US', 'browser-probe.js parseProbeCliArgs 兼容 --locale=en-US 等号形式');

    const localeProbeRes = spawnSync(
      process.execPath,
      [
        '-e',
        `
        const http = require('http');
        const { probeMultiPagesSections } = require('./scripts/browser-probe');
        (async () => {
          let receivedAcceptLang = '';
          const srv = http.createServer((req, res) => {
            receivedAcceptLang = req.headers['accept-language'] || '';
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end('<html><head><title>LocaleTest</title></head><body><main><h1>Hello</h1></main></body></html>');
          });
          await new Promise((r) => srv.listen(0, '127.0.0.1', r));
          const { port } = srv.address();
          try {
            await probeMultiPagesSections([{ route: '/demo', url: 'http://127.0.0.1:' + port + '/demo', slug: 'demo' }], { locale: 'en-US', timeoutMs: 8000 });
            console.log(JSON.stringify({ receivedAcceptLang }));
          } finally {
            srv.close();
          }
        })();
        `,
      ],
      { cwd: REPO_ROOT, encoding: 'utf8', timeout: 25000 }
    );
    const localeProbeData = localeProbeRes.stdout ? JSON.parse(localeProbeRes.stdout.trim()) : null;
    assert(
      localeProbeRes.status === 0 && localeProbeData && /^en-US\b/i.test(localeProbeData.receivedAcceptLang),
      `probeMultiPagesSections 真实透传 locale 至浏览器请求头 (Accept-Language=${localeProbeData && localeProbeData.receivedAcceptLang})`
    );
  }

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

  console.log('\n[8/8] 测试编译修复：胶囊圆角解耦、暗色基线继承/状态色守卫、动效单调、扩展色透传与下游同步...');
  const cp = require('./compile-pack.js');
  const pillMap = {
    '--background': '0 0% 100%',
    '--foreground': '211 43% 10%',
    '--primary': '212 86% 56%',
    '--radius-control': '6px',
    '--radius-card': '6px',
    '--radius-chip': '999px',
    '--duration-fast': '200ms',
    '--duration-normal': '300ms',
    '--duration-slow': '240ms',
    '--font-sans': 'Inter, sans-serif',
    '--shadow-low': '0 2px 4px rgba(0,0,0,0.09)',
  };
  const pillIr = cp.buildCanonicalTokenIR(pillMap, false);
  assert(pillIr.metrics.radius.sm <= 6 && pillIr.metrics.radius.chip === 999, '胶囊 --radius-chip: 999px 不污染 radius.sm，同时保留 radius.chip');
  assert(parseInt(pillIr.metrics.motion.slow, 10) >= parseInt(pillIr.metrics.motion.normal, 10), '动效单调性守卫保证 slow >= normal');

  const darkStatusSuccess = cp.resolveStatusAccent('#dcfce7', '#16a34a', '#16a34a', true);
  const darkStatusError = cp.resolveStatusAccent('#7f1d1d', '#dc2626', '#dc2626', true);
  assert(darkStatusSuccess === '#16a34a', '暗色模式状态成功色不再取极浅文字色 #dcfce7');
  assert(darkStatusError === '#dc2626', '暗色模式状态错误色不再取极暗底色 #7f1d1d');

  const darkMergedMap = {
    ...pillMap,
    '--background': '0 0% 8%',
    '--foreground': '0 0% 96%',
    '--status-success-fg': '#dcfce7',
    '--status-success-border': '#16a34a',
    '--destructive': '0 62.8% 30.6%',
    '--status-danger-border': '#dc2626',
  };
  const mockManifest = { id: 'mock-pill', name: 'MockPill' };
  const extPayload = { light: { '--trial': '#f5912e', '--sidebar-active': '#d6f0ff' }, dark: {} };
  const antdCompiled = JSON.parse(cp.generateAntdThemeJson(pillMap, darkMergedMap, true, mockManifest, extPayload));
  const epCompiled = cp.generateElementPlusCss(pillMap, darkMergedMap, true, mockManifest, extPayload);
  assert(antdCompiled.light.token.borderRadiusSM <= 6 && antdCompiled.light.components.Button.borderRadiusSM <= 6, 'antd-theme.json 中 Button 与全局 borderRadiusSM 不被 999px 污染');
  assert(antdCompiled.light.components.Tag.borderRadiusSM === 999, 'antd-theme.json 中 Tag 仍保留胶囊圆角 999');
  assert(antdCompiled.dark.token.fontFamily === 'Inter, sans-serif' && antdCompiled.dark.token.motionDurationFast === '200ms', 'antd-theme.json 暗色段完整继承亮色字体与动效基线');
  assert(antdCompiled.dark.token.colorSuccess === '#16a34a' && antdCompiled.dark.token.colorError === '#dc2626', 'antd-theme.json 暗色段状态主色可读且准确');
  assert(antdCompiled.extensions && antdCompiled.extensions.light['--trial'] === '#f5912e', 'antd-theme.json 正确透传产品 extensions 扩展色');
  assert(epCompiled.includes('--el-border-radius-small: 4px;') && epCompiled.includes('--mdss-ext-trial: #f5912e;'), 'element-plus.css 小圆角不受胶囊污染且透传 --mdss-ext-*');

  const tmpSyncOut = path.join(tmpBase, 'sync-out');
  const stalePageDir = path.join(tmpSyncOut, 'mock-pill', 'demo-page');
  fs.mkdirSync(stalePageDir, { recursive: true });
  fs.writeFileSync(path.join(stalePageDir, 'antd-theme.json'), '{"schemaVersion":"1.0.0"}\n', 'utf8');
  const staleCheck = cp.syncOutputAdapters('mock-pill', { 'antd-theme.json': '{"schemaVersion":"2.0.0"}\n' }, { outputDir: tmpSyncOut, write: false });
  assert(staleCheck.stale.length === 1 && staleCheck.synced.length === 0, 'syncOutputAdapters 检测模式精准发现过期下游主题副本');
  const syncRun = cp.syncOutputAdapters('mock-pill', { 'antd-theme.json': '{"schemaVersion":"2.0.0"}\n' }, { outputDir: tmpSyncOut, write: true });
  assert(
    syncRun.synced.length === 1 && fs.readFileSync(path.join(stalePageDir, 'antd-theme.json'), 'utf8').includes('2.0.0'),
    'syncOutputAdapters 写入模式成功刷新过期下游主题副本'
  );

  console.log('\n====================================================');
  console.log(`🏁 多技术栈输出适配器测试结果: ${passed} 通过, ${failed} 失败`);
  console.log('====================================================\n');
  process.exit(failed > 0 ? 1 : 0);
} finally {
  fs.rmSync(tmpBase, { recursive: true, force: true });
}
