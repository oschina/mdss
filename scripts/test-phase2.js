#!/usr/bin/env node

/**
 * MDSS 阶段 2 全量自动化测试套件 (test-phase2.js)
 * ============================================================
 * 覆盖：
 *   1. 视觉预设与 Hex→HSL 颜色转换；
 *   2. 单 URL 实测抓取（本地真实 HTTP Server 模拟 HTML + 外链 CSS）与失败优雅降级；
 *   3. 4 级可信度增量合并（自动升级 + 人工拍板冲突拦截生成 CONFLICT-REVIEW.md + --force-override）；
 *   4. evolve-pack.js 纠错沉淀（查重/冲突预警）、积木收藏、业务词典与跨产品槽位晋升检测；
 *   5. mdss-build.js template --scaffold --bundle 递归依赖一键打包带走；
 *   6. 双非 MoArk 样板产品 (finledger / linear-ops) 端到端隔离验证。
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { execSync } = require('child_process');

const {
  hexToHslTriplet,
  onboardProduct,
  listPresets,
} = require('./onboard-product.js');
const {
  addRule,
  addBlock,
  promoteAsset,
  addTerm,
  listHistory,
  rollbackPack,
  auditPacks,
} = require('./evolve-pack.js');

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
  console.log('🚀 开始执行 MDSS 阶段 2 全量自动化测试');
  console.log('====================================================\n');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-phase2-test-'));
  const tmpProductsDir = path.join(tmpDir, 'products');
  fs.mkdirSync(tmpProductsDir, { recursive: true });

  // 启动一个本地真实 HTTP Server 用于测试单 URL 实测抓取（含 HTML + 外链 CSS + 403 反爬）
  const server = http.createServer((req, res) => {
    if (req.url === '/theme.css') {
      res.writeHead(200, { 'Content-Type': 'text/css' });
      res.end(`
        :root {
          --background: #ffffff;
          --foreground: #0f172a;
          --primary: #059669;
        }
        body { font-family: "IBM Plex Sans", "PingFang SC", sans-serif; color: #0f172a; background: #ffffff; }
        .btn { background: #059669; }
      `);
      return;
    }
    if (req.url === '/blocked') {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      res.end('Forbidden');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html>
      <html>
        <head>
          <title>PulseBI — 企业实时指标平台</title>
          <meta name="description" content="秒级企业经营分析与自助取数看板" />
          <link rel="icon" href="/favicon.svg" />
          <link rel="stylesheet" href="/theme.css" />
        </head>
        <body>
          <header><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg></header>
        </body>
      </html>`);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. 预设与颜色转换
    console.log('[1/6] 测试通用预设与颜色转换...');
    const presets = listPresets();
    assert(presets.length >= 3, `core/presets/ 至少包含 3 套 B 端预设 (实际: ${presets.length})`);
    assert(hexToHslTriplet('#059669') === '161 94% 30%', `Hex #059669 精准转为 HSL "161 94% 30%"`);
    assert(hexToHslTriplet('221 83% 53%') === '221 83% 53%', '直接传入 HSL 三元组原样透传');
    assert(hexToHslTriplet('not-a-color') === null, '非法色值返回 null');

    // 2. 单 URL 实测抓取 & 403 反爬优雅降级
    console.log('\n[2/6] 测试单 URL 实测抓取与反爬优雅降级...');
    const urlPack = await onboardProduct({
      id: 'pulse-bi',
      url: `${baseUrl}/`,
      productsDir: tmpProductsDir,
    });
    assert(urlPack.mode === 'create', '单 URL 建档成功');
    const pulseManifest = JSON.parse(fs.readFileSync(path.join(tmpProductsDir, 'pulse-bi', 'manifest.json'), 'utf8'));
    const pulseTokens = JSON.parse(fs.readFileSync(path.join(tmpProductsDir, 'pulse-bi', 'tokens.json'), 'utf8'));
    const evidenceMd = fs.readFileSync(path.join(tmpProductsDir, 'pulse-bi', 'source', 'evidence.md'), 'utf8');
    assert(pulseManifest.name === 'PulseBI', `自动从网页 <title> 提取产品名: ${pulseManifest.name}`);
    assert(pulseTokens.required.light['--primary'] === '161 94% 30%', '自动从外链 CSS 实测提取品牌主色 #059669');
    assert(pulseManifest.provenance['required.light.--primary'] === 'measured', '实测主色可信度标记为 measured');
    assert(pulseTokens.required.fonts['--font-sans'].includes('IBM Plex Sans'), '自动提取外链 CSS 字体栈');
    assert(evidenceMd.includes('inline-header-svg') && evidenceMd.includes('#059669'), '生成 source/evidence.md 实测证据');
    assert(fs.existsSync(path.join(tmpProductsDir, 'pulse-bi', 'components', 'primitives.tsx')), '自动生成 Components 层可运行 TSX');
    assert(fs.existsSync(path.join(tmpProductsDir, 'pulse-bi', 'blocks', 'app-shell.tsx')), '自动生成 Blocks 层实测壳层 TSX');
    assert(
      !fs.existsSync(path.join(tmpProductsDir, 'pulse-bi', 'blocks', 'core-blocks.tsx')) &&
      !fs.existsSync(path.join(tmpProductsDir, 'pulse-bi', 'templates', 'starter-workspace.tsx')) &&
      fs.existsSync(path.join(tmpProductsDir, 'pulse-bi', 'source', 'synthesis-brief.md')),
      '有 URL 实测时阶段 1 不灌入无关通用假模板，并产出 source/synthesis-brief.md 引导阶段 2'
    );
    assert(
      fs.existsSync(path.join(tmpProductsDir, 'pulse-bi', 'stories', 'blocks', 'AppShell.stories.tsx')) &&
      fs.existsSync(path.join(tmpProductsDir, 'pulse-bi', 'stories', 'components', 'Button.stories.tsx')) &&
      fs.existsSync(path.join(tmpProductsDir, 'pulse-bi', '.storybook', 'main.ts')),
      '自动生成专属 .storybook 配置与 Foundations/Components/AppShell Stories'
    );
    assert(fs.existsSync(path.join(tmpProductsDir, 'pulse-bi', 'generated', 'semantic.css')), '自动编译生成 semantic.css');

    const blockedDefaultPack = await onboardProduct({
      id: 'blocked-app',
      name: '防爬测试应用',
      url: `${baseUrl}/blocked`,
      productsDir: tmpProductsDir,
    });
    assert(
      blockedDefaultPack.aborted === true &&
        !fs.existsSync(path.join(tmpProductsDir, 'blocked-app')),
      '遇 403 反爬默认立即 Fail-Fast 中止且不落盘半成品目录'
    );

    const blockedPack = await onboardProduct({
      id: 'blocked-app',
      name: '防爬测试应用',
      url: `${baseUrl}/blocked`,
      allowPartialSources: true,
      productsDir: tmpProductsDir,
    });
    assert(blockedPack.hasOpenQuestions === true, '用户显式授权 allowPartialSources 时遇 403 优雅降级并生成 OPEN-QUESTIONS.md');
    assert(
      fs.existsSync(path.join(tmpProductsDir, 'blocked-app', 'templates', 'starter-workspace.tsx')),
      '授权降级/无实测模式下仍保留通用 B 端模板兜底'
    );
    const blockedEv = fs.readFileSync(path.join(tmpProductsDir, 'blocked-app', 'source', 'evidence.md'), 'utf8');
    assert(blockedEv.includes('HTTP 403'), 'evidence.md 透明记录 403 降级原因');

    // 3. 4 级可信度增量更新与人工拍板冲突拦截
    console.log('\n[3/6] 测试 4 级可信度增量更新与人工拍板冲突保护...');
    // 3a. 先用 human 锁定主色为 #2563eb
    const lockRes = await onboardProduct({
      id: 'pulse-bi',
      update: true,
      primary: '#2563eb',
      trust: 'human',
      productsDir: tmpProductsDir,
    });
    assert(lockRes.applied.length >= 1, 'human 高可信度成功升级覆盖原 measured 主色');
    const afterLockTokens = JSON.parse(fs.readFileSync(path.join(tmpProductsDir, 'pulse-bi', 'tokens.json'), 'utf8'));
    assert(afterLockTokens.required.light['--primary'] === '221 83% 53%', '主色已更新为人工拍板蓝 #2563eb');

    // 3b. 随后补交 Figma (official) 给出冲突主色 #dc2626 -> 必须拦截保护 human！
    const conflictRes = await onboardProduct({
      id: 'pulse-bi',
      update: true,
      figma: 'https://www.figma.com/design/ABC12345/PulseBI',
      primary: '#dc2626',
      trust: 'official',
      productsDir: tmpProductsDir,
    });
    assert(conflictRes.conflicts.length >= 1, '新官方资料与人工拍板冲突时正确拦截');
    assert(conflictRes.hasConflictFile === true, '自动生成 CONFLICT-REVIEW.md 变更对比确认单');
    const afterConflictTokens = JSON.parse(fs.readFileSync(path.join(tmpProductsDir, 'pulse-bi', 'tokens.json'), 'utf8'));
    assert(afterConflictTokens.required.light['--primary'] === '221 83% 53%', '原人工拍板主色完好无损，未被偷偷覆盖');
    const conflictMd = fs.readFileSync(path.join(tmpProductsDir, 'pulse-bi', 'CONFLICT-REVIEW.md'), 'utf8');
    assert(conflictMd.includes('required.light.--primary') && conflictMd.includes('--force-override'), '对比确认单清晰列出冲突槽位与覆盖指令');

    // 3c. 人类确认后加 --force-override -> 成功覆盖并清理冲突单
    const forceRes = await onboardProduct({
      id: 'pulse-bi',
      update: true,
      primary: '#dc2626',
      trust: 'human',
      forceOverride: true,
      productsDir: tmpProductsDir,
    });
    assert(forceRes.conflicts.length === 0, '传 --force-override 后成功应用新主色');
    assert(!fs.existsSync(path.join(tmpProductsDir, 'pulse-bi', 'CONFLICT-REVIEW.md')), '冲突解决后自动清理 CONFLICT-REVIEW.md');

    // 4. evolve-pack.js 沉淀与跨产品晋升体检
    console.log('\n[4/6] 测试越用越成熟沉淀（规矩/积木/术语/跨产品晋升体检）...');
    const r1 = addRule({
      productId: 'pulse-bi',
      title: '看板刷新提示',
      rule: '手动刷新数据成功后 2 秒内自动恢复按钮常态',
      reason: '避免误以为一直在刷新',
      productsDir: tmpProductsDir,
    });
    assert(r1.status === 'added', 'add-rule 成功沉淀新规矩');

    const rDup = addRule({
      productId: 'pulse-bi',
      title: '看板刷新提示',
      rule: '手动刷新数据成功后 2 秒内自动恢复按钮常态',
      productsDir: tmpProductsDir,
    });
    assert(rDup.status === 'duplicate', 'add-rule 自动拦截重复规矩');

    const rConf = addRule({
      productId: 'pulse-bi',
      title: '主按钮数量',
      rule: '页面底部允许放第二个主按钮',
      productsDir: tmpProductsDir,
    });
    assert(rConf.status === 'conflict_warning', 'add-rule 检测到同主题(主按钮)已有规矩时提前发出冲突预警');

    const dummyBlockSrc = path.join(tmpDir, 'kpi-strip.tsx');
    fs.writeFileSync(dummyBlockSrc, 'export function KpiStrip() { return null; }\n', 'utf8');
    const bRes = addBlock({
      productId: 'pulse-bi',
      name: 'kpi-strip',
      source: dummyBlockSrc,
      summary: '顶部经营指标条',
      productsDir: tmpProductsDir,
    });
    assert(bRes.status === 'saved' && fs.existsSync(bRes.targetFile), 'add-block 成功收藏积木 TSX');
    assert(fs.readFileSync(bRes.readmePath, 'utf8').includes('kpi-strip'), 'add-block 自动登记 blocks/README.md 索引');

    const t1 = addTerm({ productId: 'pulse-bi', term: '日活留存', meaning: '次日仍访问的活跃租户占比', productsDir: tmpProductsDir });
    const tDup = addTerm({ productId: 'pulse-bi', term: '日活留存', meaning: '重复测试', productsDir: tmpProductsDir });
    assert(t1.status === 'added' && tDup.status === 'duplicate', 'add-term 成功沉淀术语并自动去重');

    // 4b. 测试三层资产晋升、语义化版本自增、写前快照与一键回退（含回退反悔）
    const tplV1Src = path.join(tmpDir, 'audit-demo-v1.tsx');
    const tplV2Src = path.join(tmpDir, 'audit-demo-v2.tsx');
    fs.writeFileSync(tplV1Src, 'export function AuditDemoPage() { return <div>V1</div>; }\n', 'utf8');
    fs.writeFileSync(tplV2Src, 'export function AuditDemoPage() { return <div>V2</div>; }\n', 'utf8');

    const p1 = promoteAsset({
      kind: 'template',
      productId: 'pulse-bi',
      name: 'audit-demo',
      source: tplV1Src,
      summary: '版本测试模板 V1',
      skipVerify: true,
      productsDir: tmpProductsDir,
    });
    assert(p1.status === 'promoted' && p1.snapshotId && p1.version, 'promote-template 新增模板自动递增版本并生成快照');

    let blockedWithoutUpdate = false;
    try {
      promoteAsset({
        kind: 'template',
        productId: 'pulse-bi',
        name: 'audit-demo',
        source: tplV2Src,
        skipVerify: true,
        productsDir: tmpProductsDir,
      });
    } catch {
      blockedWithoutUpdate = true;
    }
    assert(blockedWithoutUpdate, '未传 --update 时自动拦截同名模板误覆盖');

    const p2 = promoteAsset({
      kind: 'template',
      productId: 'pulse-bi',
      name: 'audit-demo',
      source: tplV2Src,
      summary: '版本测试模板 V2',
      update: true,
      skipVerify: true,
      productsDir: tmpProductsDir,
    });
    assert(p2.status === 'updated' && p2.version !== p1.version, '传 --update 更新现有模板并递增修订版本号');
    assert(fs.readFileSync(p2.targetFile, 'utf8').includes('V2'), '模板内容已更新为 V2');

    const hist = listHistory({ productId: 'pulse-bi', productsDir: tmpProductsDir });
    assert(hist.snapshots.length >= 2 && hist.currentVersion === p2.version, 'history 准确列出本地快照与当前版本号');

    const rb1 = rollbackPack({ productId: 'pulse-bi', productsDir: tmpProductsDir });
    assert(rb1.status === 'rolled_back' && rb1.restoredVersion === p1.version, 'rollback 一键回退到 V1 并还原 manifest 版本号');
    assert(fs.readFileSync(p2.targetFile, 'utf8').includes('V1'), 'rollback 精准还原模板源码为 V1');
    assert(Boolean(rb1.preRollbackSnapshotId), 'rollback 前自动保存 pre-rollback 反悔快照');

    const rbToClean = rollbackPack({ productId: 'pulse-bi', to: p1.snapshotId, productsDir: tmpProductsDir });
    assert(rbToClean.status === 'rolled_back' && !fs.existsSync(p1.targetFile) && !fs.existsSync(p1.storyFile), '回退到新增前快照时自动清理新增的模板与 Story 文件');

    // 构造 2 个产品共享同一个私有 extension 槽位，测试跨产品晋升检测
    for (const pid of ['pulse-bi', 'blocked-app']) {
      const tp = path.join(tmpProductsDir, pid, 'tokens.json');
      const tj = JSON.parse(fs.readFileSync(tp, 'utf8'));
      tj.extensions = tj.extensions || { light: {}, dark: {} };
      tj.extensions.light['--chart-series-1'] = '221 83% 53%';
      fs.writeFileSync(tp, JSON.stringify(tj, null, 2), 'utf8');
    }
    const auditRep = auditPacks({ productsDir: tmpProductsDir });
    assert(
      auditRep.promotionCandidates.some((c) => c.tokenName === '--chart-series-1' && c.products.length === 2),
      'audit 自动识别出在 ≥2 个产品中共同出现的私有槽位 --chart-series-1 并提出晋升建议'
    );

    // 5. mdss-build.js template --scaffold --bundle 递归依赖一键打包带走
    console.log('\n[5/6] 测试模板 --scaffold --bundle 递归依赖一键打包带走...');
    const bundleOutDir = path.join(tmpDir, 'bundled-billing');
    execSync(
      `node scripts/mdss-build.js template billing-invoices --scaffold "${bundleOutDir}" --bundle --product finledger`,
      { cwd: REPO_ROOT, encoding: 'utf8' }
    );
    assert(fs.existsSync(path.join(bundleOutDir, 'billing-invoices.tsx')), '打包产出入口模板 TSX');
    assert(fs.existsSync(path.join(bundleOutDir, 'blocks', 'nav-shell.tsx')), '递归打包出依赖区块 blocks/nav-shell.tsx');
    assert(fs.existsSync(path.join(bundleOutDir, 'blocks', 'sidebar.tsx')), '二级递归打包出 blocks/sidebar.tsx');
    assert(fs.existsSync(path.join(bundleOutDir, 'components', 'ui', 'button.tsx')), '递归打包出底层原子组件 ui/button.tsx');
    assert(fs.existsSync(path.join(bundleOutDir, 'lib', 'utils.ts')), '递归打包出工具函数 lib/utils.ts');
    assert(fs.existsSync(path.join(bundleOutDir, 'styles', 'mdss-theme.css')), '自动生成主题入口 styles/mdss-theme.css');
    const bundledSemantic = fs.readFileSync(path.join(bundleOutDir, 'styles', 'semantic.css'), 'utf8');
    assert(bundledSemantic.includes('161 94% 30%'), '打包的 semantic.css 正确绑定 finledger 的翡翠绿主色');
    const bundleManifest = JSON.parse(fs.readFileSync(path.join(bundleOutDir, 'bundle-manifest.json'), 'utf8'));
    assert(bundleManifest.npmDependencies.includes('lucide-react'), 'bundle-manifest.json 准确列出外部 npm 依赖');

    // 6. 双非 MoArk 样板产品 (finledger / linear-ops) 真实集成验证
    console.log('\n[6/6] 验证双非 MoArk 实战样板 (finledger / linear-ops)...');
    const listOut = execSync('node scripts/mdss-build.js --list-products', { cwd: REPO_ROOT, encoding: 'utf8' });
    assert(listOut.includes('finledger') && listOut.includes('linear-ops') && listOut.includes('moark'), '--list-products 完整列出 moark + finledger + linear-ops 3 个产品档案');

    const finDense = execSync('node scripts/mdss-build.js "财务对账审批列表" --product finledger --dense', { cwd: REPO_ROOT, encoding: 'utf8' });
    assert(finDense.includes('Product: finledger'), 'finledger 检索正确绑定产品档案');
    assert(!finDense.includes('lSA7p2jnDxwymLKJC2AKX4'), 'finledger 检索绝不泄露 MoArk Figma FileKey');
    assert(finDense.includes('products/finledger/generated/semantic.css'), 'finledger 指向自身编译样式');

    const linDense = execSync('node scripts/mdss-build.js "研发项目看板编辑器" --product linear-ops --dense', { cwd: REPO_ROOT, encoding: 'utf8' });
    assert(linDense.includes('Product: linear-ops') && linDense.includes('dynamic-skeleton'), 'linear-ops 准确切入通用工作台动态骨架');
    assert(!linDense.includes('MoArk'), 'linear-ops 输出完全剥离 MoArk 字样');
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log('\n====================================================');
  console.log(`🏁 阶段 2 测试结果: ${passCount} 通过, ${failCount} 失败`);
  console.log('====================================================');
  if (failCount > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('❌ 测试执行异常:', err);
  process.exit(1);
});
