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
const { pathToFileURL } = require('url');

const REPO_ROOT = path.resolve(__dirname, '..');
const WORKBENCH_DIR = path.join(REPO_ROOT, 'workbench');
const PRODUCTS_DIR = path.join(REPO_ROOT, 'products');

function parseArgs(argv) {
  const opts = { file: null, product: null, build: false, port: 5178, outDir: null };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--build') opts.build = true;
    else if (a === '--product') opts.product = argv[++i];
    else if (a === '--port') opts.port = parseInt(argv[++i], 10) || 5178;
    else if (a === '--out' || a === '-o') opts.outDir = argv[++i];
    else if (!a.startsWith('-') && !opts.file) opts.file = a;
  }
  return opts;
}

function toPosix(p) {
  return p.split(path.sep).join('/');
}

async function main() {
  const opts = parseArgs(process.argv);
  if (!opts.file || !opts.product) {
    console.error('用法: node MDSS/scripts/preview-page.js <tsx文件路径> --product <产品ID> [--build] [--port 5178] [--out <输出目录>]');
    process.exit(1);
  }

  const absPageFile = path.resolve(process.cwd(), opts.file);
  if (!fs.existsSync(absPageFile)) {
    console.error(`❌ 找不到目标页面文件: ${absPageFile}`);
    process.exit(1);
  }

  const semanticCss = path.join(PRODUCTS_DIR, opts.product, 'generated', 'semantic.css');
  if (!fs.existsSync(semanticCss)) {
    console.error(`❌ 找不到产品 "${opts.product}" 的编译样式: ${semanticCss}`);
    process.exit(1);
  }

  // 读取产品档案中的默认主题、语言与字体配置，确保预览首屏与源站保持一致
  const manifestPath = path.join(PRODUCTS_DIR, opts.product, 'manifest.json');
  const tokensPath = path.join(PRODUCTS_DIR, opts.product, 'tokens.json');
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

  const baseTailwindCss = path.join(WORKBENCH_DIR, 'src', 'styles', 'base-tailwind.css');
  const tmpRoot = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `mdss-preview-${opts.product}-`)));
  const outDir = opts.outDir
    ? path.resolve(process.cwd(), opts.outDir)
    : path.join(path.dirname(absPageFile), 'preview');

  const pageName = path.basename(absPageFile, path.extname(absPageFile));

  // 生成临时 Vite 入口（默认主题与语言跟随产品档案 manifest.json，左下角保留浅/深色切换条）
  fs.writeFileSync(
    path.join(tmpRoot, 'index.html'),
    `<!DOCTYPE html>
<html lang="${defaultLocale}"${defaultDark ? ' class="dark"' : ''}>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${opts.product} · ${pageName} ${isEnglish ? 'Preview' : '预览'}</title>${googleFontsLink}
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/entry.tsx"></script>
  </body>
</html>
`,
    'utf8'
  );

  fs.writeFileSync(
    path.join(tmpRoot, 'entry.tsx'),
    `import * as React from "react";
import { createRoot } from "react-dom/client";
import "${toPosix(baseTailwindCss)}";
import "${toPosix(semanticCss)}";
import * as PageMod from "${toPosix(absPageFile)}";

const ResolvedPage: React.ComponentType =
  (PageMod as Record<string, unknown>).default as React.ComponentType ||
  (Object.values(PageMod).find((v) => typeof v === "function") as React.ComponentType);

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
      <ResolvedPage />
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
      </div>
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
      path.join(PRODUCTS_DIR, opts.product, '**/*.{ts,tsx}'),
      absPageFile,
    ],
  };

  const inlineConfig = {
    configFile: false,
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
      alias: {
        '@': path.join(WORKBENCH_DIR, 'src'),
        react: path.join(WORKBENCH_DIR, 'node_modules/react'),
        'react-dom': path.join(WORKBENCH_DIR, 'node_modules/react-dom'),
        'lucide-react': path.join(WORKBENCH_DIR, 'node_modules/lucide-react'),
      },
    },
    server: {
      port: opts.port,
      fs: { allow: [REPO_ROOT, tmpRoot] },
    },
    build: {
      outDir,
      emptyOutDir: true,
    },
  };

  console.log(`\n🚀 [${opts.product}] ${opts.build ? '正在编译独立静态预览网页...' : `正在启动单页预览 (http://localhost:${opts.port})...`}\n`);

  if (opts.build) {
    try {
      await viteMod.build(inlineConfig);
      console.log(`\n✅ 独立静态预览网页已生成: ${path.relative(process.cwd(), path.join(outDir, 'index.html'))}`);
      console.log(`💡 非程序员可直接用浏览器打开该文件或运行静态服务查看完整交互效果。\n`);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  } else {
    const server = await viteMod.createServer(inlineConfig);
    await server.listen();
    server.printUrls();
    process.on('SIGINT', () => {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
      process.exit(0);
    });
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(`❌ 预览构建失败: ${err.message}`);
    process.exit(1);
  });
}
