#!/usr/bin/env node

/**
 * MDSS Scan Repo — 存量前端仓库扫描器 (Brownfield 接入基石)
 * ============================================================
 * 纯原生 Node.js（零第三方依赖）。
 * 自动扫描任意已有前端仓库，识别：
 *   1. 框架（React / Vue / Next.js / Nuxt / Svelte / Angular）；
 *   2. 已有 UI 组件库（Ant Design / Element Plus / MUI / Chakra / Radix / Arco / Naive UI）；
 *   3. 样式方案（Tailwind CSS / Less / Sass / CSS Modules / 原生 CSS 变量）；
 *   4. 项目里现有的 `:root` CSS 变量与已封装复用组件清单；
 * 可选 `--emit-pack`：在目标仓库根目录一键生成 `.design-pack/`（含 host-components.md 与 rules.md），
 * 明确告知 Agent“优先复用宿主既有组件库，绝不强塞陌生组件库”。
 */

const fs = require('fs');
const path = require('path');

const EXCLUDED_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.nuxt', 'storybook-static', 'coverage']);

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function detectStackFromPackageJson(pkg) {
  const deps = {
    ...(pkg.dependencies || {}),
    ...(pkg.devDependencies || {}),
  };
  const has = (name) => Object.prototype.hasOwnProperty.call(deps, name);
  const hasPrefix = (prefix) => Object.keys(deps).some((k) => k.startsWith(prefix));

  const frameworks = [];
  if (has('next')) frameworks.push('Next.js');
  if (has('nuxt') || has('nuxt3')) frameworks.push('Nuxt');
  if (has('react')) frameworks.push('React');
  if (has('vue')) frameworks.push('Vue');
  if (has('svelte')) frameworks.push('Svelte');
  if (has('@angular/core')) frameworks.push('Angular');

  const uiLibraries = [];
  if (has('antd') || has('@ant-design/icons')) uiLibraries.push('Ant Design');
  if (has('ant-design-vue') || has('@ant-design/icons-vue')) uiLibraries.push('Ant Design Vue');
  if (has('element-plus') || has('element-ui')) uiLibraries.push('Element Plus / UI');
  if (has('@mui/material')) uiLibraries.push('Material UI (MUI)');
  if (has('@chakra-ui/react')) uiLibraries.push('Chakra UI');
  if (has('@arco-design/web-react') || has('@arco-design/web-vue')) uiLibraries.push('Arco Design');
  if (has('naive-ui')) uiLibraries.push('Naive UI');
  if (hasPrefix('@radix-ui/')) uiLibraries.push('Radix UI / shadcn');
  if (has('tdesign-react') || has('tdesign-vue-next')) uiLibraries.push('TDesign');

  const styling = [];
  if (has('tailwindcss')) styling.push('Tailwind CSS');
  if (has('sass') || has('node-sass')) styling.push('Sass/SCSS');
  if (has('less')) styling.push('Less');
  if (has('styled-components') || has('@emotion/react')) styling.push('CSS-in-JS');
  if (styling.length === 0) styling.push('Standard CSS');

  const icons = [];
  if (has('lucide-react') || has('lucide-vue-next') || has('lucide')) icons.push('Lucide');
  if (has('@ant-design/icons')) icons.push('Ant Design Icons');
  if (has('@ant-design/icons-vue')) icons.push('Ant Design Icons Vue');
  if (has('@element-plus/icons-vue')) icons.push('Element Plus Icons');
  if (has('@heroicons/react') || has('@heroicons/vue')) icons.push('Heroicons');
  if (hasPrefix('@fortawesome/')) icons.push('Font Awesome');
  if (hasPrefix('@iconify/')) icons.push('Iconify');
  if (has('remixicon')) icons.push('RemixIcon');
  if (hasPrefix('@tabler/icons')) icons.push('Tabler Icons');
  if (has('react-icons')) icons.push('React Icons');
  if (has('@mui/icons-material')) icons.push('Material Icons');
  if (has('bootstrap-icons')) icons.push('Bootstrap Icons');

  const fonts = [];
  for (const depName of Object.keys(deps)) {
    if (depName.startsWith('@fontsource/') || depName.startsWith('@fontsource-variable/')) {
      fonts.push(depName);
    }
  }
  if (has('@next/font') || has('next')) {
    if (has('@next/font')) fonts.push('@next/font');
    else if (has('next')) fonts.push('next/font (built-in)');
  }
  if (has('geist')) fonts.push('geist');

  const chartLibraries = [];
  const CHART_PKG_RULES = [
    { pkg: 'echarts', label: 'echarts' },
    { pkg: 'echarts-for-react', label: 'echarts-for-react' },
    { pkg: 'vue-echarts', label: 'vue-echarts' },
    { pkg: 'recharts', label: 'recharts' },
    { pkg: 'chart.js', label: 'chart.js' },
    { pkg: 'react-chartjs-2', label: 'react-chartjs-2' },
    { pkg: 'vue-chartjs', label: 'vue-chartjs' },
    { pkg: '@ant-design/charts', label: '@ant-design/charts' },
    { pkg: '@ant-design/plots', label: '@ant-design/plots' },
    { pkg: '@antv/g2', label: '@antv/g2' },
    { pkg: '@antv/g2plot', label: '@antv/g2plot' },
    { pkg: 'apexcharts', label: 'apexcharts' },
    { pkg: 'react-apexcharts', label: 'react-apexcharts' },
    { pkg: 'vue3-apexcharts', label: 'vue3-apexcharts' },
    { pkg: 'highcharts', label: 'highcharts' },
    { pkg: 'highcharts-react-official', label: 'highcharts-react-official' },
    { pkg: 'lightweight-charts', label: 'lightweight-charts' },
    { pkg: 'd3', label: 'd3' },
    { pkg: 'plotly.js', label: 'plotly.js' },
    { pkg: 'react-plotly.js', label: 'react-plotly.js' },
  ];
  for (const rule of CHART_PKG_RULES) {
    if (has(rule.pkg)) chartLibraries.push(rule.label);
  }
  if (hasPrefix('@nivo/')) chartLibraries.push('@nivo');
  if (hasPrefix('@visx/')) chartLibraries.push('@visx');

  const DOMAIN_PKG_RULES = [
    // 代码高亮 / 编辑器
    { pkg: 'prismjs', label: 'prismjs', category: 'code-editor' },
    { pkg: 'highlight.js', label: 'highlight.js', category: 'code-editor' },
    { pkg: 'shiki', label: 'shiki', category: 'code-editor' },
    { pkg: 'monaco-editor', label: 'monaco-editor', category: 'code-editor' },
    { pkg: '@monaco-editor/react', label: '@monaco-editor/react', category: 'code-editor' },
    { pkg: 'codemirror', label: 'codemirror', category: 'code-editor' },
    { prefix: '@codemirror/', label: '@codemirror', category: 'code-editor' },
    // 公式 / 流程图 / 画布
    { pkg: 'katex', label: 'katex', category: 'diagram-math' },
    { pkg: 'mathjax', label: 'mathjax', category: 'diagram-math' },
    { pkg: 'mathjax-full', label: 'mathjax-full', category: 'diagram-math' },
    { pkg: 'mermaid', label: 'mermaid', category: 'diagram-math' },
    { pkg: 'reactflow', label: 'reactflow', category: 'diagram-math' },
    { pkg: '@xyflow/react', label: '@xyflow/react', category: 'diagram-math' },
    { pkg: '@antv/x6', label: '@antv/x6', category: 'diagram-math' },
    { pkg: '@antv/g6', label: '@antv/g6', category: 'diagram-math' },
    // 动效 / 3D / 轮播
    { pkg: 'lottie-web', label: 'lottie-web', category: 'motion-3d-carousel' },
    { pkg: 'lottie-react', label: 'lottie-react', category: 'motion-3d-carousel' },
    { prefix: '@rive-app/', label: '@rive-app', category: 'motion-3d-carousel' },
    { prefix: '@splinetool/', label: '@splinetool', category: 'motion-3d-carousel' },
    { pkg: 'three', label: 'three', category: 'motion-3d-carousel' },
    { pkg: 'gsap', label: 'gsap', category: 'motion-3d-carousel' },
    { pkg: 'swiper', label: 'swiper', category: 'motion-3d-carousel' },
    { pkg: 'animate.css', label: 'animate.css', category: 'motion-3d-carousel' },
    // 地图引擎
    { prefix: '@amap/', label: '@amap', category: 'maps' },
    { pkg: 'mapbox-gl', label: 'mapbox-gl', category: 'maps' },
    { pkg: 'leaflet', label: 'leaflet', category: 'maps' },
    { pkg: '@react-google-maps/api', label: '@react-google-maps/api', category: 'maps' },
    // 富文本 / Markdown
    { prefix: '@tiptap/', label: '@tiptap', category: 'rich-text' },
    { prefix: 'prosemirror-', label: 'prosemirror', category: 'rich-text' },
    { pkg: 'quill', label: 'quill', category: 'rich-text' },
    { pkg: 'vditor', label: 'vditor', category: 'rich-text' },
    { pkg: 'marked', label: 'marked', category: 'rich-text' },
    { pkg: 'markdown-it', label: 'markdown-it', category: 'rich-text' },
    // 复杂网格 / 日历 / PDF
    { prefix: 'ag-grid', label: 'ag-grid', category: 'grid-calendar-pdf' },
    { pkg: 'handsontable', label: 'handsontable', category: 'grid-calendar-pdf' },
    { pkg: '@visactor/vtable', label: '@visactor/vtable', category: 'grid-calendar-pdf' },
    { prefix: '@fullcalendar/', label: '@fullcalendar', category: 'grid-calendar-pdf' },
    { pkg: 'pdfjs-dist', label: 'pdfjs-dist', category: 'grid-calendar-pdf' },
  ];

  const domainLibraries = [];
  const domainLibrariesByCategory = {};
  for (const rule of DOMAIN_PKG_RULES) {
    const matched = rule.pkg ? has(rule.pkg) : rule.prefix ? hasPrefix(rule.prefix) : false;
    if (matched) {
      if (!domainLibraries.includes(rule.label)) domainLibraries.push(rule.label);
      if (!domainLibrariesByCategory[rule.category]) domainLibrariesByCategory[rule.category] = [];
      if (!domainLibrariesByCategory[rule.category].includes(rule.label)) {
        domainLibrariesByCategory[rule.category].push(rule.label);
      }
    }
  }

  return {
    projectName: pkg.name || null,
    frameworks: frameworks.length > 0 ? frameworks : ['Unknown'],
    uiLibraries: uiLibraries.length > 0 ? uiLibraries : ['Custom / Native'],
    styling,
    fonts,
    icons,
    chartLibraries,
    domainLibraries,
    domainLibrariesByCategory,
  };
}

/**
 * 将扫描出的框架/UI 库/样式信息确定性映射为 MDSS 标准技术栈 ID。
 * 优先级：Next.js -> React+AntD -> Vue+Element Plus -> Vue+Ant Design Vue -> Vue+Tailwind -> React+Tailwind -> html
 */
function inferMdssStack(detectedStack) {
  const frameworks = detectedStack?.frameworks || [];
  const uiLibraries = detectedStack?.uiLibraries || [];
  const hasFw = (name) => frameworks.includes(name);
  const hasUi = (keyword) => uiLibraries.some((u) => u.toLowerCase().includes(keyword));

  if (hasFw('Next.js')) return 'nextjs';
  if (hasFw('React') && hasUi('ant design')) return 'react-antd';
  if ((hasFw('Vue') || hasFw('Nuxt')) && hasUi('element')) return 'vue-element-plus';
  if ((hasFw('Vue') || hasFw('Nuxt')) && hasUi('ant design')) return 'vue-antd';
  if (hasFw('Vue') || hasFw('Nuxt')) return 'vue-tailwind';
  if (hasFw('React')) return 'react-tailwind';
  if (frameworks.length === 1 && frameworks[0] === 'Unknown') return 'html';
  return 'react-tailwind';
}

function scanCssVariables(repoDir, maxFiles = 40) {
  const cssVars = {};
  const cssFiles = [];

  const walk = (dir, depth = 0) => {
    if (depth > 5 || cssFiles.length >= maxFiles) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, depth + 1);
      } else if (/\.(css|scss|less)$/i.test(entry.name)) {
        cssFiles.push(full);
      }
    }
  };
  walk(repoDir);

  for (const file of cssFiles) {
    const raw = fs.readFileSync(file, 'utf8');
    for (const m of raw.matchAll(/(--[a-zA-Z0-9_-]+)\s*:\s*([^;}{]+);/g)) {
      const name = m[1].trim();
      const val = m[2].trim();
      if (!cssVars[name] && val.length < 120) {
        cssVars[name] = val;
      }
    }
  }

  return {
    scannedCssFiles: cssFiles.length,
    cssVariablesCount: Object.keys(cssVars).length,
    sampleVariables: Object.fromEntries(Object.entries(cssVars).slice(0, 30)),
  };
}

function scanExistingComponents(repoDir, maxItems = 60) {
  const candidateRoots = [
    path.join(repoDir, 'src', 'components'),
    path.join(repoDir, 'components'),
    path.join(repoDir, 'src', 'blocks'),
  ].filter((p) => fs.existsSync(p));

  const components = [];
  const walk = (dir) => {
    if (components.length >= maxItems) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.(tsx|jsx|vue|svelte)$/i.test(entry.name) && !/\.stories\.|\.test\.|\.spec\./i.test(entry.name)) {
        const rel = path.relative(repoDir, full).replace(/\\/g, '/');
        const base = entry.name.replace(/\.(tsx|jsx|vue|svelte)$/i, '');
        components.push({ name: base, path: rel });
      }
    }
  };
  candidateRoots.forEach((r) => walk(r));
  return components.sort((a, b) => a.path.localeCompare(b.path));
}

/**
 * 扫描存量前端仓库，并可选一键在目标仓库生成 .design-pack/ 宿主复用档案
 */
function scanRepository(repoDir, { emitPack = false } = {}) {
  const absRepo = path.resolve(process.cwd(), repoDir);
  if (!fs.existsSync(absRepo) || !fs.statSync(absRepo).isDirectory()) {
    throw new Error(`目标仓库目录不存在: ${repoDir}`);
  }

  const pkgPath = path.join(absRepo, 'package.json');
  const pkg = fs.existsSync(pkgPath) ? JSON.parse(fs.readFileSync(pkgPath, 'utf8')) : {};
  const stack = detectStackFromPackageJson(pkg);
  const mdssStack = inferMdssStack(stack);
  const cssInfo = scanCssVariables(absRepo);
  const components = scanExistingComponents(absRepo);

  const detectedCharts = stack.chartLibraries || [];
  const charting = {
    library: detectedCharts.length > 0 ? detectedCharts[0] : 'echarts',
    detectedLibraries: detectedCharts,
    isFallback: detectedCharts.length === 0,
    source: 'package.json',
  };

  const profile = {
    scannedAt: todayStr(),
    repoName: stack.projectName || path.basename(absRepo),
    mode: 'brownfield',
    mdssStack,
    stack,
    charting,
    css: cssInfo,
    existingComponentsCount: components.length,
    existingComponents: components,
  };

  let emittedDir = null;
  if (emitPack) {
    emittedDir = path.join(absRepo, '.design-pack');
    fs.mkdirSync(emittedDir, { recursive: true });

    fs.writeFileSync(
      path.join(emittedDir, 'repo-profile.json'),
      JSON.stringify(profile, null, 2) + '\n',
      'utf8'
    );

    const compRows = components.length > 0
      ? components.map((c) => `| \`${c.name}\` | \`${c.path}\` |`).join('\n')
      : '| （未扫描到 `src/components/` 组件，可直接复用宿主 UI 库） | - |';

    const chartSummaryText = detectedCharts.length > 0
      ? `宿主已有图表库：\`${detectedCharts.join('`, `')}\`（预览时可附加 \`--repo ${absRepo}\` 直接复用宿主 \`node_modules\`）`
      : '未探测到已有图表库 → 默认使用 MDSS 预置的 **`echarts`** 轻量封装（严禁手写纯 SVG 造统计图表）';

    const fontsSummaryText = (stack.fonts && stack.fonts.length > 0)
      ? `宿主字体包：\`${stack.fonts.join('`, `')}\``
      : '未检测到专用字体包（沿用产品 `generated/fonts.css` 与系统字体栈）';
    const iconsSummaryText = (stack.icons && stack.icons.length > 0)
      ? `宿主图标库：\`${stack.icons.join('`, `')}\`（优先复用，不强切陌生图标库）`
      : '未检测到显式图标库依赖';
    const domainSummaryText = (stack.domainLibraries && stack.domainLibraries.length > 0)
      ? `宿主垂直领域库：\`${stack.domainLibraries.join('`, `')}\`（预览时附加 \`--repo ${absRepo}\` 直接复用，严禁手写替代）`
      : '未检测到额外垂直领域库';

    const hostComponentsMd = [
      `# ${profile.repoName} — 宿主仓库已有组件与样式清单`,
      '',
      `> 扫描日期：${todayStr()} | 接入模式：存量老项目复用（Brownfield）`,
      `> 技术栈：${stack.frameworks.join(' + ')} | UI 库：${stack.uiLibraries.join(', ')} | 样式：${stack.styling.join(', ')} | 图标库：${stack.icons.length > 0 ? stack.icons.join(', ') : '未检测到'} | 图表库：${detectedCharts.length > 0 ? detectedCharts.join(', ') : '未检测到（默认 echarts）'} | MDSS 推荐栈：\`--stack ${mdssStack}\``,
      '',
      '## 铁律：优先复用宿主，严禁强塞陌生组件库',
      `- 本仓库已采用 **${stack.uiLibraries.join(' / ')}** 与 **${stack.styling.join(' / ')}**，新增业务页面必须优先调用下表既有组件与宿主 UI 库，严禁引入冲突的第二套组件体系。`,
      `- **字体与图标复用**：${fontsSummaryText}；${iconsSummaryText}。`,
      `- **图表组件铁律**：${chartSummaryText}。仅极简微指示器（单行进度条、3~5 段占比条）允许纯 HTML/CSS。`,
      `- **垂直领域库复用**：${domainSummaryText}。`,
      `- 本仓库共扫描到 **${cssInfo.cssVariablesCount}** 个 CSS 自定义变量，新增样式优先复用既有变量。`,
      '',
      '## 既有组件清单（采样前 60 项）',
      '| 组件名 | 仓库相对路径 |',
      '|---|---|',
      compRows,
      '',
    ].join('\n');

    fs.writeFileSync(path.join(emittedDir, 'host-components.md'), hostComponentsMd, 'utf8');

    const hostRulesMd = [
      `# ${profile.repoName} — 存量项目增量建页规矩 (.design-pack/rules.md)`,
      '',
      '1. **复用优先**：先查 `.design-pack/host-components.md` 和宿主 UI 库（' + stack.uiLibraries.join(' / ') + '），不重复造轮子。',
      '2. **图表库优先，严禁手写 SVG 统计图表**：' + (detectedCharts.length > 0
        ? `优先使用宿主已有图表库（${detectedCharts.join(' / ')}），预览时通过 \`preview-page.js --repo <宿主目录>\` 挂载宿主依赖。`
        : '宿主未安装图表库时，默认使用 MDSS 预置的 `echarts` 轻量封装，并套用产品 Color Tokens（除非源站图表写死固定色盘）。'),
      '3. **遵守通用 B 端手艺**：依然遵守单页唯一 Primary 主按钮、金额等宽右对齐、数据页配骨架屏与空状态、禁止 AI 廉价紫渐变与 Emoji 图标。',
      '4. **增量沉淀**：验收中发现本仓库特有习惯，直接追加到本文件，越用越顺手。',
      '',
    ].join('\n');

    fs.writeFileSync(path.join(emittedDir, 'rules.md'), hostRulesMd, 'utf8');
  }

  return { profile, emittedDir };
}

/**
 * 异步深度扫描存量前端仓库（支持本地目录与 Gitee Remote MCP / v5 树索引）
 * 可选同步至 MDSS 产品档案（--sync-product <id>）。
 */
async function scanRepositoryAsync(target, opts = {}) {
  const {
    ref = null,
    subpath = '',
    deep = false,
    maxFiles = 60,
    emitPack = false,
    syncProduct = null,
    productsRoot = null,
    force = false,
    token = null,
    mcpUrl = null,
    apiBaseUrl = null,
    storybookUrl = null,
    storybookProbe = undefined,
    proxy = null,
  } = opts;
  const resolvedStorybookProbe =
    storybookProbe !== undefined && storybookProbe !== null
      ? Boolean(storybookProbe)
      : Boolean(storybookUrl);

  const { parseRepoTarget, createRepoProvider } = require('./lib/repo-provider.js');
  const parsed = parseRepoTarget(target, { ref, subpath });

  // 非深度且纯本地无 subpath / syncProduct / storybookUrl 时，沿用原有极速同步扫描路径，100% 向后兼容
  if (parsed.providerType === 'local' && !deep && !subpath && !syncProduct && !storybookUrl) {
    return scanRepository(target, { emitPack });
  }

  const provider = createRepoProvider(target, {
    ref,
    subpath,
    maxFiles,
    token,
    mcpUrl,
    apiBaseUrl,
  });

  // L1：若传入 --storybook-url，先拉取轻量 /index.json 以参与双指纹（commitSha + catalogHash）快检
  let storybookCatalog = null;
  if (storybookUrl) {
    const { fetchStorybookIndex } = require('./lib/storybook-provider.js');
    try {
      storybookCatalog = await fetchStorybookIndex(storybookUrl, { proxy });
    } catch (err) {
      err.code = err.code || 'SOURCE_UNREACHABLE';
      err.sourceType = 'storybook';
      throw err;
    }
  }

  // 双指纹增量快速短路：在拉取树与文件前先比对远端 commitSha 与 Storybook catalogHash，均未变化则跳过全量网络读取
  if (syncProduct && !force) {
    const meta = await provider.getMeta();
    const normalizedId = String(syncProduct).trim().toLowerCase();
    const resolvedProductsDir = productsRoot
      ? path.resolve(process.cwd(), productsRoot)
      : path.join(path.resolve(__dirname, '..'), 'products');
    const packDir = path.join(resolvedProductsDir, normalizedId);
    const existingProfilePath = path.join(packDir, 'source', 'repo-profile.json');
    if (meta && meta.commitSha && fs.existsSync(existingProfilePath)) {
      try {
        const cached = JSON.parse(fs.readFileSync(existingProfilePath, 'utf8'));
        const sameSha = cached && cached.commitSha === meta.commitSha;
        const sameSubpath = (cached && (cached.subpath || null)) === (meta.subpath || null);
        const sameUrl = !cached.canonicalUrl || cached.canonicalUrl === meta.canonicalUrl;
        const cachedCatalogHash =
          (cached && cached.externalStorybook && cached.externalStorybook.catalogHash) || null;
        const cachedProbedCount =
          (cached && cached.externalStorybook && Number(cached.externalStorybook.probedCount)) || 0;
        const sameCatalog = storybookCatalog
          ? cachedCatalogHash === storybookCatalog.catalogHash
          : true;
        const probeSatisfied = !resolvedStorybookProbe || cachedProbedCount > 0;
        if (sameSha && sameSubpath && sameUrl && sameCatalog && probeSatisfied) {
          const cachedStack = cached.stack || {
            frameworks: ['Unknown'],
            uiLibraries: ['Custom / Native'],
            styling: ['Standard CSS'],
            chartLibraries: [],
          };
          const cachedCharts = cachedStack.chartLibraries || [];
          return {
            profile: {
              scannedAt: cached.syncedAt || todayStr(),
              repoName: (cached.activePackage && cached.activePackage.name) || cached.repoName || parsed.repo,
              canonicalUrl: cached.canonicalUrl || meta.canonicalUrl,
              provider: meta.provider,
              ref: meta.ref,
              commitSha: meta.commitSha,
              subpath: meta.subpath,
              mode: 'brownfield',
              mdssStack: cached.mdssStack || 'html',
              compositeStackLabel: cached.compositeStackLabel || cached.mdssStack || 'html',
              stack: cachedStack,
              charting: {
                library: cachedCharts.length > 0 ? cachedCharts[0] : 'echarts',
                detectedLibraries: cachedCharts,
                isFallback: cachedCharts.length === 0,
                source: 'cached-repo-profile',
              },
              css: {
                scannedCssFiles: (cached.tokenStats && cached.tokenStats.scannedStyleFiles) || 0,
                cssVariablesCount:
                  ((cached.tokenStats && cached.tokenStats.totalLightTokens) || 0) +
                  ((cached.tokenStats && cached.tokenStats.totalDarkTokens) || 0),
                sampleVariables: {},
              },
              existingComponentsCount: 0,
              existingComponents: [],
              storybook: cached.storybook || { detected: false, storyCount: 0, coveredComponents: [] },
              externalStorybook: cached.externalStorybook || null,
              coverage: cached.coverage || {},
            },
            deepResult: null,
            storybookCatalog,
            emittedDir: null,
            syncResult: {
              productId: normalizedId,
              packDir,
              skipped: true,
              reason: storybookCatalog ? 'unchanged_commit_and_storybook' : 'unchanged_commit',
              commitSha: meta.commitSha,
              catalogHash: storybookCatalog ? storybookCatalog.catalogHash : null,
              fastPath: true,
            },
          };
        }
      } catch {
        // 忽略损坏缓存，继续正常全量提取
      }
    }
  }

  const { runAllExtractors } = require('./lib/repo-extractors.js');
  const deepResult = await runAllExtractors(provider, { subpath, maxFiles });

  // 远程仓库 Fail-Fast 守卫：若远程仓索引出 0 个可读文件（多因 403 缺令牌 / 404 分支或子包不存在 / 网络不可达），立即阻断而非落盘空壳
  if (parsed.providerType !== 'local' && (!deepResult || Number(deepResult.totalIndexedFiles || 0) === 0)) {
    const err = new Error(
      `远程仓库 "${parsed.canonicalUrl}"（ref=${ref || 'default'}${subpath ? `, subpath=${subpath}` : ''}）读取到 0 个有效文件，可能原因：缺少只读令牌 GITEE_ACCESS_TOKEN、无仓库访问权限(403)、分支或子包路径不存在(404)`
    );
    err.code = 'SOURCE_UNREACHABLE';
    err.sourceType = 'repo';
    throw err;
  }

  // L2 + L3（默认开启，可由 --no-storybook-probe 跳过）：将 Storybook 目录与仓库 *.stories.tsx / types.ts 联动补齐并采样真实样式
  let storybookEnrichStats = null;
  if (storybookCatalog) {
    const { enrichCatalogFromRepo, probeStorybookComponents } = require('./lib/storybook-provider.js');
    storybookEnrichStats = await enrichCatalogFromRepo(storybookCatalog, provider, { subpath });
    if (resolvedStorybookProbe) {
      await probeStorybookComponents(storybookCatalog, { proxy });
    }
    deepResult.storybookCatalog = storybookCatalog;
    deepResult.coverage = {
      ...(deepResult.coverage || {}),
      externalStorybook: {
        status: storybookCatalog.totalComponents > 0 ? 'ok' : 'empty',
        count: storybookCatalog.totalComponents,
        stories: storybookCatalog.totalStories,
        enrichedFromRepo: storybookEnrichStats.enrichedCount,
        propsRecovered: storybookEnrichStats.propsRecoveredCount,
        probedStyles: (storybookCatalog.probedStyles || []).length,
      },
    };
  }

  const stack = deepResult.workspace.stack;
  const detectedCharts = stack.chartLibraries || [];
  const profile = {
    scannedAt: todayStr(),
    repoName:
      (deepResult.workspace.activePackage && deepResult.workspace.activePackage.name) ||
      deepResult.meta.repoName ||
      parsed.repo,
    canonicalUrl: deepResult.meta.canonicalUrl,
    provider: deepResult.meta.provider,
    ref: deepResult.meta.ref,
    commitSha: deepResult.meta.commitSha,
    subpath: deepResult.meta.subpath,
    mode: 'brownfield',
    mdssStack: deepResult.workspace.mdssStack,
    compositeStackLabel: deepResult.workspace.compositeStackLabel,
    stack,
    charting: {
      library: detectedCharts.length > 0 ? detectedCharts[0] : 'echarts',
      detectedLibraries: detectedCharts,
      isFallback: detectedCharts.length === 0,
      source: 'package.json',
    },
    css: {
      scannedCssFiles: deepResult.tokens.scannedStyleFiles,
      cssVariablesCount: deepResult.tokens.totalLightTokens + deepResult.tokens.totalDarkTokens,
      sampleVariables: Object.fromEntries(
        Object.entries(deepResult.tokens.rawTokens || {})
          .slice(0, 30)
          .map(([k, v]) => [k, v.resolved || v.raw])
      ),
    },
    existingComponentsCount: deepResult.components.totalComponents,
    existingComponents: (deepResult.components.components || []).slice(0, 60).map((c) => ({
      name: c.name,
      path: c.file,
      hasStory: c.hasStory,
    })),
    routesCount: deepResult.routes.totalRoutes,
    storybook: deepResult.components.storybook,
    externalStorybook: storybookCatalog
      ? {
          storybookUrl: storybookCatalog.storybookUrl,
          catalogHash: storybookCatalog.catalogHash,
          totalComponents: storybookCatalog.totalComponents,
          totalStories: storybookCatalog.totalStories,
          enrichedFromRepo: storybookEnrichStats ? storybookEnrichStats.enrichedCount : 0,
          propsRecovered: storybookEnrichStats ? storybookEnrichStats.propsRecoveredCount : 0,
        }
      : null,
    coverage: deepResult.coverage,
  };

  let emittedDir = null;
  if (emitPack && parsed.providerType === 'local' && parsed.localPath) {
    const legacy = scanRepository(parsed.localPath, { emitPack: true });
    emittedDir = legacy.emittedDir;
  }

  let syncResult = null;
  if (syncProduct) {
    const { syncRepoToProduct } = require('./lib/sync-repo-to-product.js');
    syncResult = syncRepoToProduct({
      productId: syncProduct,
      scanResult: deepResult,
      storybookCatalog,
      ...(productsRoot ? { productsDir: path.resolve(process.cwd(), productsRoot) } : {}),
      force: Boolean(force),
      secretToken: provider._token || null,
    });
  }

  return {
    profile,
    deepResult,
    storybookCatalog,
    emittedDir,
    syncResult,
  };
}

if (require.main === module) {
  (async () => {
    try {
      const args = process.argv.slice(2);
      if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
        console.log(`
🔍 MDSS Scan Repo — 存量前端仓库扫描与反向补料引擎 (Brownfield)

用法:
  node scripts/scan-repo.js --repo <本地路径|Gitee URL> [选项]

选项:
  --repo, -r <target>     本地目录或 Gitee URL (如 https://gitee.com/owner/repo.git)
  --ref <branch>          远程分支/标签/Commit（默认仓库主分支）
  --subpath <dir>         聚焦 Monorepo 子包目录（如 packages/gitee-community-web）
  --deep                  启用 5 维深度提取（多包/Token解引用/组件接口/路由/规范指针）
  --max-files <n>         单次最大读取文件配额（默认 60）
  --sync-product <id>     将提取结果反向同步至指定产品档案包
  --storybook-url <url>   直连官方在线 Storybook（读取 /index.json + 联动仓库 Story 规范 + 默认开启 L3 样式与聚焦态实测）
  --storybook-probe       显式开启 L3 无头浏览器采样核心原子真实样式与聚焦态（传入 --storybook-url 时默认已开启）
  --no-storybook-probe    跳过 L3 无头浏览器采样（适用于离线/极速场景）
  --proxy <url>           可选代理地址（如 http://127.0.0.1:1082，用于访问内网 Storybook）
  --products-root <dir>   自定义产品档案根目录（默认 MDSS/products，可用于沙箱验证）
  --force                 忽略 commitSha / catalogHash 增量缓存强制重新同步
  --emit-pack             在本地目标项目根目录生成 .design-pack/ 复用档案
  --json                  以 JSON 格式输出完整结果
`);
        process.exit(0);
      }

      let repoTarget = null;
      let ref = null;
      let subpath = '';
      let deep = false;
      let maxFiles = 60;
      let syncProduct = null;
      let productsRoot = null;
      let force = false;
      let emitPack = false;
      let asJson = false;
      let storybookUrl = null;
      let storybookProbe = undefined;
      let proxy = null;

      for (let i = 0; i < args.length; i++) {
        if (args[i] === '--repo' || args[i] === '-r') repoTarget = args[++i];
        else if (args[i] === '--ref') ref = args[++i];
        else if (args[i] === '--subpath') subpath = args[++i];
        else if (args[i] === '--deep') deep = true;
        else if (args[i] === '--max-files') maxFiles = Math.max(1, parseInt(args[++i], 10) || 60);
        else if (args[i] === '--sync-product') syncProduct = args[++i];
        else if (args[i] === '--storybook-url') storybookUrl = args[++i];
        else if (args[i] === '--storybook-probe') storybookProbe = true;
        else if (args[i] === '--no-storybook-probe') storybookProbe = false;
        else if (args[i] === '--proxy') proxy = args[++i];
        else if (args[i] === '--products-root') productsRoot = args[++i];
        else if (args[i] === '--force') force = true;
        else if (args[i] === '--emit-pack') emitPack = true;
        else if (args[i] === '--json') asJson = true;
        else if (!args[i].startsWith('-') && !repoTarget) repoTarget = args[i];
      }

      if (!repoTarget) throw new Error('请通过 --repo <项目目录或 Gitee URL> 指定要扫描的前端仓库');

      const res = await scanRepositoryAsync(repoTarget, {
        ref,
        subpath,
        deep,
        maxFiles,
        emitPack,
        syncProduct,
        productsRoot,
        force,
        storybookUrl,
        storybookProbe,
        proxy,
      });

      if (asJson) {
        console.log(JSON.stringify(res, null, 2));
        return;
      }

      const { profile, emittedDir, syncResult } = res;
      console.log(`\n🔍 存量仓库扫描完成: ${profile.repoName}`);
      console.log('====================================================');
      if (profile.canonicalUrl) console.log(`- 仓库地址: ${profile.canonicalUrl}${profile.ref ? ` @ ${profile.ref}` : ''}${profile.subpath ? ` (${profile.subpath})` : ''}`);
      if (profile.commitSha) console.log(`- Commit SHA: ${profile.commitSha.slice(0, 12)}`);
      console.log(`- 框架栈: ${profile.stack.frameworks.join(' + ')}`);
      console.log(`- 已有 UI 库: ${profile.stack.uiLibraries.join(', ')}`);
      console.log(`- 样式方案: ${profile.stack.styling.join(', ')}`);
      console.log(`- 已有图表库: ${profile.stack.chartLibraries.length > 0 ? profile.stack.chartLibraries.join(', ') : '未检测到（默认 echarts）'}`);
      console.log(`- MDSS 推荐输出栈: --stack ${profile.mdssStack}`);
      console.log(`- 扫描到样式变量: ${profile.css.cssVariablesCount} 个（来自 ${profile.css.scannedCssFiles} 个样式文件）`);
      console.log(`- 扫描到已有组件: ${profile.existingComponentsCount} 个${profile.storybook && profile.storybook.detected ? `（Storybook 覆盖 ${profile.storybook.coveredComponents.length} 个）` : ''}`);
      if (typeof profile.routesCount === 'number') {
        console.log(`- 扫描到路由条目: ${profile.routesCount} 条`);
      }
      if (profile.externalStorybook) {
        console.log(`- 官方 Storybook 真源: ${profile.externalStorybook.storybookUrl} (${profile.externalStorybook.totalComponents} 组件 / ${profile.externalStorybook.totalStories} Stories, 源码补齐 ${profile.externalStorybook.enrichedFromRepo || 0} 个 / 恢复 Props ${profile.externalStorybook.propsRecovered || 0} 个)`);
      }
      if (syncResult) {
        if (syncResult.skipped) {
          console.log(`- ⏭️  增量跳过同步 (${syncResult.productId}): ${syncResult.reason || 'unchanged_commit'} (${String(syncResult.commitSha || '').slice(0, 12)})，加 --force 可强制重同步`);
        } else {
          console.log(`- ✅ 已反向同步至产品档案: ${syncResult.packDir}`);
          console.log(`  · 自动定栈: ${syncResult.defaultStack || '(未变更)'}`);
          console.log(`  · Token 合并: 升级 ${syncResult.mergeReport.applied.length} 项, 保护人工锁定 ${syncResult.mergeReport.conflicts.length} 项, 漂移预警 ${syncResult.driftWarnings.length} 项`);
          if (Array.isArray(syncResult.promotedToOfficial) && syncResult.promotedToOfficial.length > 0) {
            console.log(`  · 🎓 检测到 ${syncResult.promotedToOfficial.length} 个本地孵化组件已被官方 Storybook 收录: ${syncResult.promotedToOfficial.map((p) => `${p.localComponent} -> ${p.officialTitle}`).join(', ')}`);
          }
        }
      } else if (emittedDir) {
        console.log(`- ✅ 已在目标项目生成宿主复用档案: ${emittedDir}`);
      } else {
        console.log(`- 💡 提示: 追加 --deep --sync-product <产品ID> 可将真实组件/Token/路由反向同步至产品档案`);
      }
      console.log('');
    } catch (err) {
      if (err && err.code === 'SOURCE_UNREACHABLE') {
        console.error(`\n🛑 [STOP_AND_ASK_USER] 指定的参考源不可用（${err.sourceType || 'source'}），扫描已立即终止！`);
        console.error(`   失败原因: ${err.message}`);
        console.error('⚠️  Agent 必须立即停止后续同步与生页流程，第一时间向用户汇报上述错误并请用户确认下一步（提供令牌/修正分支或地址/放弃该源）。\n');
        process.exit(2);
      }
      console.error(`❌ 扫描失败: ${err.message}`);
      process.exit(1);
    }
  })();
}

module.exports = {
  detectStackFromPackageJson,
  inferMdssStack,
  scanRepository,
  scanRepositoryAsync,
};
