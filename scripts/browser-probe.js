#!/usr/bin/env node

/**
 * MDSS Headless Browser Render-State Probe Engine
 * ============================================================
 * 使用轻量 playwright-core 复用本机 Chrome，对目标页面做真实渲染态测量：
 *   - 浅色 / 暗色双态颜色实测（背景、文字、品牌主色 CTA、中性表面与边框）
 *   - 按钮 / 输入框 / 卡片真实圆角与高度（支持 pill -> 9999px）
 *   - 顶栏高度、导航几何对齐（left / center / right）、真实可见搜索框判定
 *   - 无损自包含 SVG Logo（剔除 opacity:0 / display:none 隐藏图层并固化真实渲染色）
 *   - 字体实测与商业/外链字体加载检测
 *   - 真实语义 DOM 组件/区块盘点（消除正文正则误报）
 *   - 桌面端首屏参考截图 source/reference-desktop.png
 *
 * 无 playwright-core 或无本机 Chrome 时自动返回 { available: false }，
 * 由上层无感降级到增强静态解析。
 */

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..');

const CHROME_CANDIDATES = [
  process.env.MDSS_CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

function findChromeExecutable() {
  for (const p of CHROME_CANDIDATES) {
    try {
      if (fs.existsSync(p)) return p;
    } catch {
      // ignore
    }
  }
  return null;
}

function loadPlaywrightCore() {
  const searchPaths = [
    REPO_ROOT,
    path.join(REPO_ROOT, 'workbench'),
    __dirname,
  ];
  for (const base of searchPaths) {
    try {
      const resolved = require.resolve('playwright-core', { paths: [base] });
      return require(resolved);
    } catch {
      // continue
    }
  }
  return null;
}

function isBrowserProbeAvailable() {
  const pw = loadPlaywrightCore();
  const exe = findChromeExecutable();
  return Boolean(pw && exe);
}

/**
 * 在 Headless Chrome 中对单个 URL 执行完整渲染态实测
 * @param {string} targetUrl
 * @param {object} options
 * @returns {Promise<{available: boolean, ok: boolean, reason?: string, data?: object}>}
 */
async function probeUrlWithBrowser(targetUrl, options = {}) {
  const {
    timeoutMs = 20000,
    screenshotPath = null,
    viewport = { width: 1440, height: 900 },
  } = options;

  const pw = loadPlaywrightCore();
  if (!pw) {
    return { available: false, ok: false, reason: '未安装 playwright-core' };
  }
  const executablePath = findChromeExecutable();
  if (!executablePath) {
    return { available: false, ok: false, reason: '未检测到本机 Chrome/Chromium 可执行文件' };
  }

  let browser = null;
  try {
    browser = await pw.chromium.launch({
      headless: true,
      executablePath,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--disable-blink-features=AutomationControlled',
      ],
    });

    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 1,
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      colorScheme: 'light',
    });

    const page = await context.newPage();
    page.setDefaultTimeout(timeoutMs);

    const response = await page.goto(targetUrl, {
      waitUntil: 'domcontentloaded',
      timeout: timeoutMs,
    });

    const status = response ? response.status() : 0;
    if (status >= 400) {
      return {
        available: true,
        ok: false,
        status,
        reason: `浏览器访问目标页面返回 HTTP ${status}`,
      };
    }

    // 等待网络基本稳定 + 字体加载（带短超时兜底，防止长轮询卡死）
    await Promise.race([
      page.waitForLoadState('networkidle').catch(() => {}),
      new Promise((r) => setTimeout(r, 4500)),
    ]);
    await page
      .evaluate(() =>
        Promise.race([
          document.fonts ? document.fonts.ready : Promise.resolve(),
          new Promise((r) => setTimeout(r, 2500)),
        ])
      )
      .catch(() => {});

    // 轻微滚动再回到顶部，触发首屏懒渲染样式（不破坏首屏截图）
    await page.waitForTimeout(300);

    // 采集桌面端参考截图
    if (screenshotPath) {
      fs.mkdirSync(path.dirname(screenshotPath), { recursive: true });
      await page.screenshot({ path: screenshotPath, fullPage: false }).catch(() => {});
    }

    // 1. 浅色 / 默认渲染态全面测量
    const lightMeasurement = await page.evaluate(() => {
      // --- 工具函数（支持 CSS Color 4: rgb/rgba/oklab/oklch/color(srgb ...)/color-mix）---
      const colorCache = new Map();
      let colorCanvasCtx = null;
      function parseRgba(str) {
        if (!str || str === 'transparent' || str === 'none') return null;
        if (colorCache.has(str)) return colorCache.get(str);
        const m = str.match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i);
        if (m) {
          const r = Math.round(parseFloat(m[1]));
          const g = Math.round(parseFloat(m[2]));
          const b = Math.round(parseFloat(m[3]));
          let a = 1;
          if (m[4] !== undefined) {
            a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
          }
          const res = { r, g, b, a };
          colorCache.set(str, res);
          return res;
        }
        try {
          if (!colorCanvasCtx) {
            const c = document.createElement('canvas');
            c.width = 1;
            c.height = 1;
            colorCanvasCtx = c.getContext('2d', { willReadFrequently: true });
          }
          if (colorCanvasCtx) {
            colorCanvasCtx.clearRect(0, 0, 1, 1);
            colorCanvasCtx.fillStyle = 'rgba(0,0,0,0)';
            colorCanvasCtx.fillStyle = str;
            colorCanvasCtx.fillRect(0, 0, 1, 1);
            const data = colorCanvasCtx.getImageData(0, 0, 1, 1).data;
            const res = data[3] === 0 ? null : { r: data[0], g: data[1], b: data[2], a: data[3] / 255 };
            colorCache.set(str, res);
            return res;
          }
        } catch {
          // ignore
        }
        colorCache.set(str, null);
        return null;
      }

      function rgbToHex(rgba) {
        if (!rgba) return null;
        const toHex = (n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
        return `#${toHex(rgba.r)}${toHex(rgba.g)}${toHex(rgba.b)}`;
      }

      function rgbToHsl(rgba) {
        const r = rgba.r / 255;
        const g = rgba.g / 255;
        const b = rgba.b / 255;
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        let h = 0;
        let s = 0;
        const l = (max + min) / 2;
        if (max !== min) {
          const d = max - min;
          s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
          switch (max) {
            case r: h = (g - b) / d + (g < b ? 6 : 0); break;
            case g: h = (b - r) / d + 2; break;
            case b: h = (r - g) / d + 4; break;
          }
          h /= 6;
        }
        return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
      }

      function isVisible(el) {
        if (!el || el.nodeType !== 1) return false;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) {
          return false;
        }
        const rect = el.getBoundingClientRect();
        return rect.width > 1 && rect.height > 1;
      }

      function getEffectiveBg(el) {
        let cur = el;
        while (cur && cur.nodeType === 1) {
          const rgba = parseRgba(getComputedStyle(cur).backgroundColor);
          if (rgba && rgba.a >= 0.85) return rgba;
          cur = cur.parentElement;
        }
        return { r: 255, g: 255, b: 255, a: 1 };
      }

      // --- 基础信息 ---
      const title = document.title || null;
      const descEl = document.querySelector('meta[name="description"]');
      const description = descEl ? descEl.getAttribute('content') : null;
      const htmlLang = document.documentElement.getAttribute('lang') || null;
      const bodyCs = getComputedStyle(document.body);
      const htmlCs = getComputedStyle(document.documentElement);
      const bodyBgRgba = getEffectiveBg(document.body);
      const bodyBgHex = rgbToHex(bodyBgRgba);
      const bodyBgHsl = rgbToHsl(bodyBgRgba);
      const bodyFgRgba = parseRgba(bodyCs.color) || { r: 0, g: 0, b: 0, a: 1 };
      const bodyFgHex = rgbToHex(bodyFgRgba);
      const isDarkDefault = bodyBgHsl.l <= 22;

      // --- 字体实测 ---
      const h1El = document.querySelector('h1');
      const codeEl = document.querySelector('pre code, code, pre');
      const bodyFont = bodyCs.fontFamily || htmlCs.fontFamily || null;
      const headingFont = h1El ? getComputedStyle(h1El).fontFamily : null;
      const monoFont = codeEl ? getComputedStyle(codeEl).fontFamily : null;
      const loadedFonts = [];
      if (document.fonts) {
        const seen = new Set();
        for (const f of document.fonts) {
          if (f.status === 'loaded') {
            const fam = String(f.family || '').replace(/^["']|["']$/g, '').trim();
            if (fam && !seen.has(fam)) {
              seen.add(fam);
              loadedFonts.push(fam);
            }
          }
        }
      }

      // --- 顶栏与壳层实测 ---
      const vw = window.innerWidth;
      let headerEl = null;
      const headerCandidates = Array.from(document.querySelectorAll('header, [role="banner"]'));
      for (const h of headerCandidates) {
        if (!isVisible(h)) continue;
        const r = h.getBoundingClientRect();
        if (r.top <= 120 && r.width >= vw * 0.65 && r.height >= 36 && r.height <= 160) {
          headerEl = h;
          break;
        }
      }

      // 侧边栏实测
      let sidebarEl = null;
      const asideCandidates = Array.from(document.querySelectorAll('aside, [data-slot="sidebar"], .app-sidebar'));
      for (const a of asideCandidates) {
        if (!isVisible(a)) continue;
        const r = a.getBoundingClientRect();
        if (r.width >= 150 && r.width <= 360 && r.height >= 300 && r.left <= 40) {
          sidebarEl = a;
          break;
        }
      }

      let headerHeight = null;
      let navAlignment = 'left';
      let hasHeaderSearch = false;
      let hasHeaderCta = false;
      let headerNavItems = [];
      let brandLogoSvgs = [];

      if (headerEl) {
        const hRect = headerEl.getBoundingClientRect();
        headerHeight = `${Math.round(hRect.height)}px`;

        // 查找顶栏主导航菜单
        const navCandidates = Array.from(headerEl.querySelectorAll('nav, ul, [role="menubar"]'))
          .filter((el) => {
            if (!isVisible(el)) return false;
            const r = el.getBoundingClientRect();
            if (r.height > hRect.height + 20 || r.width < 120) return false;
            const links = Array.from(el.querySelectorAll('a, button')).filter((c) => {
              if (!isVisible(c)) return false;
              const cr = c.getBoundingClientRect();
              const txt = (c.textContent || '').trim();
              return cr.width > 15 && txt.length >= 2 && txt.length <= 32;
            });
            return links.length >= 3;
          })
          .sort((a, b) => {
            // 优先直接 <nav> 或包含最多水平分布菜单项的容器
            const aIsNav = a.tagName === 'NAV' ? 1 : 0;
            const bIsNav = b.tagName === 'NAV' ? 1 : 0;
            if (aIsNav !== bIsNav) return bIsNav - aIsNav;
            return b.getBoundingClientRect().width - a.getBoundingClientRect().width;
          });

        // 筛选顶栏一级水平导航链接/按钮（排除 Logo 与最右侧 CTA）
        const navContainer = navCandidates[0] || headerEl;
        const rawNavControls = Array.from(navContainer.querySelectorAll('a, button')).filter((el) => {
          if (!isVisible(el)) return false;
          const r = el.getBoundingClientRect();
          if (r.top < hRect.top - 5 || r.bottom > hRect.bottom + 5) return false;
          const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
          if (!txt || txt.length < 2 || txt.length > 28) return false;
          // 排除 Logo 链接
          if (el.querySelector('svg[id*="logo" i], img[alt*="logo" i]')) return false;
          // 排除明显的按钮样式 CTA（高饱和背景色）
          const bg = parseRgba(getComputedStyle(el).backgroundColor);
          if (bg && bg.a > 0.7 && rgbToHsl(bg).s >= 35) return false;
          return true;
        });

        // 仅保留水平排列的顶栏菜单组（剔除孤立的最左/最右辅助项）
        const seenNavText = new Set();
        const navItemsWithRect = [];
        for (const el of rawNavControls) {
          const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
          if (seenNavText.has(txt)) continue;
          if (/^(log\s*in|sign\s*in|sign\s*up|get\s*started|contact\s*sales|under\s*attack|support|sales|english|中文)$/i.test(txt)) {
            continue;
          }
          seenNavText.add(txt);
          navItemsWithRect.push({
            label: txt,
            href: el.getAttribute('href') || '#',
            rect: el.getBoundingClientRect(),
          });
        }

        if (navItemsWithRect.length >= 2) {
          const minLeft = Math.min(...navItemsWithRect.map((x) => x.rect.left));
          const maxRight = Math.max(...navItemsWithRect.map((x) => x.rect.right));
          const navCenter = (minLeft + maxRight) / 2;
          const headerCenter = (hRect.left + hRect.right) / 2;
          const centerOffsetRatio = Math.abs(navCenter - headerCenter) / hRect.width;

          if (centerOffsetRatio <= 0.1 && minLeft > hRect.left + hRect.width * 0.15) {
            navAlignment = 'center';
          } else if (minLeft > headerCenter - hRect.width * 0.05) {
            navAlignment = 'right';
          } else {
            navAlignment = 'left';
          }
          headerNavItems = navItemsWithRect.slice(0, 8).map((x) => ({
            label: x.label,
            href: x.href,
          }));
        }

        // 真实可见搜索框判定（仅限顶栏内可见且面积合理的搜索输入框/显式搜索触发器）
        const searchInputs = Array.from(
          headerEl.querySelectorAll('input[type="search"], input[placeholder*="search" i], input[aria-label*="search" i]')
        ).filter((inp) => {
          if (!isVisible(inp)) return false;
          const r = inp.getBoundingClientRect();
          return r.width >= 60 && r.height >= 20 && r.top >= hRect.top - 4 && r.bottom <= hRect.bottom + 4;
        });
        hasHeaderSearch = searchInputs.length > 0;

        // 顶栏 CTA 判定
        const headerButtons = Array.from(headerEl.querySelectorAll('a, button')).filter((el) => {
          if (!isVisible(el)) return false;
          const r = el.getBoundingClientRect();
          if (r.left < hRect.left + hRect.width * 0.6) return false;
          const txt = (el.textContent || '').trim();
          const bg = parseRgba(getComputedStyle(el).backgroundColor);
          const hasFilledBg = Boolean(bg && bg.a > 0.7 && rgbToHex(bg) !== bodyBgHex);
          return hasFilledBg || /^(sign\s*up|get\s*started|contact\s*sales|start\s*free|try\s*free|log\s*in)$/i.test(txt);
        });
        hasHeaderCta = headerButtons.length > 0;

        // --- 无损自包含 SVG Logo 提取（剔除隐藏图层，固化真实渲染色）---
        const headerLeftLimit = hRect.left + hRect.width * 0.38;
        const logoCandidates = Array.from(headerEl.querySelectorAll('a svg, [class*="logo" i] svg, svg[id*="logo" i], svg[aria-label*="logo" i], svg[aria-label*="wordmark" i]'))
          .filter((svg) => {
            if (!isVisible(svg)) return false;
            const r = svg.getBoundingClientRect();
            return r.left < headerLeftLimit && r.width >= 14 && r.width <= 320 && r.height >= 10 && r.height <= 80;
          });

        // 去重并按 DOM 顺序保留属于同一品牌链接（或顶栏最左侧）的 SVG
        const seenSvgs = new Set();
        const primaryLogoAnchor = logoCandidates[0] ? logoCandidates[0].closest('a') : null;
        const pickedSvgs = [];
        for (const svg of logoCandidates) {
          if (seenSvgs.has(svg)) continue;
          if (primaryLogoAnchor && svg.closest('a') !== primaryLogoAnchor) continue;
          seenSvgs.add(svg);
          pickedSvgs.push(svg);
          if (pickedSvgs.length >= 2) break;
        }

        function serializeCleanSvg(origSvg) {
          const clone = origSvg.cloneNode(true);
          const origNodes = [origSvg, ...origSvg.querySelectorAll('*')];
          const cloneNodes = [clone, ...clone.querySelectorAll('*')];
          const toRemove = [];

          for (let i = 1; i < origNodes.length; i++) {
            const o = origNodes[i];
            const c = cloneNodes[i];
            if (!o || !c) continue;
            const cs = getComputedStyle(o);
            if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) {
              toRemove.push(c);
              continue;
            }
            const tag = o.tagName.toLowerCase();
            if (['path', 'circle', 'rect', 'polygon', 'polyline', 'ellipse'].includes(tag)) {
              const compFill = cs.fill;
              const rawFill = o.getAttribute('fill');
              if (compFill && compFill !== 'none' && !compFill.startsWith('url(')) {
                const fRgba = parseRgba(compFill);
                if (fRgba && fRgba.a > 0.05) {
                  const fHex = rgbToHex(fRgba);
                  const fHsl = rgbToHsl(fRgba);
                  // 彩色品牌色直接固化真实 Hex；与正文同色的 wordmark 保留 currentColor 以便明暗主题自适应
                  if (fHsl.s >= 20) {
                    c.setAttribute('fill', fHex);
                  } else if (!rawFill || rawFill === 'currentColor') {
                    c.setAttribute('fill', 'currentColor');
                  } else {
                    c.setAttribute('fill', fHex);
                  }
                }
              }
              const compStroke = cs.stroke;
              if (compStroke && compStroke !== 'none' && !compStroke.startsWith('url(')) {
                const sRgba = parseRgba(compStroke);
                if (sRgba && sRgba.a > 0.05) {
                  const sHsl = rgbToHsl(sRgba);
                  c.setAttribute('stroke', sHsl.s >= 20 ? rgbToHex(sRgba) : 'currentColor');
                }
              }
            }
            c.removeAttribute('class');
            c.removeAttribute('style');
          }

          for (const node of toRemove) {
            if (node.parentNode) node.parentNode.removeChild(node);
          }

          const r = origSvg.getBoundingClientRect();
          clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
          if (!clone.getAttribute('viewBox')) {
            const w = Math.round(r.width) || 32;
            const h = Math.round(r.height) || 32;
            clone.setAttribute('viewBox', `0 0 ${w} ${h}`);
          }
          clone.setAttribute('width', String(Math.round(r.width)));
          clone.setAttribute('height', String(Math.round(r.height)));
          clone.removeAttribute('class');
          clone.removeAttribute('style');
          clone.removeAttribute('id');

          return {
            html: clone.outerHTML,
            width: Math.round(r.width),
            height: Math.round(r.height),
          };
        }

        brandLogoSvgs = pickedSvgs.map(serializeCleanSvg);
      }

      // --- 按钮 / CTA 实测（品牌主色、圆角、高度）---
      const primaryColorScores = new Map();
      const buttonRadiusSamples = [];
      const buttonHeightSamples = [];
      const inputRadiusSamples = [];
      const inputHeightSamples = [];
      const cardRadiusSamples = [];
      const surfaceSubtleCounts = new Map();
      const borderColorCounts = new Map();
      const mutedFgCounts = new Map();

      function addScore(map, hex, score) {
        if (!hex) return;
        map.set(hex, (map.get(hex) || 0) + score);
      }

      // Logo 彩色路径给予品牌主色高权重参考（但不绝对压过 CTA，而是协同投票）
      for (const svgObj of brandLogoSvgs) {
        const fills = svgObj.html.match(/fill="(#[0-9a-fA-F]{6})"/gi) || [];
        for (const f of fills) {
          const hex = f.match(/#[0-9a-fA-F]{6}/i)[0].toLowerCase();
          const rgba = {
            r: parseInt(hex.slice(1, 3), 16),
            g: parseInt(hex.slice(3, 5), 16),
            b: parseInt(hex.slice(5, 7), 16),
            a: 1,
          };
          const hsl = rgbToHsl(rgba);
          if (hsl.s >= 40 && hsl.l >= 20 && hsl.l <= 68) {
            addScore(primaryColorScores, hex, 12);
          }
        }
      }

      const clickableEls = Array.from(
        document.querySelectorAll('button, a, [role="button"], input[type="submit"]')
      );
      for (const el of clickableEls) {
        if (!isVisible(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 44 || r.height < 26 || r.height > 72 || r.width > 520) continue;
        const cs = getComputedStyle(el);
        const bgRgba = parseRgba(cs.backgroundColor);
        const borderW = parseFloat(cs.borderTopWidth) || 0;
        const hasFilledBg = Boolean(bgRgba && bgRgba.a >= 0.8 && rgbToHex(bgRgba) !== bodyBgHex);
        const hasVisibleBorder = borderW >= 0.5 && parseRgba(cs.borderTopColor)?.a >= 0.15;
        const isButtonLike =
          el.tagName === 'BUTTON' ||
          el.getAttribute('role') === 'button' ||
          hasFilledBg ||
          (hasVisibleBorder && parseFloat(cs.paddingLeft) >= 8);

        if (!isButtonLike) continue;

        const radPx = parseFloat(cs.borderTopLeftRadius) || 0;
        const isPill = radPx >= r.height / 2 - 1 || radPx >= 999;
        buttonRadiusSamples.push(isPill ? 9999 : Math.round(radPx));
        buttonHeightSamples.push(Math.round(r.height));

        if (hasFilledBg) {
          const hex = rgbToHex(bgRgba);
          const hsl = rgbToHsl(bgRgba);
          const inAboveFold = r.top < 1400;
          const areaBonus = Math.min(8, Math.round((r.width * r.height) / 1800));
          // 高饱和色按钮在首屏或整页权重高
          if (hsl.s >= 35 && hsl.l >= 18 && hsl.l <= 70) {
            addScore(primaryColorScores, hex, (inAboveFold ? 10 : 4) + areaBonus);
          }
        }
      }

      // 输入框实测
      const inputEls = Array.from(
        document.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]), select')
      );
      for (const inp of inputEls) {
        if (!isVisible(inp)) continue;
        const r = inp.getBoundingClientRect();
        if (r.height < 24 || r.height > 64 || r.width < 60) continue;
        const cs = getComputedStyle(inp);
        const radPx = parseFloat(cs.borderTopLeftRadius) || 0;
        inputRadiusSamples.push(radPx >= r.height / 2 - 1 ? 9999 : Math.round(radPx));
        inputHeightSamples.push(Math.round(r.height));
        const bRgba = parseRgba(cs.borderTopColor);
        if (bRgba && bRgba.a >= 0.15) addScore(borderColorCounts, rgbToHex(bRgba), 3);
      }

      // 卡片、区块中性表面色、边框色与次要文字色实测
      const blockEls = Array.from(document.querySelectorAll('section, article, div, main, footer'));
      let scannedBlocks = 0;
      for (const el of blockEls) {
        if (scannedBlocks > 450) break;
        if (!isVisible(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 160 || r.height < 60) continue;
        scannedBlocks++;
        const cs = getComputedStyle(el);

        const bgRgba = parseRgba(cs.backgroundColor);
        const borderW = parseFloat(cs.borderTopWidth) || 0;
        const borderRgba = parseRgba(cs.borderTopColor);
        const radPx = parseFloat(cs.borderTopLeftRadius) || 0;

        if (bgRgba && bgRgba.a >= 0.85) {
          const hex = rgbToHex(bgRgba);
          const hsl = rgbToHsl(bgRgba);
          // 柔和中性表面（与 bodyBg 不同，且饱和度低）
          if (hex !== bodyBgHex && hsl.s <= 28) {
            if (!isDarkDefault && hsl.l >= 88 && hsl.l <= 99) {
              addScore(surfaceSubtleCounts, hex, 2);
            } else if (isDarkDefault && hsl.l >= 6 && hsl.l <= 24) {
              addScore(surfaceSubtleCounts, hex, 2);
            }
          }
        }

        if (borderW >= 0.5 && borderW <= 2 && borderRgba && borderRgba.a >= 0.12) {
          const bHex = rgbToHex(borderRgba);
          const bHsl = rgbToHsl(borderRgba);
          if (bHsl.s <= 28 && bHex !== bodyBgHex) {
            addScore(borderColorCounts, bHex, 1);
          }
        }

        if ((borderW >= 0.5 || (bgRgba && bgRgba.a >= 0.85 && rgbToHex(bgRgba) !== bodyBgHex)) && r.width <= vw * 0.9 && r.height <= 900 && radPx >= 4 && radPx <= 32) {
          cardRadiusSamples.push(Math.round(radPx));
        }
      }

      // 次要文字色实测（支持 rgba 半透明文字与背景混合）
      function blendOnBg(fg, bg) {
        const a = fg.a;
        return {
          r: Math.round(fg.r * a + bg.r * (1 - a)),
          g: Math.round(fg.g * a + bg.g * (1 - a)),
          b: Math.round(fg.b * a + bg.b * (1 - a)),
          a: 1,
        };
      }

      const mainTextEls = Array.from(document.querySelectorAll('main p, main span, main small, main li, main td, main th, main label'));
      const textEls = mainTextEls.length >= 10
        ? mainTextEls
        : Array.from(document.querySelectorAll('p, span, small, li, td, th, label'));
      let scannedTexts = 0;
      for (const el of textEls) {
        if (scannedTexts > 350) break;
        if (!isVisible(el)) continue;
        const txt = (el.textContent || '').trim();
        if (txt.length < 4 || txt.length > 240) continue;
        scannedTexts++;
        const cs = getComputedStyle(el);
        const cRgba = parseRgba(cs.color);
        if (!cRgba || cRgba.a < 0.25) continue;
        const blended = cRgba.a < 0.99 ? blendOnBg(cRgba, bodyBgRgba) : cRgba;
        const cHex = rgbToHex(blended);
        if (cHex === bodyFgHex || cHex === bodyBgHex) continue;
        const cHsl = rgbToHsl(blended);
        if (cHsl.s <= 25 && ((!isDarkDefault && cHsl.l >= 28 && cHsl.l <= 68) || (isDarkDefault && cHsl.l >= 42 && cHsl.l <= 78))) {
          addScore(mutedFgCounts, cHex, 1);
        }
      }

      // 众数/中位数工具
      function pickMode(arr) {
        if (!arr || arr.length === 0) return null;
        const counts = new Map();
        for (const v of arr) counts.set(v, (counts.get(v) || 0) + 1);
        return Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0][0];
      }

      function pickTopKey(map) {
        if (!map || map.size === 0) return null;
        return Array.from(map.entries()).sort((a, b) => b[1] - a[1])[0][0];
      }

      const primaryHex = pickTopKey(primaryColorScores);
      const surfaceSubtleHex = pickTopKey(surfaceSubtleCounts);
      const borderHex = pickTopKey(borderColorCounts);
      const mutedFgHex = pickTopKey(mutedFgCounts);

      const modeButtonRadius = pickMode(buttonRadiusSamples);
      const modeButtonHeight = pickMode(buttonHeightSamples);
      const modeInputHeight = pickMode(inputHeightSamples);
      const modeCardRadius = pickMode(cardRadiusSamples);

      // --- 真实语义 DOM 盘点（替代粗糙正文正则）---
      const visibleCount = (sel) => {
        try {
          return Array.from(document.querySelectorAll(sel)).filter(isVisible).length;
        } catch {
          return 0;
        }
      };

      const domAudit = {
        // Actions
        'button': visibleCount('button, [role="button"]') > 0,
        'icon-button': Array.from(document.querySelectorAll('button[aria-label], [role="button"][aria-label]')).some(
          (b) => isVisible(b) && b.querySelector('svg') && (b.textContent || '').trim().length === 0
        ),
        'button-group': visibleCount('[role="group"] > button, [data-slot="button-group"]') > 0,
        'toggle-button': visibleCount('button[aria-pressed]') > 0,
        'toggle-button-group': visibleCount('[data-slot="toggle-group"], [role="group"] button[aria-pressed]') > 0,
        // Navigation
        'breadcrumbs': visibleCount('nav[aria-label*="breadcrumb" i], [data-slot="breadcrumb"]') > 0,
        'tabs': visibleCount('[role="tablist"], [data-slot="tabs"]') > 0,
        'segmented-control': visibleCount('[role="radiogroup"][data-slot*="segment" i], [data-slot="segmented-control"]') > 0,
        'pagination': visibleCount('nav[aria-label*="pagination" i], [data-slot="pagination"]') > 0,
        'collapsible': visibleCount('details, [data-slot="collapsible"], button[aria-expanded][aria-controls]') > 0,
        'accordion': visibleCount('[data-slot="accordion"], details > summary') > 0,
        'stepper': visibleCount('[aria-current="step"], [data-slot="stepper"]') > 0,
        'link': visibleCount('a[href]') > 0,
        'outline': visibleCount('nav[aria-label*="table of contents" i], nav[aria-label*="outline" i]') > 0,
        // Forms
        'text-input': visibleCount('input[type="text"], input[type="email"], input[type="search"], input[type="url"], input:not([type])') > 0,
        'text-area': visibleCount('textarea') > 0,
        'number-input': visibleCount('input[type="number"]') > 0,
        'input-group': visibleCount('[data-slot="input-group"]') > 0,
        'select': visibleCount('select, [role="combobox"], [data-slot="select"]') > 0,
        'multi-selector': visibleCount('select[multiple], [aria-multiselectable="true"]') > 0,
        'combobox': visibleCount('[role="combobox"][aria-autocomplete]') > 0,
        'checkbox': visibleCount('input[type="checkbox"], [role="checkbox"]') > 0,
        'switch': visibleCount('[role="switch"], [data-slot="switch"]') > 0,
        'radio-group': visibleCount('input[type="radio"], [role="radiogroup"]') > 0,
        'slider': visibleCount('input[type="range"], [role="slider"]') > 0,
        'file-input': visibleCount('input[type="file"]') > 0,
        'field': visibleCount('label[for], fieldset, [data-slot="field"]') > 0,
        'command-search': visibleCount('[cmdk-root], [data-slot="command"]') > 0,
        // DateTime
        'date-input': visibleCount('input[type="date"]') > 0,
        'date-range-input': visibleCount('[data-slot="date-range"]') > 0,
        'time-input': visibleCount('input[type="time"]') > 0,
        'calendar': visibleCount('[role="grid"][aria-label*="calendar" i], [data-slot="calendar"]') > 0,
        'timestamp': visibleCount('time[datetime]') > 0,
        // DataDisplay
        'badge': visibleCount('[data-slot="badge"], [class*="badge" i]') > 0,
        'status-dot': visibleCount('[data-slot="status-dot"], [class*="status-dot" i]') > 0,
        'token': visibleCount('[data-slot="token"], [data-slot="chip"]') > 0,
        'avatar': visibleCount('[data-slot="avatar"], img[class*="avatar" i]') > 0,
        'avatar-group': visibleCount('[data-slot="avatar-group"]') > 0,
        'card': cardRadiusSamples.length >= 2 || visibleCount('[data-slot="card"], article') > 0,
        'clickable-card': visibleCount('a > article, article > a, [data-slot="card"][role="button"]') > 0,
        'table': visibleCount('table, [role="table"]') > 0,
        'list': visibleCount('main ul, main ol, [role="list"]') > 0,
        'tree-list': visibleCount('[role="tree"]') > 0,
        'metadata-list': visibleCount('dl') > 0,
        'overflow-list': visibleCount('[data-slot="overflow-list"]') > 0,
        'kbd': visibleCount('kbd') > 0,
        // RichContent
        'code': visibleCount('code') > 0,
        'code-block': visibleCount('pre') > 0,
        'blockquote': visibleCount('blockquote') > 0,
        'markdown': visibleCount('.prose, [data-slot="markdown"]') > 0,
        'rich-text-editor': visibleCount('[contenteditable="true"], .ProseMirror, .tiptap') > 0,
        'aspect-ratio': visibleCount('[data-slot="aspect-ratio"], video, iframe') > 0,
        'thumbnail': visibleCount('main img, picture img') > 0,
        // AiChat
        'chat-message': visibleCount('[data-slot="chat-message"], [data-message-role]') > 0,
        'chat-message-list': visibleCount('[data-slot="chat-message-list"]') > 0,
        'chat-tool-calls': visibleCount('[data-slot="chat-tool-calls"]') > 0,
        'citation': visibleCount('[data-slot="citation"], sup a[href^="#ref"]') > 0,
        // Feedback
        'banner': visibleCount('[role="alert"], [data-slot="banner"]') > 0,
        'toast': visibleCount('[data-sonner-toaster], [data-slot="toast"]') > 0,
        'dialog': visibleCount('dialog[open], [role="dialog"], [aria-haspopup="dialog"]') > 0,
        'alert-dialog': visibleCount('[role="alertdialog"]') > 0,
        'drawer': visibleCount('[data-slot="drawer"], [data-slot="sheet"]') > 0,
        'popover': visibleCount('[data-slot="popover"]') > 0,
        'dropdown-menu': visibleCount('[aria-haspopup="menu"], [data-slot="dropdown-menu"]') > 0,
        'context-menu': visibleCount('[data-slot="context-menu"]') > 0,
        'tooltip': visibleCount('[role="tooltip"], [data-slot="tooltip"]') > 0,
        'progress-and-spinner': visibleCount('progress, [role="progressbar"]') > 0,
        'skeleton-and-empty': visibleCount('[data-slot="skeleton"], [data-slot="empty"]') > 0,
      };

      const blockAudit = {
        'app-shell': Boolean(headerEl || sidebarEl),
        'side-nav': Boolean(sidebarEl && sidebarEl.querySelector('nav, a')),
        'page-toolbar': Boolean(headerEl),
        'metric-strip': visibleCount('[data-slot="metric-strip"]') > 0,
        'filter-toolbar': visibleCount('main input[type="search"], main select') > 0,
        'data-table-block': visibleCount('table, [role="table"]') > 0,
        'detail-metadata-panel': visibleCount('dl') > 0,
        'activity-timeline': visibleCount('[data-slot="timeline"]') > 0,
        'chat-composer-block': visibleCount('[data-chat-composer], [data-slot="chat-composer"]') > 0,
        'settings-form-section': visibleCount('form fieldset, form label') > 0,
        'empty-and-loading-block': visibleCount('[data-slot="skeleton"], [data-slot="empty"]') > 0,
      };

      return {
        title,
        description,
        htmlLang,
        defaultTheme: isDarkDefault ? 'dark' : 'light',
        colors: {
          backgroundHex: bodyBgHex,
          foregroundHex: bodyFgHex,
          primaryHex,
          surfaceSubtleHex,
          borderHex,
          mutedFgHex,
          topPrimaryCandidates: Array.from(primaryColorScores.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([hex, score]) => ({ hex, score })),
        },
        fonts: {
          fontSans: bodyFont,
          headingFont,
          fontMono: monoFont,
          loadedFonts,
        },
        radii: {
          control: modeButtonRadius !== null ? `${modeButtonRadius}px` : null,
          card: modeCardRadius !== null ? `${modeCardRadius}px` : null,
          isPillButton: modeButtonRadius === 9999,
        },
        sizing: {
          buttonHeight: modeButtonHeight !== null ? `${modeButtonHeight}px` : null,
          controlHeight: modeInputHeight !== null ? `${modeInputHeight}px` : null,
        },
        layout: {
          hasGlobalHeader: Boolean(headerEl),
          hasSidebar: Boolean(sidebarEl),
          headerHeight,
          sidebarWidth: sidebarEl ? `${Math.round(sidebarEl.getBoundingClientRect().width)}px` : null,
          navAlignment,
          hasHeaderSearch,
          hasHeaderCta,
          headerNavItems,
        },
        brandLogoSvgs,
        domAudit,
        blockAudit,
      };
    });

    // 2. 暗色/另一主题渲染态实测（支持 prefers-color-scheme 与 html.dark / data-theme）
    async function measureThemeState(expectedMode, refBgHex) {
      return page.evaluate(({ mode, refBg }) => {
        const colorCache = new Map();
        let colorCanvasCtx = null;
        function parseRgba(str) {
          if (!str || str === 'transparent' || str === 'none') return null;
          if (colorCache.has(str)) return colorCache.get(str);
          const m = str.match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i);
          if (m) {
            const r = Math.round(parseFloat(m[1]));
            const g = Math.round(parseFloat(m[2]));
            const b = Math.round(parseFloat(m[3]));
            const a = m[4] !== undefined ? (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4])) : 1;
            const res = { r, g, b, a };
            colorCache.set(str, res);
            return res;
          }
          try {
            if (!colorCanvasCtx) {
              const c = document.createElement('canvas');
              c.width = 1;
              c.height = 1;
              colorCanvasCtx = c.getContext('2d', { willReadFrequently: true });
            }
            if (colorCanvasCtx) {
              colorCanvasCtx.clearRect(0, 0, 1, 1);
              colorCanvasCtx.fillStyle = 'rgba(0,0,0,0)';
              colorCanvasCtx.fillStyle = str;
              colorCanvasCtx.fillRect(0, 0, 1, 1);
              const data = colorCanvasCtx.getImageData(0, 0, 1, 1).data;
              const res = data[3] === 0 ? null : { r: data[0], g: data[1], b: data[2], a: data[3] / 255 };
              colorCache.set(str, res);
              return res;
            }
          } catch {
            // ignore
          }
          colorCache.set(str, null);
          return null;
        }
        function rgbToHex(rgba) {
          if (!rgba) return null;
          const toHex = (n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
          return `#${toHex(rgba.r)}${toHex(rgba.g)}${toHex(rgba.b)}`;
        }
        function rgbToHsl(rgba) {
          const r = rgba.r / 255;
          const g = rgba.g / 255;
          const b = rgba.b / 255;
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          let h = 0;
          let s = 0;
          const l = (max + min) / 2;
          if (max !== min) {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            switch (max) {
              case r: h = (g - b) / d + (g < b ? 6 : 0); break;
              case g: h = (b - r) / d + 2; break;
              case b: h = (r - g) / d + 4; break;
            }
            h /= 6;
          }
          return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
        }
        function isVisible(el) {
          if (!el || el.nodeType !== 1) return false;
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
          const rect = el.getBoundingClientRect();
          return rect.width > 1 && rect.height > 1;
        }
        function getEffectiveBg(el) {
          let cur = el;
          while (cur && cur.nodeType === 1) {
            const rgba = parseRgba(getComputedStyle(cur).backgroundColor);
            if (rgba && rgba.a >= 0.85) return rgba;
            cur = cur.parentElement;
          }
          return { r: 255, g: 255, b: 255, a: 1 };
        }
        function blendOnBg(fg, bg) {
          const a = fg.a;
          return {
            r: Math.round(fg.r * a + bg.r * (1 - a)),
            g: Math.round(fg.g * a + bg.g * (1 - a)),
            b: Math.round(fg.b * a + bg.b * (1 - a)),
            a: 1,
          };
        }
        function pickTop(map) {
          if (!map || map.size === 0) return null;
          return Array.from(map.entries()).sort((a, b) => b[1] - a[1])[0][0];
        }

        const bgRgba = getEffectiveBg(document.body);
        const bgHex = rgbToHex(bgRgba);
        const bgL = rgbToHsl(bgRgba).l;
        const fgRgba = parseRgba(getComputedStyle(document.body).color);
        const fgHex = rgbToHex(fgRgba);

        const isDarkMode = mode === 'dark';
        const supported = isDarkMode
          ? bgL <= 24 && bgHex !== refBg
          : bgL >= 65 && bgHex !== refBg;

        if (!supported) {
          return {
            supported: false,
            backgroundHex: null,
            foregroundHex: null,
            primaryHex: null,
            surfaceSubtleHex: null,
            borderHex: null,
            mutedFgHex: null,
          };
        }

        const primaryScores = new Map();
        const surfaceCounts = new Map();
        const borderCounts = new Map();
        const mutedCounts = new Map();

        for (const el of Array.from(document.querySelectorAll('button, a, [role="button"]'))) {
          if (!isVisible(el)) continue;
          const r = el.getBoundingClientRect();
          if (r.width < 44 || r.height < 26 || r.height > 72 || r.width > 520) continue;
          const bg = parseRgba(getComputedStyle(el).backgroundColor);
          if (!bg || bg.a < 0.8) continue;
          const hex = rgbToHex(bg);
          if (hex === bgHex) continue;
          const hsl = rgbToHsl(bg);
          if (hsl.s >= 35 && hsl.l >= 18 && hsl.l <= 72) {
            primaryScores.set(hex, (primaryScores.get(hex) || 0) + (r.top < 1400 ? 10 : 4));
          }
        }

        let scanned = 0;
        for (const el of Array.from(document.querySelectorAll('section, article, div, main'))) {
          if (scanned > 300) break;
          if (!isVisible(el)) continue;
          const r = el.getBoundingClientRect();
          if (r.width < 160 || r.height < 60) continue;
          scanned++;
          const cs = getComputedStyle(el);
          const bg = parseRgba(cs.backgroundColor);
          if (bg && bg.a >= 0.85) {
            const hex = rgbToHex(bg);
            const hsl = rgbToHsl(bg);
            if (hex !== bgHex && hsl.s <= 28) {
              if (isDarkMode && hsl.l >= 6 && hsl.l <= 26) {
                surfaceCounts.set(hex, (surfaceCounts.get(hex) || 0) + 1);
              } else if (!isDarkMode && hsl.l >= 88 && hsl.l <= 99) {
                surfaceCounts.set(hex, (surfaceCounts.get(hex) || 0) + 1);
              }
            }
          }
          const bw = parseFloat(cs.borderTopWidth) || 0;
          const bRgba = parseRgba(cs.borderTopColor);
          if (bw >= 0.5 && bw <= 2 && bRgba && bRgba.a >= 0.12) {
            const blended = bRgba.a < 0.99 ? blendOnBg(bRgba, bgRgba) : bRgba;
            const bHex = rgbToHex(blended);
            const bHsl = rgbToHsl(blended);
            if (bHex !== bgHex && bHsl.s <= 28) {
              if (isDarkMode && bHsl.l >= 12 && bHsl.l <= 45) {
                borderCounts.set(bHex, (borderCounts.get(bHex) || 0) + 1);
              } else if (!isDarkMode && bHsl.l >= 70 && bHsl.l <= 96) {
                borderCounts.set(bHex, (borderCounts.get(bHex) || 0) + 1);
              }
            }
          }
        }

        const mainTexts = Array.from(document.querySelectorAll('main p, main span, main small, main li, main td, main label'));
        const textPool = mainTexts.length >= 10
          ? mainTexts
          : Array.from(document.querySelectorAll('p, span, small, li, td, label'));
        let tScanned = 0;
        for (const el of textPool) {
          if (tScanned > 250) break;
          if (!isVisible(el)) continue;
          const txt = (el.textContent || '').trim();
          if (txt.length < 4 || txt.length > 240) continue;
          tScanned++;
          const cRgba = parseRgba(getComputedStyle(el).color);
          if (!cRgba || cRgba.a < 0.25) continue;
          const blended = cRgba.a < 0.99 ? blendOnBg(cRgba, bgRgba) : cRgba;
          const cHex = rgbToHex(blended);
          const cHsl = rgbToHsl(blended);
          if (cHex !== fgHex && cHex !== bgHex && cHsl.s <= 25) {
            if (isDarkMode && cHsl.l >= 42 && cHsl.l <= 78) {
              mutedCounts.set(cHex, (mutedCounts.get(cHex) || 0) + 1);
            } else if (!isDarkMode && cHsl.l >= 28 && cHsl.l <= 68) {
              mutedCounts.set(cHex, (mutedCounts.get(cHex) || 0) + 1);
            }
          }
        }

        return {
          supported: true,
          backgroundHex: bgHex,
          foregroundHex: fgHex,
          primaryHex: pickTop(primaryScores),
          surfaceSubtleHex: pickTop(surfaceCounts),
          borderHex: pickTop(borderCounts),
          mutedFgHex: pickTop(mutedCounts),
        };
      }, { mode: expectedMode, refBg: refBgHex });
    }

    let lightSupported = true;
    let darkMeasurement;

    if (lightMeasurement.defaultTheme === 'dark') {
      // 原生暗色站点：默认态实测结果归入 dark，再反向探测是否支持浅色模式
      darkMeasurement = {
        supported: true,
        backgroundHex: lightMeasurement.colors.backgroundHex,
        foregroundHex: lightMeasurement.colors.foregroundHex,
        primaryHex: lightMeasurement.colors.primaryHex,
        surfaceSubtleHex: lightMeasurement.colors.surfaceSubtleHex,
        borderHex: lightMeasurement.colors.borderHex,
        mutedFgHex: lightMeasurement.colors.mutedFgHex,
      };
      await page.evaluate(() => {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
        document.documentElement.setAttribute('data-theme', 'light');
      });
      await page.waitForTimeout(200);
      const probedLight = await measureThemeState('light', darkMeasurement.backgroundHex);
      if (probedLight.supported) {
        lightSupported = true;
        lightMeasurement.colors = {
          ...lightMeasurement.colors,
          backgroundHex: probedLight.backgroundHex,
          foregroundHex: probedLight.foregroundHex,
          primaryHex: probedLight.primaryHex || darkMeasurement.primaryHex,
          surfaceSubtleHex: probedLight.surfaceSubtleHex,
          borderHex: probedLight.borderHex,
          mutedFgHex: probedLight.mutedFgHex,
        };
      } else {
        lightSupported = false;
        lightMeasurement.colors = {
          ...lightMeasurement.colors,
          backgroundHex: null,
          foregroundHex: null,
          surfaceSubtleHex: null,
          borderHex: null,
          mutedFgHex: null,
        };
      }
    } else {
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.waitForTimeout(250);
      darkMeasurement = await measureThemeState('dark', lightMeasurement.colors.backgroundHex);

      if (!darkMeasurement.supported) {
        await page.evaluate(() => {
          document.documentElement.classList.add('dark');
          document.documentElement.setAttribute('data-theme', 'dark');
        });
        await page.waitForTimeout(200);
        darkMeasurement = await measureThemeState('dark', lightMeasurement.colors.backgroundHex);
      }
    }

    // 字体授权 / 外链商业字体检测
    const SYSTEM_FONTS = new Set([
      'system-ui', '-apple-system', 'blinkmacsystemfont', 'segoe ui', 'roboto',
      'helvetica neue', 'helvetica', 'arial', 'sans-serif', 'serif', 'monospace',
      'ui-sans-serif', 'ui-serif', 'ui-monospace', 'sfmono-regular', 'menlo',
      'monaco', 'consolas', 'georgia', 'times new roman', 'pingfang sc',
      'microsoft yahei', 'noto sans', 'inter', 'geist', 'plus jakarta sans',
    ]);
    const primaryFontFamily = lightMeasurement.fonts.fontSans
      ? lightMeasurement.fonts.fontSans.split(',')[0].replace(/^["']|["']$/g, '').trim()
      : null;
    const isCustomWebFont = Boolean(
      primaryFontFamily && !SYSTEM_FONTS.has(primaryFontFamily.toLowerCase())
    );
    const fontAudit = {
      primaryFontFamily,
      isCustomWebFont,
      loadedFonts: lightMeasurement.fonts.loadedFonts || [],
    };

    await context.close();

    return {
      available: true,
      ok: true,
      data: {
        ...lightMeasurement,
        lightSupported,
        fontAudit,
        dark: darkMeasurement,
        screenshotSaved: Boolean(screenshotPath && fs.existsSync(screenshotPath)),
      },
    };
  } catch (err) {
    return {
      available: true,
      ok: false,
      reason: `Headless 浏览器实测失败 (${err.message})`,
    };
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}

module.exports = {
  findChromeExecutable,
  loadPlaywrightCore,
  isBrowserProbeAvailable,
  probeUrlWithBrowser,
};

if (require.main === module) {
  const url = process.argv[2];
  const screenshot = process.argv[3] || null;
  if (!url) {
    console.error('用法: node scripts/browser-probe.js <url> [screenshotPath]');
    process.exit(1);
  }
  probeUrlWithBrowser(url, { screenshotPath: screenshot })
    .then((res) => {
      console.log(JSON.stringify(res, null, 2));
      process.exit(res.ok ? 0 : 1);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
