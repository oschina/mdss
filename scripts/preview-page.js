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
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { pathToFileURL } = require('url');
const { resolveStack, inferStackFromFile, getPreviewDriver, getPreviewRuntime } = require('./lib/adapters');
const { compileProductPack, isGoogleFontFamily, normalizeNextFontFamily } = require('./compile-pack');
const { checkShellSnapshotGate } = require('./lib/verify-receipts');

const REPO_ROOT = path.resolve(__dirname, '..');
const WORKBENCH_DIR = path.join(REPO_ROOT, 'workbench');
const LOCAL_ECHARTS_MIN_JS = path.join(WORKBENCH_DIR, 'node_modules', 'echarts', 'dist', 'echarts.min.js');
const PRODUCTS_DIR = process.env.MDSS_PRODUCTS_DIR
  ? path.resolve(process.env.MDSS_PRODUCTS_DIR)
  : path.join(REPO_ROOT, 'products');

function resolveHostRepoNodeModules(repoDir) {
  if (!repoDir || typeof repoDir !== 'string' || !repoDir.trim()) return null;
  const absRepo = path.resolve(process.cwd(), repoDir.trim());
  if (!fs.existsSync(absRepo) || !fs.statSync(absRepo).isDirectory()) return null;

  // 支持普通仓库以及 monorepo 子包（向上查找最近的 node_modules，最多向上 5 层）
  let cursor = absRepo;
  for (let depth = 0; depth < 6; depth += 1) {
    const nmDir = path.join(cursor, 'node_modules');
    if (fs.existsSync(nmDir) && fs.statSync(nmDir).isDirectory()) {
      return { absRepo, nmDir, nmRootDir: cursor };
    }
    const parent = path.dirname(cursor);
    if (parent === cursor) break;
    cursor = parent;
  }
  return null;
}

/**
 * Vite 插件：为 react-tailwind / nextjs 栈挂载 --repo 宿主仓库的 node_modules。
 * 通过 this.resolve(..., hostAnchor) 走 Vite 原生模块解析，完整支持 package.json exports 子路径
 * （如 chart.js/auto、echarts/core）与传递依赖，同时排除 workbench 核心包确保 React 单例。
 */
function createHostRepoResolvePlugin(hostRepoInfo, excludedPkgs) {
  const hostAnchor = path.join(hostRepoInfo.nmRootDir, 'package.json');
  return {
    name: 'mdss-host-repo-resolve',
    enforce: 'pre',
    resolveId(source, importer, options) {
      if (!source || !importer) return null;
      if (
        source.startsWith('.') ||
        source.startsWith('/') ||
        source.startsWith('\0') ||
        source.startsWith('@/') ||
        source.startsWith('http://') ||
        source.startsWith('https://') ||
        source.startsWith('virtual:')
      ) {
        return null;
      }
      const cleanSource = source.split('?')[0];
      const parts = cleanSource.split('/');
      const pkgName = cleanSource.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
      if (!pkgName || excludedPkgs.has(pkgName)) return null;

      const hostPkgRoot = path.join(hostRepoInfo.nmDir, ...pkgName.split('/'));
      if (!fs.existsSync(hostPkgRoot)) return null;

      return this.resolve(source, hostAnchor, { ...options, skipSelf: true });
    },
  };
}

function parseArgs(argv) {
  const opts = {
    file: null,
    product: null,
    stack: null,
    repo: null,
    build: false,
    bare: false,
    verifyStates: false,
    allowUnverifiedShell: false,
    noInstall: false,
    qaOutDir: null,
    exportName: null,
    props: null,
    port: 5178,
    outDir: null,
    json: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--build') opts.build = true;
    else if (a === '--bare') opts.bare = true;
    else if (a === '--no-install') opts.noInstall = true;
    else if (a === '--verify-states') {
      // 仅开启多态自检，不污染 --build 交付物的 opts.bare（verifyPageStates 内部独立启用 bare: true 截图）
      opts.verifyStates = true;
    } else if (a === '--allow-unverified-shell') {
      opts.allowUnverifiedShell = true;
    } else if (a === '--qa-out') opts.qaOutDir = argv[++i];
    else if (a === '--export') opts.exportName = argv[++i];
    else if (a === '--props') opts.props = argv[++i];
    else if (a.startsWith('--props=')) opts.props = a.slice('--props='.length);
    else if (a === '--product' || a === '-p') opts.product = argv[++i];
    else if (a === '--stack' || a === '-s') opts.stack = argv[++i];
    else if (a.startsWith('--stack=')) opts.stack = a.split('=')[1];
    else if (a === '--repo' || a === '-r') opts.repo = argv[++i];
    else if (a.startsWith('--repo=')) opts.repo = a.split('=')[1];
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
  const inferred = inferStackFromFile(absPageFile, content);

  // 官方产品档案库（products/<id>/blocks|components|templates|stories）始终以 react-tailwind 为单一参考栈真源
  const resolvedProductsDir = opts.productsDir || PRODUCTS_DIR;
  if (opts.product && /\.(?:tsx|jsx)$/i.test(absPageFile)) {
    const packDirAbs = path.resolve(resolvedProductsDir, opts.product);
    const inPackRefSource =
      absPageFile === packDirAbs || absPageFile.startsWith(packDirAbs + path.sep);
    if (inPackRefSource) {
      return resolveStack('react-tailwind');
    }
  }

  // 未显式传 --stack 时，自动读取产品 manifest.defaultStack（并尊重实际文件扩展名框架）
  if (opts.product) {
    const manifestPath = path.join(resolvedProductsDir, opts.product, 'manifest.json');
    if (fs.existsSync(manifestPath)) {
      try {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        if (manifest && typeof manifest.defaultStack === 'string' && manifest.defaultStack.trim()) {
          const manifestStack = resolveStack(manifest.defaultStack.trim());
          if (
            manifestStack.framework === inferred.framework &&
            (inferred.id === 'react-tailwind' || inferred.id === 'vue-tailwind' || inferred.id === manifestStack.id)
          ) {
            return manifestStack;
          }
        }
      } catch {
        // 忽略损坏的 manifest，回退文件推断
      }
    }
  }
  return inferred;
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
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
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
  const productDir = path.join(resolvedProductsDir, opts.product);
  const fallbackTokens = path.join(productDir, 'generated', 'adapters', 'vanilla-tokens.css');
  const destTokens = path.join(outDir, 'vanilla-tokens.css');
  if (!fs.existsSync(destTokens) && fs.existsSync(fallbackTokens)) {
    fs.copyFileSync(fallbackTokens, destTokens);
  }

  // 补齐 html 栈字体闭环：若产品存在 generated/fonts.css 且输出目录缺失，自动拷贝（并自包含本地字体文件）
  const fallbackFontsCss = path.join(productDir, 'generated', 'fonts.css');
  const destFontsCss = path.join(outDir, 'fonts.css');
  if (!fs.existsSync(destFontsCss) && fs.existsSync(fallbackFontsCss)) {
    let fontsCssText = fs.readFileSync(fallbackFontsCss, 'utf8');
    const sourceFontsDir = path.join(productDir, 'source', 'fonts');
    if (fontsCssText.includes('../source/fonts/') && fs.existsSync(sourceFontsDir)) {
      const outFontsDir = path.join(outDir, 'fonts');
      fs.mkdirSync(outFontsDir, { recursive: true });
      for (const f of fs.readdirSync(sourceFontsDir)) {
        if (/\.(woff2|woff|ttf|otf)$/i.test(f)) {
          fs.copyFileSync(path.join(sourceFontsDir, f), path.join(outFontsDir, f));
        }
      }
      fontsCssText = fontsCssText.replace(/\.\.\/source\/fonts\//g, './fonts/');
    }
    fs.writeFileSync(destFontsCss, fontsCssText, 'utf8');
  }

  // 若 HTML 引用了本地离线兜底的 ./echarts.min.js（排除纯远程 http(s):// CDN 地址）且目标目录缺失，自动从 workbench 预置副本复制
  try {
    const htmlContent = fs.readFileSync(destIndex, 'utf8');
    const destEcharts = path.join(outDir, 'echarts.min.js');
    const refsLocalEcharts = /(?:^|['"`(,\s])(?:\.\/)?echarts\.min\.js(?:['"`)\s?#]|$)/i.test(htmlContent);
    if (refsLocalEcharts && !fs.existsSync(destEcharts) && fs.existsSync(LOCAL_ECHARTS_MIN_JS)) {
      fs.copyFileSync(LOCAL_ECHARTS_MIN_JS, destEcharts);
    }
  } catch {
    // ignore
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
  const productDir = path.join(resolvedProductsDir, opts.product);
  const generatedDir = path.join(productDir, 'generated');
  const adapterDir = path.join(generatedDir, 'adapters');
  const sourceFontsDir = path.join(productDir, 'source', 'fonts');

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
      const baseReqName = path.basename(relPath);
      const adapterFallback = path.join(adapterDir, baseReqName);
      const generatedFontsFallback = path.join(generatedDir, 'fonts.css');
      const localFontFallback = path.join(sourceFontsDir, baseReqName);
      if (fs.existsSync(adapterFallback) && fs.statSync(adapterFallback).isFile()) {
        candidate = adapterFallback;
      } else if (baseReqName === 'fonts.css' && fs.existsSync(generatedFontsFallback)) {
        candidate = generatedFontsFallback;
      } else if (
        /(?:^|\/)(?:source\/)?fonts\//.test(relPath) &&
        /\.(woff2|woff|ttf|otf)$/i.test(baseReqName) &&
        fs.existsSync(localFontFallback)
      ) {
        candidate = localFontFallback;
      } else if (baseReqName === 'echarts.min.js' && fs.existsSync(LOCAL_ECHARTS_MIN_JS)) {
        candidate = LOCAL_ECHARTS_MIN_JS;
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

  const productDir = path.join(resolvedProductsDir, opts.product);
  const remoteAssetsHead = buildRemoteAssetHeadTags(productDir, manifest, tokens);
  const faviconHref = resolveFaviconHref(manifest);

  const bareStyleTag = opts.bare
    ? `\n    <style id="mdss-bare-disable-motion">*, *::before, *::after { transition-duration: 0s !important; transition-delay: 0s !important; animation-duration: 0s !important; animation-delay: 0s !important; }</style>\n    <script>window.__MDSS_DISABLE_CHART_ANIMATION__ = true;</script>`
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
    <link rel="icon" href="${faviconHref}" />
    <title>${opts.product} · ${pageName} ${isEnglish ? 'Preview' : '预览'}</title>${remoteAssetsHead}${bareStyleTag}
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

  let parsedInjectedProps = {};
  if (opts.props) {
    if (typeof opts.props === 'string') {
      let parsed;
      try {
        parsed = JSON.parse(opts.props);
      } catch (err) {
        throw new Error(`--props 不是合法的 JSON 对象: ${err.message}`);
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('--props 必须是 JSON 对象（例如 \'{"title":"Demo"}\'）');
      }
      parsedInjectedProps = parsed;
    } else if (typeof opts.props === 'object' && !Array.isArray(opts.props)) {
      parsedInjectedProps = opts.props;
    } else {
      throw new Error('--props 必须是 JSON 对象');
    }
  }
  const injectedPropsJson = JSON.stringify(parsedInjectedProps);

  fs.writeFileSync(
    path.join(tmpRoot, 'entry.tsx'),
    `import * as React from "react";
import { createRoot } from "react-dom/client";
import "${toPosix(baseTailwindCss)}";
import "${toPosix(semanticCss)}";
${fontsImportLine}import * as PageMod from "${toPosix(absPageFile)}";

const modObj = PageMod as Record<string, unknown>;
const requestedExportName: string | null = ${requestedExport};
const injectedProps: Record<string, any> = ${injectedPropsJson};

function isReactComponentType(val: unknown): val is React.ComponentType<any> {
  return typeof val === "function" || (typeof val === "object" && val !== null && "$$typeof" in (val as Record<string, unknown>));
}

function wrapWithProps(Comp: React.ComponentType<any>, baseProps: Record<string, any> = {}): React.ComponentType {
  const merged = { ...baseProps, ...injectedProps };
  if (Object.keys(merged).length === 0) return Comp;
  return function WrappedPreviewComponent() {
    return React.createElement(Comp, merged);
  };
}

function resolveStoryExport(exp: any, defaultMeta: any): React.ComponentType | null {
  if (!exp) return null;
  if (isReactComponentType(exp)) return wrapWithProps(exp);
  if (typeof exp === "object") {
    const mergedArgs = {
      ...(defaultMeta && typeof defaultMeta.args === "object" ? defaultMeta.args : {}),
      ...(typeof exp.args === "object" ? exp.args : {}),
      ...injectedProps,
    };
    if (typeof exp.render === "function") {
      return () => exp.render(mergedArgs, {} as any);
    }
    if (defaultMeta && isReactComponentType(defaultMeta.component)) {
      return wrapWithProps(defaultMeta.component, mergedArgs);
    }
  }
  return null;
}

function resolveComponent(): React.ComponentType | null {
  const defaultMeta =
    modObj.default && typeof modObj.default === "object" && !isReactComponentType(modObj.default)
      ? (modObj.default as any)
      : null;

  if (requestedExportName && modObj[requestedExportName]) {
    const resolved = resolveStoryExport(modObj[requestedExportName], defaultMeta);
    if (resolved) return resolved;
  }
  if (isReactComponentType(modObj.default)) {
    return wrapWithProps(modObj.default);
  }
  if (modObj.Default) {
    const resolved = resolveStoryExport(modObj.Default, defaultMeta);
    if (resolved) return resolved;
  }
  if (defaultMeta && isReactComponentType(defaultMeta.component)) {
    const firstStory = Object.entries(modObj).find(
      ([k, v]) =>
        k !== "default" &&
        v &&
        typeof v === "object" &&
        !isReactComponentType(v) &&
        (typeof (v as any).render === "function" || typeof (v as any).args === "object")
    );
    if (firstStory) {
      const resolved = resolveStoryExport(firstStory[1], defaultMeta);
      if (resolved) return resolved;
    }
    return wrapWithProps(
      defaultMeta.component,
      defaultMeta.args && typeof defaultMeta.args === "object" ? defaultMeta.args : {}
    );
  }
  const firstComp = Object.values(modObj).find((v) => isReactComponentType(v)) as React.ComponentType<any> | undefined;
  return firstComp ? wrapWithProps(firstComp) : null;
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

  const hostRepoInfo = resolveHostRepoNodeModules(opts.repo);
  const fsAllowDirs = Array.from(
    new Set([
      REPO_ROOT,
      tmpRoot,
      resolvedProductsDir,
      path.dirname(absPageFile),
      path.resolve(path.dirname(absPageFile), '..'),
      ...(hostRepoInfo ? [hostRepoInfo.absRepo, hostRepoInfo.nmRootDir] : []),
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

  const workbenchProvidedPkgs = new Set(Object.keys(workbenchAliases).filter((k) => k !== '@'));
  const plugins = [
    ...(hostRepoInfo ? [createHostRepoResolvePlugin(hostRepoInfo, workbenchProvidedPkgs)] : []),
    reactPlugin(),
  ];

  const inlineConfig = {
    configFile: false,
    logLevel: opts.silent ? 'error' : 'info',
    root: tmpRoot,
    base: './',
    plugins,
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

function getPreviewCacheRoot() {
  if (process.env.MDSS_PREVIEW_CACHE_DIR && process.env.MDSS_PREVIEW_CACHE_DIR.trim()) {
    return path.resolve(process.env.MDSS_PREVIEW_CACHE_DIR.trim());
  }
  return path.join(os.homedir(), '.cache', 'mdss', 'preview-runtimes');
}

function computeRuntimeHash(runtime) {
  const canonical = JSON.stringify({
    runtimeKey: runtime.runtimeKey,
    packages: runtime.packages || {},
  });
  return crypto.createHash('sha256').update(canonical).digest('hex').slice(0, 16);
}

function isRuntimeCacheValid(runtimeDir, runtime, expectedHash) {
  const hashFile = path.join(runtimeDir, '.runtime-hash');
  const nmDir = path.join(runtimeDir, 'node_modules');
  if (!fs.existsSync(hashFile) || !fs.existsSync(nmDir)) return false;
  try {
    if (fs.readFileSync(hashFile, 'utf8').trim() !== expectedHash) return false;
  } catch {
    return false;
  }
  for (const pkg of Object.keys(runtime.packages || {})) {
    const pkgJson = path.join(nmDir, ...pkg.split('/'), 'package.json');
    if (!fs.existsSync(pkgJson)) return false;
  }
  return true;
}

/**
 * 确保外部框架栈的隔离缓存运行时已就绪：
 * - 命中 ~/.cache/mdss/preview-runtimes/<runtimeKey>/（支持 MDSS_PREVIEW_CACHE_DIR 覆盖）时秒级复用；
 * - 未命中且未传 --no-install 时自动执行一次 npm install 并写入 .runtime-hash；
 * - 传入 --no-install 或离线安装失败时返回 { ready: false, degraded: true, reason } 供优雅降级。
 */
function ensureCachedRuntime(stackMeta, opts = {}) {
  const runtime = getPreviewRuntime(stackMeta);
  if (!runtime || !runtime.runtimeKey) {
    return {
      ready: false,
      degraded: true,
      runtimeDir: null,
      reason: `技术栈 ${stackMeta.id} 未配置 previewRuntime 元数据。`,
    };
  }

  const cacheRoot = getPreviewCacheRoot();
  const runtimeDir = path.join(cacheRoot, runtime.runtimeKey);
  const expectedHash = computeRuntimeHash(runtime);

  if (isRuntimeCacheValid(runtimeDir, runtime, expectedHash)) {
    return { ready: true, degraded: false, cached: true, runtimeDir, runtime };
  }

  if (opts.noInstall) {
    return {
      ready: false,
      degraded: true,
      cached: false,
      runtimeDir,
      runtime,
      reason: `已启用 --no-install 且本机尚未缓存 ${stackMeta.id} 预览运行时 (${runtimeDir})，已平滑降级为源码接入提示。`,
    };
  }

  fs.mkdirSync(runtimeDir, { recursive: true });
  const pkgPayload = {
    name: `mdss-preview-runtime-${runtime.runtimeKey}`,
    private: true,
    version: '1.0.0',
    dependencies: runtime.packages || {},
  };
  fs.writeFileSync(path.join(runtimeDir, 'package.json'), JSON.stringify(pkgPayload, null, 2) + '\n', 'utf8');

  if (!opts.silent && !opts.json) {
    console.log(`\n📦 [${stackMeta.id}] 首次预览正在初始化隔离缓存运行时: ${runtimeDir}`);
    console.log('   （仅首次安装约 15~30s，后续同栈页面永久秒级复用；离线可加 --no-install 降级）\n');
  }

  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const installRes = spawnSync(
    npmCmd,
    ['install', '--no-audit', '--no-fund', '--prefer-offline'],
    {
      cwd: runtimeDir,
      encoding: 'utf8',
      stdio: opts.silent || opts.json ? 'pipe' : 'inherit',
      env: { ...process.env, NODE_ENV: 'development' },
    }
  );

  if (installRes.status !== 0) {
    const rawErr = (installRes.stderr || installRes.stdout || (installRes.error && installRes.error.message) || '').trim();
    const errText = rawErr.split('\n').slice(-5).join(' | ');
    return {
      ready: false,
      degraded: true,
      cached: false,
      runtimeDir,
      runtime,
      reason: `缓存运行时安装失败（可能处于离线环境）: ${errText || `exit ${installRes.status}`}`,
    };
  }

  fs.writeFileSync(path.join(runtimeDir, '.runtime-hash'), expectedHash + '\n', 'utf8');
  return { ready: true, degraded: false, cached: false, runtimeDir, runtime };
}

function buildDegradedPreviewPayload(stackMeta, opts, runtimeCheck) {
  const bridgeHint = (stackMeta.bridgeFiles || [])
    .filter((f) => f !== 'shell-config.json')
    .map((f) => `products/${opts.product}/generated/adapters/${f}`)
    .join(', ');
  return {
    supported: false,
    degraded: true,
    driver: getPreviewDriver(stackMeta),
    stack: stackMeta.id,
    displayName: stackMeta.displayName,
    product: opts.product,
    file: opts.file,
    cacheDir: runtimeCheck.runtimeDir || null,
    reason: runtimeCheck.reason,
    nextSteps: [
      `执行静态质检: node scripts/verify-page.js ${opts.file} --product ${opts.product} --stack ${stackMeta.id} --strict`,
      bridgeHint ? `配套主题桥接: ${bridgeHint}` : `配套壳层配置: products/${opts.product}/generated/adapters/shell-config.json`,
      `联网后去掉 --no-install 重跑本命令即可自动缓存运行时并生成独立 preview/index.html 与双视口自检。`,
    ],
  };
}

function resolveFaviconHref(manifest = {}) {
  const candidate =
    (manifest && manifest.faviconUrl) ||
    (manifest && manifest.remoteAssets && manifest.remoteAssets.faviconUrl) ||
    '';
  const clean = String(candidate || '').trim();
  if (/^(?:https?:\/\/|data:)/i.test(clean)) {
    return clean.replace(/"/g, '&quot;');
  }
  return 'data:,';
}

/**
 * 动态构建预览页 <head> 远程字体与图标样式表标签：
 * 1. 优先消费 products/<id>/source/fonts/fonts.json 与 manifest.json 登记的远程字体/图标样式表；
 * 2. 若未登记任何远程字体样式表，则对 tokens.required.fonts 中确认在 Google Fonts 白名单内的字体动态生成 CSS2 <link>。
 */
function buildRemoteAssetHeadTags(productDir, manifest = {}, tokens = {}) {
  const stylesheetUrls = [];
  const seen = new Set();
  let hasTextFontSheet = false;
  const addSheet = (url, isTextFont = false) => {
    const clean = String(url || '').trim();
    if (!clean || !/^https?:\/\//i.test(clean) || seen.has(clean)) return;
    seen.add(clean);
    stylesheetUrls.push(clean);
    if (isTextFont) hasTextFontSheet = true;
  };

  // 1. 读取 source/fonts/fonts.json
  const fontsJsonPath = productDir ? path.join(productDir, 'source', 'fonts', 'fonts.json') : null;
  if (fontsJsonPath && fs.existsSync(fontsJsonPath)) {
    try {
      const fontsJson = JSON.parse(fs.readFileSync(fontsJsonPath, 'utf8'));
      for (const u of (fontsJson.fontStylesheetUrls || [])) addSheet(u, true);
      for (const u of (fontsJson.iconStylesheetUrls || [])) addSheet(u, false);
    } catch {
      // ignore invalid json
    }
  }

  // 2. 读取 manifest.json 登记的远程字体/图标样式表
  const ra = (manifest && manifest.remoteAssets) || {};
  for (const u of (ra.fontStylesheetUrls || [])) addSheet(u, true);
  for (const u of (ra.iconStylesheetUrls || [])) addSheet(u, false);
  for (const u of ((manifest && manifest.iconStylesheetUrls) || [])) addSheet(u, false);
  for (const s of (ra.stylesheets || [])) {
    if (s && s.url && (s.category === 'font' || s.category === 'icon-font')) {
      addSheet(s.url, s.category === 'font');
    }
  }

  // 3. 若未登记任何远程文本字体样式表（图标字体样式表不计入），按 tokens.required.fonts 动态生成确认在 Google Fonts 目录中的字体链接
  if (!hasTextFontSheet) {
    const fontValues = Object.values((tokens && tokens.required && tokens.required.fonts) || {});
    const families = [];
    for (const val of fontValues) {
      for (const part of String(val || '').split(',')) {
        const norm = normalizeNextFontFamily(part);
        if (!norm || !isGoogleFontFamily(norm)) continue;
        if (!families.some((f) => f.toLowerCase() === norm.toLowerCase())) {
          families.push(norm);
        }
      }
    }
    if (families.length > 0) {
      const queries = families.map((f) => `family=${encodeURIComponent(f).replace(/%20/g, '+')}:wght@400;500;600;700`);
      addSheet(`https://fonts.googleapis.com/css2?${queries.join('&')}&display=swap`, true);
    }
  }

  if (stylesheetUrls.length === 0) return '';
  const tags = [];
  if (stylesheetUrls.some((u) => /fonts\.googleapis\.com/i.test(u))) {
    tags.push('<link rel="preconnect" href="https://fonts.googleapis.com" />');
    tags.push('<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />');
  }
  for (const url of stylesheetUrls) {
    tags.push(`<link rel="stylesheet" href="${url.replace(/"/g, '&quot;')}" />`);
  }
  return `\n    ${tags.join('\n    ')}`;
}

/**
 * 自定义 Vite 解析插件：
 * 1. 让位于缓存目录之外的多文件页面（如 output/<product>/<slug>/components/*.vue）
 *    也能透明解析缓存运行时 node_modules 里的任意裸包及子路径；
 * 2. 若页面相对引用了 antd-theme.json / element-plus.css / shell-config.json / vanilla-tokens.css
 *    但同目录尚未复制该文件，自动回退指向 products/<product>/generated/adapters/<filename>。
 */
function createCachedRuntimeResolvePlugin(tmpRoot, entryFileName, runtimeDir, adaptersDir, hostRepoNm = null) {
  const tmpAnchor = path.join(tmpRoot, entryFileName);
  const runtimeNm = path.join(runtimeDir, 'node_modules');
  const ADAPTER_FALLBACK_FILES = new Set([
    'antd-theme.json',
    'element-plus.css',
    'vanilla-tokens.css',
    'shell-config.json',
  ]);

  return {
    name: 'mdss-cached-runtime-resolve',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!source || source.startsWith('\0') || source.startsWith('virtual:')) return null;

      // 相对路径桥接文件兜底：当页面目录未拷贝 bridge 文件时自动指向产品编译产物
      if ((source.startsWith('./') || source.startsWith('../')) && importer) {
        const cleanSource = source.split('?')[0];
        const base = path.basename(cleanSource);
        if (ADAPTER_FALLBACK_FILES.has(base)) {
          const cleanImporter = importer.split('?')[0];
          const localCandidate = path.resolve(path.dirname(cleanImporter), cleanSource);
          if (!fs.existsSync(localCandidate)) {
            const fallbackPath = path.join(adaptersDir, base);
            if (fs.existsSync(fallbackPath)) {
              return fallbackPath;
            }
          }
        }
        return null;
      }

      // 绝对路径/协议路径跳过
      if (path.isAbsolute(source) || source.startsWith('http://') || source.startsWith('https://')) {
        return null;
      }

      // 若 importer 已在 tmpRoot 或 runtimeDir 内部，交给 Vite 原生解析与 optimizeDeps 管线
      if (importer) {
        const absImp = path.resolve(importer.split('?')[0]);
        if (absImp.startsWith(tmpRoot + path.sep) || absImp.startsWith(runtimeDir + path.sep)) {
          return null;
        }
      }

      // 位于外部页面目录（如 output/<product>/<slug>/Page.vue）的裸包导入，
      // 优先委派给缓存运行时 node_modules；若未安装且传入了 --repo，则回退宿主仓库 node_modules
      const cleanSource = source.split('?')[0];
      const parts = cleanSource.split('/');
      const pkgName = cleanSource.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
      const pkgRoot = path.join(runtimeNm, ...pkgName.split('/'));
      if (fs.existsSync(pkgRoot)) {
        return this.resolve(source, tmpAnchor, { ...options, skipSelf: true });
      }
      if (hostRepoNm) {
        const hostPkgRoot = path.join(hostRepoNm, ...pkgName.split('/'));
        if (fs.existsSync(hostPkgRoot)) {
          const hostAnchor = path.join(path.dirname(hostRepoNm), 'package.json');
          return this.resolve(source, hostAnchor, { ...options, skipSelf: true });
        }
      }
      return null;
    },
  };
}

async function createCachedVitePreviewContext(opts, stackMeta, runtimeCheck) {
  const absPageFile = path.resolve(process.cwd(), opts.file);
  if (!fs.existsSync(absPageFile)) {
    throw new Error(`找不到目标页面文件: ${absPageFile}`);
  }

  const resolvedProductsDir = opts.productsDir || PRODUCTS_DIR;
  const productDir = path.join(resolvedProductsDir, opts.product);
  const semanticCss = path.join(productDir, 'generated', 'semantic.css');
  const adaptersDir = path.join(productDir, 'generated', 'adapters');
  const runtime = runtimeCheck.runtime;
  const runtimeDir = runtimeCheck.runtimeDir;
  const runtimeNm = path.join(runtimeDir, 'node_modules');

  // 若所需桥接产物缺失，按需自动编译一次（确保开箱即用）
  const neededBridge = runtime.themeBridge && runtime.themeBridge !== 'semantic.css' ? runtime.themeBridge : null;
  if (!fs.existsSync(semanticCss) || (neededBridge && !fs.existsSync(path.join(adaptersDir, neededBridge)))) {
    compileProductPack(opts.product, { productsDir: resolvedProductsDir, stack: stackMeta.id });
  }

  const fontsCss = path.join(productDir, 'generated', 'fonts.css');
  const hasFontsCss = fs.existsSync(fontsCss);
  const manifestPath = path.join(productDir, 'manifest.json');
  const tokensPath = path.join(productDir, 'tokens.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
  const tokens = fs.existsSync(tokensPath) ? JSON.parse(fs.readFileSync(tokensPath, 'utf8')) : {};
  const defaultDark = manifest.defaultTheme === 'dark';
  const defaultLocale = manifest.defaultLocale || 'zh-CN';
  const isEnglish = /^en\b/i.test(defaultLocale);
  const remoteAssetsHead = buildRemoteAssetHeadTags(productDir, manifest, tokens);
  const faviconHref = resolveFaviconHref(manifest);
  const bareStyleTag = opts.bare
    ? `\n    <style id="mdss-bare-disable-motion">*, *::before, *::after { transition-duration: 0s !important; transition-delay: 0s !important; animation-duration: 0s !important; animation-delay: 0s !important; }</style>\n    <script>window.__MDSS_DISABLE_CHART_ANIMATION__ = true;</script>`
    : '';

  const tmpRoot = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `mdss-preview-${stackMeta.id}-${opts.product}-`)));
  // 将隔离缓存运行时的 node_modules 与 package.json 软链至临时构建根，
  // 使 Vite 原生模块解析与 optimizeDeps 预构建 100% 正常工作且不污染原目录
  fs.symlinkSync(runtimeNm, path.join(tmpRoot, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
  fs.copyFileSync(path.join(runtimeDir, 'package.json'), path.join(tmpRoot, 'package.json'));
  const outDir = opts.outDir
    ? path.resolve(process.cwd(), opts.outDir)
    : path.join(path.dirname(absPageFile), 'preview');
  const pageName = path.basename(absPageFile, path.extname(absPageFile));
  const fontsImportLine = hasFontsCss ? `import "${toPosix(fontsCss)}";\n` : '';
  const mountId = stackMeta.framework === 'vue' ? 'app' : 'root';
  const entryFileName = stackMeta.framework === 'vue' ? 'entry.ts' : 'entry.tsx';

  fs.writeFileSync(
    path.join(tmpRoot, 'index.html'),
    `<!DOCTYPE html>
<html lang="${defaultLocale}"${defaultDark ? ' class="dark"' : ''}>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="icon" href="${faviconHref}" />
    <title>${opts.product} · ${stackMeta.id} · ${pageName} ${isEnglish ? 'Preview' : '预览'}</title>${remoteAssetsHead}${bareStyleTag}
  </head>
  <body>
    <div id="${mountId}"></div>
    <script type="module" src="/${entryFileName}"></script>
  </body>
</html>
`,
    'utf8'
  );

  // 生成对应框架的宿主入口文件
  const hostTemplate = runtime.hostTemplate;
  const pagePosix = toPosix(absPageFile);
  const darkLabelLight = isEnglish ? 'Light' : '切换浅色';
  const darkLabelDark = isEnglish ? 'Dark' : '切换深色';

  if (hostTemplate === 'vue-tailwind') {
    const entryCssPath = path.join(tmpRoot, 'entry.css');
    fs.writeFileSync(
      entryCssPath,
      `@tailwind base;\n@tailwind components;\n@tailwind utilities;\n`,
      'utf8'
    );
    fs.writeFileSync(
      path.join(tmpRoot, entryFileName),
      `import { createApp, defineComponent, h, ref, watchEffect } from "vue";
import "./entry.css";
import "${toPosix(semanticCss)}";
${fontsImportLine}import PageComp from "${pagePosix}";

const isBare = ${Boolean(opts.bare)};
const PreviewHost = defineComponent({
  name: "MdssVueTailwindHost",
  setup() {
    const dark = ref(${defaultDark});
    watchEffect(() => {
      document.documentElement.classList.toggle("dark", dark.value);
      document.body.style.backgroundColor = "hsl(var(--background))";
      document.body.style.color = "hsl(var(--foreground))";
    });
    return () => {
      const children: any[] = [h(PageComp)];
      if (!isBare) {
        children.push(
          h(
            "div",
            {
              style: {
                position: "fixed",
                bottom: "12px",
                left: "12px",
                zIndex: 9999,
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "4px 10px",
                borderRadius: "9999px",
                border: "1px solid hsl(var(--border))",
                background: "hsl(var(--popover))",
                color: "hsl(var(--popover-foreground))",
                fontSize: "12px",
                boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
              },
            },
            [
              h("span", { style: { fontFamily: "monospace", opacity: 0.7 } }, "${opts.product} · vue-tailwind"),
              h(
                "button",
                {
                  type: "button",
                  onClick: () => { dark.value = !dark.value; },
                  style: { cursor: "pointer", background: "transparent", border: "none", color: "inherit", fontWeight: 600 },
                },
                dark.value ? "${darkLabelLight}" : "${darkLabelDark}"
              ),
            ]
          )
        );
      }
      return h(
        "div",
        {
          style: {
            position: "relative",
            minHeight: "100vh",
            width: "100%",
            backgroundColor: "hsl(var(--background))",
            color: "hsl(var(--foreground))",
          },
        },
        children
      );
    };
  },
});

createApp(PreviewHost).mount("#app");
`,
      'utf8'
    );
  } else if (hostTemplate === 'vue-element-plus') {
    const epCssPath = path.join(adaptersDir, 'element-plus.css');
    const epDarkVars = path.join(runtimeNm, 'element-plus', 'theme-chalk', 'dark', 'css-vars.css');
    const epDarkImport = fs.existsSync(epDarkVars)
      ? `import "element-plus/theme-chalk/dark/css-vars.css";\n`
      : '';
    fs.writeFileSync(
      path.join(tmpRoot, entryFileName),
      `import { createApp, defineComponent, h, ref, watchEffect } from "vue";
import ElementPlus from "element-plus";
import "element-plus/dist/index.css";
${epDarkImport}import "${toPosix(epCssPath)}";
${fontsImportLine}import PageComp from "${pagePosix}";

const isBare = ${Boolean(opts.bare)};
const PreviewHost = defineComponent({
  name: "MdssVueElementPlusHost",
  setup() {
    const dark = ref(${defaultDark});
    watchEffect(() => {
      document.documentElement.classList.toggle("dark", dark.value);
      document.body.style.backgroundColor = "var(--el-bg-color-page)";
      document.body.style.color = "var(--el-text-color-primary)";
    });
    return () => {
      const children: any[] = [h(PageComp)];
      if (!isBare) {
        children.push(
          h(
            "div",
            {
              style: {
                position: "fixed",
                bottom: "12px",
                left: "12px",
                zIndex: 9999,
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "4px 10px",
                borderRadius: "9999px",
                border: "1px solid var(--el-border-color, #e2e8f0)",
                background: "var(--el-bg-color-overlay, #ffffff)",
                color: "var(--el-text-color-primary, #0f172a)",
                fontSize: "12px",
                boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
              },
            },
            [
              h("span", { style: { fontFamily: "monospace", opacity: 0.7 } }, "${opts.product} · vue-element-plus"),
              h(
                "button",
                {
                  type: "button",
                  onClick: () => { dark.value = !dark.value; },
                  style: { cursor: "pointer", background: "transparent", border: "none", color: "inherit", fontWeight: 600 },
                },
                dark.value ? "${darkLabelLight}" : "${darkLabelDark}"
              ),
            ]
          )
        );
      }
      return h(
        "div",
        {
          style: {
            position: "relative",
            minHeight: "100vh",
            width: "100%",
            backgroundColor: "var(--el-bg-color-page)",
            color: "var(--el-text-color-primary)",
          },
        },
        children
      );
    };
  },
});

const app = createApp(PreviewHost);
app.use(ElementPlus);
app.mount("#app");
`,
      'utf8'
    );
  } else if (hostTemplate === 'vue-antd') {
    const antdThemePath = path.join(adaptersDir, 'antd-theme.json');
    fs.writeFileSync(
      path.join(tmpRoot, entryFileName),
      `import { createApp, defineComponent, computed, h, ref, watchEffect } from "vue";
import Antd, { ConfigProvider, theme as antdThemeApi } from "ant-design-vue";
import "ant-design-vue/dist/reset.css";
import antdThemeJson from "${toPosix(antdThemePath)}";
${fontsImportLine}import PageComp from "${pagePosix}";

const isBare = ${Boolean(opts.bare)};
const PreviewHost = defineComponent({
  name: "MdssVueAntdHost",
  setup() {
    const dark = ref(${defaultDark});
    const activeTheme = computed(() => {
      const raw: any = antdThemeJson;
      if (dark.value && raw.dark) {
        return {
          ...raw.dark,
          algorithm: antdThemeApi.darkAlgorithm,
        };
      }
      return raw.light || {};
    });
    watchEffect(() => {
      document.documentElement.classList.toggle("dark", dark.value);
      const tk = (activeTheme.value && (activeTheme.value as any).token) || {};
      const bg = tk.colorBgLayout || tk.colorBgBase || (dark.value ? "#0f172a" : "#ffffff");
      const fg = tk.colorText || (dark.value ? "#f8fafc" : "#0f172a");
      document.body.style.backgroundColor = bg;
      document.body.style.color = fg;
    });
    return () => {
      const tk = (activeTheme.value && (activeTheme.value as any).token) || {};
      const hostBg = tk.colorBgLayout || tk.colorBgBase || (dark.value ? "#0f172a" : "#ffffff");
      const hostFg = tk.colorText || (dark.value ? "#f8fafc" : "#0f172a");
      const children: any[] = [
        h(ConfigProvider, { theme: activeTheme.value }, { default: () => h(PageComp) }),
      ];
      if (!isBare) {
        children.push(
          h(
            "div",
            {
              style: {
                position: "fixed",
                bottom: "12px",
                left: "12px",
                zIndex: 9999,
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "4px 10px",
                borderRadius: "9999px",
                border: "1px solid #d9d9d9",
                background: dark.value ? "#1f1f1f" : "#ffffff",
                color: dark.value ? "#f8fafc" : "#0f172a",
                fontSize: "12px",
                boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
              },
            },
            [
              h("span", { style: { fontFamily: "monospace", opacity: 0.7 } }, "${opts.product} · vue-antd"),
              h(
                "button",
                {
                  type: "button",
                  onClick: () => { dark.value = !dark.value; },
                  style: { cursor: "pointer", background: "transparent", border: "none", color: "inherit", fontWeight: 600 },
                },
                dark.value ? "${darkLabelLight}" : "${darkLabelDark}"
              ),
            ]
          )
        );
      }
      return h(
        "div",
        { style: { position: "relative", minHeight: "100vh", width: "100%", backgroundColor: hostBg, color: hostFg } },
        children
      );
    };
  },
});

const app = createApp(PreviewHost);
app.use(Antd);
app.mount("#app");
`,
      'utf8'
    );
  } else if (hostTemplate === 'react-antd') {
    const antdThemePath = path.join(adaptersDir, 'antd-theme.json');
    const requestedExport = opts.exportName ? JSON.stringify(opts.exportName) : 'null';
    let parsedInjectedPropsExt = {};
    if (opts.props) {
      if (typeof opts.props === 'string') {
        let parsed;
        try {
          parsed = JSON.parse(opts.props);
        } catch (err) {
          throw new Error(`--props 不是合法的 JSON 对象: ${err.message}`);
        }
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('--props 必须是 JSON 对象（例如 \'{"title":"Demo"}\'）');
        }
        parsedInjectedPropsExt = parsed;
      } else if (typeof opts.props === 'object' && !Array.isArray(opts.props)) {
        parsedInjectedPropsExt = opts.props;
      } else {
        throw new Error('--props 必须是 JSON 对象');
      }
    }
    const injectedPropsJsonExt = JSON.stringify(parsedInjectedPropsExt);
    fs.writeFileSync(
      path.join(tmpRoot, entryFileName),
      `import * as React from "react";
import { createRoot } from "react-dom/client";
import { ConfigProvider, theme as antdThemeApi } from "antd";
import "antd/dist/reset.css";
import antdThemeJson from "${toPosix(antdThemePath)}";
${fontsImportLine}import * as PageMod from "${pagePosix}";

const modObj = PageMod as Record<string, unknown>;
const requestedExportName: string | null = ${requestedExport};
const injectedProps: Record<string, any> = ${injectedPropsJsonExt};
const isBare = ${Boolean(opts.bare)};

function isReactComponentType(val: unknown): val is React.ComponentType<any> {
  return typeof val === "function" || (typeof val === "object" && val !== null && "$$typeof" in (val as Record<string, unknown>));
}

function wrapWithProps(Comp: React.ComponentType<any>, baseProps: Record<string, any> = {}): React.ComponentType {
  const merged = { ...baseProps, ...injectedProps };
  if (Object.keys(merged).length === 0) return Comp;
  return function WrappedPreviewComponent() {
    return React.createElement(Comp, merged);
  };
}

function resolveStoryExport(exp: any, defaultMeta: any): React.ComponentType | null {
  if (!exp) return null;
  if (isReactComponentType(exp)) return wrapWithProps(exp);
  if (typeof exp === "object") {
    const mergedArgs = {
      ...(defaultMeta && typeof defaultMeta.args === "object" ? defaultMeta.args : {}),
      ...(typeof exp.args === "object" ? exp.args : {}),
      ...injectedProps,
    };
    if (typeof exp.render === "function") {
      return () => exp.render(mergedArgs, {} as any);
    }
    if (defaultMeta && isReactComponentType(defaultMeta.component)) {
      return wrapWithProps(defaultMeta.component, mergedArgs);
    }
  }
  return null;
}

function resolveComponent(): React.ComponentType | null {
  const defaultMeta =
    modObj.default && typeof modObj.default === "object" && !isReactComponentType(modObj.default)
      ? (modObj.default as any)
      : null;
  if (requestedExportName && modObj[requestedExportName]) {
    const resolved = resolveStoryExport(modObj[requestedExportName], defaultMeta);
    if (resolved) return resolved;
  }
  if (isReactComponentType(modObj.default)) return wrapWithProps(modObj.default);
  if (modObj.Default) {
    const resolved = resolveStoryExport(modObj.Default, defaultMeta);
    if (resolved) return resolved;
  }
  if (defaultMeta && isReactComponentType(defaultMeta.component)) {
    const firstStory = Object.entries(modObj).find(
      ([k, v]) =>
        k !== "default" &&
        v &&
        typeof v === "object" &&
        !isReactComponentType(v) &&
        (typeof (v as any).render === "function" || typeof (v as any).args === "object")
    );
    if (firstStory) {
      const resolved = resolveStoryExport(firstStory[1], defaultMeta);
      if (resolved) return resolved;
    }
    return wrapWithProps(
      defaultMeta.component,
      defaultMeta.args && typeof defaultMeta.args === "object" ? defaultMeta.args : {}
    );
  }
  const firstComp = Object.values(modObj).find((v) => isReactComponentType(v)) as React.ComponentType<any> | undefined;
  return firstComp ? wrapWithProps(firstComp) : null;
}

const ResolvedPage = resolveComponent();

function PreviewHost() {
  const [dark, setDark] = React.useState(${defaultDark});
  const raw: any = antdThemeJson;
  const activeTheme = React.useMemo(() => {
    if (dark && raw.dark) {
      return { ...raw.dark, algorithm: antdThemeApi.darkAlgorithm };
    }
    return raw.light || {};
  }, [dark]);
  const hostBg = (activeTheme.token && (activeTheme.token.colorBgLayout || activeTheme.token.colorBgBase)) || (dark ? "#0f172a" : "#ffffff");
  const hostFg = (activeTheme.token && activeTheme.token.colorText) || (dark ? "#f8fafc" : "#0f172a");

  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    document.body.style.backgroundColor = hostBg;
    document.body.style.color = hostFg;
  }, [dark, hostBg, hostFg]);

  if (!ResolvedPage) {
    return <div style={{ padding: 32, color: "#dc2626" }}>未在目标 TSX 中找到可渲染的 React 页面组件。</div>;
  }

  return (
    <ConfigProvider theme={activeTheme}>
      <div style={{ position: "relative", minHeight: "100vh", width: "100%", backgroundColor: hostBg, color: hostFg }}>
        <ResolvedPage />
        {!isBare && (
          <div
            style={{
              position: "fixed",
              bottom: 12,
              left: 12,
              zIndex: 9999,
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "4px 10px",
              borderRadius: 9999,
              border: "1px solid #d9d9d9",
              background: dark ? "#1f1f1f" : "#ffffff",
              color: dark ? "#f8fafc" : "#0f172a",
              fontSize: 12,
              boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
            }}
          >
            <span style={{ fontFamily: "monospace", opacity: 0.7 }}>${opts.product} · react-antd</span>
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              style={{ cursor: "pointer", background: "transparent", border: "none", color: "inherit", fontWeight: 600 }}
            >
              {dark ? "${darkLabelLight}" : "${darkLabelDark}"}
            </button>
          </div>
        )}
      </div>
    </ConfigProvider>
  );
}

createRoot(document.getElementById("root")!).render(<PreviewHost />);
`,
      'utf8'
    );
  } else {
    throw new Error(`未知的缓存运行时宿主模板类型: ${hostTemplate}`);
  }

  const viteMod = await import(pathToFileURL(path.join(runtimeNm, 'vite', 'dist', 'node', 'index.js')).href);
  const pluginPkgPath = path.join(runtimeNm, ...runtime.vitePlugin.split('/'));
  const pluginMod = require(pluginPkgPath);
  const frameworkPlugin = pluginMod.default || pluginMod;

  const hostRepoInfo = resolveHostRepoNodeModules(opts.repo);
  const plugins = [
    createCachedRuntimeResolvePlugin(
      tmpRoot,
      entryFileName,
      runtimeDir,
      adaptersDir,
      hostRepoInfo ? hostRepoInfo.nmDir : null
    ),
    frameworkPlugin(),
  ];

  let cssConfig = undefined;
  if (runtime.usesTailwind) {
    const tailwindcss = require(path.join(runtimeNm, 'tailwindcss'));
    const autoprefixer = require(path.join(runtimeNm, 'autoprefixer'));
    const twConfigMod = await import(pathToFileURL(path.join(WORKBENCH_DIR, 'tailwind.config.js')).href);
    const pageDir = path.dirname(absPageFile);
    const twConfig = {
      ...(twConfigMod.default || twConfigMod),
      content: [
        toPosix(path.join(tmpRoot, '*.{html,ts,tsx,vue}')),
        toPosix(path.join(pageDir, '**/*.{vue,ts,tsx,js,jsx,html}')),
        `!${toPosix(path.join(pageDir, 'preview/**'))}`,
        toPosix(absPageFile),
      ],
    };
    cssConfig = {
      postcss: {
        plugins: [tailwindcss(twConfig), autoprefixer()],
      },
    };
  }

  const fsAllowDirs = Array.from(
    new Set([
      REPO_ROOT,
      tmpRoot,
      runtimeDir,
      resolvedProductsDir,
      path.dirname(absPageFile),
      path.resolve(path.dirname(absPageFile), '..'),
      ...(hostRepoInfo ? [hostRepoInfo.absRepo, hostRepoInfo.nmRootDir] : []),
    ])
  );

  const inlineConfig = {
    configFile: false,
    logLevel: opts.silent ? 'error' : 'info',
    root: tmpRoot,
    cacheDir: path.join(runtimeDir, '.vite-cache'),
    base: './',
    plugins,
    ...(cssConfig ? { css: cssConfig } : {}),
    resolve: {
      dedupe: Object.keys(runtime.packages || {}),
    },
    optimizeDeps: {
      noDiscovery: false,
      include: Object.keys(runtime.packages || {}).filter(
        (p) => !p.startsWith('@vitejs/') && p !== 'vite' && p !== 'tailwindcss' && p !== 'postcss' && p !== 'autoprefixer'
      ),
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

async function createPreviewContextForStack(opts, stackMeta, cachedRuntimeCheck = null) {
  const driver = getPreviewDriver(stackMeta);
  if (driver === 'cached-vite-runtime') {
    const runtimeCheck = cachedRuntimeCheck || ensureCachedRuntime(stackMeta, opts);
    if (!runtimeCheck.ready) {
      const err = new Error(runtimeCheck.reason);
      err.degraded = true;
      err.runtimeCheck = runtimeCheck;
      throw err;
    }
    return createCachedVitePreviewContext(opts, stackMeta, runtimeCheck);
  }
  return createPreviewContext(opts);
}

async function startBarePreviewServer(opts, cachedRuntimeCheck = null) {
  const stackMeta = resolvePreviewStack(opts);
  const driver = getPreviewDriver(stackMeta);
  if (driver === 'builtin-static-html') {
    return startStaticHtmlServer({ ...opts, port: opts.port || 0 });
  }
  const { viteMod, inlineConfig, tmpRoot } = await createPreviewContextForStack(
    {
      ...opts,
      bare: true,
      silent: true,
      port: opts.port || 0,
    },
    stackMeta,
    cachedRuntimeCheck
  );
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
async function verifyPageStates(opts, cachedRuntimeCheck = null) {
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
  const server = await startBarePreviewServer(
    {
      ...opts,
      bare: true,
      silent: true,
      port: 0,
    },
    cachedRuntimeCheck
  );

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
    await desktopPage.addInitScript(() => {
      window.__MDSS_DISABLE_CHART_ANIMATION__ = true;
    });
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
      const brokenImages = Array.from(document.querySelectorAll('img'))
        .filter((img) => {
          const style = window.getComputedStyle(img);
          if (style.display === 'none' || style.visibility === 'hidden') return false;
          return img.complete && img.naturalWidth === 0;
        })
        .map((img) => img.currentSrc || img.getAttribute('src') || '(empty-src)')
        .slice(0, 10);
      return {
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
        overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
        nativeSelectCount: visibleNativeSelects.length,
        brokenImagesCount: brokenImages.length,
        brokenImages,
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
    await mobilePage.addInitScript(() => {
      window.__MDSS_DISABLE_CHART_ANIMATION__ = true;
    });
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
    const shellGate = opts.allowUnverifiedShell
      ? { passed: true, skipped: true, reason: 'allow-unverified-shell', required: [], failures: [], commands: [] }
      : checkShellSnapshotGate({
          productId: opts.product,
          productsDir: opts.productsDir || PRODUCTS_DIR,
          repoRoot: REPO_ROOT,
          targetFileAbs: absPageFile,
        });
    const zeroErrorsPassed = consoleErrors.length === 0 && pageErrors.length === 0;
    const desktopNoOverflow = desktopMetrics.scrollWidth <= desktopMetrics.innerWidth + 2;
    const mobileNoOverflow = mobileMetrics.scrollWidth <= mobileMetrics.innerWidth + 2;
    const interactionPassed = probeTriggeredErrors === 0;
    const nativeSelectCount = desktopMetrics.nativeSelectCount || 0;
    const noNativeSelectPassed = stackMeta.id === 'html' ? true : nativeSelectCount === 0;
    const shellGatePassed = shellGate.passed;
    const passed =
      zeroErrorsPassed &&
      desktopNoOverflow &&
      mobileNoOverflow &&
      interactionPassed &&
      noNativeSelectPassed &&
      shellGatePassed;

    const report = {
      product: opts.product,
      stack: stackMeta.id,
      file: path.relative(process.cwd(), absPageFile),
      bare: true,
      verdict: passed ? 'PASS' : 'FAIL',
      passed,
      elapsedMs: Date.now() - startMs,
      checks: {
        shellSnapshotGate: {
          passed: shellGatePassed,
          skipped: Boolean(shellGate.skipped),
          failures: shellGate.failures || [],
          commands: shellGate.commands || [],
        },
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
        mediaIntegrity: {
          warningOnly: true,
          brokenImagesCount: desktopMetrics.brokenImagesCount || 0,
          brokenImages: desktopMetrics.brokenImages || [],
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
      '用法: node MDSS/scripts/preview-page.js <页面文件路径> --product <产品ID> [--stack <栈ID>] [--build] [--bare] [--verify-states] [--allow-unverified-shell] [--no-install] [--qa-out <目录>] [--export <名称>] [--port 5178] [--out <输出目录>] [--json]'
    );
    process.exit(1);
  }

  const absTargetFile = path.resolve(process.cwd(), opts.file);
  if (!fs.existsSync(absTargetFile)) {
    console.error(`❌ 找不到目标页面文件: ${absTargetFile}`);
    process.exit(1);
  }

  const stackMeta = resolvePreviewStack(opts);
  const driver = getPreviewDriver(stackMeta);
  let cachedRuntimeCheck = null;

  // 外部框架栈走通用隔离缓存运行时（首次按需安装，后续秒级复用；--no-install 或离线失败优雅降级）
  if (driver === 'cached-vite-runtime') {
    cachedRuntimeCheck = ensureCachedRuntime(stackMeta, opts);
    if (!cachedRuntimeCheck.ready) {
      const payload = buildDegradedPreviewPayload(stackMeta, opts, cachedRuntimeCheck);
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
  } else if (stackMeta.previewSupport === 'source-only') {
    const payload = buildDegradedPreviewPayload(stackMeta, opts, {
      runtimeDir: null,
      reason: `${stackMeta.displayName} 采用轻量源码交付模式，请直接拷贝源码与主题桥接文件至宿主工程。`,
    });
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
    if (driver === 'builtin-static-html') {
      const { indexHtml } = buildStaticHtmlPreview(opts);
      if (!opts.json) {
        console.log(`\n✅ [html] 原生静态预览已就绪: ${path.relative(process.cwd(), indexHtml)}\n`);
      }
    } else {
      const { viteMod, inlineConfig, tmpRoot, outDir } = await createPreviewContextForStack(
        opts,
        stackMeta,
        cachedRuntimeCheck
      );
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
    const report = await verifyPageStates(opts, cachedRuntimeCheck);
    if (opts.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      const icon = report.passed ? '✅' : '❌';
      console.log(`\n🧪 MDSS 单页多态自检 | 产品: ${report.product} | 栈: ${report.stack} | 耗时: ${(report.elapsedMs / 1000).toFixed(2)}s`);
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
      if (report.checks.shellSnapshotGate && !report.checks.shellSnapshotGate.passed) {
        const failedIds = (report.checks.shellSnapshotGate.failures || []).map((f) => f.snapshotId).join(', ');
        console.log(`  ❌ [P0 壳层三联门禁阻断] 必验壳层快照未通过验收: ${failedIds}`);
        for (const f of report.checks.shellSnapshotGate.failures || []) {
          console.log(`     - ${f.detail}`);
          console.log(`       修复命令: ${f.command}`);
          console.log(`       审阅要求: 必须用 read_file 审阅 ${f.sideBySideHint} 并修复至 0 P0 与 PASS`);
        }
      }
      console.log(`  🖼️ 桌面截图: ${report.artifacts.desktopPng}`);
      console.log(`  📱 移动截图: ${report.artifacts.mobilePng}`);
      console.log(`  📄 自检报告: ${report.artifacts.qaReportJson}`);
      console.log('====================================================');
      console.log(`${icon} 总评: ${report.verdict}\n`);
    }
    process.exit(report.passed ? 0 : 1);
  }

  if (!opts.build) {
    if (driver === 'builtin-static-html') {
      const server = await startStaticHtmlServer(opts);
      console.log(`\n🚀 [${opts.product} · html] 正在启动原生静态预览 (${server.url})...\n`);
      process.on('SIGINT', async () => {
        await server.close();
        process.exit(0);
      });
      return;
    }
    const { viteMod, inlineConfig, tmpRoot } = await createPreviewContextForStack(
      opts,
      stackMeta,
      cachedRuntimeCheck
    );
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
  resolvePreviewStack,
  resolveHostRepoNodeModules,
  resolveFaviconHref,
  buildRemoteAssetHeadTags,
  buildStaticHtmlPreview,
  startStaticHtmlServer,
  getPreviewCacheRoot,
  computeRuntimeHash,
  ensureCachedRuntime,
  createPreviewContext,
  createCachedVitePreviewContext,
  createPreviewContextForStack,
  startBarePreviewServer,
  verifyPageStates,
};

if (require.main === module) {
  main().catch((err) => {
    console.error(`❌ 预览构建失败: ${err.message}`);
    process.exit(1);
  });
}
