#!/usr/bin/env node

/**
 * MDSS 远程资源复用全链路专项测试（零浏览器启动、零外网依赖）
 * ============================================================
 * 覆盖范围：
 *   1. Playwright 网络层被动嗅探器 & 远程样式表分类 & 跨域 CSS @font-face 解析
 *   2. Webfonts 全链路（Next.js hash 归一化、中文开源字体白名单、去重保留 latin/中文分片、
 *      compile-pack 4 个 Bug 修复、.storybook/preview.ts 自动补齐）
 *   3. Icon Fonts 防破坏保护 + 图标库识别扩展 + 跨域外部 SVG Sprite 缓存/Node 回退
 *   4. preview-page.js 动态远程字体/Favicon 注入 + html 栈 fonts.css 拷贝与静态托管闭环
 *   5. 视觉媒体防盗链探测（hotlink-ok vs blocked-403-or-cors vs unreachable）+ 外部功能 CSS 放宽登记
 *   6. 垂直领域库四信号探测（6 大领域 + Leaflet 防误报 + 静态 HTML 回退）
 *   7. scan-repo.js Brownfield 字体/图标/领域库对称扩展扫描
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

const {
  normalizeFontFamilyName,
  normalizeFontStack,
  isIconFontFamily,
  classifyFontFamily,
  parseFontFacesFromCss,
  dedupeAndPrioritizeFontFaces,
  createNetworkAssetSniffer,
  classifyRemoteStylesheet,
  resolveExternalSpriteXml,
  detectDomainLibrariesFromSignals,
  detectDomainLibrariesFromHtml,
  probeHotlinkAccess,
} = require('./browser-probe.js');

const {
  isGoogleFontFamily,
  normalizeFontMatchKey,
  inferFontWeightAndStyleFromFilename,
  syncStorybookPreviewFontsImport,
  renderFontsCss,
} = require('./compile-pack.js');

const {
  detectIconLibraryFromSignals,
  analyzeHtmlAndCss,
} = require('./onboard-product.js');

const {
  resolveFaviconHref,
  buildRemoteAssetHeadTags,
  buildStaticHtmlPreview,
  startStaticHtmlServer,
} = require('./preview-page.js');

const {
  detectStackFromPackageJson,
  scanRepository,
} = require('./scan-repo.js');

let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (cond) {
    passed += 1;
    console.log(`  ✅ PASS: ${msg}`);
  } else {
    failed += 1;
    console.error(`  ❌ FAIL: ${msg}`);
  }
}

function httpGetText(url) {
  return new Promise((resolve, reject) => {
    http
      .get(url, (res) => {
        let body = '';
        res.on('data', (c) => { body += c; });
        res.on('end', () => resolve({ status: res.statusCode, body, headers: res.headers }));
      })
      .on('error', reject);
  });
}

async function runTests() {
  console.log('====================================================');
  console.log('🚀 开始执行 MDSS 远程资源复用全链路专项测试（无浏览器模式）');
  console.log('====================================================\n');

  // ------------------------------------------------------------------
  // [1/7] 网络层被动嗅探器 & 样式表分类 & 跨域 CSS @font-face 解析
  // ------------------------------------------------------------------
  console.log('[1/7] 测试网络层被动嗅探器与远程样式表分类...');
  {
    const sniffer = createNetworkAssetSniffer();
    const mkRes = ({ url, status = 200, type = 'other', contentType = '', text = '' }) => ({
      url: () => url,
      status: () => status,
      request: () => ({ resourceType: () => type }),
      headers: () => ({ 'content-type': contentType }),
      text: async () => text,
    });

    await sniffer.recordResponse(mkRes({
      url: 'https://fonts.gstatic.com/s/inter/v18/inter.woff2',
      type: 'font',
      contentType: 'font/woff2',
    }));
    await sniffer.recordResponse(mkRes({
      url: 'https://cdn.example.com/fonts/custom.css',
      type: 'stylesheet',
      contentType: 'text/css; charset=utf-8',
      text: '@font-face { font-family: "HarmonyOS Sans"; font-weight: 500; src: url("./harmony-500.woff2") format("woff2"); }',
    }));
    await sniffer.recordResponse(mkRes({
      url: 'https://cdn.example.com/icons/sprite.svg',
      type: 'fetch',
      contentType: 'image/svg+xml',
      text: '<svg xmlns="http://www.w3.org/2000/svg"><symbol id="icon-home" viewBox="0 0 24 24"><path d="M3 12l9-9 9 9"/></symbol></svg>',
    }));
    await sniffer.recordResponse(mkRes({
      url: 'https://cdn.example.com/anim/hero-lottie.json',
      type: 'xhr',
      contentType: 'application/json',
      text: '{"v":"5.7.4","layers":[]}',
    }));
    await sniffer.recordResponse(mkRes({
      url: 'https://cdn.example.com/404.woff2',
      status: 404,
      type: 'font',
      contentType: 'font/woff2',
    }));

    const summary = sniffer.getSummary();
    assert(summary.fonts.length === 1 && summary.fonts[0].url.includes('inter.woff2'), '被动嗅探收集成功字体并过滤 404');
    assert(summary.stylesheets.length === 1 && Boolean(sniffer.getStylesheetText('https://cdn.example.com/fonts/custom.css')), '被动嗅探缓存跨域样式表文本');
    assert(Boolean(sniffer.getSvgText('https://cdn.example.com/icons/sprite.svg')), '被动嗅探缓存外部 SVG Sprite 文本');
    assert(summary.lottieJsons.length === 1, '被动嗅探识别 Lottie JSON 动画资源');

    const parsedFaces = parseFontFacesFromCss(
      sniffer.getStylesheetText('https://cdn.example.com/fonts/custom.css'),
      'https://cdn.example.com/fonts/custom.css'
    );
    assert(
      parsedFaces.length === 1 &&
        parsedFaces[0].family === 'HarmonyOS Sans' &&
        parsedFaces[0].srcUrls[0].url === 'https://cdn.example.com/fonts/harmony-500.woff2',
      'parseFontFacesFromCss 正确解析跨域 CSS 中的 @font-face 并绝对化相对 URL'
    );

    assert(classifyRemoteStylesheet('https://fonts.googleapis.com/css2?family=Inter') === 'font', 'Google Fonts 分类为 font');
    assert(classifyRemoteStylesheet('https://at.alicdn.com/t/c/font_123456_abc.css') === 'icon-font', '阿里 Iconfont 分类为 icon-font');
    assert(classifyRemoteStylesheet('https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css') === 'domain-lib', 'KaTeX CSS 分类为 domain-lib');
    assert(classifyRemoteStylesheet('https://app.example.com/assets/main.css') === 'app-css', '普通站内 CSS 分类为 app-css');
  }

  // ------------------------------------------------------------------
  // [2/7] Webfonts 全链路修复
  // ------------------------------------------------------------------
  console.log('\n[2/7] 测试 Webfonts 归一化、白名单、分片保留与 compile-pack 4 个 Bug 修复...');
  {
    assert(normalizeFontFamilyName('"__Inter_a1b2c3"') === 'Inter', 'Next.js hash 字体 __Inter_a1b2c3 归一化为 Inter');
    assert(normalizeFontFamilyName('__Geist_Mono_Fallback_9f8e7d') === 'Geist Mono', 'Next.js Fallback hash 字体归一化为 Geist Mono');

    assert(classifyFontFamily('HarmonyOS Sans') === 'open-source', 'HarmonyOS Sans 归类为 open-source');
    assert(classifyFontFamily('Alibaba PuHuiTi 3.0') === 'open-source', 'Alibaba PuHuiTi 3.0 归类为 open-source');
    assert(classifyFontFamily('MiSans') === 'open-source', 'MiSans 归类为 open-source');
    assert(classifyFontFamily('LXGW WenKai') === 'open-source', 'LXGW WenKai 归类为 open-source');
    assert(classifyFontFamily('Noto Serif SC') === 'open-source', 'Noto Serif SC 归类为 open-source');
    assert(classifyFontFamily('PingFang SC') === 'system', 'PingFang SC 归类为 system');
    assert(classifyFontFamily('__Inter_a1b2c3') === 'open-source', 'Next.js __Inter_a1b2c3 归类为 open-source');

    // 分片去重与优先保留 latin + 中文核心分片（模拟 60 个分片）
    const manyFaces = [];
    for (let i = 0; i < 55; i++) {
      manyFaces.push({
        weight: '400',
        style: 'normal',
        unicodeRange: `U+${(0x0400 + i * 16).toString(16).toUpperCase()}-${(0x040f + i * 16).toString(16).toUpperCase()}`,
        srcUrls: [{ url: `https://cdn.example.com/slice-${i}.woff2`, format: 'woff2' }],
      });
    }
    // 尾部追加 latin 和中文常用汉字分片 + 重复项
    manyFaces.push({
      weight: '400',
      style: 'normal',
      unicodeRange: 'U+0000-00FF',
      srcUrls: [{ url: 'https://cdn.example.com/latin.woff2', format: 'woff2' }],
    });
    manyFaces.push({
      weight: '400',
      style: 'normal',
      unicodeRange: 'U+0000-00FF',
      srcUrls: [{ url: 'https://cdn.example.com/latin-dup.woff2', format: 'woff2' }],
    });
    manyFaces.push({
      weight: '400',
      style: 'normal',
      unicodeRange: 'U+4E00-9FFF',
      srcUrls: [{ url: 'https://cdn.example.com/cjk.woff2', format: 'woff2' }],
    });
    const prioritized = dedupeAndPrioritizeFontFaces(manyFaces, 20);
    assert(prioritized.length === 20, 'dedupeAndPrioritizeFontFaces 按上限 20 裁剪');
    assert(prioritized.some((f) => f.unicodeRange === 'U+0000-00FF'), '优先保留 latin 分片不被切掉');
    assert(prioritized.some((f) => f.unicodeRange === 'U+4E00-9FFF'), '优先保留中文核心分片不被切掉');
    assert(prioritized.filter((f) => f.unicodeRange === 'U+0000-00FF').length === 1, '相同 weight+style+unicodeRange 自动去重');

    // compile-pack 4 大 Bug 验证
    const tmpPack = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-font-pack-'));
    try {
      const fontsDir = path.join(tmpPack, 'source', 'fonts');
      fs.mkdirSync(fontsDir, { recursive: true });
      fs.writeFileSync(path.join(fontsDir, 'AcmeSans-Regular.woff2'), 'dummy');
      fs.writeFileSync(path.join(fontsDir, 'AcmeSans-Bold.woff2'), 'dummy');
      fs.writeFileSync(path.join(fontsDir, 'AcmeSans-MediumItalic.woff2'), 'dummy');
      fs.writeFileSync(path.join(fontsDir, '方正兰亭黑-Regular.woff2'), 'dummy');

      assert(normalizeFontMatchKey('思源黑体') === '思源黑体', '纯中文字体名归一化键不为空字符串');
      assert(normalizeFontMatchKey('!!!') === '', '无有效字符时归一化键为空');

      const wReg = inferFontWeightAndStyleFromFilename('AcmeSans-Regular.woff2');
      const wBold = inferFontWeightAndStyleFromFilename('AcmeSans-Bold.woff2');
      const wMedIt = inferFontWeightAndStyleFromFilename('AcmeSans-MediumItalic.woff2');
      assert(wReg.fontWeight === '400' && wReg.fontStyle === 'normal', '推断 Regular -> 400 normal');
      assert(wBold.fontWeight === '700' && wBold.fontStyle === 'normal', '推断 Bold -> 700 normal');
      assert(wMedIt.fontWeight === '500' && wMedIt.fontStyle === 'italic', '推断 MediumItalic -> 500 italic');

      assert(isGoogleFontFamily('Inter') && isGoogleFontFamily('__Inter_a1b2c3'), 'Google Fonts 白名单支持 Inter 与 Next.js hash');
      assert(!isGoogleFontFamily('HarmonyOS Sans') && !isGoogleFontFamily('MiSans'), '非 Google 字体 HarmonyOS Sans / MiSans 不在 Google Fonts 白名单');

      const tenFaces = Array.from({ length: 10 }, (_, idx) => ({
        weight: '400',
        style: 'normal',
        unicodeRange: `U+00${idx}0-00${idx}F`,
        srcUrls: [{ url: `https://fonts.gstatic.com/s/inter/chunk-${idx}.woff2`, format: 'woff2' }],
      }));

      const css = renderFontsCss(
        { id: 'demo', name: 'Demo' },
        {
          fontStylesheetUrls: ['https://cdn.example.com/webfont/harmonyos.css'],
          families: [
            { family: 'AcmeSans', licenseTier: 'commercial-or-custom', faces: [] },
            { family: '某未安装中文字体', licenseTier: 'commercial-or-custom', faces: [] },
            { family: '方正兰亭黑', licenseTier: 'commercial-or-custom', faces: [] },
            { family: 'Inter', licenseTier: 'open-source', faces: tenFaces },
            { family: 'HarmonyOS Sans', licenseTier: 'open-source', faces: [] },
            { family: 'Plus Jakarta Sans', licenseTier: 'open-source', faces: [] },
          ],
        },
        tmpPack
      );

      assert(css.includes('@import url("https://cdn.example.com/webfont/harmonyos.css");'), '透传已探测到的远程字体样式表 @import');
      assert((css.match(/fonts\.gstatic\.com\/s\/inter\/chunk-/g) || []).length === 10, '取消 publicFaces.slice(0, 6) 截断，10 个分片全部输出');
      assert(
        css.includes('AcmeSans-Regular.woff2') &&
          css.includes('font-weight: 400;') &&
          css.includes('font-weight: 700;') &&
          css.includes('font-style: italic;'),
        '本地多静态字体文件分别输出精准 font-weight 与 font-style'
      );
      assert(
        !css.includes('/* Local licensed font: 某未安装中文字体'),
        '未匹配的纯中文字体名不会因为 slug === "" 错配本地英文/其他字体'
      );
      assert(
        css.includes('/* Local licensed font: 方正兰亭黑 (方正兰亭黑-Regular.woff2) */'),
        '纯中文字体名精准匹配对应中文文件名本地字体'
      );
      assert(!css.includes('fonts.googleapis.com/css2?family=HarmonyOS'), '非 Google 字体 HarmonyOS Sans 不盲拼 Google Fonts CSS2 URL');
      assert(css.includes('fonts.googleapis.com/css2?family=Plus+Jakarta+Sans'), '确认在 Google Fonts 目录的字体正常生成 CSS2 @import');

      // .storybook/preview.ts 自动补齐 fonts.css 引入
      const sbDir = path.join(tmpPack, '.storybook');
      fs.mkdirSync(sbDir, { recursive: true });
      const previewTs = path.join(sbDir, 'preview.ts');
      fs.writeFileSync(previewTs, 'import "../generated/semantic.css";\nexport default {};\n', 'utf8');
      const changed1 = syncStorybookPreviewFontsImport(tmpPack);
      const changed2 = syncStorybookPreviewFontsImport(tmpPack);
      const previewAfter = fs.readFileSync(previewTs, 'utf8');
      assert(changed1 === true && changed2 === false, 'syncStorybookPreviewFontsImport 首次补齐、二次严格幂等');
      assert(previewAfter.includes('import "../generated/fonts.css";'), '.storybook/preview.ts 已自动补齐 generated/fonts.css 引入');
    } finally {
      fs.rmSync(tmpPack, { recursive: true, force: true });
    }
  }

  // ------------------------------------------------------------------
  // [3/7] Icon Fonts 防破坏保护 + 图标库扩展 + 跨域 SVG Sprite 回退
  // ------------------------------------------------------------------
  console.log('\n[3/7] 测试 Icon Fonts 防破坏保护与跨域 SVG Sprite 回退...');
  {
    assert(isIconFontFamily('iconfont'), '识别 iconfont 为图标字体');
    assert(isIconFontFamily('Font Awesome 6 Free'), '识别 Font Awesome 6 Free 为图标字体');
    assert(isIconFontFamily('Material Symbols Outlined'), '识别 Material Symbols 为图标字体');
    assert(isIconFontFamily('remixicon'), '识别 remixicon 为图标字体');
    assert(isIconFontFamily('custom-icons', [{ url: 'https://at.alicdn.com/t/c/font_40921_xyz.woff2' }]), '通过阿里 CDN URL 识别图标字体');
    assert(classifyFontFamily('iconfont') === 'icon-font', 'classifyFontFamily 最高优先级判定为 icon-font');

    const iconCss = renderFontsCss(
      { id: 'icon-demo', name: 'Icon Demo' },
      {
        iconStylesheetUrls: ['https://at.alicdn.com/t/c/font_998877_xyz.css'],
        families: [
          {
            family: 'iconfont',
            licenseTier: 'icon-font',
            faces: [
              {
                weight: 'normal',
                style: 'normal',
                srcUrls: [{ url: 'https://at.alicdn.com/t/c/font_998877_xyz.woff2', format: 'woff2' }],
              },
            ],
          },
          {
            family: 'Font Awesome 6 Free',
            licenseTier: 'icon-font',
            faces: [],
          },
        ],
      },
      os.tmpdir()
    );
    assert(!iconCss.includes('local("Inter")'), 'Icon Font 严禁被覆写为 src: local("Inter")');
    assert(iconCss.includes('@import url("https://at.alicdn.com/t/c/font_998877_xyz.css");'), '保留远程图标字体 CSS @import');
    assert(iconCss.includes('https://at.alicdn.com/t/c/font_998877_xyz.woff2'), '保留图标字体远程 @font-face 源地址');

    const sig1 = detectIconLibraryFromSignals('<i class="iconfont icon-search"></i>', { iconFonts: ['iconfont'], iconStylesheetUrls: ['https://at.alicdn.com/t/c/font_1.css'] }, []);
    assert(sig1.iconLibrary === 'iconfont' && sig1.iconFont === 'iconfont', 'onboard 正确识别阿里 iconfont');
    const sig2 = detectIconLibraryFromSignals('<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/remixicon/fonts/remixicon.css">', null, ['https://cdn.jsdelivr.net/npm/remixicon/fonts/remixicon.css']);
    assert(sig2.iconLibrary === 'remixicon', 'onboard 正确识别 remixicon');

    // 跨域外部 SVG Sprite：先查嗅探缓存，再走 Playwright Node request.get 回退
    const sniffer = createNetworkAssetSniffer();
    await sniffer.recordResponse({
      url: () => 'https://cdn.other.com/cached-sprite.svg',
      status: () => 200,
      request: () => ({ resourceType: () => 'fetch' }),
      headers: () => ({ 'content-type': 'image/svg+xml' }),
      text: async () => '<svg><symbol id="cached"></symbol></svg>',
    });
    const fromCache = await resolveExternalSpriteXml('https://cdn.other.com/cached-sprite.svg', { networkSniffer: sniffer });
    assert(Boolean(fromCache && fromCache.includes('id="cached"')), '跨域 SVG Sprite 优先命中网络嗅探缓存');

    const mockPage = {
      context: () => ({
        request: {
          get: async (url) => ({
            ok: () => url === 'https://cdn.other.com/remote-sprite.svg',
            text: async () => '<svg><symbol id="node-fetched"></symbol></svg>',
          }),
        },
      }),
    };
    const fromNode = await resolveExternalSpriteXml('https://cdn.other.com/remote-sprite.svg', { networkSniffer: sniffer, page: mockPage });
    assert(Boolean(fromNode && fromNode.includes('id="node-fetched"')), '跨域 SVG Sprite 未命中缓存时通过 Node request.get 成功回退拉取');
  }

  // ------------------------------------------------------------------
  // [4/7] preview-page.js 动态字体/Favicon 与 html 栈 fonts.css 闭环
  // ------------------------------------------------------------------
  console.log('\n[4/7] 测试 preview-page.js 动态字体/Favicon 注入与 html 栈 fonts.css 闭环...');
  {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-preview-remote-'));
    try {
      const productsDir = path.join(tmpRoot, 'products');
      const prodDir = path.join(productsDir, 'testprod');
      fs.mkdirSync(path.join(prodDir, 'generated', 'adapters'), { recursive: true });
      fs.mkdirSync(path.join(prodDir, 'source', 'fonts'), { recursive: true });

      fs.writeFileSync(path.join(prodDir, 'generated', 'adapters', 'vanilla-tokens.css'), ':root { --primary: #2563eb; }\n');
      fs.writeFileSync(path.join(prodDir, 'source', 'fonts', 'brand-bold.woff2'), 'WOFF2_MOCK');
      fs.writeFileSync(
        path.join(prodDir, 'generated', 'fonts.css'),
        '@font-face { font-family: "Brand"; src: url("../source/fonts/brand-bold.woff2") format("woff2"); font-weight: 700; }\n'
      );
      fs.writeFileSync(
        path.join(prodDir, 'source', 'fonts', 'fonts.json'),
        JSON.stringify({
          fontStylesheetUrls: ['https://fonts.googleapis.com/css2?family=Manrope:wght@400;600&display=swap'],
          iconStylesheetUrls: ['https://at.alicdn.com/t/c/font_demo.css'],
        })
      );

      const headTags = buildRemoteAssetHeadTags(
        prodDir,
        { faviconUrl: 'https://demo.example.com/favicon.svg' },
        { required: { fonts: { '--font-sans': '"HarmonyOS Sans", sans-serif' } } }
      );
      assert(headTags.includes('family=Manrope'), '动态消费 fonts.json 登记的远程字体样式表');
      assert(headTags.includes('at.alicdn.com/t/c/font_demo.css'), '动态注入远程图标字体样式表');
      assert(!headTags.includes('HarmonyOS'), '非 Google 字体不盲拼 Google Fonts URL');

      assert(resolveFaviconHref({ faviconUrl: 'https://demo.example.com/favicon.svg' }) === 'https://demo.example.com/favicon.svg', '优先使用 manifest.faviconUrl');
      assert(resolveFaviconHref({}) === 'data:,', '无 faviconUrl 时安全回退 data:,');

      // HTML 栈 --build 拷贝 fonts.css 并重写本地字体路径
      const pageDir = path.join(tmpRoot, 'page');
      fs.mkdirSync(pageDir, { recursive: true });
      const htmlFile = path.join(pageDir, 'index.html');
      fs.writeFileSync(htmlFile, '<!doctype html><link rel="stylesheet" href="./vanilla-tokens.css"><link rel="stylesheet" href="./fonts.css"><h1>Hi</h1>');

      const built = buildStaticHtmlPreview({ file: htmlFile, product: 'testprod', productsDir });
      const copiedFontsCss = path.join(built.outDir, 'fonts.css');
      const copiedWoff2 = path.join(built.outDir, 'fonts', 'brand-bold.woff2');
      assert(fs.existsSync(copiedFontsCss), 'html 栈 --build 自动复制 generated/fonts.css');
      assert(fs.existsSync(copiedWoff2), 'html 栈 --build 自动复制配套本地字体文件到 preview/fonts/');
      assert(fs.readFileSync(copiedFontsCss, 'utf8').includes('./fonts/brand-bold.woff2'), 'html 栈 --build 自动将 ../source/fonts/ 重写为 ./fonts/');

      // HTML 栈静态服务器托管 /fonts.css 与 /source/fonts/*.woff2
      const server = await startStaticHtmlServer({ file: htmlFile, product: 'testprod', productsDir, port: 0 });
      try {
        const resFonts = await httpGetText(`${server.url}/fonts.css`);
        const resWoff2 = await httpGetText(`${server.url}/source/fonts/brand-bold.woff2`);
        assert(resFonts.status === 200 && resFonts.body.includes('font-family: "Brand"'), 'html 静态服务器回退托管 /fonts.css (200)');
        assert(resWoff2.status === 200 && resWoff2.body === 'WOFF2_MOCK', 'html 静态服务器回退托管 /source/fonts/*.woff2 (200)');
      } finally {
        await server.close();
      }
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  }

  // ------------------------------------------------------------------
  // [5/7] 视觉媒体防盗链探测 + 外部功能 CSS 放宽登记
  // ------------------------------------------------------------------
  console.log('\n[5/7] 测试视觉媒体防盗链探测与外部功能 CSS 放宽登记...');
  {
    const mockFetch = async (url, init) => {
      if (url.includes('ok.png')) return { status: 200, ok: true };
      if (url.includes('head405.png')) {
        if (init.method === 'HEAD') return { status: 405, ok: false };
        return { status: 200, ok: true };
      }
      if (url.includes('hotlink-blocked.png')) return { status: 403, ok: false };
      return { status: 404, ok: false };
    };
    const hotlink = await probeHotlinkAccess(
      [
        'https://cdn.example.com/ok.png',
        'https://cdn.example.com/head405.png',
        'https://cdn.example.com/hotlink-blocked.png',
        'https://cdn.example.com/missing.png',
      ],
      { fetchImpl: mockFetch }
    );
    assert(hotlink['https://cdn.example.com/ok.png'].status === 'hotlink-ok', '200 资源判定为 hotlink-ok');
    assert(hotlink['https://cdn.example.com/head405.png'].status === 'hotlink-ok', 'HEAD 405 自动回退 GET 200 判定为 hotlink-ok');
    assert(hotlink['https://cdn.example.com/hotlink-blocked.png'].status === 'blocked-403-or-cors', '403 资源判定为 blocked-403-or-cors');
    assert(hotlink['https://cdn.example.com/missing.png'].status === 'unreachable', '404 资源判定为 unreachable');

    const richHtml = `<!doctype html><html><head>
      <link rel="icon" href="/assets/fav.svg" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter" />
      <link rel="stylesheet" href="https://at.alicdn.com/t/c/font_123.css" />
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex/dist/katex.min.css" />
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/prismjs/themes/prism.min.css" />
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/animate.css/animate.min.css" />
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swiper/swiper-bundle.min.css" />
      <link rel="stylesheet" href="/css/app-1.css" />
      <link rel="stylesheet" href="/css/app-2.css" />
    </head><body><h1>Demo</h1></body></html>`;
    const analysis = analyzeHtmlAndCss(richHtml, [], 'https://demo.example.com/home');
    assert(analysis.remoteAssets.stylesheets.length === 8, '放宽 stylesheet 采集上限，8 条外链样式表全部登记');
    assert(analysis.remoteAssets.faviconUrl === 'https://demo.example.com/assets/fav.svg', 'faviconUrl 正确绝对化');
    assert(analysis.remoteAssets.iconStylesheetUrls.includes('https://at.alicdn.com/t/c/font_123.css'), '自动归集 iconStylesheetUrls');
    assert(analysis.remoteAssets.stylesheets.filter((s) => s.category === 'domain-lib').length === 4, '正确分类 4 个功能性领域库 CSS');
  }

  // ------------------------------------------------------------------
  // [6/7] 垂直领域库四信号探测
  // ------------------------------------------------------------------
  console.log('\n[6/7] 测试垂直领域库四信号探测（6 大领域 + 静态回退）...');
  {
    const domRes = detectDomainLibrariesFromSignals({
      scriptUrls: [
        'https://cdn.jsdelivr.net/npm/prismjs@1.29.0/prism.min.js',
        'https://cdn.jsdelivr.net/npm/mermaid@10.9.0/dist/mermaid.min.js',
        'https://webapi.amap.com/maps?v=2.0&key=xxx',
        'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.0.0/build/pdf.min.js',
      ],
      stylesheetUrls: [
        'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css',
        'https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.css',
      ],
      globals: ['monaco', 'Quill', 'FullCalendar', 'L'], // 孤立 L 不应误报 leaflet
      domFingerprints: ['.react-flow', '.ag-root-wrapper', '.ProseMirror'],
      lottieUrls: ['https://cdn.example.com/anim/loading.json'],
    });

    assert(domRes.libraries.includes('prismjs') && domRes.libraries.includes('monaco-editor'), '识别 code-editor 领域库 (prismjs, monaco-editor)');
    assert(domRes.libraries.includes('katex') && domRes.libraries.includes('mermaid') && domRes.libraries.includes('react-flow'), '识别 diagram-math 领域库 (katex, mermaid, react-flow)');
    assert(domRes.libraries.includes('lottie') && domRes.libraries.includes('swiper'), '识别 motion-3d-carousel 领域库 (lottie, swiper)');
    assert(domRes.libraries.includes('amap'), '识别 maps 领域库 (amap)');
    assert(!domRes.libraries.includes('leaflet'), '孤立全局变量 L 不会误报 leaflet');
    assert(domRes.libraries.includes('tiptap') && domRes.libraries.includes('quill'), '识别 rich-text 领域库 (tiptap, quill)');
    assert(domRes.libraries.includes('ag-grid') && domRes.libraries.includes('fullcalendar') && domRes.libraries.includes('pdf.js'), '识别 grid-calendar-pdf 领域库 (ag-grid, fullcalendar, pdf.js)');

    const htmlDom = detectDomainLibrariesFromHtml(
      '<link rel="stylesheet" href="/vendor/katex.min.css"><script src="/vendor/three.min.js"></script><div class="hljs"></div><lottie-player></lottie-player>',
      'https://app.example.com/'
    );
    assert(
      htmlDom.libraries.includes('katex') &&
        htmlDom.libraries.includes('three.js') &&
        htmlDom.libraries.includes('highlight.js') &&
        htmlDom.libraries.includes('lottie'),
      'detectDomainLibrariesFromHtml 静态回退精准识别多类领域库'
    );
  }

  // ------------------------------------------------------------------
  // [7/7] scan-repo.js Brownfield 扩展扫描
  // ------------------------------------------------------------------
  console.log('\n[7/7] 测试 scan-repo.js 字体/图标/垂直领域库扩展扫描...');
  {
    const stack = detectStackFromPackageJson({
      name: 'enterprise-portal',
      dependencies: {
        next: '14.2.0',
        react: '18.3.1',
        '@fontsource/inter': '5.0.0',
        geist: '1.3.0',
        '@fortawesome/react-fontawesome': '0.2.2',
        '@iconify/react': '5.0.0',
        remixicon: '4.3.0',
        '@tabler/icons-react': '3.0.0',
        'react-icons': '5.2.0',
        '@mui/icons-material': '5.16.0',
        shiki: '1.10.0',
        katex: '0.16.11',
        mermaid: '10.9.1',
        '@xyflow/react': '12.0.0',
        'lottie-react': '2.4.0',
        three: '0.166.0',
        'mapbox-gl': '3.5.0',
        '@tiptap/react': '2.5.0',
        'ag-grid-react': '32.0.0',
        '@fullcalendar/react': '6.1.15',
        'pdfjs-dist': '4.4.168',
      },
    });
    assert(stack.fonts.includes('@fontsource/inter') && stack.fonts.includes('geist'), '识别 @fontsource/* 与 geist 字体包');
    assert(
      stack.icons.includes('Font Awesome') &&
        stack.icons.includes('Iconify') &&
        stack.icons.includes('RemixIcon') &&
        stack.icons.includes('Tabler Icons') &&
        stack.icons.includes('React Icons') &&
        stack.icons.includes('Material Icons'),
      '完整识别扩展图标库依赖'
    );
    assert(
      stack.domainLibraries.includes('shiki') &&
        stack.domainLibraries.includes('katex') &&
        stack.domainLibraries.includes('mermaid') &&
        stack.domainLibraries.includes('@xyflow/react') &&
        stack.domainLibraries.includes('lottie-react') &&
        stack.domainLibraries.includes('three') &&
        stack.domainLibraries.includes('mapbox-gl') &&
        stack.domainLibraries.includes('@tiptap') &&
        stack.domainLibraries.includes('ag-grid') &&
        stack.domainLibraries.includes('@fullcalendar') &&
        stack.domainLibraries.includes('pdfjs-dist'),
      '完整识别 6 大垂直领域库 npm 依赖'
    );

    const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-scan-remote-'));
    try {
      fs.writeFileSync(
        path.join(tmpRepo, 'package.json'),
        JSON.stringify({
          name: 'demo-brownfield',
          dependencies: {
            react: '18.3.1',
            '@fontsource/plus-jakarta-sans': '5.0.0',
            remixicon: '4.3.0',
            katex: '0.16.11',
            'mapbox-gl': '3.5.0',
          },
        })
      );
      const { emittedDir } = scanRepository(tmpRepo, { emitPack: true });
      const hostMd = fs.readFileSync(path.join(emittedDir, 'host-components.md'), 'utf8');
      assert(hostMd.includes('@fontsource/plus-jakarta-sans'), 'host-components.md 写入宿主字体包');
      assert(hostMd.includes('RemixIcon'), 'host-components.md 写入宿主图标库');
      assert(hostMd.includes('katex') && hostMd.includes('mapbox-gl'), 'host-components.md 写入宿主垂直领域库');
    } finally {
      fs.rmSync(tmpRepo, { recursive: true, force: true });
    }
  }

  // ------------------------------------------------------------------
  // 8. 边界回归测试（异步嗅探 flush、多 src: iconfont CSS、字体名含 book/light 字重推断、
  //    图标样式表不拦截 Google Fonts、Next.js hash 字体栈归一化、旧 fonts.json 图标 CDN 防覆写）
  // ------------------------------------------------------------------
  console.log('\n[8/8] 测试边界回归与防回退场景...');
  {
    // 8.1 嗅探器异步读取与 flush() 竞态消除
    const raceSniffer = createNetworkAssetSniffer();
    raceSniffer.recordResponse({
      status: () => 200,
      url: () => 'https://cdn.example.com/slow.css',
      request: () => ({ resourceType: () => 'stylesheet' }),
      headers: () => ({ 'content-type': 'text/css' }),
      text: () => new Promise((resolve) => setTimeout(() => resolve('@font-face { font-family: "SlowFont"; src: url("./s.woff2"); }'), 30)),
    });
    // 触发瞬间 Map 已同步占位，避免并发重复读取
    assert(raceSniffer.getSummary().stylesheets.length === 1, '嗅探器在 res.text() resolve 前已同步占位注册 URL');
    await raceSniffer.flush(500);
    assert(
      (raceSniffer.getStylesheetText('https://cdn.example.com/slow.css') || '').includes('SlowFont'),
      '嗅探器 flush() 后完整缓存延迟到达的 CSS 文本'
    );

    // 8.2 阿里 Iconfont 双 src:（含 IE9 .eot 与 data:;base64,）不丢 woff2/woff
    const aliIconCss = `
      @font-face {
        font-family: "iconfont";
        src: url('//at.alicdn.com/t/c/font_999.eot?t=1');
        src: url('data:application/font-woff2;base64,AAAA') format('woff2'),
             url('//at.alicdn.com/t/c/font_999.woff2?t=1') format('woff2'),
             url('//at.alicdn.com/t/c/font_999.woff?t=1') format('woff');
      }
    `;
    const parsedAli = parseFontFacesFromCss(aliIconCss, 'https://at.alicdn.com/t/c/font_999.css');
    assert(
      parsedAli.length === 1 &&
        parsedAli[0].srcUrls.some((u) => u.url.includes('font_999.woff2')) &&
        parsedAli[0].srcUrls.some((u) => u.url.includes('font_999.woff')) &&
        !parsedAli[0].srcUrls.some((u) => u.url.includes('.eot')),
      'parseFontFacesFromCss 兼容阿里 Iconfont 多 src: 与 data:;base64 混写并优先保留现代格式'
    );

    // 8.3 字体名含 book/light/roman 时不误判字重
    assert(inferFontWeightAndStyleFromFilename('Bookerly-Bold.woff2').fontWeight === '700', 'Bookerly-Bold 正确推断为 700（不被 book 误判为 400）');
    assert(inferFontWeightAndStyleFromFilename('Highlight-Bold.woff2').fontWeight === '700', 'Highlight-Bold 正确推断为 700（不被 light 误判为 300）');
    assert(inferFontWeightAndStyleFromFilename('Romanesque-SemiBoldItalic.woff2').fontWeight === '600', 'Romanesque-SemiBoldItalic 正确推断为 600');
    assert(inferFontWeightAndStyleFromFilename('Romanesque-SemiBoldItalic.woff2').fontStyle === 'italic', 'Romanesque-SemiBoldItalic 正确推断为 italic');

    // 8.4 Next.js hash 字体栈归一化与去重
    const normStack = normalizeFontStack('"__Inter_a1b2c3", "__Inter_Fallback_a1b2c3", system-ui, sans-serif');
    assert(normStack === 'Inter, system-ui, sans-serif', 'normalizeFontStack 将 Next.js hash 与 Fallback 归一化并去重为 Inter');

    // 8.5 仅登记阿里 Iconfont 图标样式表时，不得误拦截 Google Fonts 文本字体注入，且自动归一化 Next.js hash 字体名
    const headWithIconOnly = buildRemoteAssetHeadTags(
      null,
      { iconStylesheetUrls: ['https://at.alicdn.com/t/c/font_12345.css'] },
      { required: { fonts: { sans: '"__Inter_a1b2c3", sans-serif' } } }
    );
    assert(headWithIconOnly.includes('at.alicdn.com/t/c/font_12345.css'), '仅含图标样式表时正常注入阿里 Iconfont');
    assert(
      headWithIconOnly.includes('fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700'),
      '仅含图标样式表时不误拦截 Google Fonts 文本字体，且自动归一化 __Inter_a1b2c3 -> Inter'
    );

    // 8.6 旧 fonts.json 未标记 licenseTier: "icon-font" 但 srcUrls 指向阿里 CDN 时仍防覆写
    const legacyIconCss = renderFontsCss(
      { id: 'legacy', name: 'Legacy' },
      {
        families: [
          {
            family: 'my-custom-glyphs',
            licenseTier: 'commercial-or-custom',
            faces: [{ weight: '400', style: 'normal', srcUrls: [{ url: 'https://at.alicdn.com/t/c/font_777.woff2', format: 'woff2' }] }],
          },
        ],
      },
      os.tmpdir()
    );
    assert(
      legacyIconCss && !legacyIconCss.includes('local("Inter")') && legacyIconCss.includes('at.alicdn.com/t/c/font_777.woff2'),
      '旧 fonts.json 即使缺 licenseTier，命中图标字体 CDN URL 时也严禁覆写为 local("Inter")'
    );
  }

  console.log('\n====================================================');
  console.log(`🏁 远程资源复用专项测试结果: ${passed} 通过, ${failed} 失败`);
  console.log('====================================================');
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error('❌ 测试执行异常:', err);
  process.exit(1);
});
