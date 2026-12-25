#!/usr/bin/env node

/**
 * MDSS Business Block Fidelity & Cross-Product Isolation Test Suite
 * ==================================================================
 * 离线端到端专项测试（零外网依赖，本地 Mock HTTP + 1:1 复刻 Gitee 仓库页 DOM + 无头 Playwright），覆盖：
 *   Phase 1:
 *     - verify-page.js P0 cross-product-import（拦截 products/<other-id>/ 与 output/<other-id>/，放行当前产品与 core/）
 *     - browser-probe.js 浅色/暗色 --foreground rgba 混合（rgba(0,0,0,0.88) -> #1f1f1f = 0 0% 12%）与纯黑/纯白众数回退
 *     - repo-extractors.js 扩展 --foreground 匹配（--gitee-text-normal / --app-text-base / theme.token.colorText）
 *     - AGENTS.md / SKILL / init-agent / async-states 规范契约
 *   Phase 2:
 *     - browser-probe.js 精准识别 page-header-tabs 并 LCA 剥离 [role="alert"] 公告条（营销 Hero 零回归）
 *     - 主内容区无 ARIA 下拉触发器（Watch 1 ▾ 4 项 Portal 菜单 & 服务 ▾）自动点击探活 + open-watch.png
 *     - 二级 Tab 真实指针 Hover 采样（deltaE + tab-rest.png / tab-hover.png）
 *     - 共享 svgRegistry 贯穿业务区与 main（inline <svg> + Iconify CSS mask-image + 语义命名）入库 PRODUCT_ICONS
 *     - 仓库通道第 6 维 extractSvgIcons + syncRepoToProduct 增量合并并自动刷新 components/product-icons.tsx
 *   Phase 3:
 *     - verify-render.js 修复 alreadyOpen 误判常驻水平 <ul role="menu">、修复 verifyRenderBatch 缺 maxFgDiffRatio/selector/props Bug
 *     - verify-render.js 业务 Block 全状态（rest + open:Watch + Tab Hover + L1/L2 + 图标字体兼容）校验通过
 *     - preview-page.js 兼容 CSF3 default.component + args 与 --props 注入
 *     - verify-receipts.js gatePolicy: "when-block-present" 条件激活、blocks/ 路径防顶包、exportName 校验
 *     - mdss-build.js --dense 缺业务 Block 凭证时单行 First Action 阻断且严格 <= 35 行
 *   Phase 4:
 *     - Footer 无标题多 <nav> 纵列提取 + 深底备案栏 filingBar 采集与 scaffold-product-layers.js 零硬编码 hex 还原
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const { verifyPageContent } = require('./verify-page');
const { generateRulesContent } = require('./init-agent');
const { extractStyleTokens, extractSvgIcons, runAllExtractors } = require('./lib/repo-extractors');
const { createRepoProvider } = require('./lib/repo-provider');
const { syncRepoToProduct } = require('./lib/sync-repo-to-product');
const { onboardProduct } = require('./onboard-product');
const { generateAppShellTsx } = require('./scaffold-product-layers');
const {
  isBrowserProbeAvailable,
  loadPlaywrightCore,
  findChromeExecutable,
  extractCleanSvgAsset,
  probeUrlWithBrowser,
} = require('./browser-probe');
const {
  evaluateL1DomStructure,
  evaluateL2ComputedStyles,
  verifyRenderAllStates,
  verifyRenderBatch,
} = require('./verify-render');
const {
  parseArgs: parsePreviewArgs,
  startBarePreviewServer,
} = require('./preview-page');
const {
  writeVerifyReceipt,
  resolveRequiredGateSnapshots,
  checkShellSnapshotGate,
} = require('./lib/verify-receipts');

let passed = 0;
let failed = 0;

function check(label, cond, detail = '') {
  if (cond) {
    passed++;
    console.log(`  ✅ PASS: ${label}`);
  } else {
    failed++;
    console.log(`  ❌ FAIL: ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function startMockServer(routesMap) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const entry = routesMap[urlPath] || routesMap['/'];
      if (!entry) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }
      res.writeHead(entry.status || 200, {
        'Content-Type': entry.contentType || 'text/html; charset=utf-8',
      });
      res.end(entry.body);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        url: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

// 1:1 复刻 Gitee 社区版仓库页关键 DOM 特征的 Mock HTML
const MOCK_GITEE_REPO_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>git/11test1112222 - Gitee.com</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background-color: #ffffff;
      color: rgba(0, 0, 0, 0.88);
      font-size: 14px;
      line-height: 1.5;
    }
    header {
      height: 54px;
      background: #ffffff;
      border-bottom: 1px solid #e5e7eb;
      display: flex;
      align-items: center;
      padding: 0 24px;
      justify-content: space-between;
    }
    header .header-inner {
      width: 100%;
      max-width: 1440px;
      margin: 0 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    header nav { display: flex; gap: 20px; align-items: center; }
    header nav a { color: rgba(0,0,0,0.88); text-decoration: none; font-size: 14px; }
    header input[type="search"] {
      height: 32px; width: 200px; border: 1px solid #d9d9d9; border-radius: 6px; padding: 0 10px;
    }
    .alert-banner {
      background: #fffbe6;
      border-bottom: 1px solid #ffe58f;
      padding: 8px 24px;
      font-size: 13px;
      color: #614700;
    }
    .repo-header-wrap {
      background: #fafbfc;
      border-bottom: 1px solid #e5e7eb;
      padding: 16px 24px 0 24px;
    }
    .repo-header-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 14px;
    }
    .repo-title-group {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .repo-title-group h1 {
      font-size: 20px;
      font-weight: 600;
      color: rgba(0, 0, 0, 0.88);
    }
    .badge-public {
      font-size: 12px;
      padding: 2px 8px;
      border: 1px solid #d9d9d9;
      border-radius: 12px;
      color: #595959;
      background: #ffffff;
    }
    .repo-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .action-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 32px;
      padding: 0 12px;
      background: #ffffff;
      border: 1px solid #d9d9d9;
      border-radius: 6px;
      color: rgba(0, 0, 0, 0.88);
      font-size: 13px;
      cursor: pointer;
    }
    .iconify-watch {
      display: inline-block;
      width: 16px;
      height: 16px;
      background-color: currentColor;
      -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 5C7 5 2.7 8.1 1 12c1.7 3.9 6 7 11 7s9.3-3.1 11-7c-1.7-3.9-6-7-11-7zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8z'/%3E%3C/svg%3E");
      mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 5C7 5 2.7 8.1 1 12c1.7 3.9 6 7 11 7s9.3-3.1 11-7c-1.7-3.9-6-7-11-7zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8z'/%3E%3C/svg%3E");
      -webkit-mask-size: contain;
      mask-size: contain;
    }
    /* 常驻可见水平二级导航 ul[role="menu"] */
    ul.repo-subnav {
      display: flex;
      align-items: center;
      list-style: none;
      gap: 6px;
      height: 44px;
    }
    ul.repo-subnav > li > a,
    ul.repo-subnav > li > button {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 34px;
      padding: 0 12px;
      border-radius: 6px;
      color: #4b5563;
      text-decoration: none;
      background: transparent;
      border: none;
      font-size: 14px;
      cursor: pointer;
      transition: background-color 150ms ease;
    }
    ul.repo-subnav > li > a.active {
      color: #fe7300;
      font-weight: 600;
    }
    ul.repo-subnav > li > a:hover,
    ul.repo-subnav > li > button:hover {
      background-color: #ebeef5;
      color: rgba(0, 0, 0, 0.88);
    }
    .repo-main-content {
      max-width: 1200px;
      margin: 24px auto;
      padding: 0 24px;
      min-height: 260px;
    }
    .file-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 12px;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      margin-bottom: 8px;
    }
    /* Portal 下拉浮层 */
    .portal-menu {
      position: fixed;
      z-index: 9999;
      background: #ffffff;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      box-shadow: 0 8px 24px rgba(0,0,0,0.12);
      padding: 6px;
      min-width: 210px;
    }
    .portal-menu-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 10px;
      border-radius: 6px;
      font-size: 13px;
      color: rgba(0,0,0,0.88);
      cursor: pointer;
    }
    .portal-menu-item:hover {
      background: #f3f4f6;
    }
    /* Phase 4: 无标题多 <nav> 纵列 + 深底备案条 */
    footer.site-footer {
      background: #f7f8fa;
      border-top: 1px solid #e5e7eb;
      margin-top: 40px;
    }
    .footer-cols {
      max-width: 1200px;
      margin: 0 auto;
      padding: 32px 24px;
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 24px;
    }
    .footer-cols nav {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .footer-cols nav a {
      color: #4b5563;
      text-decoration: none;
      font-size: 13px;
    }
    .footer-filing-bar {
      background: #1f2329;
      color: #d1d5db;
      padding: 12px 24px;
      font-size: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 20px;
    }
    .footer-filing-bar a {
      color: #d1d5db;
      text-decoration: none;
    }
  </style>
</head>
<body>
  <header>
    <div class="header-inner">
      <a href="/" class="brand-logo" aria-label="Gitee">
        <svg width="88" height="26" viewBox="0 0 88 26" fill="#c71d23"><rect x="0" y="3" width="20" height="20" rx="4"/><text x="26" y="19" font-size="16" font-weight="700">Gitee</text></svg>
      </a>
      <nav>
        <a href="/explore">开源</a>
        <a href="/enterprise">企业版</a>
        <a href="/education">高校版</a>
      </nav>
      <div style="display:flex;align-items:center;gap:12px;">
        <input type="search" placeholder="搜开源" />
        <a href="/login">登录</a>
      </div>
    </div>
  </header>

  <main>
    <div class="repo-page-shell">
      <div class="repo-header-with-alert">
        <div role="alert" class="alert-banner">系统升级公告：本周日凌晨 02:00 进行例行维护</div>
        <div class="repo-header-wrap" id="repo-header-pure">
          <div class="repo-header-top">
            <div class="repo-title-group">
              <svg class="icon-repo" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
              <h1>git / 11test1112222</h1>
              <span class="badge-public">开源</span>
            </div>
            <div class="repo-actions">
              <!-- 无 aria-haspopup，仅带 ▾ 箭头的 Watch 触发器 -->
              <button type="button" id="watch-btn" class="action-btn">
                <span class="iconify-watch iconify--lucide--eye" aria-hidden="true"></span>
                <span>Watch 1 ▾</span>
              </button>
              <button type="button" id="star-btn" class="action-btn">
                <svg class="icon-star" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15 9 22 9 16.5 14 18.5 21 12 17 5.5 21 7.5 14 2 9 9 9 12 2"/></svg>
                <span>Star 12</span>
              </button>
              <button type="button" id="fork-btn" class="action-btn">
                <svg class="icon-fork" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><path d="M18 9v1a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9"/><path d="M12 12v3"/></svg>
                <span>Fork 3</span>
              </button>
            </div>
          </div>
          <ul role="menu" class="repo-subnav" aria-label="仓库二级导航">
            <li><a href="#code" class="active" aria-current="page">代码</a></li>
            <li><a href="#issues">Issues 5</a></li>
            <li><a href="#pulls">Pull Requests 2</a></li>
            <li><a href="#wiki">Wiki</a></li>
            <li>
              <button type="button" id="service-btn" class="ant-dropdown-trigger">
                <span>服务 ▾</span>
              </button>
            </li>
            <li><a href="#settings">管理</a></li>
          </ul>
        </div>
      </div>

      <section class="repo-main-content">
        <div class="file-row">
          <svg class="icon-folder" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
          <span>src/</span>
        </div>
        <div class="file-row">
          <svg class="icon-file" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
          <span>README.md</span>
        </div>
      </section>
    </div>
  </main>

  <footer class="site-footer">
    <div class="footer-cols">
      <nav>
        <a href="/about">关于我们</a>
        <a href="/jobs">加入我们</a>
        <a href="/contact">联系我们</a>
      </nav>
      <nav>
        <a href="/docs">帮助文档</a>
        <a href="/api">OpenAPI</a>
        <a href="/changelog">更新日志</a>
      </nav>
      <nav>
        <a href="/enterprise">企业版</a>
        <a href="/devops">流水线</a>
        <a href="/security">安全合规</a>
      </nav>
      <nav>
        <a href="/mirrors">开源镜像</a>
        <a href="/recommend">精选项目</a>
        <a href="/topics">专题广场</a>
      </nav>
    </div>
    <div class="footer-filing-bar">
      <span>© 2026 Gitee.com 版权所有</span>
      <a href="/icp">粤ICP备12009483号</a>
      <a href="/beian">粤公网安备 44030702004567号</a>
    </div>
  </footer>

  <script>
    let openPanel = null;
    function closePortal() {
      if (openPanel) { openPanel.remove(); openPanel = null; }
    }
    function mountPortal(anchorEl, ariaLabel, items) {
      closePortal();
      const r = anchorEl.getBoundingClientRect();
      const div = document.createElement('div');
      div.className = 'portal-menu';
      div.setAttribute('role', 'menu');
      div.setAttribute('aria-label', ariaLabel);
      div.style.left = Math.round(r.left) + 'px';
      div.style.top = Math.round(r.bottom + 6) + 'px';
      div.innerHTML = items.map((it, idx) =>
        '<div role="menuitem" class="portal-menu-item' + (idx === 1 ? ' selected' : '') + '" aria-selected="' + (idx === 1 ? 'true' : 'false') + '"><span>' + it + '</span></div>'
      ).join('');
      document.body.appendChild(div);
      openPanel = div;
    }
    document.getElementById('watch-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      mountPortal(e.currentTarget, 'Watch', ['不关注', '关注全部动态', '仅关注发行版', '忽略仓库']);
    });
    document.getElementById('service-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      mountPortal(e.currentTarget, '服务', ['Gitee Go 流水线', '代码扫描', 'WebIDE']);
    });
    document.addEventListener('click', () => closePortal());
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePortal(); });
  </script>
</body>
</html>`;

const MOCK_MARKETING_HERO_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Acme Marketing</title>
  <style>
    body { margin: 0; font-family: sans-serif; background: #ffffff; color: #000000; }
    header { height: 60px; border-bottom: 1px solid #eee; display: flex; align-items: center; padding: 0 24px; }
    main { color: #1f2329; }
    .hero { padding: 80px 24px; min-height: 440px; }
    .hero h1 { font-size: 48px; line-height: 1.1; color: #1f2329; margin-bottom: 16px; }
    .hero p { font-size: 18px; color: #1f2329; margin-bottom: 24px; }
    .hero a.cta { display: inline-block; padding: 12px 24px; background: #2563eb; color: #fff; border-radius: 8px; text-decoration: none; }
  </style>
</head>
<body>
  <header><a href="/">Acme</a></header>
  <main>
    <section class="hero">
      <h1>Build faster with Acme Cloud</h1>
      <p>Enterprise developer platform with instant global deployments and zero config infrastructure.</p>
      <a href="/start" class="cta">Get Started</a>
    </section>
  </main>
</body>
</html>`;

const MOCK_DARK_AND_TOOLBAR_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>Dark Console & Compact Toolbar</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: sans-serif; background: #ffffff; color: #1f2329; }
    @media (prefers-color-scheme: dark) {
      body { background: #141414; color: rgba(255, 255, 255, 0.85); }
    }
    header { height: 52px; border-bottom: 1px solid #333; display: flex; align-items: center; padding: 0 20px; }
    .compact-toolbar {
      height: 36px;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 0 16px;
      border-bottom: 1px solid #e5e7eb;
    }
    .compact-toolbar input { height: 28px; width: 160px; border: 1px solid #ccc; border-radius: 4px; padding: 0 8px; }
    .compact-toolbar button { height: 28px; padding: 0 10px; border: 1px solid #ccc; border-radius: 4px; background: #fff; cursor: pointer; }
    .flat-alert-header {
      padding: 12px 16px 0;
      border-bottom: 1px solid #e5e7eb;
    }
    .flat-alert-header .alert-strip { height: 28px; line-height: 28px; background: #fffbe6; font-size: 12px; padding: 0 8px; }
    .flat-alert-header .title-row { display: flex; align-items: center; justify-content: space-between; height: 40px; }
    .flat-alert-header .title-row h1 { font-size: 18px; }
    .flat-alert-header ul[role="menu"] { display: flex; list-style: none; gap: 8px; height: 36px; align-items: center; }
    .flat-alert-header ul[role="menu"] a { display: inline-flex; height: 28px; align-items: center; padding: 0 8px; text-decoration: none; color: #333; }
    .compact-menu {
      position: fixed;
      z-index: 9999;
      background: #fff;
      border: 1px solid #ddd;
      border-radius: 6px;
      padding: 4px;
      width: 96px;
    }
    .compact-menu button {
      display: block;
      width: 64px;
      height: 26px;
      font-size: 12px;
      text-align: left;
      background: transparent;
      border: none;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <header><a href="/">Console</a></header>
  <main>
    <section class="flat-alert-header">
      <div role="alert" class="alert-strip">维护提醒</div>
      <div class="title-row">
        <h1>org / compact-repo</h1>
        <div>
          <button type="button" id="radix-trig" data-state="closed" style="height:28px;padding:0 10px;">操作 ▾</button>
          <button type="button" style="height:28px;padding:0 10px;">复制</button>
        </div>
      </div>
      <ul role="menu">
        <li><a href="#a" class="active">概览</a></li>
        <li><a href="#b">代码</a></li>
        <li><a href="#c">构建</a></li>
        <li><a href="#d">设置</a></li>
      </ul>
    </section>
    <div class="compact-toolbar">
      <input type="search" placeholder="筛选..." />
      <button type="button">状态</button>
      <button type="button">导出</button>
    </div>
  </main>
  <script>
    let m = null;
    const btn = document.getElementById('radix-trig');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (m) { m.remove(); m = null; btn.setAttribute('data-state', 'closed'); return; }
      btn.setAttribute('data-state', 'open');
      const r = btn.getBoundingClientRect();
      m = document.createElement('div');
      m.className = 'compact-menu';
      m.setAttribute('data-state', 'open');
      m.style.left = Math.round(r.left) + 'px';
      m.style.top = Math.round(r.bottom + 4) + 'px';
      m.innerHTML = '<button type="button">编辑</button><button type="button">复制</button><button type="button">归档</button>';
      document.body.appendChild(m);
    });
    document.addEventListener('click', () => {
      if (m) { m.remove(); m = null; btn.setAttribute('data-state', 'closed'); }
    });
  </script>
</body>
</html>`;

async function run() {
  console.log('==================================================================');
  console.log('🧪 MDSS 跨产品隔离与 B 端业务 Block 高保真闭环专项测试');
  console.log('==================================================================\n');

  const cleanupDirs = [];
  let server = null;

  try {
    // ------------------------------------------------------------
    // [1/4] Phase 1: 跨产品隔离、--foreground 扩展规则与文档红线
    // ------------------------------------------------------------
    console.log('[1/4] 测试 Phase 1：cross-product-import 拦截、--foreground 映射与文档红线...');

    // 1.1 verify-page.js cross-product-import
    const badCrossCode = `
import React from "react";
// 注释里提到 products/moark/blocks/app-shell.tsx 不应误报
import { ProductAppShell } from "../../../products/moark/blocks/app-shell";
import { LegacyCard } from "../../../output/accordee/dashboard/page";
const extra = require("../../../products/skills-sh/components/ui");
export default function Page() { return <ProductAppShell><LegacyCard /></ProductAppShell>; }
`;
    const crossRes = verifyPageContent(badCrossCode, {
      filePath: 'output/demo-prod/repo/page.tsx',
      productId: 'demo-prod',
      skipRenderGate: true,
    });
    const crossFindings = crossRes.findings.filter((f) => f.rule === 'cross-product-import');
    check(
      'cross-product-import 同时拦截 products/<other-id>/ 与 output/<other-id>/（含 import 与 require）',
      crossFindings.length === 3 && crossFindings.every((f) => f.severity === 'P0'),
      `got=${crossFindings.length}: ${crossFindings.map((f) => f.message).join(' | ')}`
    );

    const safeImportCode = `
import React from "react";
import { ProductAppShell } from "../../../products/demo-prod/blocks/app-shell";
import { ProductChart } from "../../../core/components-kit/chart";
import { cn } from "../../../workbench/src/lib/utils";
// products/moark/blocks/app-shell.tsx 仅在注释中提及
export default function Page() { return <ProductAppShell><div className={cn("p-4")}><ProductChart option={{}} /></div></ProductAppShell>; }
`;
    const safeRes = verifyPageContent(safeImportCode, {
      filePath: 'output/demo-prod/repo/page.tsx',
      productId: 'demo-prod',
      skipRenderGate: true,
    });
    const safeCrossFindings = safeRes.findings.filter((f) => f.rule === 'cross-product-import');
    check(
      '当前产品 products/<self>/、core/、workbench/ 与注释提及零误报',
      safeCrossFindings.length === 0,
      `unexpected=${safeCrossFindings.length}`
    );

    // 1.1b 对抗边界：反引号动态 import、双斜杠路径、同行 "//cdn" 后跨产品导入与 CSS @import 全部拦截
    const trickyCrossCode = `
const cdn = "//cdn.example.com/x.js"; import { Leak1 } from "../../../products/moark//blocks/app-shell";
const dyn = import(\`../../../output/accordee/foo/page\`);
const css = \`@import "../../../products/skills-sh/generated/semantic.css";\`;
export default function P() { return <Leak1 />; }
`;
    const trickyCrossRes = verifyPageContent(trickyCrossCode, {
      filePath: 'output/demo-prod/repo/page.tsx',
      productId: 'demo-prod',
      skipRenderGate: true,
    });
    const trickyHits = trickyCrossRes.findings.filter((f) => f.rule === 'cross-product-import');
    check(
      'cross-product-import 对抗边界：双斜杠路径、同行 //cdn 字符串后 import、反引号动态 import 与 @import 全部拦截',
      trickyHits.length === 3,
      `got=${trickyHits.length}: ${trickyHits.map((f) => f.message).join(' | ')}`
    );

    // 1.2 repo-extractors --foreground 扩展规则
    const mockRepoDir = makeTempDir('mdss-biz-repo-');
    cleanupDirs.push(mockRepoDir);
    fs.mkdirSync(path.join(mockRepoDir, 'src', 'styles'), { recursive: true });
    fs.mkdirSync(path.join(mockRepoDir, 'src', 'assets', 'icons'), { recursive: true });
    fs.writeFileSync(
      path.join(mockRepoDir, 'package.json'),
      JSON.stringify({ name: 'gitee-mock-web', dependencies: { react: '^18.2.0', antd: '^5.0.0' } }, null, 2)
    );
    fs.writeFileSync(
      path.join(mockRepoDir, 'src', 'styles', 'tokens.css'),
      `:root {\n  --gitee-text-normal: #1f2329;\n  --gitee-primary: #fe7300;\n  --gitee-bg-base: #ffffff;\n  --gitee-border-color: #e5e7eb;\n}\n`
    );
    fs.writeFileSync(
      path.join(mockRepoDir, 'src', 'styles', 'antd-theme.ts'),
      `export const theme = { token: { colorPrimary: '#fe7300', colorText: 'rgba(0, 0, 0, 0.88)', borderRadius: 6 } };\n`
    );
    // 仓库第 6 维 SVG 图标（2 个合法图标 + 2 个应排除的 logo/empty-illustration）
    fs.writeFileSync(
      path.join(mockRepoDir, 'src', 'assets', 'icons', 'git-branch.svg'),
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16"><path d="M6 3v12"/><circle cx="18" cy="6" r="3"/></svg>`
    );
    fs.writeFileSync(
      path.join(mockRepoDir, 'src', 'assets', 'icons', 'pull-request.svg'),
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16"><circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M6 9v12"/></svg>`
    );
    fs.writeFileSync(
      path.join(mockRepoDir, 'src', 'assets', 'icons', 'brand-logo.svg'),
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 32" width="120" height="32"><rect width="120" height="32"/></svg>`
    );
    fs.writeFileSync(
      path.join(mockRepoDir, 'src', 'assets', 'icons', 'empty-illustration.svg'),
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200"><circle cx="100" cy="100" r="80"/></svg>`
    );

    const localProv = createRepoProvider(mockRepoDir);
    const repoFiles = await localProv.listFiles();
    const extractedTokens = await extractStyleTokens(localProv, repoFiles);
    check(
      'repo-extractors 将 --gitee-text-normal 映射至 required.light.--foreground',
      Boolean(extractedTokens.mdssTokenUpdates['required.light.--foreground']) &&
        extractedTokens.mdssTokenUpdates['required.light.--foreground'] !== '0 0% 0%',
      `got=${extractedTokens.mdssTokenUpdates['required.light.--foreground']}`
    );

    // 1.3 文档与规则契约
    const agentsMd = fs.readFileSync(path.join(REPO_ROOT, 'AGENTS.md'), 'utf8');
    const asyncMd = fs.readFileSync(path.join(REPO_ROOT, 'core/craft/async-states.md'), 'utf8');
    const initRules = generateRulesContent(REPO_ROOT, 'demo-prod');
    check('AGENTS.md 包含双源极速命令直达表与跨产品绝对隔离红线', agentsMd.includes('极速命令直达表') && agentsMd.includes('cross-product-import'));
    check('core/craft/async-states.md 包含四态收进右下角悬浮 Preview Pill / ?state= 规范', asyncMd.includes('Preview Pill') && asyncMd.includes('?state='));
    check('init-agent.js 生成规则包含跨产品绝对隔离红线', initRules.includes('跨产品绝对隔离红线'));

    // 1.4 语义图标命名测试
    const cnIcon = extractCleanSvgAsset('<svg viewBox="0 0 16 16"><path d="M1 1h14v14H1z"/></svg>', { label: '关注 12 ▾' });
    const iconifyIcon = extractCleanSvgAsset('<svg viewBox="0 0 24 24"><path d="M2 2h20"/></svg>', { iconClassHint: 'iconify--lucide--git-branch' });
    check(
      'extractCleanSvgAsset 语义命名（中文「关注」-> watch，Iconify class -> git-branch）且自动注入 currentColor',
      cnIcon && cnIcon.slug === 'watch' && iconifyIcon && iconifyIcon.slug === 'git-branch' && cnIcon.svgHtml.includes('fill="currentColor"'),
      `cn=${cnIcon && cnIcon.slug}, iconify=${iconifyIcon && iconifyIcon.slug}`
    );

    // ------------------------------------------------------------
    // [2/4] Phase 2 & Phase 4: 无头 Playwright 实跑 Mock Gitee 仓库页
    // ------------------------------------------------------------
    console.log('\n[2/4] 测试 Phase 2 & 4：无头 Playwright 采集 page-header-tabs、Watch/服务下拉、Tab Hover、双通道图标与无标题多列 Footer...');

    const probeAvailable = isBrowserProbeAvailable();
    check('本机具备无头 Playwright + Chrome 实测环境', probeAvailable);
    if (!probeAvailable) {
      throw new Error('缺少 Playwright 或 Chrome，无法完成端到端渲染测试');
    }

    server = await startMockServer({
      '/git/11test1112222': { body: MOCK_GITEE_REPO_HTML },
      '/marketing': { body: MOCK_MARKETING_HERO_HTML },
      '/dark-compact': { body: MOCK_DARK_AND_TOOLBAR_HTML },
    });

    const sandboxProductsDir = makeTempDir('mdss-biz-products-');
    cleanupDirs.push(sandboxProductsDir);

    // 2.0 实测暗色主题 rgba(255,255,255,0.85) 混合、36px toolbar-bar 分类、紧凑 26px 菜单项 + Radix data-state="open" 触发器与平级 alert LCA 保护
    const darkCompactSnapDir = path.join(sandboxProductsDir, '_dark_compact_snaps');
    fs.mkdirSync(darkCompactSnapDir, { recursive: true });
    const darkCompactProbe = await probeUrlWithBrowser(`${server.url}/dark-compact`, {
      headless: true,
      snapshotsDir: darkCompactSnapDir,
    });
    const dcData = (darkCompactProbe && darkCompactProbe.data) || {};
    check(
      '暗色主题 prefers-color-scheme: dark 下 rgba(255,255,255,0.85) 混合生成 #dcdcdc（非纯白 #ffffff）',
      darkCompactProbe.ok &&
        dcData.dark &&
        dcData.dark.supported === true &&
        dcData.dark.foregroundHex === '#dcdcdc',
      `dark=${JSON.stringify(dcData.dark && { supported: dcData.dark.supported, bg: dcData.dark.backgroundHex, fg: dcData.dark.foregroundHex })}`
    );
    check(
      '36px 紧凑工具栏被 pageSections 准确分类为 toolbar-bar（不被 <40px 前置过滤丢弃）',
      darkCompactProbe.ok &&
        Array.isArray(dcData.pageSections) &&
        dcData.pageSections.some((s) => s.kind === 'toolbar-bar'),
      `kinds=${(dcData.pageSections || []).map((s) => s.kind).join(',')}`
    );
    const dcPhtSnap = (dcData.snapshots || []).find((s) => s.id === 'page-header-tabs');
    const dcActionPanel =
      dcPhtSnap && dcPhtSnap.slots && dcPhtSnap.slots.dropdownPanels && dcPhtSnap.slots.dropdownPanels['操作'];
    const dcRestTabs = (dcPhtSnap && dcPhtSnap.slots && dcPhtSnap.slots.tabs) || [];
    check(
      '紧凑 26px×64px 菜单项 + Radix data-state="open" 触发器成功捕获 3 项浮层，且平级 [role="alert"] 下 LCA 不切丢二级导航',
      Boolean(dcActionPanel && Array.isArray(dcActionPanel.items) && dcActionPanel.items.length === 3) &&
        dcRestTabs.length >= 4,
      `items=${dcActionPanel ? dcActionPanel.items.length : 0}, tabs=${dcRestTabs.length}`
    );

    // 2.1 先测营销 Hero 页（确保不被误判为 page-header-tabs + 纯黑 body 回退到 main 正文色众数 #1f2329）
    const marketingProbe = await probeUrlWithBrowser(`${server.url}/marketing`, { headless: true });
    const marketingData = (marketingProbe && marketingProbe.data) || {};
    check(
      '营销大 H1 Hero 页面保持归类为 hero（零回归）',
      marketingProbe.ok &&
        Array.isArray(marketingData.pageSections) &&
        marketingData.pageSections[0] &&
        marketingData.pageSections[0].kind === 'hero',
      `kind=${marketingData.pageSections && marketingData.pageSections[0] && marketingData.pageSections[0].kind}`
    );
    check(
      '浅色纯黑 #000000 body 自动回退采样 main 高对比正文色众数 (#1f2329)',
      marketingProbe.ok && marketingData.colors && marketingData.colors.foregroundHex === '#1f2329',
      `got=${marketingData.colors && marketingData.colors.foregroundHex}`
    );

    // 2.2 实跑 onboardProduct 对 1:1 Gitee Mock 仓库页建档
    const onboardRes = await onboardProduct({
      id: 'gitee-mock',
      name: 'Gitee Mock',
      preset: 'enterprise-neutral',
      url: `${server.url}/git/11test1112222`,
      productsDir: sandboxProductsDir,
    });
    const packDir = path.join(sandboxProductsDir, 'gitee-mock');
    const tokensJson = JSON.parse(fs.readFileSync(path.join(packDir, 'tokens.json'), 'utf8'));
    check(
      '浅色 rgba(0,0,0,0.88) 白底混合生成准确 --foreground = 0 0% 12%（非纯黑 0 0% 0%）',
      tokensJson.required.light['--foreground'] === '0 0% 12%',
      `got=${tokensJson.required.light['--foreground']}`
    );

    const snapIndexPath = path.join(packDir, 'source', 'snapshots', 'index.json');
    const snapIndex = JSON.parse(fs.readFileSync(snapIndexPath, 'utf8'));
    const phtEntry = snapIndex.snapshots.find((s) => s.id === 'page-header-tabs');
    const appShellEntry = snapIndex.snapshots.find((s) => s.id === 'app-shell');
    const footerEntry = snapIndex.snapshots.find((s) => s.id === 'footer');

    check(
      'snapshots/index.json 正确落盘 page-header-tabs (kind=block, gatePolicy=when-block-present) 且 app-shell/footer 保持 gatePolicy=always',
      Boolean(phtEntry) &&
        phtEntry.kind === 'block' &&
        phtEntry.gatePolicy === 'when-block-present' &&
        !phtEntry.requiredForGate &&
        Boolean(appShellEntry && appShellEntry.requiredForGate === true && appShellEntry.gatePolicy === 'always') &&
        Boolean(footerEntry && footerEntry.requiredForGate === true && footerEntry.gatePolicy === 'always'),
      `entries=${JSON.stringify(snapIndex.snapshots.map((s) => ({ id: s.id, kind: s.kind, gatePolicy: s.gatePolicy, req: s.requiredForGate })))}`
    );

    const phtSpec = JSON.parse(fs.readFileSync(path.join(packDir, 'source', 'snapshots', 'page-header-tabs', 'spec.json'), 'utf8'));
    const restTexts = ((phtSpec.states && phtSpec.states.rest && phtSpec.states.rest.auditNodes) || [])
      .filter((n) => n.kind === 'text')
      .map((n) => n.text);
    check(
      'page-header-tabs LCA 容器收敛成功剥离 [role="alert"] 公告条（auditNodes 不含「系统升级公告」）',
      restTexts.some((t) => t.includes('11test1112222')) && !restTexts.some((t) => t.includes('系统升级公告')),
      `texts=${restTexts.slice(0, 8).join(', ')}`
    );

    const watchState = phtSpec.states && phtSpec.states['open:Watch'];
    const watchPanel = phtSpec.slots && phtSpec.slots.dropdownPanels && phtSpec.slots.dropdownPanels['Watch'];
    const serviceState = phtSpec.states && phtSpec.states['open:服务'];
    check(
      '主内容区无 ARIA 的 Watch 1 ▾ 自动点击探活捕获 4 项 Portal 菜单并落盘 open-watch.png',
      Boolean(watchState && watchPanel && Array.isArray(watchPanel.items) && watchPanel.items.length === 4) &&
        Boolean(watchState.screenshot && fs.existsSync(path.join(packDir, watchState.screenshot))),
      `items=${watchPanel ? watchPanel.items.length : 0}, shot=${watchState && watchState.screenshot}`
    );
    check(
      '二级导航内「服务 ▾」自动点击探活捕获 3 项下拉菜单',
      Boolean(serviceState && phtSpec.slots.dropdownPanels['服务'] && phtSpec.slots.dropdownPanels['服务'].items.length === 3),
      `serviceItems=${phtSpec.slots && phtSpec.slots.dropdownPanels && phtSpec.slots.dropdownPanels['服务'] && phtSpec.slots.dropdownPanels['服务'].items.length}`
    );

    const tabHover = phtSpec.states && phtSpec.states.rest && phtSpec.states.rest.interactionDiffs && phtSpec.states.rest.interactionDiffs.tabHover;
    check(
      '二级 Tab 真实指针 Hover 采样测出真实色差 (deltaE > 1.5) 并落盘 tab-rest.png / tab-hover.png',
      Boolean(tabHover && typeof tabHover.deltaE === 'number' && tabHover.deltaE > 1.5) &&
        Boolean(tabHover.screenshotRest && fs.existsSync(path.join(packDir, tabHover.screenshotRest))) &&
        Boolean(tabHover.screenshotHover && fs.existsSync(path.join(packDir, tabHover.screenshotHover))),
      `deltaE=${tabHover && tabHover.deltaE}, bg=${tabHover && tabHover.backgroundColorHex}`
    );

    const iconsIdx = JSON.parse(fs.readFileSync(path.join(packDir, 'source', 'icons', 'index.json'), 'utf8'));
    const productIconsTsx = fs.readFileSync(path.join(packDir, 'components', 'product-icons.tsx'), 'utf8');
    check(
      '共享 svgRegistry 捕获业务区 inline <svg> + Iconify CSS mask-image + main 高频图标并写入非空 PRODUCT_ICONS',
      iconsIdx.count >= 4 &&
        iconsIdx.icons.some((ic) => ic.slug === 'eye' || ic.slug === 'watch') &&
        iconsIdx.icons.some((ic) => ic.slug === 'star') &&
        !productIconsTsx.includes('PRODUCT_ICONS: Record<string, ProductIconAsset> = {};'),
      `count=${iconsIdx.count}, slugs=${iconsIdx.icons.map((i) => i.slug).join(',')}`
    );

    // Phase 4 Footer 验证
    const appShellTsx = fs.readFileSync(path.join(packDir, 'blocks', 'app-shell.tsx'), 'utf8');
    check(
      'Phase 4：Footer 提取无标题 4 列 <nav> 纵列 + 深底备案栏 filingBar（无硬编码 hex、无空 <h3>）',
      appShellTsx.includes('DEFAULT_FOOTER_FILING_ITEMS') &&
        appShellTsx.includes('粤ICP备12009483号') &&
        appShellTsx.includes('关于我们') &&
        appShellTsx.includes('开源镜像') &&
        appShellTsx.includes('bg-foreground text-background/80') &&
        !appShellTsx.includes('#1f2329'),
      'check DEFAULT_FOOTER_FILING_ITEMS & untitled columns'
    );

    // ------------------------------------------------------------
    // [3/4] Phase 2 仓库通道：第 6 维 extractSvgIcons + syncRepoToProduct 刷新 product-icons.tsx
    // ------------------------------------------------------------
    console.log('\n[3/4] 测试 Phase 2 仓库通道：第 6 维 SVG 图标提取 + syncRepoToProduct 增量合并并刷新 product-icons.tsx...');

    const deepRepoResult = await runAllExtractors(localProv);
    check(
      'extractSvgIcons 提取 2 个纯图标 .svg，自动排除 brand-logo.svg 与 empty-illustration.svg',
      deepRepoResult.coverage &&
        deepRepoResult.coverage.icons &&
        deepRepoResult.coverage.icons.status === 'ok' &&
        deepRepoResult.icons.totalIcons === 2 &&
        deepRepoResult.icons.icons.every((ic) => !/logo|empty/i.test(ic.slug)),
      `total=${deepRepoResult.icons && deepRepoResult.icons.totalIcons}`
    );

    const beforeIconCount = iconsIdx.count;
    const syncRes = syncRepoToProduct({
      productId: 'gitee-mock',
      scanResult: deepRepoResult,
      productsDir: sandboxProductsDir,
      force: true,
      compile: true,
    });
    const afterIconsIdx = JSON.parse(fs.readFileSync(path.join(packDir, 'source', 'icons', 'index.json'), 'utf8'));
    const refreshedIconsTsx = fs.readFileSync(path.join(packDir, 'components', 'product-icons.tsx'), 'utf8');
    check(
      'syncRepoToProduct 增量合并仓库图标至 source/icons/index.json 并立即刷新 components/product-icons.tsx',
      !syncRes.skipped &&
        syncRes.iconSync &&
        syncRes.iconSync.added === 2 &&
        syncRes.iconSync.refreshedComponent === true &&
        afterIconsIdx.count === beforeIconCount + 2 &&
        refreshedIconsTsx.includes('git-branch') &&
        refreshedIconsTsx.includes('pull-request'),
      `before=${beforeIconCount}, after=${afterIconsIdx.count}, added=${syncRes.iconSync && syncRes.iconSync.added}`
    );

    // ------------------------------------------------------------
    // [4/4] Phase 3: verify-render 泛化/修 Bug + preview-page CSF3/--props + verify-receipts 条件门禁 + mdss-build <= 35 行
    // ------------------------------------------------------------
    console.log('\n[4/4] 测试 Phase 3：verify-render 泛化与 Bug 修复、preview-page CSF3/--props、条件门禁与 --dense <= 35 行...');

    // 4.1 单元测试：verify-receipts when-block-present 条件激活（此时 blocks/ 只有 app-shell.tsx，page-header-tabs 不激活）
    const reqBeforeBizBlock = resolveRequiredGateSnapshots(packDir, 'gitee-mock');
    check(
      'when-block-present：当 blocks/ 仅存在 app-shell.tsx 时，page-header-tabs 不激活门禁',
      reqBeforeBizBlock.map((r) => r.id).sort().join(',') === 'app-shell,footer',
      `got=${reqBeforeBizBlock.map((r) => r.id).join(',')}`
    );

    // 4.2 编写高保真业务 Block blocks/repo-header-bar.tsx（含常驻水平 ul[role="menu"] + Watch 1 ▾ 4 项 Portal 菜单 + Tab Hover + 图标）
    const bizBlockPath = path.join(packDir, 'blocks', 'repo-header-bar.tsx');
    fs.writeFileSync(
      bizBlockPath,
      `import * as React from "react";
import { createPortal } from "react-dom";

export interface RepoHeaderBarProps {
  repoPath?: string;
}

export function RepoHeaderBar({ repoPath = "git / 11test1112222" }: RepoHeaderBarProps) {
  const [watchOpen, setWatchOpen] = React.useState(false);
  const [serviceOpen, setServiceOpen] = React.useState(false);
  const watchBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const serviceBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const [watchPos, setWatchPos] = React.useState({ left: 100, top: 80 });
  const [servicePos, setServicePos] = React.useState({ left: 300, top: 120 });

  const toggleWatch = () => {
    setServiceOpen(false);
    if (!watchOpen && watchBtnRef.current) {
      const r = watchBtnRef.current.getBoundingClientRect();
      setWatchPos({ left: Math.round(r.left), top: Math.round(r.bottom + 6) });
    }
    setWatchOpen((v) => !v);
  };

  const toggleService = () => {
    setWatchOpen(false);
    if (!serviceOpen && serviceBtnRef.current) {
      const r = serviceBtnRef.current.getBoundingClientRect();
      setServicePos({ left: Math.round(r.left), top: Math.round(r.bottom + 6) });
    }
    setServiceOpen((v) => !v);
  };

  return (
    <div id="repo-header-block" className="w-full border-b border-border bg-[#fafbfc] px-6 pt-4">
      <div className="mb-3.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          </svg>
          <h1 className="text-[20px] font-semibold text-foreground">{repoPath}</h1>
          <span className="rounded-full border border-border bg-background px-2 py-0.5 text-xs text-muted-foreground">开源</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            ref={watchBtnRef}
            type="button"
            onClick={toggleWatch}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-[13px] text-foreground"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 5C7 5 2.7 8.1 1 12c1.7 3.9 6 7 11 7s9.3-3.1 11-7c-1.7-3.9-6-7-11-7z" /></svg>
            <span>Watch 1 ▾</span>
          </button>
          <button type="button" className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-[13px] text-foreground">
            <span>Star 12</span>
          </button>
          <button type="button" className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-[13px] text-foreground">
            <span>Fork 3</span>
          </button>
        </div>
      </div>

      {/* 常驻可见水平二级导航 ul[role="menu"]（检验 alreadyOpen 不再误判） */}
      <ul role="menu" aria-label="仓库二级导航" className="flex h-11 list-none items-center gap-1.5">
        <li><a href="#code" aria-current="page" className="inline-flex h-[34px] items-center rounded-[6px] px-3 text-sm font-semibold text-[#fe7300]">代码</a></li>
        <li><a href="#issues" className="inline-flex h-[34px] items-center rounded-[6px] px-3 text-sm text-[#4b5563] transition-colors hover:bg-[#ebeef5] hover:text-foreground">Issues 5</a></li>
        <li><a href="#pulls" className="inline-flex h-[34px] items-center rounded-[6px] px-3 text-sm text-[#4b5563] transition-colors hover:bg-[#ebeef5] hover:text-foreground">Pull Requests 2</a></li>
        <li><a href="#wiki" className="inline-flex h-[34px] items-center rounded-[6px] px-3 text-sm text-[#4b5563] transition-colors hover:bg-[#ebeef5] hover:text-foreground">Wiki</a></li>
        <li>
          <button ref={serviceBtnRef} type="button" onClick={toggleService} className="inline-flex h-[34px] items-center rounded-[6px] px-3 text-sm text-[#4b5563] transition-colors hover:bg-[#ebeef5] hover:text-foreground">
            <span>服务 ▾</span>
          </button>
        </li>
        <li><a href="#settings" className="inline-flex h-[34px] items-center rounded-[6px] px-3 text-sm text-[#4b5563] transition-colors hover:bg-[#ebeef5] hover:text-foreground">管理</a></li>
      </ul>

      {watchOpen && createPortal(
        <div
          role="menu"
          aria-label="Watch"
          style={{ position: "fixed", left: watchPos.left, top: watchPos.top, zIndex: 9999, minWidth: 210 }}
          className="rounded-lg border border-border bg-background p-1.5 shadow-lg"
        >
          {["不关注", "关注全部动态", "仅关注发行版", "忽略仓库"].map((it, idx) => (
            <div key={it} role="menuitem" aria-selected={idx === 1} className="flex items-center rounded-md px-2.5 py-2 text-[13px] text-foreground hover:bg-muted">
              <span>{it}</span>
            </div>
          ))}
        </div>,
        document.body
      )}

      {serviceOpen && createPortal(
        <div
          role="menu"
          aria-label="服务"
          style={{ position: "fixed", left: servicePos.left, top: servicePos.top, zIndex: 9999, minWidth: 180 }}
          className="rounded-lg border border-border bg-background p-1.5 shadow-lg"
        >
          {["Gitee Go 流水线", "代码扫描", "WebIDE"].map((it) => (
            <div key={it} role="menuitem" className="flex items-center rounded-md px-2.5 py-2 text-[13px] text-foreground hover:bg-muted">
              <span>{it}</span>
            </div>
          ))}
        </div>,
        document.body
      )}
    </div>
  );
}
export default RepoHeaderBar;
`,
      'utf8'
    );

    // 此时 blocks/ 存在非 app-shell.tsx 业务 Block，page-header-tabs 应自动激活！
    const reqAfterBizBlock = resolveRequiredGateSnapshots(packDir, 'gitee-mock');
    check(
      'when-block-present：新增 blocks/repo-header-bar.tsx 后 page-header-tabs 自动激活必验门禁',
      reqAfterBizBlock.map((r) => r.id).sort().join(',') === 'app-shell,footer,page-header-tabs',
      `got=${reqAfterBizBlock.map((r) => r.id).join(',')}`
    );

    // 4.3 mdss-build.js --dense 缺业务 Block 凭证时在单行 First Action 阻断且严格 <= 35 行
    const denseRes = spawnSync(
      process.execPath,
      [
        path.join(REPO_ROOT, 'scripts', 'mdss-build.js'),
        '仓库主页代码浏览',
        '--product',
        'gitee-mock',
        '--products-root',
        sandboxProductsDir,
        '--dense',
      ],
      {
        cwd: REPO_ROOT,
        encoding: 'utf8',
      }
    );
    const denseLines = String(denseRes.stdout || '').trim().split(/\r?\n/);
    check(
      'mdss-build.js --dense 缺业务 Block 凭证时复用单行 First Action 阻断（含 page-header-tabs）且严格 <= 35 行',
      denseRes.status === 0 &&
        /First Action:\s*⛔ \[P0 壳层未验阻断\].*page-header-tabs/.test(denseRes.stdout) &&
        denseLines.length <= 35,
      `status=${denseRes.status}, lines=${denseLines.length}`
    );

    // 4.4 防顶包校验：用 components/ 下的文件签发 page-header-tabs 凭证应被 target-file-mismatch 拦截
    const decoyFile = path.join(packDir, 'components', 'decoy.tsx');
    fs.writeFileSync(decoyFile, 'export function Decoy() { return null; }\n', 'utf8');
    writeVerifyReceipt({
      packDir,
      product: 'gitee-mock',
      snapshot: 'page-header-tabs',
      targetFile: decoyFile,
      exportName: 'Decoy',
      verdict: 'PASS',
      passed: true,
      l1P0: 0,
      l2P0: 0,
      auditP0: 0,
      repoRoot: REPO_ROOT,
    });
    const decoyGate = checkShellSnapshotGate({ productId: 'gitee-mock', productsDir: sandboxProductsDir });
    const phtDecoyFail = decoyGate.failures.find((f) => f.snapshotId === 'page-header-tabs');
    check(
      '业务 Block 凭证目标文件严格收敛在 blocks/ 内（用 components/ 文件顶包被 target-file-mismatch 拦截）',
      Boolean(phtDecoyFail && phtDecoyFail.reason === 'target-file-mismatch'),
      `fail=${JSON.stringify(phtDecoyFail)}`
    );

    // 4.4b 防顶包增强：用 blocks/app-shell.tsx 冒充 page-header-tabs 业务 Block 凭证必须被拦截
    writeVerifyReceipt({
      packDir,
      product: 'gitee-mock',
      snapshot: 'page-header-tabs',
      targetFile: path.join(packDir, 'blocks', 'app-shell.tsx'),
      verdict: 'PASS',
      passed: true,
      l1P0: 0,
      l2P0: 0,
      auditP0: 0,
      repoRoot: REPO_ROOT,
    });
    const shellMasqueradeGate = checkShellSnapshotGate({ productId: 'gitee-mock', productsDir: sandboxProductsDir });
    const shellMasqueradeFail = shellMasqueradeGate.failures.find((f) => f.snapshotId === 'page-header-tabs');
    check(
      '业务 Block 凭证禁止用 blocks/app-shell.tsx 顶包放行（触发 target-file-mismatch）',
      Boolean(shellMasqueradeFail && shellMasqueradeFail.reason === 'target-file-mismatch'),
      `fail=${JSON.stringify(shellMasqueradeFail)}`
    );

    // 4.4c 不同 exportName 分次单态校验绝不错误合并为全通凭证
    writeVerifyReceipt({
      packDir,
      product: 'gitee-mock',
      snapshot: 'page-header-tabs',
      targetFile: bizBlockPath,
      exportName: 'ExportA',
      verdict: 'PASS',
      passed: true,
      l1P0: 0,
      l2P0: 0,
      auditP0: 0,
      verifiedStates: ['rest'],
      requiredStates: ['rest', 'open:Watch'],
      repoRoot: REPO_ROOT,
    });
    const mergeDiffExpRes = writeVerifyReceipt({
      packDir,
      product: 'gitee-mock',
      snapshot: 'page-header-tabs',
      targetFile: bizBlockPath,
      exportName: 'ExportB',
      verdict: 'PASS',
      passed: true,
      l1P0: 0,
      l2P0: 0,
      auditP0: 0,
      verifiedStates: ['open:Watch'],
      requiredStates: ['rest', 'open:Watch'],
      repoRoot: REPO_ROOT,
    });
    check(
      '同文件不同 exportName 分次验收不错误合并 verifiedStates（仍缺 rest 态）',
      mergeDiffExpRes.passed === false &&
        Array.isArray(mergeDiffExpRes.missingStates) &&
        mergeDiffExpRes.missingStates.includes('rest'),
      `passed=${mergeDiffExpRes.passed}, missing=${JSON.stringify(mergeDiffExpRes.missingStates)}`
    );

    // 4.5 实跑 verifyRenderBatch + verifyRenderAllStates（验证 alreadyOpen 修复、Watch 1 ▾ 展开、Tab Hover、batch maxFgDiffRatio/selector/props 透传）
    const batchManifestPath = path.join(packDir, 'batch-manifest.json');
    fs.writeFileSync(
      batchManifestPath,
      JSON.stringify(
        {
          product: 'gitee-mock',
          items: [
            {
              file: bizBlockPath,
              snapshot: 'page-header-tabs',
              exportName: 'RepoHeaderBar',
              selector: '#repo-header-block',
              props: { repoPath: 'git / 11test1112222' },
              maxDiffRatio: 0.35,
              maxFgDiffRatio: 0.45,
            },
          ],
        },
        null,
        2
      )
    );

    const batchRes = await verifyRenderBatch({
      batchFile: batchManifestPath,
      productsDir: sandboxProductsDir,
      maxFgDiffRatio: 0.45,
    });
    const phtBatchRes = batchRes.results && batchRes.results[0];
    const restRep = phtBatchRes && phtBatchRes.reports.find((r) => r.state === 'rest');
    const watchRep = phtBatchRes && phtBatchRes.reports.find((r) => r.state === 'open:Watch');
    const watchL1DropdownVis =
      watchRep && watchRep.layers.l1.checks.find((c) => c.id === 'dropdown-visible');
    const watchL1DropdownItems =
      watchRep && watchRep.layers.l1.checks.find((c) => c.id === 'dropdown-items');
    const restL2TabHover =
      restRep && restRep.layers.l2.checks.find((c) => c.id === 'tab-hover-bg-deltaE');

    check(
      'verifyRenderBatch 无 ReferenceError，成功透传 selector/props/maxFgDiffRatio，且 alreadyOpen 不再误判常驻 <ul role="menu">',
      Boolean(phtBatchRes && watchRep && watchL1DropdownVis && watchL1DropdownVis.passed) &&
        Boolean(watchL1DropdownItems && watchL1DropdownItems.passed),
      `watchVis=${watchL1DropdownVis && watchL1DropdownVis.message} | watchItems=${watchL1DropdownItems && watchL1DropdownItems.message}`
    );
    check(
      'verify-render 业务 Block rest 态实测二级 Tab Hover (tab-hover-bg-deltaE) 与 L1/L2/Audit 全 0 P0',
      Boolean(restRep && restRep.layers.l1.p0Count === 0 && restRep.layers.l2.p0Count === 0) &&
        Boolean(restL2TabHover && restL2TabHover.passed),
      `l1P0=${restRep && restRep.layers.l1.p0Count}, l2P0=${restRep && restRep.layers.l2.p0Count}, tabHover=${restL2TabHover && restL2TabHover.message}`
    );

    // 4.5b 验证纯 Tailwind 无 ARIA 绝对定位浮层 + Radix 风格 data-state="open" 触发器在 verify-render 中正确识别面板且不误把触发器当浮层
    const plainOverlayBlockPath = path.join(packDir, 'blocks', 'plain-overlay-header.tsx');
    fs.writeFileSync(
      plainOverlayBlockPath,
      `import * as React from "react";
export function PlainOverlayHeader() {
  const [open, setOpen] = React.useState(false);
  return (
    <div id="plain-header-block" className="relative w-full border-b border-border bg-[#fafbfc] px-6 py-4">
      <div className="flex items-center justify-between">
        <h1 className="text-[20px] font-semibold">git / 11test1112222</h1>
        <div className="relative">
          <button
            type="button"
            data-state={open ? "open" : "closed"}
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-8 items-center rounded-md border border-border bg-background px-3 text-[13px]"
          >
            Watch 1 ▾
          </button>
          {open && (
            <div className="absolute right-0 top-10 z-50 w-52 rounded-lg border border-border bg-background p-1.5 shadow-lg">
              {["不关注", "关注全部动态", "仅关注发行版", "忽略仓库"].map((it) => (
                <button key={it} type="button" className="block w-full rounded px-2.5 py-1.5 text-left text-xs">
                  {it}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
`,
      'utf8'
    );
    const plainOverlayRes = await verifyRenderAllStates({
      file: plainOverlayBlockPath,
      product: 'gitee-mock',
      snapshot: 'page-header-tabs',
      states: ['open:Watch'],
      exportName: 'PlainOverlayHeader',
      selector: '#plain-header-block',
      productsDir: sandboxProductsDir,
    });
    const plainWatchRep = plainOverlayRes.reports && plainOverlayRes.reports[0];
    const plainVisCheck = plainWatchRep && plainWatchRep.layers.l1.checks.find((c) => c.id === 'dropdown-visible');
    const plainItemsCheck = plainWatchRep && plainWatchRep.layers.l1.checks.find((c) => c.id === 'dropdown-items');
    check(
      'verify-render 对纯 Tailwind 无 ARIA 绝对定位浮层 + data-state="open" 触发器正确识别 4 项面板（不误判触发器自身）',
      Boolean(plainVisCheck && plainVisCheck.passed && plainItemsCheck && plainItemsCheck.passed),
      `vis=${plainVisCheck && plainVisCheck.message} | items=${plainItemsCheck && plainItemsCheck.message}`
    );
    fs.rmSync(plainOverlayBlockPath, { force: true });

    // 4.6 图标字体兼容（hasIconFont: true, blockSvgCount: 0 不误报 P0）
    const iconFontL1 = evaluateL1DomStructure(
      { id: 'page-header-tabs', kind: 'block', svgRefs: ['icon-watch-123456'] },
      { rootPresent: true, blockSvgCount: 0, hasIconFont: true },
      'rest'
    );
    const missingSvgL1 = evaluateL1DomStructure(
      { id: 'page-header-tabs', kind: 'block', svgRefs: ['icon-watch-123456'] },
      { rootPresent: true, blockSvgCount: 0, hasIconFont: false },
      'rest'
    );
    check(
      'L1 block-svg-coverage 兼容源站图标字体不误报（hasIconFont=true 放行，既无 SVG 又无图标字体则报 P0）',
      iconFontL1.passed === true && missingSvgL1.passed === false,
      `iconFontPassed=${iconFontL1.passed}, missingSvgPassed=${missingSvgL1.passed}`
    );

    // 4.6b L2 tab-hover-missing：源站有显著 Tab Hover（ΔE >= 1.5）但本地未命中 Tab 时必报 P0，不静默放行
    const missingTabHoverL2 = evaluateL2ComputedStyles(
      {
        id: 'page-header-tabs',
        kind: 'block',
        states: {
          rest: {
            interactionDiffs: {
              tabHover: { tabText: 'Issues 5', deltaE: 6.5, backgroundColorHex: '#ebeef5', borderRadius: '6px' },
            },
          },
        },
      },
      { rootPresent: true, tabHoverCheck: null },
      'rest'
    );
    check(
      'L2 tab-hover-missing：源站有 Tab Hover 但本地未找到 Tab 时报 P0 不静默跳过',
      missingTabHoverL2.passed === false &&
        missingTabHoverL2.checks.some((c) => c.id === 'tab-hover-missing' && c.severity === 'P0' && !c.passed),
      `checks=${JSON.stringify(missingTabHoverL2.checks)}`
    );

    // 4.7 凭证 exportName 校验（修改导出名后应拦截 export-name-missing）
    writeVerifyReceipt({
      packDir,
      product: 'gitee-mock',
      snapshot: 'page-header-tabs',
      targetFile: bizBlockPath,
      exportName: 'NonExistentExportName',
      verdict: 'PASS',
      passed: true,
      l1P0: 0,
      l2P0: 0,
      auditP0: 0,
      repoRoot: REPO_ROOT,
    });
    const expMissingGate = checkShellSnapshotGate({ productId: 'gitee-mock', productsDir: sandboxProductsDir });
    const expMissingFail = expMissingGate.failures.find((f) => f.snapshotId === 'page-header-tabs');
    check(
      'verify-receipts 记录并校对 exportName（导出符号不存在时触发 export-name-missing）',
      Boolean(expMissingFail && expMissingFail.reason === 'export-name-missing'),
      `fail=${JSON.stringify(expMissingFail)}`
    );

    // 写回真实 exportName + 为 app-shell & footer 补合法凭证后门禁全绿放行
    writeVerifyReceipt({
      packDir,
      product: 'gitee-mock',
      snapshot: 'page-header-tabs',
      targetFile: bizBlockPath,
      exportName: 'RepoHeaderBar',
      verdict: 'PASS',
      passed: true,
      l1P0: 0,
      l2P0: 0,
      auditP0: 0,
      repoRoot: REPO_ROOT,
    });
    writeVerifyReceipt({
      packDir,
      product: 'gitee-mock',
      snapshot: 'app-shell',
      targetFile: path.join(packDir, 'blocks', 'app-shell.tsx'),
      verdict: 'PASS',
      passed: true,
      l1P0: 0,
      l2P0: 0,
      auditP0: 0,
      repoRoot: REPO_ROOT,
    });
    writeVerifyReceipt({
      packDir,
      product: 'gitee-mock',
      snapshot: 'footer',
      targetFile: path.join(packDir, 'blocks', 'app-shell.tsx'),
      exportName: 'ProductFooter',
      verdict: 'PASS',
      passed: true,
      l1P0: 0,
      l2P0: 0,
      auditP0: 0,
      repoRoot: REPO_ROOT,
    });
    const unlockedGate = checkShellSnapshotGate({ productId: 'gitee-mock', productsDir: sandboxProductsDir });
    check(
      '壳层 + 业务 Block 凭证齐全且哈希与 exportName 均匹配时门禁全部放行',
      unlockedGate.passed === true && unlockedGate.failures.length === 0,
      `failures=${JSON.stringify(unlockedGate.failures)}`
    );

    // 4.8 preview-page.js 原生兼容 CSF3 default.component + args 与 --props 注入
    const parsedPreview = parsePreviewArgs(['node', 'preview-page.js', 'foo.tsx', '--props', '{"repoPath":"org/custom"}']);
    check('preview-page.js parseArgs 正确解析 --props 参数', parsedPreview.props === '{"repoPath":"org/custom"}');

    const csf3StoryPath = path.join(packDir, 'stories', 'RepoHeaderBar.stories.tsx');
    fs.mkdirSync(path.dirname(csf3StoryPath), { recursive: true });
    fs.writeFileSync(
      csf3StoryPath,
      `import { RepoHeaderBar } from "../blocks/repo-header-bar";
const meta = {
  title: "Blocks/RepoHeaderBar",
  component: RepoHeaderBar,
  args: { repoPath: "csf3-org / from-meta-args" },
};
export default meta;
export const Default = { args: { repoPath: "csf3-org / from-story-args" } };
`,
      'utf8'
    );
    const bareSrv = await startBarePreviewServer({
      file: csf3StoryPath,
      product: 'gitee-mock',
      productsDir: sandboxProductsDir,
      props: { repoPath: 'csf3-org / injected-via-props' },
    });
    const pw = loadPlaywrightCore();
    const browser = await pw.chromium.launch({
      headless: true,
      executablePath: findChromeExecutable(),
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    try {
      const p = await browser.newPage();
      await p.goto(bareSrv.url, { waitUntil: 'networkidle' });
      const renderedTitle = await p.evaluate(() => {
        const h1 = document.querySelector('h1');
        return h1 ? h1.textContent.trim() : '';
      });
      check(
        'preview-page.js 原生兼容 CSF3 default.component + args 并支持 --props 覆盖注入',
        renderedTitle === 'csf3-org / injected-via-props',
        `got="${renderedTitle}"`
      );
      // 4.9 React.memo 包装组件也能被 preview-page.js 正常渲染，且非对象 --props 显式报错
      const memoCompPath = path.join(packDir, 'blocks', 'memo-header.tsx');
      fs.writeFileSync(
        memoCompPath,
        `import * as React from "react";
const Inner = ({ title = "MemoDefault" }: { title?: string }) => <h2 id="memo-title">{title}</h2>;
export default React.memo(Inner);
`,
        'utf8'
      );
      let badPropsRejected = false;
      try {
        await startBarePreviewServer({
          file: memoCompPath,
          product: 'gitee-mock',
          productsDir: sandboxProductsDir,
          props: '[1,2,3]',
        });
      } catch (err) {
        badPropsRejected = /JSON 对象/.test(err.message);
      }
      const memoSrv = await startBarePreviewServer({
        file: memoCompPath,
        product: 'gitee-mock',
        productsDir: sandboxProductsDir,
        props: { title: 'MemoRenderedOK' },
      });
      try {
        const p2 = await browser.newPage();
        await p2.goto(memoSrv.url, { waitUntil: 'networkidle' });
        const memoText = await p2.evaluate(() => {
          const h2 = document.getElementById('memo-title');
          return h2 ? h2.textContent.trim() : '';
        });
        check(
          'preview-page.js 兼容 React.memo 包装组件渲染，并拒绝非对象 --props JSON',
          memoText === 'MemoRenderedOK' && badPropsRejected === true,
          `memoText="${memoText}", badPropsRejected=${badPropsRejected}`
        );
      } finally {
        await memoSrv.close().catch(() => {});
      }
    } finally {
      await browser.close().catch(() => {});
      await bareSrv.close().catch(() => {});
    }
  } finally {
    if (server) await server.close().catch(() => {});
    for (const d of cleanupDirs) {
      fs.rmSync(d, { recursive: true, force: true });
    }
  }

  console.log('\n==================================================================');
  console.log(`🏁 业务 Block 高保真与跨产品隔离测试结果: ${passed} 通过, ${failed} 失败`);
  console.log('==================================================================');
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('❌ 测试执行异常:', err);
  process.exit(1);
});
