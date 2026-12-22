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

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
      console.log(`
🔍 MDSS Scan Repo — 存量前端老项目扫描器 (Brownfield)

用法:
  node scripts/scan-repo.js --repo <项目路径> [--emit-pack] [--json]

说明:
  - 自动识别框架 (React/Vue/Next/Nuxt)、既有 UI 库 (AntD/Element/MUI/Radix)、CSS 变量与已有组件；
  - 加上 --emit-pack 会在目标项目根目录生成 .design-pack/ 复用档案。
`);
      process.exit(0);
    }

    let repoDir = null;
    let emitPack = false;
    let asJson = false;

    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--repo' || args[i] === '-r') repoDir = args[++i];
      else if (args[i] === '--emit-pack') emitPack = true;
      else if (args[i] === '--json') asJson = true;
      else if (!args[i].startsWith('-') && !repoDir) repoDir = args[i];
    }

    if (!repoDir) throw new Error('请通过 --repo <项目目录> 指定要扫描的前端仓库');

    const { profile, emittedDir } = scanRepository(repoDir, { emitPack });
    if (asJson) {
      console.log(JSON.stringify({ profile, emittedDir }, null, 2));
      return;
    }

    console.log(`\n🔍 存量仓库扫描完成: ${profile.repoName}`);
    console.log('====================================================');
    console.log(`- 框架栈: ${profile.stack.frameworks.join(' + ')}`);
    console.log(`- 已有 UI 库: ${profile.stack.uiLibraries.join(', ')}`);
    console.log(`- 样式方案: ${profile.stack.styling.join(', ')}`);
    console.log(`- 已有图表库: ${profile.stack.chartLibraries.length > 0 ? profile.stack.chartLibraries.join(', ') : '未检测到（默认 echarts）'}`);
    console.log(`- MDSS 推荐输出栈: --stack ${profile.mdssStack}`);
    console.log(`- 扫描到 CSS 变量: ${profile.css.cssVariablesCount} 个（来自 ${profile.css.scannedCssFiles} 个样式文件）`);
    console.log(`- 扫描到已有组件: ${profile.existingComponentsCount} 个`);
    if (emittedDir) {
      console.log(`- ✅ 已在目标项目生成宿主复用档案: ${emittedDir}`);
    } else {
      console.log(`- 💡 提示: 追加 --emit-pack 可直接在目标项目生成 .design-pack/ 供 AI 复用`);
    }
    console.log('');
  } catch (err) {
    console.error(`❌ 扫描失败: ${err.message}`);
    process.exit(1);
  }
}

module.exports = {
  detectStackFromPackageJson,
  inferMdssStack,
  scanRepository,
};
