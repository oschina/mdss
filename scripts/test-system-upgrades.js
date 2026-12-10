#!/usr/bin/env node

/**
 * MDSS 通用系统性升级自动化测试套件
 * 覆盖：
 *   1. 侧边栏 ProductAppShell 增量挂载契约与桌面/折叠/窄屏兼容
 *   2. verify-page.js 侧栏壳层复用/防覆写校验、output/ 目录洁净门禁、旁路 CSS 升级门禁
 *   3. sanitize-probe.js 敏感凭据与 PII 自动脱敏守卫（含零误伤边界）
 *   4. browser-probe.js 鉴权会话参数校验、CLI 解析与登录墙检测
 *   5. onboard-product.js 鉴权参数透传、脱敏落盘与建档收敛规范生成
 */

const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const { generateAppShellTsx } = require('./scaffold-product-layers.js');
const { verifyTarget } = require('./verify-page.js');
const {
  createSanitizeStats,
  sanitizeUrl,
  sanitizeText,
  sanitizeHtmlSnapshot,
  sanitizeObject,
  formatSanitizeSummary,
} = require('./lib/sanitize-probe.js');
const {
  parseAuthOptions,
  looksLikeLoginWall,
  parseProbeCliArgs,
  probeUrlWithBrowser,
  isBrowserProbeAvailable,
  findChromeExecutable,
} = require('./browser-probe.js');
const { onboardProduct } = require('./onboard-product.js');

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

function checkPage(targetPath, opts) {
  return verifyTarget(targetPath, opts).results[0];
}

async function main() {
  console.log('====================================================');
  console.log('🚀 开始执行 MDSS 通用系统性升级回归测试');
  console.log('====================================================\n');

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-upgrade-test-'));

  try {
    // ---------------------------------------------------------
    // 1. 侧边栏 ProductAppShell 增量挂载契约与三态兼容
    // ---------------------------------------------------------
    console.log('[1/5] 测试侧边栏 ProductAppShell 增量挂载契约与桌面/折叠/窄屏兼容...');
    const sidebarManifest = {
      id: 'console-demo',
      name: 'ConsoleDemo',
      defaultLocale: 'zh-CN',
      layout: { archetype: 'top-and-side', sidebarWidth: '240px', hasCommandSearch: true },
    };
    const sidebarShellCode = generateAppShellTsx(sidebarManifest, {
      layout: sidebarManifest.layout,
      navGroups: [
        {
          title: '工作台',
          items: [
            { id: 'overview', label: '概览', href: '/overview' },
            { id: 'projects', label: '项目', href: '/projects' },
          ],
        },
      ],
    });
    assert(/export function mergeNavGroups\b/.test(sidebarShellCode), '侧边栏 app-shell.tsx 导出 mergeNavGroups 增量合并函数');
    assert(/\bextraNavItems\?:\s*ShellNavItem\[\]/.test(sidebarShellCode), 'ProductAppShellProps 支持 extraNavItems 增量追加');
    assert(/\bextraNavGroups\?:\s*ShellNavGroup\[\]/.test(sidebarShellCode), 'ProductAppShellProps 支持 extraNavGroups 增量追加');
    assert(/\bhref\?:\s*string/.test(sidebarShellCode), 'ShellNavItem 支持可选 href 跳转字段');
    assert(/aria-current=\{active \? "page" : undefined\}/.test(sidebarShellCode), '侧边栏激活项输出标准 aria-current="page"');
    assert(/fixed inset-0 z-50 flex md:hidden/.test(sidebarShellCode) && /e\.key === "Escape"/.test(sidebarShellCode), '侧边栏壳层支持窄屏抽屉与 Escape 关闭');
    assert(/aria-expanded=\{!collapsed\}/.test(sidebarShellCode), '侧边栏折叠按钮包含 aria-expanded 状态');

    // 验证生成的侧边栏 app-shell.tsx 本身满足严格静态门禁
    const tmpPackDir = path.join(tmpRoot, 'products', 'console-demo');
    fs.mkdirSync(path.join(tmpPackDir, 'blocks'), { recursive: true });
    fs.mkdirSync(path.join(tmpPackDir, 'generated'), { recursive: true });
    fs.writeFileSync(path.join(tmpPackDir, 'manifest.json'), JSON.stringify(sidebarManifest, null, 2));
    fs.writeFileSync(path.join(tmpPackDir, 'blocks', 'app-shell.tsx'), sidebarShellCode);
    fs.writeFileSync(
      path.join(tmpPackDir, 'generated', 'check-manifest.json'),
      JSON.stringify({ allowedSemanticTokens: ['--sidebar-width', '--background', '--foreground', '--border', '--ring'] })
    );
    const shellCheck = checkPage(path.join(tmpPackDir, 'blocks', 'app-shell.tsx'), {
      productId: 'console-demo',
      repoRoot: tmpRoot,
    });
    assert(shellCheck.p0Count === 0 && shellCheck.p1Count === 0, `生成的侧边栏 app-shell.tsx 通过 verify-page --strict (P0=${shellCheck.p0Count}, P1=${shellCheck.p1Count})`);

    // ---------------------------------------------------------
    // 2. 侧栏壳层复用、目录洁净与旁路 CSS 门禁升级
    // ---------------------------------------------------------
    console.log('\n[2/5] 测试 verify-page.js 侧栏复用、output/ 目录洁净与旁路 CSS 门禁...');
    const outOkDir = path.join(tmpRoot, 'output', 'console-demo', 'audit-logs');
    fs.mkdirSync(outOkDir, { recursive: true });
    const okPagePath = path.join(outOkDir, 'page.tsx');
    fs.writeFileSync(
      okPagePath,
      `import * as React from "react";
import { ProductAppShell } from "../../../products/console-demo/blocks/app-shell";
export default function AuditLogsPage() {
  const [active, setActive] = React.useState("audit");
  return (
    <ProductAppShell
      activeNavId={active}
      onSelectNav={setActive}
      extraNavGroups={[{ title: "合规", items: [{ id: "audit", label: "审计日志" }] }]}
    >
      <div className="p-6 text-body text-foreground">审计日志工作台</div>
    </ProductAppShell>
  );
}
`
    );
    const okOutRes = checkPage(okPagePath, { productId: 'console-demo', repoRoot: tmpRoot });
    assert(okOutRes.p0Count === 0 && okOutRes.p1Count === 0, `合规增量挂载 <ProductAppShell extraNavGroups={...}> 0 告警放行 (P0=${okOutRes.p0Count}, P1=${okOutRes.p1Count})`);

    // 2a. 全量覆写 navGroups + 私造本地 <aside><nav>
    const outBadShellDir = path.join(tmpRoot, 'output', 'console-demo', 'bad-shell');
    fs.mkdirSync(outBadShellDir, { recursive: true });
    const badShellPath = path.join(outBadShellDir, 'page.tsx');
    fs.writeFileSync(
      badShellPath,
      `import * as React from "react";
import { ProductAppShell } from "../../../products/console-demo/blocks/app-shell";
export default function BadShellPage() {
  return (
    <ProductAppShell navGroups={[{ items: [{ id: "only-me", label: "自定义" }] }]}>
      <aside className="w-60"><nav><a href="/x">私造侧栏</a></nav></aside>
    </ProductAppShell>
  );
}
`
    );
    const badShellRes = checkPage(badShellPath, { productId: 'console-demo', repoRoot: tmpRoot });
    const badShellRules = new Set(badShellRes.findings.map((f) => f.rule));
    assert(badShellRules.has('sidebar-nav-overridden'), '拦截侧边栏壳层全量覆写 navGroups (P0: sidebar-nav-overridden)');
    assert(badShellRules.has('duplicate-local-sidebar-shell'), '拦截交付页私造本地 <aside><nav> 侧栏壳层 (P0: duplicate-local-sidebar-shell)');

    // 2b. output/ 目录私建独立预览脚手架
    const outDirtyDir = path.join(tmpRoot, 'output', 'console-demo', 'dirty-scaffold');
    fs.mkdirSync(path.join(outDirtyDir, '.storybook'), { recursive: true });
    fs.writeFileSync(path.join(outDirtyDir, 'tsconfig.json'), '{}');
    fs.writeFileSync(path.join(outDirtyDir, 'Demo.stories.tsx'), 'export default {};');
    const dirtyPagePath = path.join(outDirtyDir, 'page.tsx');
    fs.writeFileSync(dirtyPagePath, fs.readFileSync(okPagePath, 'utf8'));
    const dirtyRes = checkPage(dirtyPagePath, { productId: 'console-demo', repoRoot: tmpRoot });
    assert(
      dirtyRes.findings.some((f) => f.severity === 'P0' && f.rule === 'output-private-scaffold'),
      '拦截 output/ 交付目录下私建 .storybook / tsconfig.json / *.stories.tsx (P0: output-private-scaffold)'
    );

    // 2c. 旁路 CSS 体量、布局绕过与权重 hack 检测
    const outBadCssDir = path.join(tmpRoot, 'output', 'console-demo', 'bad-css');
    fs.mkdirSync(outBadCssDir, { recursive: true });
    const badCssFile = path.join(outBadCssDir, 'page.css');
    const bloatCssLines = [
      '#root .hack-wrapper { display: grid; grid-template-columns: 240px 1fr; position: fixed; width: 1200px; height: 800px; color: var(--foreground) !important; }',
      '.box-a { display: flex; min-width: 320px; position: sticky; margin: 12px !important; }',
      '.box-b { display: grid; max-width: 960px; min-height: 400px; padding: 16px !important; }',
      '[class*="ant-btn"] { display: flex; width: 200px; }',
    ];
    for (let i = 0; i < 125; i++) {
      bloatCssLines.push(`.rule-${i} { opacity: 0.9; }`);
    }
    fs.writeFileSync(badCssFile, bloatCssLines.join('\n'));
    const badCssPagePath = path.join(outBadCssDir, 'page.tsx');
    fs.writeFileSync(
      badCssPagePath,
      `import "./page.css";\n` + fs.readFileSync(okPagePath, 'utf8')
    );
    const badCssRes = checkPage(badCssPagePath, { productId: 'console-demo', repoRoot: tmpRoot });
    const badCssP0Rules = new Set(badCssRes.findings.filter((f) => f.severity === 'P0').map((f) => f.rule));
    assert(badCssP0Rules.has('sidecar-css-bloat'), '拦截交付页超长旁路 CSS (>120 行, P0: sidecar-css-bloat)');
    assert(badCssP0Rules.has('sidecar-css-layout-bypass'), '拦截交付页旁路 CSS 布局绕过 (P0: sidecar-css-layout-bypass)');
    assert(badCssP0Rules.has('sidecar-css-specificity-hack'), '拦截旁路 CSS !important / [class*=...] / #root 权重 hack (P0: sidecar-css-specificity-hack)');

    // 2d. 合规轻量旁路 CSS 零误报
    const outCleanCssDir = path.join(tmpRoot, 'output', 'console-demo', 'clean-css');
    fs.mkdirSync(outCleanCssDir, { recursive: true });
    fs.writeFileSync(
      path.join(outCleanCssDir, 'page.css'),
      '@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }\n.fade-panel { animation: fadeIn 150ms ease; }\n'
    );
    const cleanCssPagePath = path.join(outCleanCssDir, 'page.tsx');
    fs.writeFileSync(cleanCssPagePath, `import "./page.css";\n` + fs.readFileSync(okPagePath, 'utf8'));
    const cleanCssRes = checkPage(cleanCssPagePath, { productId: 'console-demo', repoRoot: tmpRoot });
    assert(cleanCssRes.p0Count === 0 && cleanCssRes.p1Count === 0, `合规轻量 keyframes 旁路 CSS 零误报 (P0=${cleanCssRes.p0Count}, P1=${cleanCssRes.p1Count})`);

    // ---------------------------------------------------------
    // 3. 自动脱敏守卫 sanitize-probe.js
    // ---------------------------------------------------------
    console.log('\n[3/5] 测试 sanitize-probe.js 敏感凭据与隐私数据自动脱敏守卫...');
    const stats = createSanitizeStats();
    const dirtySample = {
      url: 'https://admin:superpass@console.corp.cn/dashboard?token=abc123456789&tab=overview&ticket=ST-99887766',
      authHeader: 'Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U',
      cookieHeader: 'Cookie: JSESSIONID=ABCDEF1234567890; theme=dark',
      apiKey: 'sk-proj-1234567890abcdefGHIJKL',
      ownerEmail: 'zhangsan@corp-internal.cn',
      demoEmail: 'demo@example.com',
      phone: '联系电话 13812345678',
      idCard: '证件号 11010119900101123X',
      hex: '#2563eb',
      timestamp: '1733800000123',
      html: '<form><input type="password" value="MySecretPass!"><input type="hidden" name="csrf_token" value="csrf_9876543210"></form>',
    };
    const cleaned = sanitizeObject(dirtySample, stats);
    assert(!cleaned.url.includes('superpass') && !cleaned.url.includes('abc123456789') && cleaned.url.includes('tab=overview'), 'URL userinfo 与 token/ticket 脱敏且保留普通参数 tab=overview');
    assert(!cleaned.authHeader.includes('eyJhbGci') && cleaned.authHeader.includes('[REDACTED_TOKEN]'), 'Bearer JWT 凭据被完整脱敏');
    assert(!cleaned.cookieHeader.includes('ABCDEF1234567890') && cleaned.cookieHeader.includes('[REDACTED_COOKIE]'), 'Cookie / JSESSIONID 会话被完整脱敏');
    assert(!cleaned.apiKey.includes('1234567890abcdef') && cleaned.apiKey.includes('[REDACTED_SECRET]'), 'API Key (sk-proj-...) 被完整脱敏');
    assert(cleaned.ownerEmail === '[REDACTED_EMAIL]', '真实企业邮箱被自动脱敏');
    assert(cleaned.demoEmail === 'demo@example.com', '示例域名邮箱 example.com 零误伤保留');
    assert(!cleaned.phone.includes('13812345678') && cleaned.phone.includes('[REDACTED_PHONE]'), '11 位手机号被自动脱敏');
    assert(!cleaned.idCard.includes('11010119900101123X') && cleaned.idCard.includes('[REDACTED_ID_CARD]'), '18 位身份证号被自动脱敏');
    assert(cleaned.hex === '#2563eb' && cleaned.timestamp === '1733800000123', '色值与 13 位时间戳零误伤保留');
    assert(!cleaned.html.includes('MySecretPass!') && !cleaned.html.includes('csrf_9876543210'), 'HTML password 与 csrf_token 隐藏字段值被自动脱敏');
    const summaryText = formatSanitizeSummary(stats);
    assert(stats.totalRedactions >= 10 && !summaryText.includes('MySecretPass') && !summaryText.includes('13812345678'), `脱敏摘要仅输出分类统计不泄露原值 (${summaryText})`);

    // ---------------------------------------------------------
    // 4. browser-probe.js 鉴权参数校验与登录墙检测
    // ---------------------------------------------------------
    console.log('\n[4/5] 测试 browser-probe.js 鉴权会话参数校验与登录墙检测...');
    const fakeStatePath = path.join(tmpRoot, 'auth-state.json');
    fs.writeFileSync(fakeStatePath, JSON.stringify({ cookies: [], origins: [] }));

    assert(parseAuthOptions({ cdpUrl: 'http://127.0.0.1:9222' }).authMode === 'cdp-reuse', 'parseAuthOptions 识别 cdp-reuse 模式');
    assert(parseAuthOptions({ storageState: fakeStatePath }).authMode === 'storage-state', 'parseAuthOptions 识别 storage-state 模式');
    assert(parseAuthOptions({ interactiveLogin: true }).authMode === 'interactive-login', 'parseAuthOptions 识别 interactive-login 模式');
    assert(parseAuthOptions({}).authMode === 'anonymous', 'parseAuthOptions 默认 anonymous 模式');

    let badCdpThrew = false;
    try {
      parseAuthOptions({ cdpUrl: 'ftp://invalid-endpoint' });
    } catch {
      badCdpThrew = true;
    }
    assert(badCdpThrew, '非法 --cdp-url 协议被精准拦截');

    let missingStateThrew = false;
    try {
      parseAuthOptions({ storageState: path.join(tmpRoot, 'non-existent.json') });
    } catch {
      missingStateThrew = true;
    }
    assert(missingStateThrew, '不存在的 --storage-state 文件被精准拦截');

    let mutexThrew = false;
    try {
      parseAuthOptions({ cdpUrl: 'http://127.0.0.1:9222', interactiveLogin: true });
    } catch {
      mutexThrew = true;
    }
    assert(mutexThrew, '互斥鉴权模式同时传入被精准拦截');

    const parsedCli = parseProbeCliArgs([
      'node',
      'scripts/browser-probe.js',
      'https://admin.example.com',
      '--cdp-url',
      'http://127.0.0.1:9222',
      '--login-timeout',
      '60000',
    ]);
    assert(parsedCli.url === 'https://admin.example.com' && parsedCli.cdpUrl === 'http://127.0.0.1:9222' && parsedCli.loginTimeoutMs === 60000, 'parseProbeCliArgs 准确解析鉴权 CLI 参数');

    assert(looksLikeLoginWall('https://sso.corp.cn/login?next=/dashboard', 'Sign in to Console', { hasPasswordInput: true, visibleTextLength: 200 }), 'looksLikeLoginWall 精准识别登录墙页面');
    assert(!looksLikeLoginWall('https://console.corp.cn/projects', 'Projects — Console', { hasPasswordInput: false, visibleTextLength: 3200 }), 'looksLikeLoginWall 对正常后台业务页零误报');

    // ---------------------------------------------------------
    // 5. onboard-product.js 鉴权透传、脱敏落盘与建档规范输出
    // ---------------------------------------------------------
    console.log('\n[5/5] 测试 onboard-product.js 鉴权参数透传、脱敏落盘与侧栏/预算规范...');
    let receivedFetchOpts = null;
    const mockProductsDir = path.join(tmpRoot, 'onboard-products');
    const mockRes = await onboardProduct({
      id: 'corp-admin',
      name: 'CorpAdmin',
      url: 'https://admin.corp.cn/console?token=secret_query_token_999',
      cdpUrl: 'http://127.0.0.1:9222',
      productsDir: mockProductsDir,
      urlFetchFn: async (targetUrl, fetchOpts) => {
        receivedFetchOpts = fetchOpts;
        const mockStats = createSanitizeStats();
        const safeU = sanitizeUrl(targetUrl, mockStats);
        return {
          ok: true,
          analysis: {
            sourceUrl: safeU,
            title: 'CorpAdmin Console',
            description: 'Enterprise Admin',
            defaultTheme: 'light',
            defaultLocale: 'zh-CN',
            probeMode: 'browser-render',
            authMode: 'cdp-reuse',
            loginWallDetected: false,
            sanitization: mockStats,
            measured: {
              backgroundHex: '#ffffff',
              foregroundHex: '#111827',
              primaryHex: '#2563eb',
              borderHex: '#e5e7eb',
            },
            rankedColors: [{ hex: '#2563eb', count: 12, s: 83, l: 53 }],
            logos: [],
            layout: {
              archetype: 'top-and-side',
              density: 'compact',
              sidebarWidth: '240px',
              headerHeight: '48px',
              navAlignment: 'left',
            },
            sitePages: [{ route: '/console', pageType: 'dashboard', title: 'CorpAdmin Console' }],
            pageSections: [{ index: 1, kind: 'table', heading: '任务列表', layoutHint: 'single', cardCount: 0 }],
            interactions: { summary: { hasTableRowHover: true } },
          },
        };
      },
    });
    assert(mockRes.id === 'corp-admin', '鉴权模式建档成功');
    assert(receivedFetchOpts && receivedFetchOpts.cdpUrl === 'http://127.0.0.1:9222', 'onboardProduct 准确透传 --cdp-url 到抓取器');
    const evidenceMd = fs.readFileSync(path.join(mockProductsDir, 'corp-admin', 'source', 'evidence.md'), 'utf8');
    const siteMapJson = fs.readFileSync(path.join(mockProductsDir, 'corp-admin', 'source', 'site-map.json'), 'utf8');
    const pageSectionsJson = fs.readFileSync(path.join(mockProductsDir, 'corp-admin', 'source', 'page-sections.json'), 'utf8');
    const manifestJson = fs.readFileSync(path.join(mockProductsDir, 'corp-admin', 'manifest.json'), 'utf8');
    const tokensJson = fs.readFileSync(path.join(mockProductsDir, 'corp-admin', 'tokens.json'), 'utf8');
    const rulesMd = fs.readFileSync(path.join(mockProductsDir, 'corp-admin', 'rules.md'), 'utf8');
    const briefMd = fs.readFileSync(path.join(mockProductsDir, 'corp-admin', 'source', 'synthesis-brief.md'), 'utf8');

    assert(evidenceMd.includes('cdp-reuse') && evidenceMd.includes('自动脱敏守卫'), 'evidence.md 透明记录鉴权采集模式与脱敏守卫摘要');
    assert(
      !evidenceMd.includes('secret_query_token_999') &&
        !siteMapJson.includes('secret_query_token_999') &&
        !pageSectionsJson.includes('secret_query_token_999') &&
        !manifestJson.includes('secret_query_token_999') &&
        !tokensJson.includes('secret_query_token_999'),
      'URL 敏感 token 参数已从 evidence.md / site-map.json / page-sections.json / manifest.json / tokens.json 彻底脱敏'
    );
    assert(rulesMd.includes('extraNavGroups') && rulesMd.includes('extraNavItems'), '侧边栏产品档案 rules.md 自动生成增量挂载规范');
    assert(briefMd.includes('3~4 个核心骨架') && briefMd.includes('反 DOM/CSS 克隆红线') && briefMd.includes('storybook-product.js'), 'synthesis-brief.md 包含建档收敛预算、反克隆红线与双轨预览分工');

    // ---------------------------------------------------------
    // 6. 边界与安全回归：门禁防误报/防绕过、脱敏倒序/幂等、无头鉴权实测
    // ---------------------------------------------------------
    console.log('\n[6/6] 测试门禁防误报/防绕过、脱敏边界与无头鉴权端到端实测...');

    // 6a. 普通 <aside>说明</aside> + 后文分页 <nav> 不应误报 duplicate-local-sidebar-shell
    const nonNavAsideDir = path.join(tmpRoot, 'output', 'console-demo', 'non-nav-aside');
    fs.mkdirSync(nonNavAsideDir, { recursive: true });
    const nonNavAsidePage = path.join(nonNavAsideDir, 'NonNavAsidePage.tsx');
    fs.writeFileSync(
      nonNavAsidePage,
      `import * as React from "react";
import { ProductAppShell } from "../../../products/console-demo/blocks/app-shell";
export default function NonNavAsidePage() {
  return (
    <ProductAppShell activeNavId="overview">
      <div className="p-6 space-y-4">
        <aside className="rounded-card border border-border p-4 text-caption text-muted-foreground">普通说明卡片</aside>
        <nav aria-label="Pagination" className="flex items-center gap-2"><button type="button" className="px-2 py-1 text-caption">上一页</button></nav>
      </div>
    </ProductAppShell>
  );
}
`,
      'utf8'
    );
    const nonNavAsideReport = checkPage(nonNavAsidePage, { productId: 'console-demo', repoRoot: tmpRoot });
    assert(
      !nonNavAsideReport.findings.some((f) => f.rule === 'duplicate-local-sidebar-shell'),
      '普通 <aside> + 后续分页 <nav> 不误报 duplicate-local-sidebar-shell'
    );

    // 6b. 嵌套在 output/<feature>/ 的私建脚手架，对 output/<feature>/src/Page.tsx 也能拦截
    const nestedFeatureDir = path.join(tmpRoot, 'output', 'console-demo', 'nested-feature');
    const nestedSrcDir = path.join(nestedFeatureDir, 'src');
    fs.mkdirSync(path.join(nestedFeatureDir, '.storybook'), { recursive: true });
    fs.mkdirSync(nestedSrcDir, { recursive: true });
    const nestedPage = path.join(nestedSrcDir, 'NestedPage.tsx');
    fs.writeFileSync(
      nestedPage,
      `import * as React from "react";
import { ProductAppShell } from "../../../../products/console-demo/blocks/app-shell";
export default function NestedPage() {
  return <ProductAppShell activeNavId="overview"><div className="p-6 text-body">Nested</div></ProductAppShell>;
}
`,
      'utf8'
    );
    const nestedReport = checkPage(nestedPage, { productId: 'console-demo', repoRoot: tmpRoot });
    assert(
      nestedReport.findings.some((f) => f.severity === 'P0' && f.rule === 'output-private-scaffold'),
      '拦截嵌套祖先目录 output/<feature>/.storybook 私建脚手架 (P0: output-private-scaffold)'
    );

    // 6c. 单行压缩大段 CSS 与跨行 hack 选择器均应被拦截
    const minifiedCssDir = path.join(tmpRoot, 'output', 'console-demo', 'minified-css');
    fs.mkdirSync(minifiedCssDir, { recursive: true });
    const minifiedCssFile = path.join(minifiedCssDir, 'minified.css');
    const hugeSingleLineCss = '.a{opacity:0.9;}'.repeat(300) + '\n#root .cloned-btn\n{\n  opacity: 0.9;\n}\n';
    fs.writeFileSync(minifiedCssFile, hugeSingleLineCss, 'utf8');
    const minifiedPage = path.join(minifiedCssDir, 'MinifiedPage.tsx');
    fs.writeFileSync(
      minifiedPage,
      `import * as React from "react";
import "./minified.css";
import { ProductAppShell } from "../../../products/console-demo/blocks/app-shell";
export default function MinifiedPage() {
  return <ProductAppShell activeNavId="overview"><div className="p-6 text-body">Minified</div></ProductAppShell>;
}
`,
      'utf8'
    );
    const minifiedReport = checkPage(minifiedPage, { productId: 'console-demo', repoRoot: tmpRoot });
    assert(
      minifiedReport.findings.some((f) => f.severity === 'P0' && f.rule === 'sidecar-css-bloat'),
      '拦截单行压缩大段拷贝 CSS (>4000 字符, P0: sidecar-css-bloat)'
    );
    assert(
      minifiedReport.findings.some((f) => f.severity === 'P0' && f.rule === 'sidecar-css-specificity-hack'),
      '拦截跨行 #root 权重 hack 选择器 (P0: sidecar-css-specificity-hack)'
    );

    // 6d. 脱敏边界：倒序 HTML 属性、URL 幂等计数、不破坏相邻参数、文本内嵌 userinfo、防循环引用
    const revStats = createSanitizeStats();
    const revHtml = sanitizeHtmlSnapshot(
      '<input value="pwd_rev_secret" type="password" /><input type="hidden" value="csrf_rev_123456789" name="_csrf_token" />',
      revStats
    );
    assert(
      !revHtml.includes('pwd_rev_secret') && !revHtml.includes('csrf_rev_123456789') && revStats.byCategory.htmlInput === 2,
      'sanitizeHtmlSnapshot 兼容 value 在 type/name 之前的倒序属性脱敏'
    );

    const idemStats = createSanitizeStats();
    const idemObj = sanitizeObject({ finalUrl: 'https://admin.corp.com/dash?token=tok_123456&tab=overview' }, idemStats);
    assert(
      idemObj.finalUrl === 'https://admin.corp.com/dash?token=[REDACTED]&tab=overview' && idemStats.byCategory.urlParam === 1,
      'sanitizeObject URL 脱敏幂等且计数准确不翻倍'
    );

    const inlineUrlText = sanitizeText(
      'redirect=https://alice:topsecret@admin.corp.com/cb?access_token=abc123456789&tab=overview'
    );
    assert(
      !inlineUrlText.includes('topsecret') && !inlineUrlText.includes('abc123456789') && inlineUrlText.includes('&tab=overview'),
      'sanitizeText 脱敏内嵌 userinfo 与 access_token 且保留 &tab=overview'
    );

    const cyclic = { name: 'bob@corp-real.com' };
    cyclic.self = cyclic;
    const safeCyclic = sanitizeObject(cyclic);
    assert(safeCyclic.name === '[REDACTED_EMAIL]' && safeCyclic.self === '[CIRCULAR]', 'sanitizeObject 支持循环引用不栈溢出');

    // 6e. 无头端到端实测（本机有 Chrome + playwright-core 时执行，完全无头不可见）
    if (isBrowserProbeAvailable()) {
      const server = http.createServer((req, res) => {
        const cookie = req.headers.cookie || '';
        if (req.url.startsWith('/protected') && !cookie.includes('sid=auth_ok_1234567890')) {
          res.writeHead(401, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end('<html><head><title>Sign In</title></head><body><form><input type="password" /></form></body></html>');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(
          `<!doctype html><html><head><title>Admin Console</title><style>body{background:#fff;color:#111;}.hdr{background:url("https://cdn.corp.com/a.png?token=css_secret_999")}</style></head><body><main><h1>Console</h1><p>alice@corp-secret.com 13812345678</p><input value="pwd_e2e_123" type="password" /></main></body></html>`
        );
      });
      await new Promise((r) => server.listen(0, '127.0.0.1', r));
      const port = server.address().port;
      try {
        // storage-state 无头实测
        const e2eStateFile = path.join(tmpRoot, 'e2e-storage-state.json');
        fs.writeFileSync(
          e2eStateFile,
          JSON.stringify({
            cookies: [{ name: 'sid', value: 'auth_ok_1234567890', domain: '127.0.0.1', path: '/', httpOnly: false, secure: false, sameSite: 'Lax' }],
            origins: [],
          })
        );
        const ssRes = await probeUrlWithBrowser(`http://127.0.0.1:${port}/protected?token=url_e2e_secret`, {
          storageState: e2eStateFile,
          captureHtml: true,
          timeoutMs: 10000,
        });
        const ssDump = JSON.stringify(ssRes);
        assert(ssRes.ok && ssRes.authMode === 'storage-state' && !ssRes.data.loginWallDetected, '无头 storage-state 端到端绕过 401 登录墙成功');
        assert(
          !ssDump.includes('alice@corp-secret.com') &&
            !ssDump.includes('13812345678') &&
            !ssDump.includes('pwd_e2e_123') &&
            !ssDump.includes('css_secret_999') &&
            !ssDump.includes('url_e2e_secret'),
          '无头 storage-state 端到端产物中邮箱/手机号/倒序密码/CSS token/URL token 全部零泄露'
        );

        // cdp-reuse 无头实测（确认不误杀远端 Chrome 且正常断开）
        const chromePath = findChromeExecutable();
        if (chromePath) {
          const chrome = spawn(
            chromePath,
            ['--headless=new', '--remote-debugging-port=0', '--no-sandbox', '--disable-gpu', 'about:blank'],
            { stdio: ['ignore', 'pipe', 'pipe'] }
          );
          try {
            const wsUrl = await new Promise((resolve, reject) => {
              let buf = '';
              const timer = setTimeout(() => reject(new Error('CDP 启动超时')), 8000);
              chrome.stderr.on('data', (d) => {
                buf += d.toString();
                const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
                if (m) {
                  clearTimeout(timer);
                  resolve(m[1]);
                }
              });
            });
            const cdpHttpUrl = wsUrl.replace(/^ws:\/\//, 'http://').replace(/\/devtools\/.*$/, '');
            const cdpRes = await probeUrlWithBrowser(`http://127.0.0.1:${port}/public`, {
              cdpUrl: cdpHttpUrl,
              timeoutMs: 10000,
            });
            assert(cdpRes.ok && cdpRes.authMode === 'cdp-reuse', '无头 cdp-reuse 端到端采集成功');
            assert(chrome.exitCode === null, 'cdp-reuse 采集结束断开连接后，远端浏览器进程仍保持存活不被误杀');
          } finally {
            chrome.kill('SIGKILL');
          }
        }
      } finally {
        server.close();
      }
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  console.log('\n====================================================');
  console.log(`🏁 系统性升级测试结果: ${passed} 通过, ${failed} 失败`);
  console.log('====================================================');
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('❌ 测试异常退出:', err);
  process.exit(1);
});
