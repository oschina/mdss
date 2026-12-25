#!/usr/bin/env node

/**
 * MDSS Render Gate & Hardening Test Suite
 * ============================================================
 * 全离线端到端自动化测试，覆盖：
 *   1. verify-receipts.js 凭证签发、SHA-256 哈希防篡改（targetFile & brand-logo.tsx）、老产品零回归
 *   2. onboard-product.js 自动标记 requiredForGate: true
 *   3. verify-page.js P0 硬拦截 [P0:unverified-product-shell-snapshot]、blocks 豁免与 --skip-render-gate
 *   4. mdss-build.js --dense 首行阻断提示（严格 <= 35 行）与 preview-page.js --verify-states 联动守门
 *   5. 品牌 SVG Logo 清洗/内联本地化、拉取失败降级与宽幅字标默认 showLabel = false
 *   6. --radius-control: 0px 异常采样防护与 sync-repo-to-product.js 双源融合校准
 *   7. 顶栏搜索框槽位自动采集与还原 + P2 推广浮层通用清理（保护真实登录框与正文）
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const {
  computeFileSha256,
  writeVerifyReceipt,
  readVerifyReceipts,
  resolveRequiredGateSnapshots,
  checkShellSnapshotGate,
} = require('./lib/verify-receipts');
const { evaluateFullNodeAudit } = require('./verify-render');
const { verifyTarget, verifyPageContent, inferProductIdFromTargetPath } = require('./verify-page');
const {
  sanitizeFetchedBrandSvg,
  svgHtmlToJsx,
  isWideWordmarkLogo,
  localizeBrandSvgLogo,
  sanitizeControlRadius,
  onboardProduct,
} = require('./onboard-product');
const { generateBrandLogoTsx, generateAppShellTsx } = require('./scaffold-product-layers');
const { syncRepoToProduct } = require('./lib/sync-repo-to-product');
const {
  isBrowserProbeAvailable,
  loadPlaywrightCore,
  findChromeExecutable,
  dismissPromotionalOverlays,
  probeUrlWithBrowser,
} = require('./browser-probe');
const { parseArgs: parsePreviewArgs } = require('./preview-page');

let passed = 0;
let failed = 0;

function check(label, cond, detail = '') {
  if (cond) {
    passed++;
    console.log(`  ✅ PASS: ${label}`);
  } else {
    failed++;
    console.error(`  ❌ FAIL: ${label}${detail ? ` -> ${detail}` : ''}`);
  }
}

function createMockProductSandbox(tmpRoot, productId = 'demo-gate') {
  const productsDir = path.join(tmpRoot, 'products');
  const packDir = path.join(productsDir, productId);
  const blocksDir = path.join(packDir, 'blocks');
  const compsDir = path.join(packDir, 'components');
  const genDir = path.join(packDir, 'generated');
  const snapRoot = path.join(packDir, 'source', 'snapshots');
  const appShellSnapDir = path.join(snapRoot, 'app-shell');
  const footerSnapDir = path.join(snapRoot, 'footer');
  const heroSnapDir = path.join(snapRoot, 'hero');

  fs.mkdirSync(blocksDir, { recursive: true });
  fs.mkdirSync(compsDir, { recursive: true });
  fs.mkdirSync(genDir, { recursive: true });
  fs.mkdirSync(appShellSnapDir, { recursive: true });
  fs.mkdirSync(footerSnapDir, { recursive: true });
  fs.mkdirSync(heroSnapDir, { recursive: true });

  fs.writeFileSync(
    path.join(packDir, 'manifest.json'),
    JSON.stringify(
      {
        schemaVersion: '1.0.0',
        id: productId,
        name: 'Demo Gate',
        status: 'draft',
        defaultTheme: 'light',
        defaultLocale: 'zh-CN',
        layout: { archetype: 'top-only', headerHeight: '56px', navAlignment: 'left' },
        files: {
          tokens: 'tokens.json',
          domain: 'domain.md',
          rules: 'rules.md',
          brandLogo: 'components/brand-logo.tsx',
          snapshots: 'source/snapshots/index.json',
        },
        sources: [],
        provenance: {
          'defaults.layout.--radius-control': 'measured',
        },
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  fs.writeFileSync(
    path.join(packDir, 'tokens.json'),
    JSON.stringify(
      {
        schemaVersion: '1.0.0',
        productId,
        required: {
          light: {
            '--background': '0 0% 100%',
            '--foreground': '0 0% 12%',
            '--primary': '221 83% 53%',
            '--primary-foreground': '0 0% 100%',
            '--border': '0 0% 88%',
          },
          fonts: { '--font-sans': 'Inter, sans-serif' },
          radius: { '--radius': '6px' },
        },
        defaults: {
          layout: {
            '--radius-control': '0px',
          },
        },
        optional: { light: {}, dark: {} },
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  fs.writeFileSync(path.join(packDir, 'rules.md'), '# Rules\n', 'utf8');
  fs.writeFileSync(path.join(packDir, 'domain.md'), '# Domain\n', 'utf8');
  fs.writeFileSync(
    path.join(genDir, 'check-manifest.json'),
    JSON.stringify({
      allowedSemanticTokens: ['--background', '--foreground', '--primary', '--border', '--muted-foreground'],
    }) + '\n',
    'utf8'
  );
  fs.writeFileSync(
    path.join(genDir, 'semantic.css'),
    ':root { --background: 0 0% 100%; --foreground: 0 0% 12%; --primary: 221 83% 53%; --border: 0 0% 88%; }\n',
    'utf8'
  );

  const brandLogoPath = path.join(compsDir, 'brand-logo.tsx');
  fs.writeFileSync(
    brandLogoPath,
    'export function ProductBrandLogo() { return <span>Demo</span>; }\n',
    'utf8'
  );

  const appShellPath = path.join(blocksDir, 'app-shell.tsx');
  fs.writeFileSync(
    appShellPath,
    [
      'import * as React from "react";',
      'export function ProductAppShell({ children }: { children: React.ReactNode }) {',
      '  return <div><header>Demo</header><main>{children}</main><ProductFooter /></div>;',
      '}',
      'export function ProductFooter() {',
      '  return <footer>Demo Footer</footer>;',
      '}',
      '',
    ].join('\n'),
    'utf8'
  );

  fs.writeFileSync(
    path.join(appShellSnapDir, 'spec.json'),
    JSON.stringify({ id: 'app-shell', kind: 'block', states: { rest: {} }, slots: {} }) + '\n',
    'utf8'
  );
  fs.writeFileSync(
    path.join(footerSnapDir, 'spec.json'),
    JSON.stringify({ id: 'footer', kind: 'block', states: { rest: {} }, slots: {} }) + '\n',
    'utf8'
  );
  fs.writeFileSync(
    path.join(heroSnapDir, 'spec.json'),
    JSON.stringify({ id: 'hero', kind: 'section', states: { rest: {} }, slots: {} }) + '\n',
    'utf8'
  );

  fs.writeFileSync(
    path.join(snapRoot, 'index.json'),
    JSON.stringify(
      {
        schemaVersion: '1.0.0',
        count: 3,
        snapshots: [
          { id: 'app-shell', kind: 'block', requiredForGate: true, spec: 'source/snapshots/app-shell/spec.json', states: ['rest'], svgCount: 0 },
          { id: 'footer', kind: 'block', requiredForGate: true, spec: 'source/snapshots/footer/spec.json', states: ['rest'], svgCount: 0 },
          { id: 'hero', kind: 'section', spec: 'source/snapshots/hero/spec.json', states: ['rest'], svgCount: 0 },
        ],
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  const outputPageDir = path.join(tmpRoot, 'output', productId, 'sample-page');
  fs.mkdirSync(outputPageDir, { recursive: true });
  const outputPagePath = path.join(outputPageDir, 'page.tsx');
  fs.writeFileSync(
    outputPagePath,
    [
      'import * as React from "react";',
      `import { ProductAppShell } from "../../../products/${productId}/blocks/app-shell";`,
      'export default function SamplePage() {',
      '  return (',
      '    <ProductAppShell>',
      '      <section className="p-6 bg-background text-foreground">',
      '        <h1 className="text-heading font-emphasis">安全策略</h1>',
      '        <button type="button" onClick={() => {}} className="rounded-control bg-primary px-4 py-2 text-primary-foreground transition-colors hover:bg-primary-hover">保存设置</button>',
      '      </section>',
      '    </ProductAppShell>',
      '  );',
      '}',
      '',
    ].join('\n'),
    'utf8'
  );

  return { productsDir, packDir, appShellPath, brandLogoPath, outputPagePath };
}

async function runTests() {
  console.log('====================================================');
  console.log('🚀 开始执行 MDSS 渲染三联对比硬门禁与打磨升级全套测试');
  console.log('====================================================\n');

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-render-gate-'));

  try {
    // ------------------------------------------------------------------
    // [1/6] 验收凭证签发、SHA-256 哈希防篡改与 verify-page.js P0 硬拦截
    // ------------------------------------------------------------------
    console.log('[1/6] 测试验收凭证签发、文件篡改失效与 verify-page.js P0 硬拦截...');
    const sb = createMockProductSandbox(tmpRoot, 'demo-gate');

    const reqSnaps = resolveRequiredGateSnapshots(sb.packDir, 'demo-gate');
    check(
      'resolveRequiredGateSnapshots 仅将 block 壳层快照（app-shell/footer）纳入必验，不强制拦截 section (hero)',
      reqSnaps.length === 2 && reqSnaps.map((s) => s.id).join(',') === 'app-shell,footer',
      JSON.stringify(reqSnaps.map((s) => s.id))
    );

    const gateBefore = checkShellSnapshotGate({
      productId: 'demo-gate',
      productsDir: sb.productsDir,
      repoRoot: tmpRoot,
      targetFileAbs: sb.outputPagePath,
    });
    check('无凭证时 checkShellSnapshotGate 准确阻断 (passed=false, failures=2)', !gateBefore.passed && gateBefore.failures.length === 2);

    // 未通过时不签发 passed: true 凭证
    const rejectedReceipt = writeVerifyReceipt({
      packDir: sb.packDir,
      product: 'demo-gate',
      snapshot: 'app-shell',
      targetFile: sb.appShellPath,
      verdict: 'BLOCKED',
      passed: false,
      l1P0: 0,
      l2P0: 0,
      auditP0: 2,
      repoRoot: tmpRoot,
    });
    check('校验未通过（auditP0 > 0）时拒绝签发通过凭证', !rejectedReceipt.written && !rejectedReceipt.passed);

    // verifyTarget 校验业务页面必须触发 [P0:unverified-product-shell-snapshot]
    const blockedVerify = verifyTarget(sb.outputPagePath, {
      productId: 'demo-gate',
      repoRoot: tmpRoot,
    });
    const gateFindings = blockedVerify.results[0].findings.filter(
      (f) => f.severity === 'P0' && f.rule === 'unverified-product-shell-snapshot'
    );
    check(
      'verifyTarget 在缺少凭证时触发 2 条 [P0:unverified-product-shell-snapshot]',
      blockedVerify.verdict === 'BLOCKED' && gateFindings.length === 2,
      `verdict=${blockedVerify.verdict}, gateFindings=${gateFindings.length}`
    );
    check(
      '拦截修复建议直接包含 verify-render.js --all-states 与 read_file 审阅 side-by-side.png 指令',
      gateFindings.every((f) => f.fix.includes('verify-render.js') && f.fix.includes('--all-states') && f.fix.includes('read_file') && f.fix.includes('side-by-side.png'))
    );

    // 校验 blocks/app-shell.tsx 本身自动豁免不死锁
    const selfBlockVerify = verifyTarget(sb.appShellPath, {
      productId: 'demo-gate',
      repoRoot: tmpRoot,
    });
    check(
      '校验 products/<id>/blocks/ 本身自动豁免壳层门禁不死锁',
      selfBlockVerify.results[0].findings.every((f) => f.rule !== 'unverified-product-shell-snapshot')
    );

    // 传 skipRenderGate: true 允许显式跳过
    const skippedVerify = verifyTarget(sb.outputPagePath, {
      productId: 'demo-gate',
      repoRoot: tmpRoot,
      skipRenderGate: true,
    });
    check(
      '显式传 skipRenderGate 时豁免壳层门禁',
      skippedVerify.results[0].findings.every((f) => f.rule !== 'unverified-product-shell-snapshot')
    );

    // 签发 app-shell 与 footer 两份合法凭证
    const rApp = writeVerifyReceipt({
      packDir: sb.packDir,
      product: 'demo-gate',
      snapshot: 'app-shell',
      targetFile: sb.appShellPath,
      verdict: 'PASS',
      passed: true,
      l1P0: 0,
      l2P0: 0,
      auditP0: 0,
      l3ForegroundDiffPercent: '12.40%',
      sideBySidePng: path.join(sb.packDir, 'source/snapshots/app-shell/verify-output/rest/side-by-side.png'),
      repoRoot: tmpRoot,
    });
    const rFoot = writeVerifyReceipt({
      packDir: sb.packDir,
      product: 'demo-gate',
      snapshot: 'footer',
      targetFile: sb.appShellPath,
      verdict: 'PASS',
      passed: true,
      l1P0: 0,
      l2P0: 0,
      auditP0: 0,
      l3ForegroundDiffPercent: '15.10%',
      sideBySidePng: path.join(sb.packDir, 'source/snapshots/footer/verify-output/rest/side-by-side.png'),
      repoRoot: tmpRoot,
    });
    check(
      '签发合法凭证写入完整字段（passed/verifiedAt/targetFile/fileHash/brandLogoHash/verdict/l3ForegroundDiffPercent/sideBySidePng）',
      rApp.written &&
        rFoot.written &&
        rApp.entry.passed === true &&
        typeof rApp.entry.fileHash === 'string' &&
        rApp.entry.fileHash.length === 64 &&
        rApp.entry.brandLogoHash === computeFileSha256(sb.brandLogoPath) &&
        rApp.entry.l3ForegroundDiffPercent === '12.40%'
    );

    const passedVerify = verifyTarget(sb.outputPagePath, {
      productId: 'demo-gate',
      repoRoot: tmpRoot,
    });
    check(
      '凭证齐全且哈希匹配时 verifyTarget 顺利放行（0 unverified-product-shell-snapshot）',
      passedVerify.results[0].findings.every((f) => f.rule !== 'unverified-product-shell-snapshot') &&
        passedVerify.totalP0 === 0,
      JSON.stringify(passedVerify.results[0].findings)
    );

    // 篡改 app-shell.tsx 后凭证自动失效
    const origAppShell = fs.readFileSync(sb.appShellPath, 'utf8');
    fs.writeFileSync(sb.appShellPath, origAppShell + '\n// edited\n', 'utf8');
    const afterEditShell = checkShellSnapshotGate({
      productId: 'demo-gate',
      productsDir: sb.productsDir,
      repoRoot: tmpRoot,
      targetFileAbs: sb.outputPagePath,
    });
    check(
      '修改 blocks/app-shell.tsx 后凭证因 file-hash-mismatch 自动失效',
      !afterEditShell.passed && afterEditShell.failures.every((f) => f.reason === 'file-hash-mismatch')
    );
    fs.writeFileSync(sb.appShellPath, origAppShell, 'utf8');

    // 篡改 brand-logo.tsx 后凭证自动失效
    const origLogo = fs.readFileSync(sb.brandLogoPath, 'utf8');
    fs.writeFileSync(sb.brandLogoPath, origLogo + '\n// logo changed\n', 'utf8');
    const afterEditLogo = checkShellSnapshotGate({
      productId: 'demo-gate',
      productsDir: sb.productsDir,
      repoRoot: tmpRoot,
      targetFileAbs: sb.outputPagePath,
    });
    check(
      '修改 components/brand-logo.tsx 后凭证因 brand-logo-hash-mismatch 自动失效',
      !afterEditLogo.passed && afterEditLogo.failures.every((f) => f.reason === 'brand-logo-hash-mismatch')
    );
    fs.writeFileSync(sb.brandLogoPath, origLogo, 'utf8');

    // 多状态快照仅跑单态 rest 不能绕过 open:Products 验收；补齐全部状态后自动放行
    const multiSb = createMockProductSandbox(tmpRoot, 'demo-multi-state');
    fs.writeFileSync(
      path.join(multiSb.packDir, 'source', 'snapshots', 'app-shell', 'spec.json'),
      JSON.stringify({ id: 'app-shell', kind: 'block', states: { rest: { viewport: { width: 1440, height: 900 } }, 'open:Products': { viewport: { width: 1440, height: 900 } } } }, null, 2),
      'utf8'
    );
    fs.writeFileSync(
      path.join(multiSb.packDir, 'source', 'snapshots', 'index.json'),
      JSON.stringify({
        schemaVersion: '1.0.0',
        snapshots: [
          { id: 'app-shell', kind: 'block', requiredForGate: true, spec: 'source/snapshots/app-shell/spec.json', states: ['rest', 'open:Products'] },
          { id: 'footer', kind: 'block', requiredForGate: false, spec: 'source/snapshots/footer/spec.json', states: ['rest'] },
        ],
      }, null, 2),
      'utf8'
    );
    const multiReq = resolveRequiredGateSnapshots(multiSb.packDir, 'demo-multi-state');
    check(
      'resolveRequiredGateSnapshots 尊重显式 requiredForGate: false，并从 spec.json 读取全部状态键',
      multiReq.length === 1 && multiReq[0].id === 'app-shell' && multiReq[0].states.join(',') === 'rest,open:Products',
      JSON.stringify(multiReq)
    );
    const partialReceipt = writeVerifyReceipt({
      packDir: multiSb.packDir,
      product: 'demo-multi-state',
      snapshot: 'app-shell',
      targetFile: multiSb.appShellPath,
      verdict: 'PASS',
      passed: true,
      l1P0: 0,
      l2P0: 0,
      auditP0: 0,
      verifiedStates: ['rest'],
      requiredStates: ['rest', 'open:Products'],
      repoRoot: tmpRoot,
    });
    const gatePartial = checkShellSnapshotGate({
      productId: 'demo-multi-state',
      productsDir: multiSb.productsDir,
      repoRoot: tmpRoot,
      targetFileAbs: multiSb.outputPagePath,
    });
    check(
      '多状态快照仅通过单态 rest 时判 PARTIAL 并以 missing-states 阻断（禁止绕过 open:*）',
      partialReceipt.written &&
        partialReceipt.passed === false &&
        partialReceipt.entry.verdict === 'PARTIAL' &&
        !gatePartial.passed &&
        gatePartial.failures[0].reason === 'missing-states',
      JSON.stringify({ partialReceipt: partialReceipt.entry, gatePartial: gatePartial.failures })
    );
    const completedReceipt = writeVerifyReceipt({
      packDir: multiSb.packDir,
      product: 'demo-multi-state',
      snapshot: 'app-shell',
      targetFile: multiSb.appShellPath,
      verdict: 'PASS',
      passed: true,
      l1P0: 0,
      l2P0: 0,
      auditP0: 0,
      verifiedStates: ['open:Products'],
      requiredStates: ['rest', 'open:Products'],
      repoRoot: tmpRoot,
    });
    const gateCompleted = checkShellSnapshotGate({
      productId: 'demo-multi-state',
      productsDir: multiSb.productsDir,
      repoRoot: tmpRoot,
      targetFileAbs: multiSb.outputPagePath,
    });
    check(
      '补齐剩余状态 open:Products 后自动合并状态并解锁门禁',
      completedReceipt.passed === true && gateCompleted.passed === true,
      JSON.stringify({ completedReceipt: completedReceipt.entry, gateCompleted })
    );

    // 伪造无关文件顶包 targetFile 必须被 target-file-mismatch 阻断
    const decoyFile = path.join(tmpRoot, 'decoy-shell.tsx');
    fs.writeFileSync(decoyFile, 'export function Decoy() { return null; }\n', 'utf8');
    writeVerifyReceipt({
      packDir: multiSb.packDir,
      product: 'demo-multi-state',
      snapshot: 'app-shell',
      targetFile: decoyFile,
      verdict: 'PASS',
      passed: true,
      l1P0: 0,
      l2P0: 0,
      auditP0: 0,
      verifiedStates: ['rest', 'open:Products'],
      requiredStates: ['rest', 'open:Products'],
      repoRoot: tmpRoot,
    });
    const gateDecoy = checkShellSnapshotGate({
      productId: 'demo-multi-state',
      productsDir: multiSb.productsDir,
      repoRoot: tmpRoot,
      targetFileAbs: multiSb.outputPagePath,
    });
    check(
      '使用产品外无关文件顶包签发凭证时被 target-file-mismatch 硬拦截',
      !gateDecoy.passed && gateDecoy.failures[0].reason === 'target-file-mismatch',
      JSON.stringify(gateDecoy.failures)
    );

    // verify-page.js 未显式传 --product 时从 output/<id>/ 自动推断产品 ID（防止静默回退 moark 绕过门禁）
    check(
      'inferProductIdFromTargetPath 从 output/<id>/ 自动识别真实产品 ID',
      inferProductIdFromTargetPath(path.join(REPO_ROOT, 'output', 'moark', 'demo', 'page.tsx'), REPO_ROOT) === 'moark' &&
        inferProductIdFromTargetPath(sb.outputPagePath, tmpRoot) === 'demo-gate'
    );

    // 老产品（如 moark）无 source/snapshots/index.json 时零回归放行
    const legacyGate = checkShellSnapshotGate({
      productId: 'moark',
      productsDir: path.join(REPO_ROOT, 'products'),
      repoRoot: REPO_ROOT,
      targetFileAbs: path.join(REPO_ROOT, 'output', 'moark', 'demo', 'page.tsx'),
    });
    check('老产品（moark）无快照索引时零回归放行', legacyGate.passed === true);

    // evaluateFullNodeAudit 兼容脱敏占位符 [REDACTED_EMAIL] / [REDACTED_PHONE]
    const auditRedacted = evaluateFullNodeAudit(
      [
        { kind: 'text', text: '[REDACTED_EMAIL]', relBox: { x: 10, y: 10, w: 100, h: 16 }, styles: { colorHex: '#898a8a', fontSize: '14px' } },
        { kind: 'text', text: '[REDACTED_PHONE]', relBox: { x: 10, y: 30, w: 100, h: 16 }, styles: { colorHex: '#898a8a', fontSize: '14px' } },
      ],
      [
        { kind: 'text', text: 'git@oschina.cn', relBox: { x: 10, y: 10, w: 100, h: 16 }, styles: { colorHex: '#898a8a', fontSize: '14px' } },
        { kind: 'text', text: '13058176526', relBox: { x: 10, y: 30, w: 100, h: 16 }, styles: { colorHex: '#898a8a', fontSize: '14px' } },
      ]
    );
    check(
      'evaluateFullNodeAudit 兼容 [REDACTED_EMAIL] / [REDACTED_PHONE] 语义匹配',
      auditRedacted.passed && auditRedacted.p0Count === 0 && auditRedacted.matchedCount === 2
    );

    // ------------------------------------------------------------------
    // [2/6] mdss-build.js --dense 与 preview-page.js 参数联动守门
    // ------------------------------------------------------------------
    console.log('\n[2/6] 测试 mdss-build.js --dense 阻断提示（<=35行）与 preview-page.js 门禁参数...');
    // 删除凭证测试 mdss-build.js --dense 阻断提示
    const receiptsPath = path.join(sb.packDir, 'source', 'snapshots', 'verify-receipts.json');
    fs.unlinkSync(receiptsPath);

    const denseBlocked = spawnSync(
      process.execPath,
      [
        path.join(REPO_ROOT, 'scripts', 'mdss-build.js'),
        '仓库安全设置',
        '--product',
        'demo-gate',
        '--products-root',
        sb.productsDir,
        '--dense',
      ],
      { encoding: 'utf8' }
    );
    const denseLines = (denseBlocked.stdout || '').trim().split('\n');
    check(
      'mdss-build.js --dense 缺凭证时在 First Action 输出醒目 P0 阻断提示',
      denseBlocked.status === 0 &&
        /First Action:\s*⛔ \[P0 壳层未验阻断\].*verify-render\.js.*--all-states/.test(denseBlocked.stdout),
      denseBlocked.stdout
    );
    check(
      `mdss-build.js --dense 保持 <= 35 行硬约束 (实际: ${denseLines.length} 行)`,
      denseLines.length <= 35
    );

    const parsedPrev = parsePreviewArgs([
      'node',
      'preview-page.js',
      'page.tsx',
      '--product',
      'demo-gate',
      '--verify-states',
      '--allow-unverified-shell',
    ]);
    check(
      'preview-page.js parseArgs 正确解析 --allow-unverified-shell',
      parsedPrev.verifyStates === true && parsedPrev.allowUnverifiedShell === true
    );

    // 真实无头运行 preview-page.js --verify-states 校验缺凭证 FAIL 与 --allow-unverified-shell PASS
    if (isBrowserProbeAvailable()) {
      const htmlPagePath = path.join(tmpRoot, 'output', 'demo-gate', 'html-check', 'index.html');
      fs.mkdirSync(path.dirname(htmlPagePath), { recursive: true });
      fs.writeFileSync(
        htmlPagePath,
        '<!doctype html><html><head><meta charset="utf-8"><title>GateCheck</title></head><body><main><h1>OK</h1></main></body></html>',
        'utf8'
      );
      const envWithProducts = { ...process.env, MDSS_PRODUCTS_DIR: sb.productsDir };
      const prevBlocked = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'preview-page.js'),
          htmlPagePath,
          '--product',
          'demo-gate',
          '--stack',
          'html',
          '--verify-states',
          '--json',
        ],
        { encoding: 'utf8', env: envWithProducts }
      );
      let prevBlockedJson = null;
      try {
        prevBlockedJson = JSON.parse(prevBlocked.stdout || '{}');
      } catch {
        prevBlockedJson = null;
      }
      check(
        'preview-page.js --verify-states 缺壳层凭证时判 FAIL（退出码 1）并输出精准修复命令',
        prevBlocked.status === 1 &&
          prevBlockedJson &&
          prevBlockedJson.verdict === 'FAIL' &&
          prevBlockedJson.checks &&
          prevBlockedJson.checks.shellSnapshotGate &&
          prevBlockedJson.checks.shellSnapshotGate.passed === false &&
          prevBlockedJson.checks.shellSnapshotGate.commands.length === 2,
        `status=${prevBlocked.status}, out=${(prevBlocked.stdout || '').slice(0, 260)}`
      );

      const prevAllowed = spawnSync(
        process.execPath,
        [
          path.join(REPO_ROOT, 'scripts', 'preview-page.js'),
          htmlPagePath,
          '--product',
          'demo-gate',
          '--stack',
          'html',
          '--verify-states',
          '--allow-unverified-shell',
          '--json',
        ],
        { encoding: 'utf8', env: envWithProducts }
      );
      let prevAllowedJson = null;
      try {
        prevAllowedJson = JSON.parse(prevAllowed.stdout || '{}');
      } catch {
        prevAllowedJson = null;
      }
      check(
        'preview-page.js --verify-states --allow-unverified-shell 显式跳过壳层门禁并判 PASS',
        prevAllowed.status === 0 &&
          prevAllowedJson &&
          prevAllowedJson.verdict === 'PASS' &&
          prevAllowedJson.checks.shellSnapshotGate.skipped === true,
        `status=${prevAllowed.status}, out=${(prevAllowed.stdout || '').slice(0, 260)}`
      );
    }

    // ------------------------------------------------------------------
    // [3/6] 品牌 SVG Logo 清洗/内联本地化 + 宽幅字标默认 showLabel = false
    // ------------------------------------------------------------------
    console.log('\n[3/6] 测试品牌 SVG Logo 自动内联本地化与宽幅字标 showLabel = false...');
    const dirtySvg =
      '<?xml version="1.0"?><!-- comment --><svg width="286px" height="90px" onclick="alert(1)" xmlns="http://www.w3.org/2000/svg"><script>evil()</script><script/><style type="text/css"><![CDATA[.st0{fill:#C71D23;}]]></style><defs><linearGradient id="g1"><stop offset="0%" stop-color="#fff"/></linearGradient></defs><rect class="st0" fill="url(#g1)" vector-effect="non-scaling-stroke" width="286" height="90" /><a href="javascript:alert(2)"></a></svg>';
    const cleaned = sanitizeFetchedBrandSvg(dirtySvg);
    const cleanedJsx = cleaned ? svgHtmlToJsx(cleaned.svg) : '';
    check(
      'sanitizeFetchedBrandSvg + svgHtmlToJsx 清洗成对/自闭合 <script>/onclick/javascript:/CDATA，安全转义 <style> 为 JSX 表达式并重写防冲突 SVG ID',
      Boolean(cleaned && cleaned.svg) &&
        !cleaned.svg.includes('<script') &&
        !cleaned.svg.includes('onclick') &&
        !cleaned.svg.includes('javascript:') &&
        !cleaned.svg.includes('<!--') &&
        /id="svg_[a-f0-9]+_g1"/.test(cleaned.svg) &&
        /url\(#svg_[a-f0-9]+_g1\)/.test(cleaned.svg) &&
        !cleanedJsx.includes('CDATA') &&
        cleanedJsx.includes('<style>{".st0{fill:#C71D23;}"}</style>') &&
        cleanedJsx.includes('vectorEffect="non-scaling-stroke"') &&
        cleaned.svg.includes('viewBox="0 0 286 90"') &&
        cleaned.svg.includes('class="h-7 w-auto shrink-0"') &&
        cleaned.aspectRatio > 3.1,
      cleanedJsx
    );

    // 本地 mock HTTP Server 测试远程 .svg URL 拉取内联与 404 降级
    const svgServer = http.createServer((req, res) => {
      if (req.url === '/static/logo-black.svg') {
        res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
        res.end('<svg viewBox="0 0 240 60" xmlns="http://www.w3.org/2000/svg"><path d="M0 0h240v60H0z" fill="#111"/></svg>');
        return;
      }
      if (req.url === '/static/square-mark.svg') {
        res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
        res.end('<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg"><circle cx="16" cy="16" r="14" fill="#2563eb"/></svg>');
        return;
      }
      res.writeHead(404);
      res.end('Not Found');
    });
    await new Promise((resolve) => svgServer.listen(0, '127.0.0.1', resolve));
    const svgPort = svgServer.address().port;

    try {
      const locWordmark = await localizeBrandSvgLogo({
        kind: 'image',
        src: `http://127.0.0.1:${svgPort}/static/logo-black.svg`,
        alt: 'Acme',
      });
      check(
        'localizeBrandSvgLogo 自动拉取远程 .svg 转为 inline-svg 且标记 isWordmark=true',
        locWordmark.kind === 'inline-svg' && locWordmark.localizedFromSvgUrl === true && locWordmark.isWordmark === true
      );
      const wordmarkTsx = generateBrandLogoTsx({ id: 'acme', name: 'Acme' }, { brandLogo: locWordmark });
      check(
        '宽幅内联 SVG Logo 生成 brand-logo.tsx 默认 showLabel = false',
        wordmarkTsx.includes('showLabel = false') && wordmarkTsx.includes('<svg') && !wordmarkTsx.includes('<img')
      );

      const locSquare = await localizeBrandSvgLogo({
        kind: 'image',
        src: `http://127.0.0.1:${svgPort}/static/square-mark.svg`,
        alt: 'Cube',
      });
      const squareTsx = generateBrandLogoTsx({ id: 'cube', name: 'Cube' }, { brandLogo: locSquare });
      check(
        '1:1 方形图标 Logo 生成 brand-logo.tsx 保持 showLabel = true',
        locSquare.kind === 'inline-svg' && locSquare.isWordmark === false && squareTsx.includes('showLabel = true')
      );

      const fallbackImg = await localizeBrandSvgLogo({
        kind: 'image',
        src: `http://127.0.0.1:${svgPort}/static/missing-logo-white.svg`,
        alt: 'Fallback',
      });
      const fallbackTsx = generateBrandLogoTsx({ id: 'fb', name: 'Fallback' }, { brandLogo: fallbackImg });
      check(
        '远程 SVG 拉取 404 时优雅降级为 <img> 且按文件名 logo-white 默认 showLabel = false',
        fallbackImg.kind === 'image' && isWideWordmarkLogo(fallbackImg) && fallbackTsx.includes('<img') && fallbackTsx.includes('showLabel = false')
      );

      const ratioImgTsx = generateBrandLogoTsx(
        { id: 'wide', name: 'WideBrand' },
        { brandLogo: { kind: 'image', src: 'https://cdn.example.com/brand.png', naturalWidth: 220, naturalHeight: 64 } }
      );
      check(
        '宽幅栅格图片 Logo (naturalWidth/naturalHeight >= 1.8) 默认 showLabel = false',
        ratioImgTsx.includes('showLabel = false')
      );
    } finally {
      await new Promise((resolve) => svgServer.close(resolve));
    }

    // ------------------------------------------------------------------
    // [4/6] --radius-control: 0px 异常采样防护 & 双源融合校准
    // ------------------------------------------------------------------
    console.log('\n[4/6] 测试 --radius-control: 0px 异常采样防护与仓库双源融合校准...');
    check(
      '存在其他正圆角证据（radiusCard=8px）时拒绝写入 --radius-control: 0px',
      sanitizeControlRadius('0px', { radiusCard: '8px' }) === null
    );
    check(
      '全站极简 0px 锐角风格（无正圆角证据）时保留 0px',
      sanitizeControlRadius('0px', { radiusCard: '0px', radiusPopover: '0px' }) === '0px'
    );
    check(
      '正常正圆角（6px）原样保留',
      sanitizeControlRadius('6px', { radiusCard: '8px' }) === '6px'
    );

    // 测试 syncRepoToProduct 双源融合自动将异常 0px 校准为仓库 borderRadius (6px)
    const syncRes = syncRepoToProduct({
      productId: 'demo-gate',
      productsDir: sb.productsDir,
      compile: false,
      force: true,
      scanResult: {
        meta: { provider: 'local', canonicalUrl: 'local:demo', repoName: 'demo', commitSha: 'abc123' },
        workspace: { mdssStack: 'nextjs', compositeStackLabel: 'Next.js', stack: {} },
        tokens: {
          mdssTokenUpdates: {
            'required.radius.--radius': '6px',
          },
          mappedDetails: [],
          rawTokens: {},
          darkTokens: {},
        },
        components: { totalComponents: 0, components: [], storybook: { detected: false, storyCount: 0, coveredComponents: [] } },
        routes: { modes: [], totalRoutes: 0, routes: [] },
      },
    });
    const syncedTokens = JSON.parse(fs.readFileSync(path.join(sb.packDir, 'tokens.json'), 'utf8'));
    check(
      'syncRepoToProduct 双源融合将异常采样 --radius-control: 0px 校准为仓库 6px',
      !syncRes.skipped && syncedTokens.defaults.layout['--radius-control'] === '6px',
      JSON.stringify(syncedTokens.defaults.layout)
    );

    // 验证 human 拍板保护：即使仓库传 4px，人工锁定 0px 绝不被覆盖
    const manifestHuman = JSON.parse(fs.readFileSync(path.join(sb.packDir, 'manifest.json'), 'utf8'));
    manifestHuman.provenance['defaults.layout.--radius-control'] = 'human';
    fs.writeFileSync(path.join(sb.packDir, 'manifest.json'), JSON.stringify(manifestHuman, null, 2) + '\n', 'utf8');
    syncedTokens.defaults.layout['--radius-control'] = '0px';
    fs.writeFileSync(path.join(sb.packDir, 'tokens.json'), JSON.stringify(syncedTokens, null, 2) + '\n', 'utf8');
    syncRepoToProduct({
      productId: 'demo-gate',
      productsDir: sb.productsDir,
      compile: false,
      force: true,
      scanResult: {
        meta: { provider: 'local', canonicalUrl: 'local:demo', repoName: 'demo', commitSha: 'def456' },
        workspace: { mdssStack: 'nextjs', compositeStackLabel: 'Next.js', stack: {} },
        tokens: { mdssTokenUpdates: { 'required.radius.--radius': '4px' }, mappedDetails: [], rawTokens: {}, darkTokens: {} },
        components: { totalComponents: 0, components: [], storybook: { detected: false, storyCount: 0, coveredComponents: [] } },
        routes: { modes: [], totalRoutes: 0, routes: [] },
      },
    });
    const humanProtectedTokens = JSON.parse(fs.readFileSync(path.join(sb.packDir, 'tokens.json'), 'utf8'));
    check(
      'syncRepoToProduct 严守 human 拍板保护，不覆盖人工锁定的 --radius-control',
      humanProtectedTokens.defaults.layout['--radius-control'] === '0px'
    );

    // ------------------------------------------------------------------
    // [5/6] 顶栏搜索框槽位自动还原（scaffold-product-layers.js）
    // ------------------------------------------------------------------
    console.log('\n[5/6] 测试顶栏搜索框槽位自动还原（scaffold-product-layers.js）...');
    const generatedShell = generateAppShellTsx(
      {
        id: 'search-demo',
        name: 'SearchDemo',
        layout: { archetype: 'top-only', headerHeight: '54px', navAlignment: 'left', hasHeaderSearch: true },
      },
      [
        { id: '/explore', label: '开源' },
        { id: '/enterprises', label: '企业版' },
      ],
      [{ collapsible: false, items: [{ id: '/explore', label: '开源' }, { id: '/enterprises', label: '企业版' }] }],
      {
        snapshots: [
          {
            id: 'app-shell',
            kind: 'block',
            slots: {
              container: { height: '54px', maxWidth: '1440px' },
              headerSearch: {
                placeholder: '搜开源',
                ariaLabel: '搜开源',
                width: '236px',
                height: '32px',
                iconPosition: 'right',
              },
              headerActions: [
                { kind: 'link', label: '登录', href: '/login', variant: 'ghost', styles: { color: 'rgb(156, 163, 175)', fontSize: '14px' } },
              ],
            },
          },
        ],
      }
    );
    check(
      'generateAppShellTsx 自动注入 DEFAULT_HEADER_SEARCH 与「搜开源」搜索框槽位',
      generatedShell.includes('DEFAULT_HEADER_SEARCH') &&
        generatedShell.includes('"placeholder": "搜开源"') &&
        generatedShell.includes('data-slot="header-search"') &&
        generatedShell.includes('type="search"')
    );
    check(
      'generateAppShellTsx 自动识别柔和灰登录动作按钮为 colorRole: "muted"',
      generatedShell.includes('"colorRole": "muted"')
    );

    // ------------------------------------------------------------------
    // [6/6] 无头 Playwright 端到端：推广浮层清理 + 顶栏搜索框采集 + 0px 按钮免疫 + requiredForGate 落盘
    // ------------------------------------------------------------------
    console.log('\n[6/6] 测试无头 Playwright 推广浮层清理、顶栏搜索框采集与 requiredForGate 自动落盘...');
    if (isBrowserProbeAvailable()) {
      const mockHtml = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>Mock Portal</title>
  <style>
    body { margin: 0; font-family: -apple-system, sans-serif; background: #ffffff; color: #1f1f1f; }
    header { height: 54px; padding: 0 24px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #e5e7eb; background: #ffffff; }
    .nav-left { display: flex; align-items: center; gap: 24px; }
    .nav-left a { text-decoration: none; color: #1f1f1f; font-size: 16px; }
    .nav-right { display: flex; align-items: center; gap: 20px; }
    .search-box { display: flex; align-items: center; width: 236px; height: 32px; border: 1px solid #d1d5db; border-radius: 6px; padding: 0 10px; background: #fff; }
    .search-box input { border: none; outline: none; width: 100%; font-size: 14px; }
    .icon-btn { background: transparent; border: none; border-radius: 0px; width: 48px; height: 32px; }
    .cta-btn { background: #2563eb; color: #ffffff; border: none; border-radius: 6px; height: 36px; padding: 0 16px; }
    main { padding: 48px 24px; min-height: 400px; }
    footer { padding: 24px; border-top: 1px solid #e5e7eb; background: #f9fafb; }
    .promo-overlay { position: fixed; inset: 0; margin: auto; width: 420px; height: 220px; z-index: 9999; background: #fff; border: 1px solid #ddd; box-shadow: 0 8px 30px rgba(0,0,0,0.2); padding: 24px; }
    .login-dialog { position: fixed; left: 20px; bottom: 20px; width: 320px; height: 180px; z-index: 500; background: #fff; border: 1px solid #ddd; padding: 16px; }
  </style>
</head>
<body>
  <header>
    <div class="nav-left">
      <a href="/"><img src="/logo-black.svg" alt="Mock Logo" style="height:28px;width:96px;" /></a>
      <a href="/explore">开源</a>
      <a href="/enterprise">企业版</a>
      <a href="/docs">文档</a>
    </div>
    <div class="nav-right">
      <form class="search-box" role="search">
        <input type="text" placeholder="搜开源" />
        <svg width="16" height="16" viewBox="0 0 16 16"><circle cx="7" cy="7" r="5" stroke="#1f1f1f" fill="none"/></svg>
      </form>
      <a href="/login" style="color: rgb(156, 163, 175); font-size: 14px;">登录</a>
      <a href="/signup" style="color: rgb(156, 163, 175); font-size: 14px;">注册</a>
    </div>
  </header>
  <main>
    <h1>欢迎使用开源代码托管</h1>
    <button type="button" class="icon-btn">折叠</button>
    <button type="button" class="icon-btn">筛选</button>
    <button type="button" class="icon-btn">排序</button>
    <button type="button" class="cta-btn">立即创建</button>
  </main>
  <footer>
    <a href="/about">关于我们</a>
    <a href="/terms">使用条款</a>
  </footer>
  <div id="promo" class="promo-overlay" role="dialog">
    <h3>功能上新体验引导</h3>
    <p>欢迎体验全新 AI 助手功能</p>
    <button id="dismiss-promo" type="button" onclick="document.getElementById('promo').style.display='none'">不再自动展开</button>
  </div>
  <div id="real-login" class="login-dialog" role="dialog">
    <h4>账号登录</h4>
    <input type="text" placeholder="用户名" />
    <input type="password" placeholder="密码" />
    <button type="button">跳过</button>
  </div>
</body>
</html>`;

      const mockServer = http.createServer((req, res) => {
        if (req.url === '/logo-black.svg') {
          res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
          res.end('<svg viewBox="0 0 240 70" xmlns="http://www.w3.org/2000/svg"><rect width="240" height="70" fill="#c71d23"/></svg>');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(mockHtml);
      });
      await new Promise((resolve) => mockServer.listen(0, '127.0.0.1', resolve));
      const mockPort = mockServer.address().port;
      const mockUrl = `http://127.0.0.1:${mockPort}/`;

      try {
        // 6.1 独立验证 dismissPromotionalOverlays：关闭推广引导，严禁误关真实登录框与正文
        const pw = loadPlaywrightCore();
        const browser = await pw.chromium.launch({
          headless: true,
          executablePath: findChromeExecutable(),
          args: ['--no-sandbox', '--disable-setuid-sandbox'],
        });
        try {
          const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
          await page.goto(mockUrl, { waitUntil: 'networkidle' });
          const dismissRes = await dismissPromotionalOverlays(page);
          const visibility = await page.evaluate(() => ({
            promoHidden: getComputedStyle(document.getElementById('promo')).display === 'none',
            loginStillVisible: getComputedStyle(document.getElementById('real-login')).display !== 'none',
            mainStillVisible: getComputedStyle(document.querySelector('main')).display !== 'none',
          }));
          check(
            'dismissPromotionalOverlays 成功点击关闭「不再自动展开」推广浮层',
            dismissRes.clickedCount >= 1 && visibility.promoHidden === true,
            JSON.stringify({ dismissRes, visibility })
          );
          check(
            'dismissPromotionalOverlays 严格保护含 password 的真实登录框与 <main> 正文不误关',
            visibility.loginStillVisible === true && visibility.mainStillVisible === true
          );
        } finally {
          await browser.close();
        }

        // 6.2 端到端 onboardProduct（本地 mock 站）：验证 requiredForGate、headerSearch、内联 SVG Logo、radiusControl=6px
        const onboardTmpProducts = path.join(tmpRoot, 'onboard-products');
        fs.mkdirSync(onboardTmpProducts, { recursive: true });
        await onboardProduct({
          id: 'mock-portal',
          name: 'Mock Portal',
          url: mockUrl,
          productsDir: onboardTmpProducts,
          crawl: false,
          maxPages: 1,
          probePages: 1,
          useBrowser: true,
        });

        const portalDir = path.join(onboardTmpProducts, 'mock-portal');
        const snapIdx = JSON.parse(fs.readFileSync(path.join(portalDir, 'source', 'snapshots', 'index.json'), 'utf8'));
        const appShellEntry = snapIdx.snapshots.find((s) => s.id === 'app-shell');
        const footerEntry = snapIdx.snapshots.find((s) => s.id === 'footer');
        check(
          'onboardProduct 为 app-shell 与 footer 自动写入 requiredForGate: true',
          Boolean(appShellEntry && appShellEntry.requiredForGate === true) &&
            Boolean(footerEntry && footerEntry.requiredForGate === true),
          JSON.stringify(snapIdx.snapshots)
        );

        const appShellSpec = JSON.parse(
          fs.readFileSync(path.join(portalDir, 'source', 'snapshots', 'app-shell', 'spec.json'), 'utf8')
        );
        check(
          'browser-probe 自动采集顶栏中文搜索框 slots.headerSearch (placeholder="搜开源")',
          Boolean(appShellSpec.slots && appShellSpec.slots.headerSearch) &&
            appShellSpec.slots.headerSearch.placeholder === '搜开源',
          JSON.stringify(appShellSpec.slots && appShellSpec.slots.headerSearch)
        );

        const generatedAppShellCode = fs.readFileSync(path.join(portalDir, 'blocks', 'app-shell.tsx'), 'utf8');
        check(
          'onboardProduct 生成的 blocks/app-shell.tsx 自动包含「搜开源」搜索框槽位',
          generatedAppShellCode.includes('"placeholder": "搜开源"') && generatedAppShellCode.includes('data-slot="header-search"')
        );

        const generatedBrandLogoCode = fs.readFileSync(path.join(portalDir, 'components', 'brand-logo.tsx'), 'utf8');
        check(
          'onboardProduct 自动拉取 .svg Logo 内联至 brand-logo.tsx 且宽幅字标默认 showLabel = false',
          generatedBrandLogoCode.includes('<svg') &&
            !generatedBrandLogoCode.includes('<img') &&
            generatedBrandLogoCode.includes('showLabel = false')
        );

        const portalTokens = JSON.parse(fs.readFileSync(path.join(portalDir, 'tokens.json'), 'utf8'));
        check(
          '存在 3 个 0px 无边框按钮 + 1 个 6px 实体按钮时，--radius-control 不被误采样为 0px（实测 6px）',
          portalTokens.defaults && portalTokens.defaults.layout['--radius-control'] === '6px',
          JSON.stringify(portalTokens.defaults && portalTokens.defaults.layout)
        );
      } finally {
        await new Promise((resolve) => mockServer.close(resolve));
      }
    } else {
      console.log('  ⏭️ SKIP: 本机无 Playwright/Chrome，跳过无头浏览器端到端检查');
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  console.log('\n====================================================');
  console.log(`🏁 渲染三联硬门禁与打磨测试结果: ${passed} 通过, ${failed} 失败`);
  console.log('====================================================');
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error('❌ 测试异常终止:', err);
  process.exit(1);
});
