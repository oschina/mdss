#!/usr/bin/env node

/**
 * MDSS Page Previewer — 非程序员零门槛单页静态 HTML 预览与热预览生成器
 * ============================================================
 * 纯原生 Node.js（底层复用 workbench 已有的 Vite + React + Tailwind，零新增依赖）。
 *
 * 用法：
 *   # 1. 一键编译成可直接打开/分享的纯静态可交互网页（默认输出到同目录 preview/index.html）
 *   node MDSS/scripts/preview-page.js MDSS/output/accordee/reconciliation-approvals/page.tsx --product accordee --build
 *
 *   # 2. 一键拉起单页本地热预览（默认端口 5178，不加载 Storybook 开发者界面）
 *   node MDSS/scripts/preview-page.js MDSS/output/accordee/reconciliation-approvals/page.tsx --product accordee --port 5178
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { pathToFileURL } = require('url');
const { resolveStack, inferStackFromFile } = require('./lib/adapters');

const REPO_ROOT = path.resolve(__dirname, '..');
const WORKBENCH_DIR = path.join(REPO_ROOT, 'workbench');
const PRODUCTS_DIR = process.env.MDSS_PRODUCTS_DIR
  ? path.resolve(process.env.MDSS_PRODUCTS_DIR)
  : path.join(REPO_ROOT, 'products');

function parseArgs(argv) {
  const opts = {
    file: null,
    product: null,
    stack: null,
    build: false,
    bare: false,
    verifyStates: false,
    qaOutDir: null,
    exportName: null,
    port: 5178,
    outDir: null,
    json: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--build') opts.build = true;
    else if (a === '--bare') opts.bare = true;
    else if (a === '--verify-states') {
      // 仅开启多态自检，不污染 --build 交付物的 opts.bare（verifyPageStates 内部独立启用 bare: true 截图）
      opts.verifyStates = true;
    } else if (a === '--qa-out') opts.qaOutDir = argv[++i];
    else if (a === '--export') opts.exportName = argv[++i];
    else if (a === '--product' || a === '-p') opts.product = argv[++i];
    else if (a === '--stack' || a === '-s') opts.stack = argv[++i];
    else if (a.startsWith('--stack=')) opts.stack = a.split('=')[1];
    else if (a === '--port') opts.port = parseInt(argv[++i], 10) || 5178;
    else if (a === '--out' || a === '-o') opts.outDir = argv[++i];
    else if (a === '--json') opts.json = true;
    else if (!a.startsWith('-') && !opts.file) opts.file = a;
  }
  return opts;
}

function resolvePreviewStack(opts) {
  if (opts.stack) {
    return resolveStack(opts.stack);
  }
  const absPageFile = path.resolve(process.cwd(), opts.file);
  const content = fs.existsSync(absPageFile) ? fs.readFileSync(absPageFile, 'utf8') : '';
  return inferStackFromFile(absPageFile, content);
}

function writeNextJsShims(tmpRoot) {
  const linkPath = path.join(tmpRoot, '_next_link.tsx');
  const imagePath = path.join(tmpRoot, '_next_image.tsx');
  const navPath = path.join(tmpRoot, '_next_navigation.ts');

  fs.writeFileSync(
    linkPath,
    `import * as React from "react";
export default function Link({ href = "#", children, ...rest }: any) {
  const url = typeof href === "string" ? href : (href && href.pathname) || "#";
  return <a href={url} {...rest}>{children}</a>;
}
`,
    'utf8'
  );
  fs.writeFileSync(
    imagePath,
    `import * as React from "react";
export default function Image({ src, alt = "", fill, priority, unoptimized, ...rest }: any) {
  const resolvedSrc = typeof src === "string" ? src : (src && src.src) || "";
  return <img src={resolvedSrc} alt={alt} {...rest} />;
}
`,
    'utf8'
  );
  fs.writeFileSync(
    navPath,
    `export function usePathname() {
  return typeof window !== "undefined" ? window.location.pathname : "/";
}
export function useSearchParams() {
  return new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
}
export function useParams() {
  return {};
}
export function useRouter() {
  return {
    push: (_url: string) => {},
    replace: (_url: string) => {},
    back: () => {},
    forward: () => {},
    refresh: () => {},
    prefetch: async () => {},
  };
}
export function redirect(_url: string) {}
export function notFound() {}
`,
    'utf8'
  );
  return {
    'next/link': linkPath,
    'next/image': imagePath,
    'next/navigation': navPath,
  };
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

function buildStaticHtmlPreview(opts) {
  const absPageFile = path.resolve(process.cwd(), opts.file);
  if (!fs.existsSync(absPageFile)) {
    throw new Error(`找不到目标 HTML 文件: ${absPageFile}`);
  }
  const srcDir = path.dirname(absPageFile);
  const outDir = opts.outDir
    ? path.resolve(process.cwd(), opts.outDir)
    : path.join(srcDir, 'preview');
  fs.mkdirSync(outDir, { recursive: true });
  const destIndex = path.join(outDir, 'index.html');
  if (path.resolve(absPageFile) !== path.resolve(destIndex)) {
    fs.copyFileSync(absPageFile, destIndex);
  }

  // 复制同目录下的 CSS/JS 静态资源（排除 preview 自身与同路径自覆盖）
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    if (/\.(css|js|mjs|json|svg|png|jpg|jpeg|webp)$/i.test(entry.name)) {
      const srcAsset = path.join(srcDir, entry.name);
      const destAsset = path.join(outDir, entry.name);
      if (path.resolve(srcAsset) !== path.resolve(destAsset)) {
        fs.copyFileSync(srcAsset, destAsset);
      }
    }
  }

  // 若同目录没有 vanilla-tokens.css，但产品编译目录有，则自动复制一份确保独立预览可用
  const resolvedProductsDir = opts.productsDir || PRODUCTS_DIR;
  const fallbackTokens = path.join(resolvedProductsDir, opts.product, 'generated', 'adapters', 'vanilla-tokens.css');
  const destTokens = path.join(outDir, 'vanilla-tokens.css');
  if (!fs.existsSync(destTokens) && fs.existsSync(fallbackTokens)) {
    fs.copyFileSync(fallbackTokens, destTokens);
  }
  return { outDir, indexHtml: path.join(outDir, 'index.html') };
}

async function startStaticHtmlServer(opts) {
  const absPageFile = path.resolve(process.cwd(), opts.file);
  if (!fs.existsSync(absPageFile)) {
    throw new Error(`找不到目标 HTML 文件: ${absPageFile}`);
  }
  const srcDir = path.dirname(absPageFile);
  const entryName = path.basename(absPageFile);
  const resolvedProductsDir = opts.productsDir || PRODUCTS_DIR;
  const adapterDir = path.join(resolvedProductsDir, opts.product, 'generated', 'adapters');

  const server = http.createServer((req, res) => {
    const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
    const relPath = reqPath === '/' ? entryName : reqPath.replace(/^\/+/, '');
    let candidate = path.resolve(srcDir, relPath);
    if (candidate !== srcDir && !candidate.startsWith(srcDir + path.sep)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    if (!fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) {
      const adapterFallback = path.join(adapterDir, path.basename(relPath));
      if (fs.existsSync(adapterFallback) && fs.statSync(adapterFallback).isFile()) {
        candidate = adapterFallback;
      } else if (reqPath === '/favicon.ico') {
        res.writeHead(204);
        res.end();
        return;
      } else {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
    }
    const ext = path.extname(candidate).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(candidate).pipe(res);
  });

  await new Promise((resolve) => server.listen(opts.port || 0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : opts.port || 5178;
  return {
    url: `http://127.0.0.1:${port}`,
    port,
    close: async () =>
      new Promise((resolve) => {
        server.close(() => resolve());
      }),
  };
}

function toPosix(p) {
  return p.split(path.sep).join('/');
}

async function createPreviewContext(opts) {
  const absPageFile = path.resolve(process.cwd(), opts.file);
  if (!fs.existsSync(absPageFile)) {
    throw new Error(`找不到目标页面文件: ${absPageFile}`);
  }

  const resolvedProductsDir = opts.productsDir || PRODUCTS_DIR;
  const semanticCss = path.join(resolvedProductsDir, opts.product, 'generated', 'semantic.css');
  if (!fs.existsSync(semanticCss)) {
    throw new Error(`找不到产品 "${opts.product}" 的编译样式: ${semanticCss}`);
  }

  const fontsCss = path.join(resolvedProductsDir, opts.product, 'generated', 'fonts.css');
  const hasFontsCss = fs.existsSync(fontsCss);

  // 读取产品档案中的默认主题、语言与字体配置，确保预览首屏与源站保持一致
  const manifestPath = path.join(resolvedProductsDir, opts.product, 'manifest.json');
  const tokensPath = path.join(resolvedProductsDir, opts.product, 'tokens.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
  const tokens = fs.existsSync(tokensPath) ? JSON.parse(fs.readFileSync(tokensPath, 'utf8')) : {};
  const defaultDark = manifest.defaultTheme === 'dark';
  const defaultLocale = manifest.defaultLocale || 'zh-CN';
  const isEnglish = /^en\b/i.test(defaultLocale);

  // 为常见开源 Web 字体自动注入 Google Fonts 链接（确保本机未安装 Geist / Inter 等字体时仍可精准还原）
  const KNOWN_GOOGLE_FONTS = [
    { match: /\bGeist Mono\b/i, query: 'family=Geist+Mono:wght@400;500;600;700' },
    { match: /\bGeist\b/i, query: 'family=Geist:wght@400;500;600;700' },
    { match: /\bInter\b/i, query: 'family=Inter:wght@400;500;600;700' },
    { match: /\bIBM Plex Sans\b/i, query: 'family=IBM+Plex+Sans:wght@400;500;600;700' },
    { match: /\bJetBrains Mono\b/i, query: 'family=JetBrains+Mono:wght@400;500;600' },
    { match: /\bPlus Jakarta Sans\b/i, query: 'family=Plus+Jakarta+Sans:wght@400;500;600;700' },
  ];
  const fontText = Object.values((tokens.required && tokens.required.fonts) || {}).join(' ');
  const fontQueries = KNOWN_GOOGLE_FONTS.filter((f) => f.match.test(fontText)).map((f) => f.query);
  const googleFontsLink =
    fontQueries.length > 0
      ? `\n    <link rel="preconnect" href="https://fonts.googleapis.com" />\n    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />\n    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fontQueries.join('&')}&display=swap" />`
      : '';

  const bareStyleTag = opts.bare
    ? `\n    <style id="mdss-bare-disable-motion">*, *::before, *::after { transition-duration: 0s !important; transition-delay: 0s !important; animation-duration: 0s !important; animation-delay: 0s !important; }</style>`
    : '';

  const baseTailwindCss = path.join(WORKBENCH_DIR, 'src', 'styles', 'base-tailwind.css');
  const tmpRoot = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `mdss-preview-${opts.product}-`)));
  const outDir = opts.outDir
    ? path.resolve(process.cwd(), opts.outDir)
    : path.join(path.dirname(absPageFile), 'preview');

  const pageName = path.basename(absPageFile, path.extname(absPageFile));
  const fontsImportLine = hasFontsCss ? `import "${toPosix(fontsCss)}";\n` : '';
  const requestedExport = opts.exportName ? JSON.stringify(opts.exportName) : 'null';

  fs.writeFileSync(
    path.join(tmpRoot, 'index.html'),
    `<!DOCTYPE html>
<html lang="${defaultLocale}"${defaultDark ? ' class="dark"' : ''}>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="icon" href="data:," />
    <title>${opts.product} · ${pageName} ${isEnglish ? 'Preview' : '预览'}</title>${googleFontsLink}${bareStyleTag}
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/entry.tsx"></script>
  </body>
</html>
`,
    'utf8'
  );

  const toolbarBlock = opts.bare
    ? ''
    : `
      <div className="fixed bottom-3 left-3 z-50 flex items-center gap-1.5 rounded-full border border-border bg-popover/95 px-2.5 py-1 text-caption text-popover-foreground shadow-med backdrop-blur">
        <span className="font-mono text-micro text-muted-foreground">${opts.product}</span>
        <span className="h-3 w-px bg-border" />
        <button
          type="button"
          onClick={() => setDark((d) => !d)}
          className="rounded-chip px-1.5 py-0.5 text-caption font-emphasis text-foreground transition-colors hover:bg-surface-panel"
        >
          {dark ? "${isEnglish ? 'Light' : '切换浅色'}" : "${isEnglish ? 'Dark' : '切换深色'}"}
        </button>
      </div>`;

  fs.writeFileSync(
    path.join(tmpRoot, 'entry.tsx'),
    `import * as React from "react";
import { createRoot } from "react-dom/client";
import "${toPosix(baseTailwindCss)}";
import "${toPosix(semanticCss)}";
${fontsImportLine}import * as PageMod from "${toPosix(absPageFile)}";

const modObj = PageMod as Record<string, unknown>;
const requestedExportName: string | null = ${requestedExport};

function resolveComponent(): React.ComponentType | null {
  if (requestedExportName && modObj[requestedExportName]) {
    const exp = modObj[requestedExportName] as any;
    if (typeof exp === "function") return exp;
    if (exp && typeof exp.render === "function") {
      const StoryComp = () => exp.render(exp.args || {}, {} as any);
      return StoryComp;
    }
  }
  if (typeof modObj.default === "function") return modObj.default as React.ComponentType;
  if (modObj.Default && typeof (modObj.Default as any).render === "function") {
    const StoryComp = () => (modObj.Default as any).render((modObj.Default as any).args || {}, {} as any);
    return StoryComp;
  }
  const firstFn = Object.values(modObj).find((v) => typeof v === "function") as React.ComponentType | undefined;
  return firstFn || null;
}

const ResolvedPage = resolveComponent();

function PreviewHost() {
  const [dark, setDark] = React.useState(${defaultDark});
  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  if (!ResolvedPage) {
    return <div className="p-8 text-body text-destructive">未在目标 TSX 中找到可渲染的 React 页面组件。</div>;
  }

  return (
    <div className="relative min-h-screen w-full">
      <ResolvedPage />${toolbarBlock}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<PreviewHost />);
`,
    'utf8'
  );

  const viteMod = await import(pathToFileURL(path.join(WORKBENCH_DIR, 'node_modules/vite/dist/node/index.js')).href);
  const reactPluginMod = require(path.join(WORKBENCH_DIR, 'node_modules/@vitejs/plugin-react'));
  const reactPlugin = reactPluginMod.default || reactPluginMod;
  const tailwindcss = require(path.join(WORKBENCH_DIR, 'node_modules/tailwindcss'));
  const autoprefixer = require(path.join(WORKBENCH_DIR, 'node_modules/autoprefixer'));

  const twConfigMod = await import(pathToFileURL(path.join(WORKBENCH_DIR, 'tailwind.config.js')).href);
  const twConfig = {
    ...(twConfigMod.default || twConfigMod),
    content: [
      path.join(tmpRoot, '*.{html,tsx}'),
      path.join(WORKBENCH_DIR, 'src/**/*.{ts,tsx}'),
      path.join(REPO_ROOT, 'core', 'components-kit', '**/*.{ts,tsx}'),
      path.join(resolvedProductsDir, opts.product, '**/*.{ts,tsx}'),
      absPageFile,
    ],
  };

  const fsAllowDirs = Array.from(
    new Set([
      REPO_ROOT,
      tmpRoot,
      resolvedProductsDir,
      path.dirname(absPageFile),
      path.resolve(path.dirname(absPageFile), '..'),
    ])
  );

  const stackMeta = resolvePreviewStack(opts);
  const workbenchAliases = {
    '@': path.join(WORKBENCH_DIR, 'src'),
    ...(stackMeta.id === 'nextjs' ? writeNextJsShims(tmpRoot) : {}),
  };
  try {
    const wbPkg = JSON.parse(fs.readFileSync(path.join(WORKBENCH_DIR, 'package.json'), 'utf8'));
    for (const dep of Object.keys((wbPkg && wbPkg.dependencies) || {})) {
      const depPath = path.join(WORKBENCH_DIR, 'node_modules', dep);
      if (fs.existsSync(depPath)) {
        workbenchAliases[dep] = depPath;
      }
    }
  } catch {
    Object.assign(workbenchAliases, {
      react: path.join(WORKBENCH_DIR, 'node_modules/react'),
      'react-dom': path.join(WORKBENCH_DIR, 'node_modules/react-dom'),
      'lucide-react': path.join(WORKBENCH_DIR, 'node_modules/lucide-react'),
      '@radix-ui/react-select': path.join(WORKBENCH_DIR, 'node_modules/@radix-ui/react-select'),
      '@radix-ui/react-dialog': path.join(WORKBENCH_DIR, 'node_modules/@radix-ui/react-dialog'),
      clsx: path.join(WORKBENCH_DIR, 'node_modules/clsx'),
      'tailwind-merge': path.join(WORKBENCH_DIR, 'node_modules/tailwind-merge'),
    });
  }

  const inlineConfig = {
    configFile: false,
    logLevel: opts.silent ? 'error' : 'info',
    root: tmpRoot,
    base: './',
    plugins: [reactPlugin()],
    css: {
      postcss: {
        plugins: [
          tailwindcss(twConfig),
          autoprefixer(),
        ],
      },
    },
    resolve: {
      alias: workbenchAliases,
    },
    server: {
      host: '127.0.0.1',
      port: opts.port || 0,
      strictPort: false,
      fs: { allow: fsAllowDirs },
    },
    build: {
      outDir,
      emptyOutDir: true,
    },
  };

  return { viteMod, inlineConfig, tmpRoot, outDir };
}

async function startBarePreviewServer(opts) {
  const stackMeta = resolvePreviewStack(opts);
  if (stackMeta.id === 'html') {
    return startStaticHtmlServer({ ...opts, port: opts.port || 0 });
  }
  const { viteMod, inlineConfig, tmpRoot } = await createPreviewContext({
    ...opts,
    bare: true,
    silent: true,
    port: opts.port || 0,
  });
  const server = await viteMod.createServer(inlineConfig);
  await server.listen();
  const addr = server.httpServer.address();
  const port = typeof addr === 'object' && addr ? addr.port : opts.port || 5178;
  return {
    url: `http://127.0.0.1:${port}`,
    port,
    close: async () => {
      await server.close().catch(() => {});
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    },
  };
}

/**
 * 一键单页多态自检（--verify-states）：
 * 复用 1 次 Bare Vite + 1 次 Playwright Chromium，自动完成：
 *   1. 零 console.error / pageerror 检查；
 *   2. 桌面端 (1440×900) 与移动端 (390×844) 全页截图 (desktop.png / mobile.png) 与水平防溢出检查；
 *   3. 常见交互控件（Tab / 按钮 / 搜索框）无报错探活；
 *   4. 输出结构化 qa-report.json。
 */
async function verifyPageStates(opts) {
  const { loadPlaywrightCore, findChromeExecutable } = require('./browser-probe');
  const pw = loadPlaywrightCore();
  const executablePath = findChromeExecutable();
  if (!pw || !executablePath) {
    throw new Error('未检测到 playwright-core 或本机 Chrome，无法执行 --verify-states 自检');
  }

  const absPageFile = path.resolve(process.cwd(), opts.file);
  const qaOutDir = opts.qaOutDir
    ? path.resolve(process.cwd(), opts.qaOutDir)
    : path.dirname(absPageFile);
  fs.mkdirSync(qaOutDir, { recursive: true });

  const startMs = Date.now();
  const server = await startBarePreviewServer({
    ...opts,
    bare: true,
    silent: true,
    port: 0,
  });

  const consoleErrors = [];
  const pageErrors = [];
  let browser = null;

  try {
    browser = await pw.chromium.launch({
      headless: true,
      executablePath,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    });

    // 1. 桌面端 (1440×900) 渲染、防溢出与全页截图
    const desktopCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
      colorScheme: 'light',
    });
    const desktopPage = await desktopCtx.newPage();
    desktopPage.setDefaultTimeout(15000);
    desktopPage.on('dialog', (dialog) => {
      dialog.dismiss().catch(() => {});
    });
    desktopPage.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push({ viewport: 'desktop', text: msg.text() });
    });
    desktopPage.on('pageerror', (err) => {
      pageErrors.push({ viewport: 'desktop', message: err && err.message ? err.message : String(err) });
    });

    await desktopPage.goto(server.url, { waitUntil: 'networkidle' });
    await desktopPage.evaluate(() => (document.fonts ? document.fonts.ready : Promise.resolve())).catch(() => {});
    await desktopPage.waitForTimeout(200);

    const desktopMetrics = await desktopPage.evaluate(() => {
      const visibleNativeSelects = Array.from(document.querySelectorAll('select')).filter((el) => {
        if (el.getAttribute('aria-hidden') === 'true') return false;
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity || '1') === 0) return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
      return {
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
        overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
        nativeSelectCount: visibleNativeSelects.length,
      };
    });
    const desktopPngPath = path.join(qaOutDir, 'desktop.png');
    await desktopPage.screenshot({ path: desktopPngPath, fullPage: true });

    // 2. 常见交互控件无报错探活（Tab / 按钮 / 搜索框）
    const errorsBeforeProbe = consoleErrors.length + pageErrors.length;
    const interactionProbe = {
      tabsClicked: 0,
      buttonsClicked: 0,
      inputsTyped: 0,
      samples: [],
    };

    const tabLocators = desktopPage.locator('[role="tab"]:visible');
    const tabCount = Math.min(await tabLocators.count().catch(() => 0), 3);
    for (let i = 0; i < tabCount; i++) {
      try {
        const label = ((await tabLocators.nth(i).textContent({ timeout: 2500 })) || '').replace(/\s+/g, ' ').trim().slice(0, 40);
        await tabLocators.nth(i).click({ timeout: 2500 });
        await desktopPage.waitForTimeout(80);
        interactionProbe.tabsClicked += 1;
        interactionProbe.samples.push({ kind: 'tab', label: label || `tab-${i + 1}`, ok: true });
      } catch (e) {
        interactionProbe.samples.push({ kind: 'tab', label: `tab-${i + 1}`, ok: false, error: e.message });
      }
    }

    let inputLocators = desktopPage.locator(
      'main input[type="search"]:visible, main input[type="text"]:visible, main input:not([type]):visible, input[type="search"]:visible'
    );
    if ((await inputLocators.count().catch(() => 0)) === 0) {
      inputLocators = desktopPage.locator('input[type="text"]:visible, input:not([type]):visible');
    }
    const inputCount = Math.min(await inputLocators.count().catch(() => 0), 1);
    for (let i = 0; i < inputCount; i++) {
      try {
        const el = inputLocators.nth(i);
        await el.fill('probe', { timeout: 2500 });
        await desktopPage.waitForTimeout(80);
        await el.fill('', { timeout: 2500 });
        interactionProbe.inputsTyped += 1;
        interactionProbe.samples.push({ kind: 'input', label: `input-${i + 1}`, ok: true });
      } catch (e) {
        interactionProbe.samples.push({ kind: 'input', label: `input-${i + 1}`, ok: false, error: e.message });
      }
    }

    let btnLocators = desktopPage.locator('main button:visible:not([disabled]):not([role="tab"])');
    if ((await btnLocators.count().catch(() => 0)) === 0) {
      btnLocators = desktopPage.locator('button:visible:not([disabled]):not([role="tab"])');
    }
    const btnCount = Math.min(await btnLocators.count().catch(() => 0), 3);
    for (let i = 0; i < btnCount; i++) {
      try {
        const el = btnLocators.nth(i);
        const label = ((await el.textContent({ timeout: 2500 })) || '').replace(/\s+/g, ' ').trim().slice(0, 40);
        await el.click({ timeout: 2500 });
        await desktopPage.waitForTimeout(80);
        // 若点击弹出模态框/抽屉，按 Escape 复位，避免遮挡后续按钮探活导致 2.5s 超时
        await desktopPage.keyboard.press('Escape').catch(() => {});
        await desktopPage.waitForTimeout(40);
        interactionProbe.buttonsClicked += 1;
        interactionProbe.samples.push({ kind: 'button', label: label || `button-${i + 1}`, ok: true });
      } catch (e) {
        interactionProbe.samples.push({ kind: 'button', label: `button-${i + 1}`, ok: false, error: e.message });
      }
    }
    const probeTriggeredErrors = consoleErrors.length + pageErrors.length - errorsBeforeProbe;
    await desktopCtx.close();

    // 3. 移动端 (390×844) 干净态渲染、防溢出与全页截图
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      colorScheme: 'light',
    });
    const mobilePage = await mobileCtx.newPage();
    mobilePage.setDefaultTimeout(15000);
    mobilePage.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push({ viewport: 'mobile', text: msg.text() });
    });
    mobilePage.on('pageerror', (err) => {
      pageErrors.push({ viewport: 'mobile', message: err && err.message ? err.message : String(err) });
    });

    await mobilePage.goto(server.url, { waitUntil: 'networkidle' });
    await mobilePage.evaluate(() => (document.fonts ? document.fonts.ready : Promise.resolve())).catch(() => {});
    await mobilePage.waitForTimeout(200);

    const mobileMetrics = await mobilePage.evaluate(() => ({
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    }));
    const mobilePngPath = path.join(qaOutDir, 'mobile.png');
    await mobilePage.screenshot({ path: mobilePngPath, fullPage: true });
    await mobileCtx.close();

    const stackMeta = resolvePreviewStack(opts);
    const zeroErrorsPassed = consoleErrors.length === 0 && pageErrors.length === 0;
    const desktopNoOverflow = desktopMetrics.scrollWidth <= desktopMetrics.innerWidth + 2;
    const mobileNoOverflow = mobileMetrics.scrollWidth <= mobileMetrics.innerWidth + 2;
    const interactionPassed = probeTriggeredErrors === 0;
    const nativeSelectCount = desktopMetrics.nativeSelectCount || 0;
    const noNativeSelectPassed = stackMeta.id === 'html' ? true : nativeSelectCount === 0;
    const passed = zeroErrorsPassed && desktopNoOverflow && mobileNoOverflow && interactionPassed && noNativeSelectPassed;

    const report = {
      product: opts.product,
      stack: stackMeta.id,
      file: path.relative(process.cwd(), absPageFile),
      bare: true,
      verdict: passed ? 'PASS' : 'FAIL',
      passed,
      elapsedMs: Date.now() - startMs,
      checks: {
        zeroErrors: {
          passed: zeroErrorsPassed,
          consoleErrorCount: consoleErrors.length,
          pageErrorCount: pageErrors.length,
          consoleErrors,
          pageErrors,
        },
        desktopViewport: {
          passed: desktopNoOverflow,
          ...desktopMetrics,
        },
        mobileViewport: {
          passed: mobileNoOverflow,
          ...mobileMetrics,
        },
        nativeSelect: {
          passed: noNativeSelectPassed,
          nativeSelectCount,
        },
        interactionProbe: {
          passed: interactionPassed,
          triggeredErrors: probeTriggeredErrors,
          ...interactionProbe,
        },
      },
      artifacts: {
        qaOutDir,
        qaReportJson: path.join(qaOutDir, 'qa-report.json'),
        desktopPng: desktopPngPath,
        mobilePng: mobilePngPath,
      },
    };

    fs.writeFileSync(report.artifacts.qaReportJson, JSON.stringify(report, null, 2) + '\n', 'utf8');
    return report;
  } finally {
    if (browser) await browser.close().catch(() => {});
    await server.close().catch(() => {});
  }
}

async function main() {
  const opts = parseArgs(process.argv);
  if (!opts.file || !opts.product) {
    console.error(
      '用法: node MDSS/scripts/preview-page.js <页面文件路径> --product <产品ID> [--stack <栈ID>] [--build] [--bare] [--verify-states] [--qa-out <目录>] [--export <名称>] [--port 5178] [--out <输出目录>] [--json]'
    );
    process.exit(1);
  }

  const stackMeta = resolvePreviewStack(opts);

  // Vue / Ant Design 栈走轻量源码交付 + 静态质检策略（保持 workbench 零重型依赖膨胀）
  if (stackMeta.previewSupport === 'source-only') {
    const bridgeHint = (stackMeta.bridgeFiles || [])
      .filter((f) => f !== 'shell-config.json')
      .map((f) => `products/${opts.product}/generated/adapters/${f}`)
      .join(', ');
    const payload = {
      supported: false,
      stack: stackMeta.id,
      displayName: stackMeta.displayName,
      product: opts.product,
      file: opts.file,
      reason: `${stackMeta.displayName} 采用轻量源码交付模式（workbench 不安装重型 Vue/AntD 依赖），请直接拷贝源码与主题桥接文件至宿主工程。`,
      nextSteps: [
        `执行静态质检: node scripts/verify-page.js ${opts.file} --product ${opts.product} --stack ${stackMeta.id} --strict`,
        bridgeHint ? `配套主题桥接: ${bridgeHint}` : `配套壳层配置: products/${opts.product}/generated/adapters/shell-config.json`,
        '如需先在浏览器中点击验收效果，可先生成 react-tailwind 参考栈预览版验收后再一键转译。',
      ],
    };
    if (opts.json) {
      console.log(JSON.stringify(payload, null, 2));
    } else {
      console.log(`\nℹ️  [${stackMeta.id}] ${payload.reason}`);
      console.log('   建议后续操作:');
      payload.nextSteps.forEach((step, idx) => console.log(`   ${idx + 1}. ${step}`));
      console.log('');
    }
    process.exit(0);
  }

  if (opts.build) {
    if (stackMeta.id === 'html') {
      const { indexHtml } = buildStaticHtmlPreview(opts);
      if (!opts.json) {
        console.log(`\n✅ [html] 原生静态预览已就绪: ${path.relative(process.cwd(), indexHtml)}\n`);
      }
    } else {
      const { viteMod, inlineConfig, tmpRoot, outDir } = await createPreviewContext(opts);
      if (!opts.json) {
        console.log(`\n🚀 [${opts.product} · ${stackMeta.id}] 正在编译独立静态预览网页...\n`);
      }
      try {
        await viteMod.build(inlineConfig);
        if (!opts.json) {
          console.log(`\n✅ 独立静态预览网页已生成: ${path.relative(process.cwd(), path.join(outDir, 'index.html'))}`);
          console.log(`💡 非程序员可直接用浏览器打开该文件或运行静态服务查看完整交互效果。\n`);
        }
      } finally {
        fs.rmSync(tmpRoot, { recursive: true, force: true });
      }
    }
  }

  if (opts.verifyStates) {
    const report = await verifyPageStates(opts);
    if (opts.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      const icon = report.passed ? '✅' : '❌';
      console.log(`\n🧪 MDSS 单页多态自检 | 产品: ${report.product} | 耗时: ${(report.elapsedMs / 1000).toFixed(2)}s`);
      console.log('====================================================');
      console.log(
        `  ${report.checks.zeroErrors.passed ? '✅' : '❌'} 零运行报错: console.error=${report.checks.zeroErrors.consoleErrorCount}, pageerror=${report.checks.zeroErrors.pageErrorCount}`
      );
      console.log(
        `  ${report.checks.desktopViewport.passed ? '✅' : '❌'} 桌面端 (1440×900): scrollWidth=${report.checks.desktopViewport.scrollWidth}px (overflow=${report.checks.desktopViewport.overflowPx}px)`
      );
      console.log(
        `  ${report.checks.mobileViewport.passed ? '✅' : '❌'} 移动端 (390×844): scrollWidth=${report.checks.mobileViewport.scrollWidth}px (overflow=${report.checks.mobileViewport.overflowPx}px)`
      );
      console.log(
        `  ${report.checks.nativeSelect.passed ? '✅' : '❌'} 自绘选择器巡检: nativeSelectCount=${report.checks.nativeSelect.nativeSelectCount}`
      );
      console.log(
        `  ${report.checks.interactionProbe.passed ? '✅' : '❌'} 交互探活: tabs=${report.checks.interactionProbe.tabsClicked}, buttons=${report.checks.interactionProbe.buttonsClicked}, inputs=${report.checks.interactionProbe.inputsTyped}, errors=${report.checks.interactionProbe.triggeredErrors}`
      );
      console.log(`  🖼️ 桌面截图: ${report.artifacts.desktopPng}`);
      console.log(`  📱 移动截图: ${report.artifacts.mobilePng}`);
      console.log(`  📄 自检报告: ${report.artifacts.qaReportJson}`);
      console.log('====================================================');
      console.log(`${icon} 总评: ${report.verdict}\n`);
    }
    process.exit(report.passed ? 0 : 1);
  }

  if (!opts.build) {
    if (stackMeta.id === 'html') {
      const server = await startStaticHtmlServer(opts);
      console.log(`\n🚀 [${opts.product} · html] 正在启动原生静态预览 (${server.url})...\n`);
      process.on('SIGINT', async () => {
        await server.close();
        process.exit(0);
      });
      return;
    }
    const { viteMod, inlineConfig, tmpRoot } = await createPreviewContext(opts);
    console.log(`\n🚀 [${opts.product} · ${stackMeta.id}] 正在启动单页预览 (http://localhost:${opts.port})...\n`);
    const server = await viteMod.createServer(inlineConfig);
    await server.listen();
    server.printUrls();
    process.on('SIGINT', () => {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
      process.exit(0);
    });
  }
}

module.exports = {
  parseArgs,
  createPreviewContext,
  startBarePreviewServer,
  verifyPageStates,
};

if (require.main === module) {
  main().catch((err) => {
    console.error(`❌ 预览构建失败: ${err.message}`);
    process.exit(1);
  });
}
