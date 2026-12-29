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
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');
const {
  createSanitizeStats,
  sanitizeText,
  sanitizeHtmlSnapshot,
  sanitizeObject,
} = require('./lib/sanitize-probe.js');
const { resolveProxyConfig, toPlaywrightProxy } = require('./lib/proxy-utils.js');

const REPO_ROOT = path.resolve(__dirname, '..');

const OPEN_SOURCE_FONT_FAMILIES = new Set([
  'inter', 'geist', 'geist sans', 'geist mono', 'roboto', 'roboto mono',
  'plus jakarta sans', 'dm sans', 'dm mono', 'ibm plex sans', 'ibm plex mono',
  'jetbrains mono', 'source sans 3', 'source sans pro', 'source code pro',
  'space grotesk', 'space mono', 'manrope', 'outfit', 'work sans', 'open sans',
  'lato', 'montserrat', 'poppins', 'noto sans', 'noto sans sc', 'noto serif',
  'noto serif sc', 'noto sans tc', 'noto sans jp', 'noto sans kr',
  'fira code', 'fira sans', 'lora', 'merriweather', 'playfair display',
  'public sans', 'figtree', 'instrument sans', 'bricolage grotesque', 'sora',
  'archivo', 'rubik', 'nunito', 'raleway', 'ubuntu', 'barlow', 'karla',
  // 常见中文/东亚开源或免费商用字体
  'harmonyos sans', 'harmonyos sans sc', 'harmonyos sans tc',
  'alibaba puhuiti', 'alibaba puhuiti 2.0', 'alibaba puhuiti 3.0', 'alibabapuhuiti',
  'alimama shuheiti', 'alimama fangyuanti', 'alimama agile', '阿里妈妈数黑体',
  'misans', 'mi sans', 'lxgw wenkai', 'lxgw wenkai screen', 'lxgw wenkai mono',
  'source han sans', 'source han sans sc', 'source han sans cn', 'source han sans tc',
  'source han serif', 'source han serif sc', 'source han serif cn',
  'smiley sans', 'zcool xiaowei', 'zcool qingke huangyou', 'ma shan zheng',
  'oppo sans', 'opposans', 'sarasa gothic', 'maple mono',
  '思源黑体', '思源宋体', '阿里巴巴普惠体', '霞鹜文楷', '鸿蒙黑体', '得意黑',
]);

const SYSTEM_FONT_FAMILIES = new Set([
  'system-ui', '-apple-system', 'blinkmacsystemfont', 'segoe ui',
  'helvetica neue', 'helvetica', 'arial', 'sans-serif', 'serif', 'monospace',
  'ui-sans-serif', 'ui-serif', 'ui-monospace', 'sfmono-regular', 'menlo',
  'monaco', 'consolas', 'georgia', 'times new roman',
  'pingfang', 'pingfang sc', 'pingfang tc', 'pingfang hk', '苹方',
  'hiragino sans gb', 'heiti sc', 'stheiti', 'songti sc', 'simsun', 'simhei', 'kaiti',
  'microsoft yahei', '微软雅黑', 'sf pro', 'sf pro text', 'sf pro display', 'sf mono',
  'apple color emoji', 'segoe ui emoji', 'noto color emoji',
]);

const ICON_FONT_NAME_RE =
  /(?:\b(?:iconfont|font\s*awesome|fontawesome|fa-(?:solid|regular|brands|light|thin|duotone)|material\s*(?:icons|symbols)|remixicon|bootstrap-icons|tabler-icons|element-icons|feather(?:-icons)?|icomoon|ionicons|codicon|octicons|dashicons|glyphicons?|anticon|van-icon|el-icon|lucide-static)\b|(?:^|[-_\s])icons?$)/i;

const ICON_FONT_URL_RE =
  /at\.alicdn\.com\/t\/(?:c\/)?font_|fontawesome|font-awesome|material(?:-|\+|_)?(?:icons|symbols)|remixicon|bootstrap-icons|tabler-icons|element-icons|icomoon|ionicons|codicon|feather-icons|lucide-static/i;

/**
 * 归一化字体家族名：去除首尾引号，并将 Next.js next/font 生成的 hash 字体名
 * （如 __Inter_a1b2c3、__Geist_Mono_Fallback_9f8e7d）还原为规范字体名。
 */
function normalizeFontFamilyName(raw) {
  let name = String(raw || '').replace(/^["']|["']$/g, '').trim();
  if (!name) return '';
  // Next.js next/font 命名规范：__Font_Name_<6-8位hex> 或 __Font_Name_Fallback_<hex>
  const nextFontMatch = name.match(/^__([A-Za-z][A-Za-z0-9_]*?)(?:_Fallback)?_[0-9a-f]{5,12}$/i);
  if (nextFontMatch) {
    name = nextFontMatch[1].replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  }
  return name;
}

/**
 * 归一化逗号分隔的 font-family 字体栈：将 Next.js hash 字体名还原为规范名并去重（避免 Fallback 归一化后重复）。
 */
function normalizeFontStack(fontStack = '') {
  if (!fontStack || typeof fontStack !== 'string') return fontStack || '';
  const parts = [];
  const seen = new Set();
  for (const rawPart of fontStack.split(',')) {
    const trimmed = rawPart.trim();
    if (!trimmed) continue;
    const norm = normalizeFontFamilyName(trimmed);
    const key = norm.toLowerCase();
    if (!norm || seen.has(key)) continue;
    seen.add(key);
    parts.push(/\s/.test(norm) && !/^(?:sans-serif|serif|monospace|system-ui|ui-sans-serif|ui-serif|ui-monospace)$/i.test(norm) ? `"${norm}"` : norm);
  }
  return parts.join(', ');
}

/**
 * 判断某个字体家族或其远程 URL 是否属于图标字体（Icon Font）。
 */
function isIconFontFamily(familyName, srcUrls = []) {
  const norm = normalizeFontFamilyName(familyName);
  if (ICON_FONT_NAME_RE.test(String(familyName || '')) || ICON_FONT_NAME_RE.test(norm)) {
    return true;
  }
  return (srcUrls || []).some((u) => {
    const urlStr = typeof u === 'string' ? u : String((u && u.url) || '');
    return ICON_FONT_URL_RE.test(urlStr);
  });
}

/**
 * 字体分级：icon-font > system > open-source > commercial-or-custom。
 */
function classifyFontFamily(familyName, srcUrls = []) {
  if (isIconFontFamily(familyName, srcUrls)) return 'icon-font';
  const norm = normalizeFontFamilyName(familyName);
  const low = norm.toLowerCase().trim();
  const rawLow = String(familyName || '').replace(/^["']|["']$/g, '').toLowerCase().trim();
  if (!low) return 'system';
  if (SYSTEM_FONT_FAMILIES.has(low) || SYSTEM_FONT_FAMILIES.has(rawLow)) return 'system';
  if (OPEN_SOURCE_FONT_FAMILIES.has(low) || OPEN_SOURCE_FONT_FAMILIES.has(rawLow)) return 'open-source';
  // 兼容连字符与字重后缀写法（如 Alibaba-PuHuiTi-Bold -> alibaba puhuiti）
  const strippedWeightLow = low
    .replace(/[-_]+/g, ' ')
    .replace(/\s+(?:thin|hairline|extralight|ultralight|light|regular|normal|book|medium|semibold|demibold|bold|extrabold|ultrabold|black|heavy|italic|oblique)(?:\s+(?:italic|oblique))?$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (strippedWeightLow && OPEN_SOURCE_FONT_FAMILIES.has(strippedWeightLow)) return 'open-source';
  const hasPublicCdn = (srcUrls || []).some((u) => {
    const urlStr = typeof u === 'string' ? u : String((u && u.url) || '');
    return /fonts\.gstatic\.com|fonts\.googleapis\.com|cdn\.jsdelivr\.net|unpkg\.com|fonts\.bunny\.net|api\.fontshare\.com|cdn\.bootcdn\.net|fonts\.loli\.net/i.test(urlStr);
  });
  if (hasPublicCdn) return 'open-source';
  return 'commercial-or-custom';
}

/**
 * 从 CSS 文本中解析 @font-face 规则（用于跨域样式表的网络层响应体补全）。
 */
function parseFontFacesFromCss(cssText = '', baseUrl = '') {
  if (!cssText || typeof cssText !== 'string') return [];
  const results = [];
  const blockRe = /@font-face\s*\{([^}]+)\}/gi;
  let m;
  while ((m = blockRe.exec(cssText)) !== null) {
    const body = m[1];
    const famMatch = body.match(/font-family\s*:\s*([^;]+)/i);
    if (!famMatch) continue;
    const family = famMatch[1].trim().replace(/^["']|["']$/g, '').trim();
    if (!family) continue;
    const weightMatch = body.match(/font-weight\s*:\s*([^;]+)/i);
    const styleMatch = body.match(/font-style\s*:\s*([^;]+)/i);
    const rangeMatch = body.match(/unicode-range\s*:\s*([^;]+)/i);
    const weight = weightMatch ? weightMatch[1].trim() : '400';
    const style = styleMatch ? styleMatch[1].trim() : 'normal';
    const unicodeRange = rangeMatch ? rangeMatch[1].trim() : null;
    // 兼容阿里 Iconfont 等多 src: 声明及 data:...;base64,... 混写：直接扫描整个 @font-face 块内的 url(...)
    const urls = [];
    const seenUrls = new Set();
    const urlRe = /url\((['"]?)([^'")]+)\1\)(?:\s*format\((['"]?)([^'")]+)\3\))?/gi;
    let um;
    while ((um = urlRe.exec(body)) !== null) {
      let resolved = um[2].trim();
      if (!resolved || resolved.startsWith('data:')) continue;
      try {
        resolved = baseUrl ? new URL(resolved, baseUrl).href : resolved;
      } catch {
        // keep original
      }
      if (seenUrls.has(resolved)) continue;
      seenUrls.add(resolved);
      urls.push({ url: resolved, format: um[4] || null });
    }
    // 现代格式（woff2/woff/ttf/otf）优先排在旧版 .eot 之前，防止 slice(0, 4) 切掉有效源
    const isLegacyEot = (u) => /\.eot(?:\?|#|$)/i.test(u.url) || /^embedded-opentype$/i.test(String(u.format || ''));
    const modernUrls = urls.filter((u) => !isLegacyEot(u));
    const orderedUrls = modernUrls.length > 0 ? modernUrls : urls;
    results.push({
      family,
      weight,
      style,
      srcUrls: orderedUrls.slice(0, 4),
      unicodeRange,
    });
  }
  return results;
}

/**
 * 按 unicode-range + font-weight + font-style 去重并优先保留 latin 与中文核心分片，
 * 避免传统固定条数截断切掉核心字形分片。
 */
function dedupeAndPrioritizeFontFaces(faces = [], maxFaces = 48) {
  if (!Array.isArray(faces) || faces.length === 0) return [];
  const seen = new Set();
  const deduped = [];
  for (const fc of faces) {
    const w = String(fc.weight || '400').trim();
    const st = String(fc.style || 'normal').trim().toLowerCase();
    const ur = String(fc.unicodeRange || '').replace(/\s+/g, '').toUpperCase();
    const firstUrl = Array.isArray(fc.srcUrls) && fc.srcUrls[0] ? String(fc.srcUrls[0].url || '') : '';
    const key = ur ? `${w}|${st}|${ur}` : `${w}|${st}|${firstUrl}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(fc);
  }
  if (deduped.length <= maxFaces) return deduped;

  const scoreFace = (fc) => {
    const ur = String(fc.unicodeRange || '').toUpperCase();
    if (!ur) return 100; // 全量字体最优先
    let score = 0;
    // Latin 核心分片
    if (/U\+0{0,4}(?:00|20)(?:-0{0,2}FF|-017F|-024F)?/i.test(ur)) score += 90;
    // 中文/CJK 核心分片（常用汉字区、标点区、全角区）
    if (/U\+(?:4E[0-9A-F]{2}|30[0-9A-F]{2}|34[0-9A-F]{2}|FF[0-9A-F]{2}|2E[0-9A-F]{2})/i.test(ur)) score += 85;
    // 常规字重优先
    if (/^(?:400|500|600|700|100\s+900)$/.test(String(fc.weight || ''))) score += 10;
    if (String(fc.style || 'normal').toLowerCase() === 'normal') score += 5;
    return score;
  };

  return deduped
    .map((fc, idx) => ({ fc, idx, score: scoreFace(fc) }))
    .sort((a, b) => (b.score - a.score) || (a.idx - b.idx))
    .slice(0, maxFaces)
    .map((x) => x.fc);
}

function slugifyId(text, fallback = 'icon') {
  const s = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return s || fallback;
}

/**
 * 重写 SVG 内部所有 id="..." 与 url(#...) / href="#..."，按内容短 hash 隔离命名空间，
 * 避免多个 SVG 图标共存于同一文档时出现 gradient/clipPath/mask ID 冲突。
 */
function rewriteSvgIds(svgHtml, hashHint = null) {
  const raw = String(svgHtml || '').trim();
  if (!raw) return { svgHtml: '', hash: '' };
  const hash = hashHint || crypto.createHash('sha1').update(raw).digest('hex').slice(0, 8);
  const idMap = new Map();

  // 1. 收集所有内部 id 属性
  const idRegex = /\bid="([^"]+)"/g;
  let match;
  while ((match = idRegex.exec(raw)) !== null) {
    const origId = match[1];
    if (!origId || origId.startsWith(`svg_${hash}_`)) continue;
    idMap.set(origId, `svg_${hash}_${origId}`);
  }

  if (idMap.size === 0) {
    return { svgHtml: raw, hash };
  }

  let rewritten = raw;
  for (const [origId, nextId] of idMap.entries()) {
    const esc = origId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    rewritten = rewritten
      .replace(new RegExp(`\\bid="${esc}"`, 'g'), `id="${nextId}"`)
      .replace(new RegExp(`url\\(\\s*['"]?#${esc}['"]?\\s*\\)`, 'g'), `url(#${nextId})`)
      .replace(new RegExp(`\\b(xlink:href|href)="#${esc}"`, 'g'), `$1="#${nextId}"`)
      .replace(new RegExp(`\\baria-labelledby="([^"]*\\b)${esc}(\\b[^"]*)"`, 'g'), `aria-labelledby="$1${nextId}$2"`);
  }

  return { svgHtml: rewritten, hash };
}

const CN_ICON_NAME_MAP = {
  关注: 'watch',
  星标: 'star',
  收藏: 'star',
  复刻: 'fork',
  分支: 'branch',
  代码: 'code',
  提交: 'commit',
  标签: 'tag',
  议题: 'issues',
  问题: 'issues',
  合并请求: 'pull-request',
  拉取请求: 'pull-request',
  服务: 'service',
  管理: 'settings',
  设置: 'settings',
  统计: 'stats',
  文档: 'wiki',
  维基: 'wiki',
  发行版: 'release',
  流水线: 'pipeline',
  克隆: 'clone',
  下载: 'download',
  搜索: 'search',
  通知: 'bell',
  新建: 'plus',
  添加: 'plus',
  仓库: 'repo',
  开源: 'open-source',
  复制: 'copy',
  更多: 'more',
  下拉: 'chevron-down',
  展开: 'chevron-down',
  安全: 'shield',
  企业: 'building',
  帮助: 'help',
  文件: 'file',
  文件夹: 'folder',
  评论: 'comment',
  点赞: 'thumbs-up',
  捐赠: 'heart',
};

function resolveSemanticIconSlug(meta = {}) {
  const candidates = [];
  if (meta.iconClassHint) {
    const rawCls = String(meta.iconClassHint).trim();
    // 优先解析 iconify--<set>--<name> / icon-<name> / lucide-<name>
    const iconifyM = rawCls.match(/iconify--[a-z0-9-]+--([a-z0-9_-]+)/i);
    if (iconifyM) candidates.push(iconifyM[1]);
    const prefixM = rawCls.match(/(?:^|\s)(?:icon|lucide|ri|mdi|fa|ant-icon|gitee-icon)[_-]([a-z0-9_-]+)/i);
    if (prefixM) candidates.push(prefixM[1]);
    candidates.push(rawCls);
  }
  if (meta.dataIcon) candidates.push(String(meta.dataIcon));
  if (meta.ariaLabel) candidates.push(String(meta.ariaLabel));
  if (meta.nameHint) candidates.push(String(meta.nameHint));
  if (meta.label) candidates.push(String(meta.label));

  for (const raw of candidates) {
    const cleaned = String(raw || '')
      .replace(/[▾▼⌄∨›»]+/g, ' ')
      .replace(/\b\d+[kKmM+]?\b/g, ' ')
      .trim();
    if (!cleaned) continue;
    // 先查中文业务词表
    for (const [cnKey, enVal] of Object.entries(CN_ICON_NAME_MAP)) {
      if (cleaned.includes(cnKey)) {
        return slugifyId(enVal, 'icon');
      }
    }
    const slug = slugifyId(cleaned, '');
    if (slug && slug !== 'icon' && slug.length >= 2) {
      return slug.slice(0, 32);
    }
  }
  return 'icon';
}

/**
 * 清洗并规范化单个 SVG 资产：提取 viewBox/width/height，按内容去重并重写内部 ID。
 */
function extractCleanSvgAsset(svgHtml, meta = {}) {
  const raw = String(svgHtml || '').trim();
  if (!raw || !raw.startsWith('<svg')) return null;

  // 移除 script/foreignObject 等不安全或多余节点
  let sanitized = raw
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\s+on[a-z]+="[^"]*"/gi, '')
    .trim();

  // 对缺显式 fill/stroke 的纯单色 SVG（如 Iconify mask-image 解码出的图标）注入 fill="currentColor"
  const openTagMatch = sanitized.match(/^<svg\b[^>]*>/i);
  if (openTagMatch) {
    const openTag = openTagMatch[0];
    const hasRootPaint = /\b(?:fill|stroke)\s*=/i.test(openTag);
    const hasInnerPaint = /\b(?:fill|stroke)\s*=\s*["'](?!none|currentColor)[^"']+["']/i.test(sanitized.slice(openTag.length));
    if (!hasRootPaint && !hasInnerPaint) {
      sanitized = openTag.replace(/>$/, ' fill="currentColor">') + sanitized.slice(openTag.length);
    }
  }

  const { svgHtml: cleanHtml, hash } = rewriteSvgIds(sanitized);
  const vbMatch = cleanHtml.match(/\bviewBox="([^"]+)"/i);
  const wMatch = cleanHtml.match(/\bwidth="([\d.]+)(?:px)?"/i);
  const hMatch = cleanHtml.match(/\bheight="([\d.]+)(?:px)?"/i);

  const width = meta.width || (wMatch ? Math.round(parseFloat(wMatch[1])) : 20);
  const height = meta.height || (hMatch ? Math.round(parseFloat(hMatch[1])) : 20);
  const viewBox = vbMatch ? vbMatch[1] : `0 0 ${width || 20} ${height || 20}`;
  const slugBase = resolveSemanticIconSlug(meta);
  const id = `icon-${slugBase}-${hash.slice(0, 6)}`;

  return {
    id,
    hash,
    slug: slugBase,
    viewBox,
    width,
    height,
    svgHtml: cleanHtml,
  };
}

/**
 * 隐藏常见 Cookie Consent / 隐私弹窗，防止污染基准截图与交互探测。
 */
async function dismissCookieBanners(page) {
  await page
    .evaluate(() => {
      const selectors = [
        '#onetrust-banner-sdk',
        '#onetrust-consent-sdk',
        '.ot-sdk-container',
        '#CybotCookiebotDialog',
        '#cookie-banner',
        '[id*="cookie-banner" i]',
        '[id*="cookie-consent" i]',
        '[class*="cookie-banner" i]',
        '[class*="cookie-consent" i]',
        '[role="dialog"][aria-label*="cookie" i]',
        '[aria-label*="cookie consent" i]',
        '[aria-label*="privacy preference" i]',
      ];
      for (const sel of selectors) {
        try {
          document.querySelectorAll(sel).forEach((el) => {
            el.style.setProperty('display', 'none', 'important');
            el.style.setProperty('visibility', 'hidden', 'important');
            el.style.setProperty('pointer-events', 'none', 'important');
          });
        } catch {
          // ignore invalid selector
        }
      }
    })
    .catch(() => {});
}

/**
 * 截图前通用清理遮挡主内容区的非模态自动弹出推广引导浮层（例如含「不再自动展开」/「跳过」/「关闭引导」的居中高 z-index 浮层）。
 * 严禁误关正文主骨架（header/nav/main/footer）或真实登录框（含 password 输入框或登录表单）。
 */
async function dismissPromotionalOverlays(page) {
  const result = await page
    .evaluate(() => {
      const vw = window.innerWidth || 1440;
      const vh = window.innerHeight || 900;
      const DISMISS_BTN_RE =
        /^(?:不再自动展开|不再提示|不再显示|跳过|跳过引导|关闭引导|稍后再说|暂不(?:体验|开启|升级)?|以后再说|知道了|我知道了|关闭弹窗|skip(?:\s+tour)?|dismiss|not\s+now|no\s+thanks|don['’]t\s+show\s+again)$/i;
      const PROMO_OVERLAY_HINT_RE =
        /(?:不再自动展开|跳过引导|关闭引导|新手引导|功能上新|立即体验|重磅上线|限时优惠|skip\s+tour|don['’]t\s+show\s+again|what['’]s\s+new)/i;
      const LOGIN_FORM_HINT_RE = /(?:密码登录|账号登录|手机号登录|验证码登录|sign\s*in|log\s*in|forgot\s+password|记住密码)/i;

      const isVisible = (el) => {
        if (!el || el.nodeType !== 1) return false;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
        const r = el.getBoundingClientRect();
        return r.width > 4 && r.height > 4;
      };

      const isProtectedContainer = (el) => {
        if (!el || el.nodeType !== 1) return true;
        const tag = el.tagName;
        if (['HTML', 'BODY', 'HEADER', 'NAV', 'MAIN', 'FOOTER', 'ARTICLE'].includes(tag)) return true;
        // 严禁触碰包含真实密码框或登录表单的对话框
        if (el.querySelector('input[type="password"]')) return true;
        const hasTextInput = Boolean(el.querySelector('input[type="text"], input[type="email"], input[type="tel"], input:not([type])'));
        const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (hasTextInput && LOGIN_FORM_HINT_RE.test(txt)) return true;
        return false;
      };

      const findHighZOverlayAncestor = (el) => {
        let cur = el;
        let best = null;
        while (cur && cur !== document.body && cur !== document.documentElement) {
          const cs = getComputedStyle(cur);
          const pos = cs.position;
          const z = parseInt(cs.zIndex, 10);
          if ((pos === 'fixed' || pos === 'absolute') && (Number.isFinite(z) && z >= 50 || cur.getAttribute('role') === 'dialog')) {
            const r = cur.getBoundingClientRect();
            const coversMeaningfulArea = r.width >= 200 && r.height >= 120 && r.width <= vw * 0.98;
            if (coversMeaningfulArea && !isProtectedContainer(cur)) {
              best = cur;
            }
          }
          cur = cur.parentElement;
        }
        return best;
      };

      let clickedCount = 0;
      let hiddenCount = 0;
      const dismissedLabels = [];

      // 步骤 1：优先点击高 z-index 推广引导浮层内的显式关闭/不再展开/跳过按钮
      const actionCandidates = Array.from(document.querySelectorAll('button, a, [role="button"], span, div'));
      const clickedOverlays = new Set();
      for (const el of actionCandidates) {
        if (clickedCount >= 3) break;
        if (!isVisible(el)) continue;
        // 避免命中大容器（仅匹配叶子或轻量交互控件）
        if (el.children.length > 2) continue;
        const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!txt || txt.length > 24 || !DISMISS_BTN_RE.test(txt)) continue;
        const overlay = findHighZOverlayAncestor(el);
        if (!overlay || clickedOverlays.has(overlay)) continue;
        const oRect = overlay.getBoundingClientRect();
        // 确认该浮层确实在视口可视范围内且未包住整个主内容结构
        if (oRect.bottom < 0 || oRect.top > vh) continue;
        if (overlay.querySelector('main, header, footer')) continue;
        try {
          el.click();
          clickedOverlays.add(overlay);
          clickedCount++;
          dismissedLabels.push(txt);
        } catch {
          // ignore click failure
        }
      }

      // 步骤 2：兜底隐藏点击后仍残留的明确居中高 z-index 推广引导浮层
      const fixedEls = Array.from(document.querySelectorAll('body *')).filter((el) => {
        if (!isVisible(el)) return false;
        const cs = getComputedStyle(el);
        if (cs.position !== 'fixed') return false;
        const z = parseInt(cs.zIndex, 10);
        if (!Number.isFinite(z) || z < 100) return false;
        return !isProtectedContainer(el);
      });

      for (const el of fixedEls) {
        if (el.querySelector('main, header, footer')) continue;
        const r = el.getBoundingClientRect();
        const centerX = r.left + r.width / 2;
        const centerY = r.top + r.height / 2;
        const nearCenter = Math.abs(centerX - vw / 2) <= vw * 0.28 && Math.abs(centerY - vh / 2) <= vh * 0.32;
        const areaRatio = (r.width * r.height) / Math.max(1, vw * vh);
        const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!nearCenter || areaRatio < 0.04 || areaRatio > 0.95) continue;
        if (!PROMO_OVERLAY_HINT_RE.test(txt)) continue;
        el.style.setProperty('display', 'none', 'important');
        el.style.setProperty('visibility', 'hidden', 'important');
        el.style.setProperty('pointer-events', 'none', 'important');
        hiddenCount++;
        dismissedLabels.push('hidden-promo-overlay');
      }

      return { clickedCount, hiddenCount, dismissedLabels };
    })
    .catch(() => ({ clickedCount: 0, hiddenCount: 0, dismissedLabels: [] }));

  if (result && result.clickedCount > 0) {
    await page.waitForTimeout(180).catch(() => {});
  }
  return result || { clickedCount: 0, hiddenCount: 0, dismissedLabels: [] };
}

/**
 * 采集页面生效的 @font-face 元数据与加载状态，区分 open-source / system / commercial-or-custom。
 */
/**
 * 采集页面生效的 @font-face 元数据、远程字体/图标样式表与加载状态，
 * 区分 icon-font / open-source / system / commercial-or-custom。
 */
async function probeFontFaces(page, networkSniffer = null) {
  const raw = await page
    .evaluate(() => {
      const rules = [];
      const seenRuleKey = new Set();
      for (const sheet of Array.from(document.styleSheets || [])) {
        let cssRules;
        try {
          cssRules = sheet.cssRules;
        } catch {
          continue; // 跨域 stylesheet 改由 networkSniffer 补全
        }
        if (!cssRules) continue;
        for (const rule of Array.from(cssRules)) {
          if (rule.type !== CSSRule.FONT_FACE_RULE) continue;
          const style = rule.style;
          const family = String(style.getPropertyValue('font-family') || '')
            .replace(/^["']|["']$/g, '')
            .trim();
          if (!family) continue;
          const weight = String(style.getPropertyValue('font-weight') || '400').trim();
          const fontStyle = String(style.getPropertyValue('font-style') || 'normal').trim();
          const src = String(style.getPropertyValue('src') || '').trim();
          const unicodeRange = String(style.getPropertyValue('unicode-range') || '').trim() || null;
          const key = `${family.toLowerCase()}|${weight}|${fontStyle}|${unicodeRange || src.slice(0, 80)}`;
          if (seenRuleKey.has(key)) continue;
          seenRuleKey.add(key);

          // 解析 src 中的 URL
          const urls = [];
          const urlRe = /url\((['"]?)([^'")]+)\1\)(?:\s*format\((['"]?)([^'")]+)\3\))?/gi;
          let m;
          while ((m = urlRe.exec(src)) !== null) {
            let resolved = m[2];
            try {
              resolved = new URL(m[2], sheet.href || window.location.href).href;
            } catch {
              // keep original
            }
            urls.push({ url: resolved, format: m[4] || null });
          }
          rules.push({
            family,
            weight,
            style: fontStyle,
            srcUrls: urls.slice(0, 4),
            unicodeRange,
          });
        }
      }

      const stylesheetUrls = [];
      const preloadedFonts = [];
      for (const link of Array.from(document.querySelectorAll('link[href]'))) {
        const rel = String(link.getAttribute('rel') || '').toLowerCase();
        const asAttr = String(link.getAttribute('as') || '').toLowerCase();
        let absHref = link.href || link.getAttribute('href') || '';
        try {
          absHref = new URL(absHref, window.location.href).href;
        } catch {
          // keep original
        }
        if (!absHref || !/^https?:\/\//i.test(absHref)) continue;
        if (rel.includes('stylesheet') && !stylesheetUrls.includes(absHref)) {
          stylesheetUrls.push(absHref);
        } else if (rel.includes('preload') && asAttr === 'font' && !preloadedFonts.includes(absHref)) {
          preloadedFonts.push(absHref);
        }
      }

      const loaded = [];
      const seenLoaded = new Set();
      if (document.fonts) {
        for (const f of document.fonts) {
          if (f.status !== 'loaded') continue;
          const fam = String(f.family || '').replace(/^["']|["']$/g, '').trim();
          const key = `${fam.toLowerCase()}|${f.weight}|${f.style}`;
          if (!fam || seenLoaded.has(key)) continue;
          seenLoaded.add(key);
          loaded.push({ family: fam, weight: f.weight, style: f.style });
        }
      }

      const bodyFamily = getComputedStyle(document.body).fontFamily || '';
      const h1 = document.querySelector('h1');
      const headingFamily = h1 ? getComputedStyle(h1).fontFamily || '' : bodyFamily;
      const codeEl = document.querySelector('code, pre');
      const monoFamily = codeEl ? getComputedStyle(codeEl).fontFamily || '' : '';

      return { rules, loaded, stylesheetUrls, preloadedFonts, bodyFamily, headingFamily, monoFamily };
    })
    .catch(() => ({
      rules: [],
      loaded: [],
      stylesheetUrls: [],
      preloadedFonts: [],
      bodyFamily: '',
      headingFamily: '',
      monoFamily: '',
    }));

  // 合并网络层被动嗅探到的跨域样式表与 @font-face（绕过 CORS SecurityError）
  const allRules = [...(raw.rules || [])];
  const allStylesheetUrls = new Set(raw.stylesheetUrls || []);
  const preloadedFonts = Array.from(new Set(raw.preloadedFonts || []));
  const loadedNetworkFontUrls = [];

  if (networkSniffer && typeof networkSniffer.getSummary === 'function') {
    const netSummary = networkSniffer.getSummary();
    for (const f of netSummary.fonts || []) {
      if (f && f.url && !loadedNetworkFontUrls.includes(f.url)) {
        loadedNetworkFontUrls.push(f.url);
      }
    }
    for (const s of netSummary.stylesheets || []) {
      if (!s || !s.url) continue;
      allStylesheetUrls.add(s.url);
      if (s.text && /@font-face/i.test(s.text)) {
        const parsed = parseFontFacesFromCss(s.text, s.url);
        for (const r of parsed) allRules.push(r);
      }
    }
  }

  const fontStylesheetUrls = [];
  const iconStylesheetUrls = [];
  for (const url of allStylesheetUrls) {
    const cat = classifyRemoteStylesheet(url);
    if (cat === 'icon-font' && !iconStylesheetUrls.includes(url)) {
      iconStylesheetUrls.push(url);
    } else if (cat === 'font' && !fontStylesheetUrls.includes(url)) {
      fontStylesheetUrls.push(url);
    }
  }

  const familiesMap = new Map();
  for (const r of allRules) {
    const rawFamily = String(r.family || '').replace(/^["']|["']$/g, '').trim();
    if (!rawFamily) continue;
    const normalizedFamily = normalizeFontFamilyName(rawFamily);
    const key = rawFamily.toLowerCase();
    const tier = classifyFontFamily(rawFamily, r.srcUrls);
    if (!familiesMap.has(key)) {
      familiesMap.set(key, {
        family: rawFamily,
        normalizedFamily,
        licenseTier: tier,
        weights: new Set(),
        styles: new Set(),
        faces: [],
      });
    }
    const entry = familiesMap.get(key);
    // 若后续规则揭示为 icon-font，提升优先级
    if (tier === 'icon-font') entry.licenseTier = 'icon-font';
    entry.weights.add(r.weight);
    entry.styles.add(r.style);
    entry.faces.push({
      weight: r.weight,
      style: r.style,
      srcUrls: r.srcUrls,
      ...(r.unicodeRange ? { unicodeRange: r.unicodeRange } : {}),
    });
  }

  for (const l of raw.loaded || []) {
    const rawFamily = String(l.family || '').replace(/^["']|["']$/g, '').trim();
    if (!rawFamily) continue;
    const key = rawFamily.toLowerCase();
    if (!familiesMap.has(key)) {
      familiesMap.set(key, {
        family: rawFamily,
        normalizedFamily: normalizeFontFamilyName(rawFamily),
        licenseTier: classifyFontFamily(rawFamily, []),
        weights: new Set([l.weight]),
        styles: new Set([l.style]),
        faces: [],
      });
    } else {
      familiesMap.get(key).weights.add(l.weight);
      familiesMap.get(key).styles.add(l.style);
    }
  }

  const families = Array.from(familiesMap.values()).map((f) => ({
    family: f.family,
    ...(f.normalizedFamily && f.normalizedFamily !== f.family ? { normalizedFamily: f.normalizedFamily } : {}),
    licenseTier: f.licenseTier,
    weights: Array.from(f.weights),
    styles: Array.from(f.styles),
    faces: dedupeAndPrioritizeFontFaces(f.faces, 48),
  }));

  const iconFonts = families
    .filter((f) => f.licenseTier === 'icon-font')
    .map((f) => f.normalizedFamily || f.family);

  const hasCommercialFallback = families.some((f) => f.licenseTier === 'commercial-or-custom');
  return {
    schemaVersion: '1.1.0',
    capturedAt: new Date().toISOString(),
    bodyFamily: raw.bodyFamily,
    headingFamily: raw.headingFamily,
    monoFamily: raw.monoFamily,
    hasCommercialFallback,
    fontStylesheetUrls,
    iconStylesheetUrls,
    preloadedFonts,
    loadedNetworkFontUrls: loadedNetworkFontUrls.slice(0, 40),
    iconFonts,
    families,
  };
}

function registerSvgAsset(svgRegistry, svgHtml, meta = {}) {
  const asset = extractCleanSvgAsset(svgHtml, meta);
  if (!asset) return null;
  if (svgRegistry.has(asset.hash)) {
    return svgRegistry.get(asset.hash).id;
  }
  svgRegistry.set(asset.hash, asset);
  return asset.id;
}

/**
 * 通过 CDP CSS.forcePseudoState 精准测量单个元素的伪类（:hover / :focus-visible）样式差值。
 */
async function measurePseudoDiffWithCdp(page, cdp, selector, pseudoClasses = ['hover']) {
  if (!cdp || !selector) return null;
  const readProps = () =>
    page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const cs = getComputedStyle(el);
      const titleEl = el.querySelector('h1, h2, h3, h4, strong, span, p');
      const titleCs = titleEl ? getComputedStyle(titleEl) : null;
      return {
        backgroundColor: cs.backgroundColor,
        color: cs.color,
        borderColor: cs.borderTopColor,
        borderWidth: cs.borderTopWidth,
        borderRadius: cs.borderRadius,
        boxShadow: cs.boxShadow,
        opacity: cs.opacity,
        titleColor: titleCs ? titleCs.color : cs.color,
      };
    }, selector);

  try {
    const rest = await readProps();
    if (!rest) return null;
    const doc = await cdp.send('DOM.getDocument', { depth: 0 });
    const q = await cdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector });
    if (!q || !q.nodeId) return { rest, forced: rest, diff: {} };

    await cdp.send('CSS.forcePseudoState', {
      nodeId: q.nodeId,
      forcedPseudoClasses: pseudoClasses,
    });
    await page.waitForTimeout(40);
    const forced = await readProps();
    await cdp.send('CSS.forcePseudoState', {
      nodeId: q.nodeId,
      forcedPseudoClasses: [],
    }).catch(() => {});

    const diff = {};
    if (forced) {
      for (const key of Object.keys(rest)) {
        if (rest[key] !== forced[key]) {
          diff[key] = { from: rest[key], to: forced[key] };
        }
      }
    }
    return { rest, forced: forced || rest, diff };
  } catch {
    return null;
  }
}

/**
 * 解析 CSS rgb()/rgba()/#hex 颜色为 { r, g, b, a }。
 */
function parseCssColorToRgba(input) {
  if (!input || typeof input !== 'string') return null;
  const s = input.trim().toLowerCase();
  if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  const rgbMatch = s.match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (rgbMatch) {
    let a = 1;
    if (rgbMatch[4] !== undefined) {
      a = rgbMatch[4].endsWith('%') ? parseFloat(rgbMatch[4]) / 100 : parseFloat(rgbMatch[4]);
    }
    return {
      r: Math.max(0, Math.min(255, Math.round(parseFloat(rgbMatch[1])))),
      g: Math.max(0, Math.min(255, Math.round(parseFloat(rgbMatch[2])))),
      b: Math.max(0, Math.min(255, Math.round(parseFloat(rgbMatch[3])))),
      a: Number.isFinite(a) ? Math.max(0, Math.min(1, a)) : 1,
    };
  }
  const hexMatch = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (hexMatch) {
    const h = hexMatch[1];
    if (h.length === 3) {
      return {
        r: parseInt(h[0] + h[0], 16),
        g: parseInt(h[1] + h[1], 16),
        b: parseInt(h[2] + h[2], 16),
        a: 1,
      };
    }
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: 1,
    };
  }
  return null;
}

/**
 * 将带透明度的前景色合成到不透明背景色上。
 */
function blendRgbaOverRgb(fg, bg = { r: 255, g: 255, b: 255 }) {
  if (!fg) return { r: bg.r, g: bg.g, b: bg.b };
  const a = fg.a === undefined ? 1 : fg.a;
  if (a >= 0.999) return { r: fg.r, g: fg.g, b: fg.b };
  if (a <= 0.001) return { r: bg.r, g: bg.g, b: bg.b };
  return {
    r: Math.round(fg.r * a + bg.r * (1 - a)),
    g: Math.round(fg.g * a + bg.g * (1 - a)),
    b: Math.round(fg.b * a + bg.b * (1 - a)),
  };
}

function rgbToHex(rgb) {
  if (!rgb) return null;
  const to2 = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${to2(rgb.r)}${to2(rgb.g)}${to2(rgb.b)}`;
}

/**
 * 计算两个 RGB 颜色之间的 CIE76 Lab ΔE 色差（肉眼可辨阈值约 >= 1.5~2.0）。
 */
function computeColorDeltaE(c1, c2) {
  const rgb1 = typeof c1 === 'string' ? parseCssColorToRgba(c1) : c1;
  const rgb2 = typeof c2 === 'string' ? parseCssColorToRgba(c2) : c2;
  if (!rgb1 || !rgb2) return 0;

  const toLab = ({ r, g, b }) => {
    const lin = (v) => {
      const n = v / 255;
      return n <= 0.04045 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
    };
    const R = lin(r);
    const G = lin(g);
    const B = lin(b);
    const X = (R * 0.4124564 + G * 0.3575761 + B * 0.1804375) / 0.95047;
    const Y = (R * 0.2126729 + G * 0.7151522 + B * 0.072175) / 1.0;
    const Z = (R * 0.0193339 + G * 0.119192 + B * 0.9503041) / 1.08883;
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const fx = f(X);
    const fy = f(Y);
    const fz = f(Z);
    return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
  };

  const l1 = toLab(rgb1);
  const l2 = toLab(rgb2);
  const dL = l1.L - l2.L;
  const da = l1.a - l2.a;
  const db = l1.b - l2.b;
  return Number(Math.sqrt(dL * dL + da * da + db * db).toFixed(2));
}

/**
 * 通用视觉壳层栈提取器（自包含纯函数，可直接在浏览器 page.evaluate 或 Node 离线测试中复用）。
 * 沿容器根到内容锚点的整条 DOM 路径遍历，检查元素自身、inset box-shadow 及 ::before/::after 伪元素。
 */
function extractSurfaceLayerStack(rootEl, contentAnchorEl, getStyleFn) {
  if (!rootEl) return [];
  const readStyle =
    typeof getStyleFn === 'function'
      ? getStyleFn
      : typeof window !== 'undefined' && typeof window.getComputedStyle === 'function'
        ? (el, pseudo) => window.getComputedStyle(el, pseudo || null)
        : () => ({});

  const isTransparent = (colorStr) => {
    if (!colorStr) return true;
    const s = String(colorStr).trim().toLowerCase();
    if (s === 'transparent' || s === 'none' || s === '') return true;
    const m = s.match(/^rgba\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*([\d.]+)\s*\)$/);
    if (m && parseFloat(m[1]) <= 0.02) return true;
    return false;
  };

  const getVisibleBorder = (cs) => {
    const sides = [
      ['borderTopWidth', 'borderTopStyle', 'borderTopColor'],
      ['borderRightWidth', 'borderRightStyle', 'borderRightColor'],
      ['borderBottomWidth', 'borderBottomStyle', 'borderBottomColor'],
      ['borderLeftWidth', 'borderLeftStyle', 'borderLeftColor'],
    ];
    for (const [wK, sK, cK] of sides) {
      const w = parseFloat(cs[wK] || '0');
      const st = cs[sK] || 'none';
      const col = cs[cK] || '';
      if (w >= 0.5 && st !== 'none' && !isTransparent(col)) {
        return `${cs[wK]} ${st} ${col}`;
      }
    }
    return 'none';
  };

  const getVisibleOutline = (cs) => {
    const w = parseFloat(cs.outlineWidth || '0');
    const st = cs.outlineStyle || 'none';
    const col = cs.outlineColor || '';
    if (w >= 0.5 && st !== 'none' && !isTransparent(col)) {
      return `${cs.outlineWidth} ${st} ${col}`;
    }
    return 'none';
  };

  const getRect = (el) => {
    if (el && typeof el.getBoundingClientRect === 'function') {
      return el.getBoundingClientRect();
    }
    return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  };

  const rootRect = getRect(rootEl);

  // 构建从 rootEl 到 contentAnchorEl 的完整主干路径
  const pathNodes = [];
  if (contentAnchorEl && contentAnchorEl !== rootEl) {
    const rev = [];
    let cur = contentAnchorEl;
    let guard = 0;
    while (cur && guard < 24) {
      rev.push(cur);
      if (cur === rootEl) break;
      cur = cur.parentElement;
      guard++;
    }
    if (rev[rev.length - 1] === rootEl) {
      rev.reverse();
      for (const n of rev) pathNodes.push(n);
    }
  }

  // 若未提供 contentAnchorEl 或不在子树内，则沿主包裹子容器向下自动深入（最多 8 层）
  if (pathNodes.length === 0) {
    pathNodes.push(rootEl);
    let cur = rootEl;
    for (let step = 0; step < 8; step++) {
      const children = Array.from(cur.children || []);
      if (children.length === 0) break;
      const curRect = getRect(cur);
      // 寻找面积覆盖 >= 65% 的唯一/主包裹子容器
      let bestChild = null;
      let bestArea = 0;
      for (const ch of children) {
        const cr = getRect(ch);
        if (cr.width >= curRect.width * 0.65 && cr.height >= curRect.height * 0.55) {
          const area = cr.width * cr.height;
          if (area > bestArea) {
            bestArea = area;
            bestChild = ch;
          }
        }
      }
      if (!bestChild) break;
      pathNodes.push(bestChild);
      cur = bestChild;
    }
  } else {
    // 即使已有 contentAnchorEl，也向下再探测 1~2 层占主体面积的直接子容器（防止内框在 contentAnchorEl 内部）
    let cur = pathNodes[pathNodes.length - 1];
    for (let step = 0; step < 2; step++) {
      const children = Array.from(cur.children || []);
      if (children.length !== 1) break;
      const ch = children[0];
      const cr = getRect(ch);
      const curRect = getRect(cur);
      if (cr.width >= curRect.width * 0.7 && cr.height >= curRect.height * 0.6) {
        pathNodes.push(ch);
        cur = ch;
      } else {
        break;
      }
    }
  }

  const layers = [];
  let prevLayer = null;
  let prevRect = null;

  for (let i = 0; i < pathNodes.length; i++) {
    const el = pathNodes[i];
    const cs = readStyle(el, null) || {};
    const rect = getRect(el);
    const bg = cs.backgroundColor || 'rgba(0, 0, 0, 0)';
    const border = getVisibleBorder(cs);
    const outline = getVisibleOutline(cs);
    const boxShadow = cs.boxShadow && cs.boxShadow !== 'none' ? cs.boxShadow : 'none';
    const backdropFilter = cs.backdropFilter && cs.backdropFilter !== 'none' ? cs.backdropFilter : 'none';
    const borderRadius = cs.borderRadius || '0px';
    const padding = cs.padding || '0px';
    const hasBg = !isTransparent(bg);
    const hasBorder = border !== 'none';
    const hasOutline = outline !== 'none';
    const hasShadow = boxShadow !== 'none';
    const hasBackdrop = backdropFilter !== 'none';
    const hasAnyVisual = hasBg || hasBorder || hasOutline || hasShadow || hasBackdrop;

    if (hasAnyVisual) {
      let shouldPush = false;
      if (layers.length === 0) {
        shouldPush = true;
      } else {
        const insetTop = prevRect ? Math.round(rect.top - prevRect.top) : 0;
        const insetLeft = prevRect ? Math.round(rect.left - prevRect.left) : 0;
        const insetRight = prevRect ? Math.round(prevRect.right - rect.right) : 0;
        const insetBottom = prevRect ? Math.round(prevRect.bottom - rect.bottom) : 0;
        const hasPhysicalInset =
          Math.max(insetTop, insetLeft, insetRight, insetBottom) >= 2 ||
          (prevRect && prevRect.width - rect.width >= 4);
        const bgChanged = hasBg && bg !== prevLayer.backgroundColor;
        const distinctChrome = hasBorder || hasOutline || hasShadow || hasBackdrop;
        // 只要存在独立边框/阴影/描边，或者（有不同背景且存在缩进/独立圆角），均视为独立视觉层
        if (distinctChrome && (hasPhysicalInset || border !== prevLayer.border || boxShadow !== prevLayer.boxShadow)) {
          shouldPush = true;
        } else if (bgChanged && (hasPhysicalInset || parseFloat(borderRadius) >= 2)) {
          shouldPush = true;
        }
      }

      if (shouldPush) {
        const insetPx = prevRect
          ? {
              top: Math.max(0, Math.round(rect.top - prevRect.top)),
              right: Math.max(0, Math.round(prevRect.right - rect.right)),
              bottom: Math.max(0, Math.round(prevRect.bottom - rect.bottom)),
              left: Math.max(0, Math.round(rect.left - prevRect.left)),
            }
          : { top: 0, right: 0, bottom: 0, left: 0 };

        const layer = {
          depth: layers.length,
          source: 'element',
          tag: el.tagName ? el.tagName.toLowerCase() : 'div',
          padding,
          borderRadius,
          backgroundColor: bg,
          border,
          ...(hasOutline ? { outline } : {}),
          boxShadow,
          backdropFilter,
          ...(layers.length > 0 ? { insetPx } : {}),
        };
        layers.push(layer);
        prevLayer = layer;
        prevRect = rect;

        // 检查同一元素上是否带有 inset box-shadow 形成视觉双层描边环
        if (hasShadow && /\binset\b/i.test(boxShadow) && (hasBorder || !/^\s*inset\b/i.test(boxShadow))) {
          layers.push({
            depth: layers.length,
            source: 'inset-shadow',
            tag: layer.tag,
            padding: '0px',
            borderRadius,
            backgroundColor: 'rgba(0, 0, 0, 0)',
            border: 'none',
            boxShadow,
            backdropFilter: 'none',
          });
        }
      }
    }

    // 检查该节点的 ::before / ::after 伪元素是否承担独立视觉装饰框
    for (const pseudo of ['::before', '::after']) {
      let pcs = null;
      try {
        pcs = readStyle(el, pseudo);
      } catch {
        pcs = null;
      }
      if (!pcs) continue;
      const content = pcs.content;
      if (!content || content === 'none' || content === 'normal') continue;
      if (pcs.display === 'none' || pcs.visibility === 'hidden' || parseFloat(pcs.opacity || '1') < 0.05) continue;
      const pw = parseFloat(pcs.width || '0');
      const ph = parseFloat(pcs.height || '0');
      if (rootRect.width > 0 && (pw < rootRect.width * 0.55 || ph < rootRect.height * 0.55)) continue;

      const pBg = pcs.backgroundColor || 'rgba(0, 0, 0, 0)';
      const pBorder = getVisibleBorder(pcs);
      const pShadow = pcs.boxShadow && pcs.boxShadow !== 'none' ? pcs.boxShadow : 'none';
      const pBackdrop = pcs.backdropFilter && pcs.backdropFilter !== 'none' ? pcs.backdropFilter : 'none';
      if (!isTransparent(pBg) || pBorder !== 'none' || pShadow !== 'none' || pBackdrop !== 'none') {
        layers.push({
          depth: layers.length,
          source: pseudo,
          tag: el.tagName ? el.tagName.toLowerCase() : 'div',
          padding: pcs.padding || '0px',
          borderRadius: pcs.borderRadius || '0px',
          backgroundColor: pBg,
          border: pBorder,
          boxShadow: pShadow,
          backdropFilter: pBackdrop,
        });
      }
    }
  }

  return layers;
}

/**
 * 纯函数：按稳定 nodeKey 对齐 restSnap 与 hoverSnap 的子树样式，计算真实背景色变化 ΔE 与最佳变化节点。
 * 支持 hover 态新出现的 ::before / ::after 伪元素（以透明背景作为 rest 基线），彻底避免数组下标错位。
 */
function diffHoverSubtreeSnapshots(restSnap, hoverSnap) {
  if (!restSnap || !hoverSnap) return null;
  const backdropRgb = parseCssColorToRgba(restSnap.opaqueBackdrop) || { r: 255, g: 255, b: 255, a: 1 };
  const restMap = new Map();
  for (let i = 0; i < (restSnap.entries || []).length; i++) {
    const r = restSnap.entries[i];
    if (!r) continue;
    const key = r.nodeKey || `${r.role}:${r.pseudo || ''}:${r.childIdx != null ? r.childIdx : i}`;
    restMap.set(key, r);
  }

  let bestCandidate = null;
  for (let i = 0; i < (hoverSnap.entries || []).length; i++) {
    const hNode = hoverSnap.entries[i];
    if (!hNode) continue;
    const key = hNode.nodeKey || `${hNode.role}:${hNode.pseudo || ''}:${hNode.childIdx != null ? hNode.childIdx : i}`;
    let rNode = restMap.get(key);
    // 若 ::before / ::after 仅在 hover 时出现（rest 态不可见），将 rest 基线视为透明背景
    if (!rNode && (hNode.pseudo === '::before' || hNode.pseudo === '::after')) {
      rNode = {
        ...hNode,
        backgroundColor: 'rgba(0, 0, 0, 0)',
        borderColor: 'rgba(0, 0, 0, 0)',
        borderWidth: '0px',
        boxShadow: 'none',
        opacity: '0',
      };
    }
    if (!rNode) continue;

    const rRgba = parseCssColorToRgba(rNode.backgroundColor);
    const hRgba = parseCssColorToRgba(hNode.backgroundColor);
    const rBlended = blendRgbaOverRgb(rRgba, backdropRgb);
    const hBlended = blendRgbaOverRgb(hRgba, backdropRgb);
    const bgDeltaE = computeColorDeltaE(rBlended, hBlended);

    const borderChanged = rNode.borderColor !== hNode.borderColor || rNode.borderWidth !== hNode.borderWidth;
    const shadowChanged = rNode.boxShadow !== hNode.boxShadow;
    const hasVisibleBgChange = bgDeltaE >= 1.0 && hRgba && hRgba.a > 0.02;

    if (hasVisibleBgChange || borderChanged || shadowChanged) {
      const score = (hasVisibleBgChange ? bgDeltaE * 10 : 0) + (hNode.role === 'self' ? 5 : 0) + (borderChanged ? 2 : 0);
      if (!bestCandidate || score > bestCandidate.score) {
        bestCandidate = {
          score,
          changedNodeRole: hNode.role,
          restBackgroundColor: `rgb(${rBlended.r}, ${rBlended.g}, ${rBlended.b})`,
          backgroundColor: `rgb(${hBlended.r}, ${hBlended.g}, ${hBlended.b})`,
          backgroundColorHex: rgbToHex(hBlended),
          borderRadius:
            hNode.borderRadius && hNode.borderRadius !== '0px'
              ? hNode.borderRadius
              : (restSnap.entries && restSnap.entries[0] && restSnap.entries[0].borderRadius) || '0px',
          borderColor: hNode.borderColor,
          boxShadow: hNode.boxShadow,
          deltaE: bgDeltaE,
        };
      }
    }
  }

  const selfHover = (hoverSnap.entries && hoverSnap.entries[0]) || {};
  const selfRest = (restSnap.entries && restSnap.entries[0]) || {};
  const titleColorChanged = restSnap.titleColor !== hoverSnap.titleColor;

  return {
    changedNodeRole: bestCandidate ? bestCandidate.changedNodeRole : 'none',
    restBackgroundColor: bestCandidate ? bestCandidate.restBackgroundColor : restSnap.opaqueBackdrop,
    backgroundColor: bestCandidate ? bestCandidate.backgroundColor : selfHover.backgroundColor || restSnap.opaqueBackdrop,
    backgroundColorHex: bestCandidate
      ? bestCandidate.backgroundColorHex
      : rgbToHex(blendRgbaOverRgb(parseCssColorToRgba(selfHover.backgroundColor), backdropRgb)),
    borderRadius: bestCandidate ? bestCandidate.borderRadius : selfHover.borderRadius || selfRest.borderRadius || '0px',
    borderColor: bestCandidate ? bestCandidate.borderColor : selfHover.borderColor || 'rgba(0, 0, 0, 0)',
    boxShadow: bestCandidate ? bestCandidate.boxShadow : selfHover.boxShadow || 'none',
    titleColorChanged,
    deltaE: bestCandidate ? bestCandidate.deltaE : 0,
    color: selfHover.color || selfRest.color || '',
    titleColor: hoverSnap.titleColor || restSnap.titleColor || '',
  };
}

/**
 * 通用真实指针子树差分探针：
 * 通过真实 page.mouse.move(cx, cy) 悬停并等待 CSS 过渡稳定，对目标元素及其父/子/伪元素做全量样式差分，
 * 返回真正变色的背景色 Hex、ΔE 色差、真实 borderRadius 及局部 rest/hover 截图路径。
 */
async function measureRealHoverDiff(page, selector, options = {}) {
  const {
    waitMs = 260,
    screenshotRestPath = null,
    screenshotHoverPath = null,
    screenshotRestRel = null,
    screenshotHoverRel = null,
  } = options;

  if (!page || !selector) return null;

  const captureSubtreeSnapshot = async () =>
    page
      .evaluate((sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        if (rect.width < 4 || rect.height < 4) return null;

        // 向上寻找最近的不透明背景色作为合成基线（避免 rgba(0,0,0,0) 误算 ΔE）
        let opaqueBackdrop = 'rgb(255, 255, 255)';
        let anc = el.parentElement;
        while (anc && anc !== document.documentElement) {
          const acs = getComputedStyle(anc);
          const bg = acs.backgroundColor || '';
          if (bg && bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)') {
            const m = bg.match(/^rgba\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*([\d.]+)\s*\)$/);
            if (!m || parseFloat(m[1]) >= 0.85) {
              opaqueBackdrop = bg;
              break;
            }
          }
          anc = anc.parentElement;
        }

        const readNode = (node, role, pseudo = null, nodeKey = role) => {
          const cs = getComputedStyle(node, pseudo);
          if (pseudo) {
            const content = cs.content;
            if (!content || content === 'none' || content === 'normal') return null;
            if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05) return null;
          }
          return {
            nodeKey,
            role,
            pseudo: pseudo || null,
            tag: node.tagName ? node.tagName.toLowerCase() : 'div',
            backgroundColor: cs.backgroundColor,
            color: cs.color,
            borderColor: cs.borderTopColor,
            borderWidth: cs.borderTopWidth,
            borderRadius: cs.borderRadius,
            boxShadow: cs.boxShadow,
            transform: cs.transform,
            opacity: cs.opacity,
          };
        };

        const entries = [];
        const pushWithPseudos = (node, role, keyPrefix) => {
          if (!node || node.nodeType !== 1) return;
          const base = readNode(node, role, null, keyPrefix);
          if (base) entries.push(base);
          const before = readNode(node, '::before', '::before', `${keyPrefix}::before`);
          if (before) entries.push(before);
          const after = readNode(node, '::after', '::after', `${keyPrefix}::after`);
          if (after) entries.push(after);
        };

        pushWithPseudos(el, 'self', 'self');
        if (el.parentElement && el.parentElement !== document.body) {
          pushWithPseudos(el.parentElement, 'parent', 'parent');
        }
        const children = Array.from(el.querySelectorAll('*')).slice(0, 18);
        for (let i = 0; i < children.length; i++) {
          const ch = children[i];
          const tag = ch.tagName.toLowerCase();
          if (tag === 'svg' || tag === 'path' || tag === 'g' || tag === 'script' || tag === 'style') continue;
          const cr = ch.getBoundingClientRect();
          if (cr.width < 4 || cr.height < 4) continue;
          const snap = readNode(ch, 'child', null, `child:${i}`);
          if (snap) entries.push({ ...snap, childIdx: i });
        }

        const titleEl = el.querySelector('h1, h2, h3, h4, strong, p, span');
        const titleColor = titleEl ? getComputedStyle(titleEl).color : getComputedStyle(el).color;

        return {
          rect: {
            x: Math.round(rect.x),
            y: Math.round(rect.y),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
            cx: Math.round(rect.left + rect.width / 2),
            cy: Math.round(rect.top + rect.height / 2),
          },
          opaqueBackdrop,
          titleColor,
          entries,
        };
      }, selector)
      .catch(() => null);

  const restSnap = await captureSubtreeSnapshot();
  if (!restSnap) return null;

  let savedRestRel = null;
  if (screenshotRestPath) {
    const saved = await takeClippedScreenshot(page, restSnap.rect, screenshotRestPath, 4);
    if (saved) savedRestRel = screenshotRestRel;
  }

  // 执行真实鼠标移动悬停并等待过渡稳定
  await page.mouse.move(restSnap.rect.cx, restSnap.rect.cy, { steps: 4 });
  await page.waitForTimeout(waitMs);

  const hoverSnap = await captureSubtreeSnapshot();
  if (!hoverSnap) return null;

  let savedHoverRel = null;
  if (screenshotHoverPath) {
    const saved = await takeClippedScreenshot(page, hoverSnap.rect, screenshotHoverPath, 4);
    if (saved) savedHoverRel = screenshotHoverRel;
  }

  const diff = diffHoverSubtreeSnapshots(restSnap, hoverSnap);
  if (!diff) return null;

  return {
    method: 'real-mouse-move',
    ...(savedRestRel ? { screenshotRest: savedRestRel } : {}),
    ...(savedHoverRel ? { screenshotHover: savedHoverRel } : {}),
    ...diff,
  };
}

/**
 * 通用状态迁移动效探针：
 * 在不禁用动画的前提下，触发 enter（关→开）、switch（横向切换如 Products→Solutions）与 exit（开→关），
 * 通过 transitionrun/animationstart + document.getAnimations({ subtree: true }) + 逐帧几何监测抓取真实动效参数。
 */
async function probeStateTransitions(page, triggers = []) {
  if (!page || !Array.isArray(triggers) || triggers.length === 0) return null;

  const findTriggerPos = async (label) =>
    page
      .evaluate((targetLabel) => {
        const header = document.querySelector('header, [role="banner"]');
        if (!header) return null;
        const hRect = header.getBoundingClientRect();
        const el = Array.from(header.querySelectorAll('a, button')).find((c) => {
          const cs = getComputedStyle(c);
          if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
          const r = c.getBoundingClientRect();
          if (r.top > hRect.bottom + 10) return false;
          return (c.textContent || '').replace(/\s+/g, ' ').trim() === targetLabel;
        });
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, headerBottom: hRect.bottom };
      }, label)
      .catch(() => null);

  // 在页面内启动一次动画与几何帧录制
  const startMotionRecorder = async (headerBottom, sampleLimitMs = 460) =>
    page
      .evaluate(({ hBottom, maxMs }) => {
        const records = {
          events: [],
          animations: [],
          frames: [],
          done: false,
        };
        const seenAnim = new Set();
        const onTrans = (e) => {
          const el = e.target;
          if (!el || el.nodeType !== 1) return;
          const r = el.getBoundingClientRect();
          if (r.top < hBottom - 80 && r.bottom < hBottom) return;
          const cs = getComputedStyle(el);
          records.events.push({
            type: e.type,
            property: e.propertyName || '',
            durationMs: Math.round((parseFloat(e.elapsedTime) || 0) * 1000) || Math.round((parseFloat(cs.transitionDuration) || 0) * 1000),
            easing: cs.transitionTimingFunction || 'ease',
            tag: el.tagName.toLowerCase(),
            width: Math.round(r.width),
            height: Math.round(r.height),
          });
        };
        const onAnim = (e) => {
          const el = e.target;
          if (!el || el.nodeType !== 1) return;
          const cs = getComputedStyle(el);
          records.events.push({
            type: e.type,
            property: e.animationName || 'animation',
            durationMs: Math.round((parseFloat(cs.animationDuration) || 0) * 1000),
            easing: cs.animationTimingFunction || 'ease',
            tag: el.tagName.toLowerCase(),
          });
        };
        document.addEventListener('transitionrun', onTrans, true);
        document.addEventListener('transitionstart', onTrans, true);
        document.addEventListener('animationstart', onAnim, true);

        const startTs = performance.now();
        const sample = () => {
          if (records.done) return;
          const anims = typeof document.getAnimations === 'function' ? document.getAnimations({ subtree: true }) : [];
          for (const anim of anims) {
            try {
              const target = anim.effect && anim.effect.target;
              if (!target || target.nodeType !== 1) continue;
              const r = target.getBoundingClientRect();
              if (r.top < hBottom - 80 && r.bottom < hBottom) continue;
              const timing = anim.effect.getTiming ? anim.effect.getTiming() : {};
              const kf = anim.effect.getKeyframes ? anim.effect.getKeyframes() : [];
              const props = new Set();
              if (anim.transitionProperty) props.add(anim.transitionProperty);
              for (const f of kf) {
                for (const k of Object.keys(f)) {
                  if (!['offset', 'computedOffset', 'easing', 'composite'].includes(k)) {
                    props.add(k);
                  }
                }
              }
              const key = `${target.tagName}|${Array.from(props).sort().join(',')}|${timing.duration}`;
              if (!seenAnim.has(key)) {
                seenAnim.add(key);
                const transforms = kf.map((f) => f.transform).filter(Boolean);
                records.animations.push({
                  tag: target.tagName.toLowerCase(),
                  properties: Array.from(props),
                  durationMs: typeof timing.duration === 'number' ? Math.round(timing.duration) : 0,
                  easing: timing.easing || 'ease',
                  transforms,
                  width: Math.round(r.width),
                  height: Math.round(r.height),
                });
              }
            } catch {
              // ignore
            }
          }

          // 采样当前位于 header 下方的最大可见浮层面板宽高
          const candidates = Array.from(document.querySelectorAll('header div, nav div, [role="menu"], [data-state="open"]'));
          let bestBox = null;
          for (const el of candidates) {
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) continue;
            const r = el.getBoundingClientRect();
            if (r.top >= hBottom - 24 && r.width >= 200 && r.height >= 120 && r.width <= window.innerWidth && r.height < window.innerHeight * 0.85) {
              if ((cs.boxShadow && cs.boxShadow !== 'none') || parseFloat(cs.borderRadius) >= 4) {
                if (!bestBox || r.width * r.height > bestBox.width * bestBox.height) {
                  bestBox = { width: Math.round(r.width), height: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) };
                }
              }
            }
          }
          if (bestBox) {
            records.frames.push({ t: Math.round(performance.now() - startTs), ...bestBox });
          }

          if (performance.now() - startTs < maxMs) {
            requestAnimationFrame(sample);
          }
        };
        requestAnimationFrame(sample);

        window.__mdssStopMotionRecorder = () => {
          records.done = true;
          document.removeEventListener('transitionrun', onTrans, true);
          document.removeEventListener('transitionstart', onTrans, true);
          document.removeEventListener('animationstart', onAnim, true);
          return records;
        };
      }, { hBottom: headerBottom, maxMs: sampleLimitMs })
      .catch(() => {});

  const stopMotionRecorder = async () =>
    page
      .evaluate(() => {
        if (typeof window.__mdssStopMotionRecorder === 'function') {
          const out = window.__mdssStopMotionRecorder();
          delete window.__mdssStopMotionRecorder;
          return out;
        }
        return null;
      })
      .catch(() => null);

  const summarizePhase = (rec) => {
    if (!rec) return { detected: false, durationMs: 0, easing: 'ease', properties: [] };
    const propSet = new Set();
    let maxDur = 0;
    let easing = 'ease';
    for (const a of rec.animations || []) {
      for (const p of a.properties || []) propSet.add(p);
      if (a.durationMs > maxDur && a.durationMs <= 1200) {
        maxDur = a.durationMs;
        if (a.easing && a.easing !== 'linear') easing = a.easing;
      }
    }
    for (const e of rec.events || []) {
      if (e.property) propSet.add(e.property);
      if (e.durationMs > maxDur && e.durationMs <= 1200) {
        maxDur = e.durationMs;
        if (e.easing && e.easing !== 'linear') easing = e.easing;
      }
    }
    const properties = Array.from(propSet);
    const detected = properties.length > 0 && maxDur > 0;
    return {
      detected,
      durationMs: maxDur || 200,
      easing,
      properties,
    };
  };

  try {
    // 先确保所有菜单收起
    await page.mouse.move(4, 4);
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(260);

    const t0 = triggers[0];
    const pos0 = await findTriggerPos(t0.label);
    if (!pos0) return null;

    // 1. 探测 Enter（关 → 开）
    await startMotionRecorder(pos0.headerBottom);
    if (t0.triggerMode === 'click') {
      await page.mouse.click(pos0.cx, pos0.cy);
    } else {
      await page.mouse.move(pos0.cx, pos0.cy);
    }
    await page.waitForTimeout(360);
    const enterRec = await stopMotionRecorder();
    const enterSummary = summarizePhase(enterRec);

    // 2. 探测 Switch（横向切换，如 Products → Solutions）
    let switchSummary = {
      detected: false,
      sharedViewportMorph: false,
      morphProperties: [],
      directionalSlide: false,
      slideDistancePx: 24,
      durationMs: 220,
      easing: enterSummary.easing || 'cubic-bezier(0.19, 1, 0.22, 1)',
    };

    if (triggers.length >= 2) {
      const t1 = triggers[1];
      const pos1 = await findTriggerPos(t1.label);
      if (pos1) {
        await startMotionRecorder(pos1.headerBottom);
        if (t1.triggerMode === 'click') {
          await page.mouse.click(pos1.cx, pos1.cy);
        } else {
          await page.mouse.move(pos1.cx, pos1.cy, { steps: 6 });
        }
        await page.waitForTimeout(380);
        const switchRec = await stopMotionRecorder();
        const swBase = summarizePhase(switchRec);

        const hasSizeProp = swBase.properties.some((p) => p === 'width' || p === 'height' || p === 'max-height' || p === 'max-width');
        const uniqueWidths = new Set((switchRec && switchRec.frames ? switchRec.frames : []).map((f) => f.width));
        const uniqueHeights = new Set((switchRec && switchRec.frames ? switchRec.frames : []).map((f) => f.height));
        const hasFrameSizeMorph = uniqueWidths.size >= 3 || uniqueHeights.size >= 3;

        const hasTransformAnim = swBase.properties.some((p) => p === 'transform' || p === 'translate');
        let slideDist = 24;
        for (const a of (switchRec && switchRec.animations) || []) {
          for (const tr of a.transforms || []) {
            const m = String(tr).match(/translateX\(\s*(-?[\d.]+)px/i);
            if (m && Math.abs(parseFloat(m[1])) >= 4) {
              slideDist = Math.round(Math.abs(parseFloat(m[1])));
            }
          }
        }

        const sharedViewportMorph = hasSizeProp || hasFrameSizeMorph || (uniqueWidths.size >= 2 && uniqueHeights.size >= 2);
        const directionalSlide = hasTransformAnim;
        switchSummary = {
          detected: swBase.detected || sharedViewportMorph || directionalSlide,
          sharedViewportMorph,
          morphProperties: sharedViewportMorph ? ['width', 'height'] : [],
          directionalSlide,
          slideDistancePx: slideDist,
          durationMs: swBase.durationMs || 220,
          easing: swBase.easing || enterSummary.easing || 'cubic-bezier(0.19, 1, 0.22, 1)',
        };
      }
    }

    // 3. 探测 Exit（开 → 关，留足站点防抖延迟 + 退场动画窗口）
    await startMotionRecorder(pos0.headerBottom, 580);
    await page.mouse.move(4, 4);
    if (t0.triggerMode === 'click') {
      await page.keyboard.press('Escape').catch(() => {});
    }
    await page.waitForTimeout(520);
    const exitRec = await stopMotionRecorder();
    const exitSummary = summarizePhase(exitRec);

    return {
      enter: {
        durationMs: enterSummary.durationMs,
        easing: enterSummary.easing,
        properties: enterSummary.properties.length > 0 ? enterSummary.properties : ['opacity', 'transform'],
        from: { opacity: 0, transform: 'translateY(-4px) scale(0.98)' },
        to: { opacity: 1, transform: 'translateY(0) scale(1)' },
        detected: enterSummary.detected,
      },
      exit: {
        durationMs: exitSummary.durationMs || 150,
        easing: exitSummary.easing || 'ease-out',
        properties: exitSummary.properties.length > 0 ? exitSummary.properties : ['opacity', 'transform'],
        detected: exitSummary.detected,
      },
      switch: switchSummary,
    };
  } catch {
    return null;
  }
}

/**
 * 采集指定根元素下的规范化 DOM + 几何 + ComputedStyle 白名单树。
 */
async function captureElementDomTree(page, selector, options = {}) {
  const { maxDepth = 5, maxNodes = 120 } = options;
  return page
    .evaluate(
      ({ sel, maxD, maxN }) => {
        const root = document.querySelector(sel);
        if (!root) return null;
        let count = 0;

        function isVis(el) {
          if (!el || el.nodeType !== 1) return false;
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
          const r = el.getBoundingClientRect();
          return r.width > 0.5 && r.height > 0.5;
        }

        function serialize(el, depth) {
          if (!el || count >= maxN || depth > maxD) return null;
          if (!isVis(el)) return null;
          count++;
          const cs = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          const tag = el.tagName.toLowerCase();
          const directText = Array.from(el.childNodes)
            .filter((n) => n.nodeType === 3)
            .map((n) => (n.nodeValue || '').replace(/\s+/g, ' ').trim())
            .filter(Boolean)
            .join(' ')
            .slice(0, 80);

          const node = {
            tag,
            ...(el.getAttribute('role') ? { role: el.getAttribute('role') } : {}),
            ...(el.getAttribute('aria-label') ? { ariaLabel: el.getAttribute('aria-label').slice(0, 60) } : {}),
            ...(directText ? { text: directText } : {}),
            box: {
              x: Math.round(r.x),
              y: Math.round(r.y),
              width: Math.round(r.width),
              height: Math.round(r.height),
            },
            styles: {
              display: cs.display,
              ...(cs.display.includes('grid') ? { gridTemplateColumns: cs.gridTemplateColumns } : {}),
              ...(cs.display.includes('flex') ? { flexDirection: cs.flexDirection } : {}),
              ...(cs.gap && cs.gap !== 'normal' && cs.gap !== '0px' ? { gap: cs.gap } : {}),
              padding: cs.padding,
              border: cs.borderTopWidth !== '0px' ? `${cs.borderTopWidth} ${cs.borderTopStyle} ${cs.borderTopColor}` : 'none',
              borderRadius: cs.borderRadius,
              ...(cs.boxShadow && cs.boxShadow !== 'none' ? { boxShadow: cs.boxShadow } : {}),
              backgroundColor: cs.backgroundColor,
              color: cs.color,
              fontFamily: cs.fontFamily,
              fontSize: cs.fontSize,
              fontWeight: cs.fontWeight,
              lineHeight: cs.lineHeight,
              ...(cs.letterSpacing && cs.letterSpacing !== 'normal' ? { letterSpacing: cs.letterSpacing } : {}),
            },
          };

          if (tag === 'svg') {
            node.isSvg = true;
            return node;
          }

          const children = [];
          for (const ch of Array.from(el.children)) {
            if (count >= maxN) break;
            const cTag = ch.tagName.toLowerCase();
            if (cTag === 'script' || cTag === 'style' || cTag === 'noscript') continue;
            const serialized = serialize(ch, depth + 1);
            if (serialized) children.push(serialized);
          }
          if (children.length > 0) node.children = children;
          return node;
        }

        return serialize(root, 0);
      },
      { sel: selector, maxD: maxDepth, maxN: maxNodes }
    )
    .catch(() => null);
}

/**
 * 通用局部裁剪截图辅助（安全限制在页面视口/文档合法范围内）。
 */
async function takeClippedScreenshot(page, rect, outPath, padding = 0) {
  if (!rect || !outPath) return null;
  const vp = page.viewportSize() || { width: 1440, height: 900 };
  const x = Math.max(0, Math.floor(rect.x - padding));
  const y = Math.max(0, Math.floor(rect.y - padding));
  const maxW = Math.max(1, vp.width - x);
  const width = Math.min(maxW, Math.max(1, Math.ceil(rect.width + padding * 2)));
  const height = Math.max(1, Math.min(Math.ceil(rect.height + padding * 2), 1800));
  if (width < 4 || height < 4) return null;
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await page.screenshot({ path: outPath, clip: { x, y, width, height } }).catch(() => {});
  return fs.existsSync(outPath) ? { x, y, width, height } : null;
}

/**
 * 通用 6 维全量审计节点采集器（自包含纯函数，可直接通过 toString() 在浏览器 page.evaluate 中执行）。
 * 遍历目标容器内所有可见文本叶子节点与可见 SVG 节点，采集：
 *   - 相对容器归一化坐标 relBox
 *   - 到直接视觉父容器的四向净距 insets
 *   - 有效合成文本色 colorHex、背景色、字号/字重/行高/真实渲染行数 lineCount
 *   - 四向边框、圆角、阴影
 *   - 自动识别同 Y 水平平级行组 siblingGroups[]（|Δy| <= 10px 且横向跨度 >= 容器宽度 40%）
 */
function extractFullAuditNodesInDom(containerEl, options = {}) {
  if (!containerEl) return { auditNodes: [], siblingGroups: [], containerBox: null };
  const cRect = containerEl.getBoundingClientRect();
  if (!cRect || cRect.width < 4 || cRect.height < 4) {
    return { auditNodes: [], siblingGroups: [], containerBox: null };
  }

  const maxNodes = options.maxNodes || 260;
  const originX = cRect.left;
  const originY = cRect.top;

  let colorCanvasCtx = null;
  const parseRgba = (str) => {
    if (!str || typeof str !== 'string') return null;
    const s = str.trim().toLowerCase();
    if (s === 'transparent' || s === 'none') return { r: 0, g: 0, b: 0, a: 0 };
    const m = s.match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
    if (!m) {
      // 回退至 1x1 Canvas 由 Chromium 原生解析 CSS Color 4（oklch / oklab / color(srgb ...)）并保留真实 Alpha
      try {
        if (!colorCanvasCtx) {
          const canvas = document.createElement('canvas');
          canvas.width = 1;
          canvas.height = 1;
          colorCanvasCtx = canvas.getContext('2d', { willReadFrequently: true });
        }
        if (!colorCanvasCtx) return null;
        colorCanvasCtx.clearRect(0, 0, 1, 1);
        colorCanvasCtx.fillStyle = 'rgba(0, 0, 0, 0)';
        colorCanvasCtx.fillStyle = s;
        colorCanvasCtx.fillRect(0, 0, 1, 1);
        const px = colorCanvasCtx.getImageData(0, 0, 1, 1).data;
        return { r: px[0], g: px[1], b: px[2], a: px[3] / 255 };
      } catch {
        return null;
      }
    }
    let a = 1;
    if (m[4] !== undefined) {
      a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    }
    return {
      r: Math.max(0, Math.min(255, Math.round(parseFloat(m[1])))),
      g: Math.max(0, Math.min(255, Math.round(parseFloat(m[2])))),
      b: Math.max(0, Math.min(255, Math.round(parseFloat(m[3])))),
      a: Number.isFinite(a) ? Math.max(0, Math.min(1, a)) : 1,
    };
  };

  const toHex = (rgb) => {
    if (!rgb) return null;
    const h = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return `#${h(rgb.r)}${h(rgb.g)}${h(rgb.b)}`;
  };

  const blend = (fg, bg) => {
    if (!fg) return bg;
    const a = fg.a === undefined ? 1 : fg.a;
    if (a >= 0.999) return { r: fg.r, g: fg.g, b: fg.b };
    if (a <= 0.001) return bg;
    return {
      r: Math.round(fg.r * a + bg.r * (1 - a)),
      g: Math.round(fg.g * a + bg.g * (1 - a)),
      b: Math.round(fg.b * a + bg.b * (1 - a)),
    };
  };

  const getOpaqueBackdrop = (el) => {
    let cur = el;
    let guard = 0;
    while (cur && cur.nodeType === 1 && guard < 16) {
      const bg = parseRgba(getComputedStyle(cur).backgroundColor);
      if (bg && bg.a >= 0.95) return { r: bg.r, g: bg.g, b: bg.b };
      cur = cur.parentElement;
      guard++;
    }
    return { r: 255, g: 255, b: 255 };
  };

  const formatBorderSide = (cs, side) => {
    const w = parseFloat(cs[`border${side}Width`] || '0');
    const st = cs[`border${side}Style`] || 'none';
    const col = cs[`border${side}Color`] || '';
    const rgba = parseRgba(col);
    if (w >= 0.5 && st !== 'none' && rgba && rgba.a > 0.02) {
      return `${cs[`border${side}Width`]} ${st} ${col}`;
    }
    return 'none';
  };

  const isClippedHidden = (el) => {
    let cur = el;
    let guard = 0;
    while (cur && cur !== containerEl && cur !== document.body && guard < 6) {
      const ccs = getComputedStyle(cur);
      const clipped =
        ccs.overflow === 'hidden' ||
        ccs.overflow === 'clip' ||
        ccs.overflowY === 'hidden' ||
        ccs.overflowY === 'clip' ||
        (ccs.clip && ccs.clip !== 'auto') ||
        (ccs.clipPath && ccs.clipPath !== 'none');
      if (clipped) {
        const cr = cur.getBoundingClientRect();
        if (cr.width <= 1 || cr.height <= 1) return true;
      }
      cur = cur.parentElement;
      guard++;
    }
    return false;
  };

  const isVisibleEl = (el, textNode = null) => {
    if (!el || el.nodeType !== 1) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05) return false;
    let ancestor = el.parentElement;
    while (ancestor && ancestor !== document.body && ancestor !== document.documentElement) {
      const acs = getComputedStyle(ancestor);
      if (acs.display === 'none' || acs.visibility === 'hidden' || parseFloat(acs.opacity || '1') < 0.05) return false;
      ancestor = ancestor.parentElement;
    }
    const r = el.getBoundingClientRect();
    if (r.width > 0.5 && r.height > 0.5) return true;
    // 兼容 height: 0 / line-height: 0 但 overflow: visible 的真实可见内联文本链接（如底栏 CTA）
    if (isClippedHidden(el)) return false;
    try {
      const range = document.createRange();
      range.selectNodeContents(textNode || el);
      const tr = range.getBoundingClientRect();
      return tr.width > 0.5 && tr.height > 0.5;
    } catch {
      return false;
    }
  };

  const findVisualParent = (el) => {
    let cur = el ? el.parentElement : null;
    while (cur && cur !== containerEl && cur !== document.body) {
      const tag = cur.tagName ? cur.tagName.toLowerCase() : '';
      const cs = getComputedStyle(cur);
      const bg = parseRgba(cs.backgroundColor);
      const hasVisual =
        tag === 'a' ||
        tag === 'button' ||
        (bg && bg.a > 0.05) ||
        formatBorderSide(cs, 'Top') !== 'none' ||
        formatBorderSide(cs, 'Right') !== 'none' ||
        formatBorderSide(cs, 'Bottom') !== 'none' ||
        formatBorderSide(cs, 'Left') !== 'none' ||
        (cs.boxShadow && cs.boxShadow !== 'none');
      if (hasVisual) return cur;
      cur = cur.parentElement;
    }
    return containerEl;
  };

  const getBorderWithAncestorFallback = (el) => {
    const cs = getComputedStyle(el);
    let bTop = formatBorderSide(cs, 'Top');
    let bRight = formatBorderSide(cs, 'Right');
    let bBottom = formatBorderSide(cs, 'Bottom');
    let bLeft = formatBorderSide(cs, 'Left');
    const interactive = el.closest('a, button');
    if (interactive && interactive !== el && containerEl.contains(interactive)) {
      const ics = getComputedStyle(interactive);
      if (bTop === 'none') bTop = formatBorderSide(ics, 'Top');
      if (bRight === 'none') bRight = formatBorderSide(ics, 'Right');
      if (bBottom === 'none') bBottom = formatBorderSide(ics, 'Bottom');
      if (bLeft === 'none') bLeft = formatBorderSide(ics, 'Left');
    }
    return { borderTop: bTop, borderRight: bRight, borderBottom: bBottom, borderLeft: bLeft };
  };

  // 临时为纯文本叶子启用 pointer-events: auto，使受 clip-path 裁剪的重叠选中态文字层可被 elementFromPoint 精准判定真实绘制层
  const pointerOverrides = new Map();
  const leafWalker = document.createTreeWalker(containerEl, NodeFilter.SHOW_TEXT, null);
  let leafNode;
  while ((leafNode = leafWalker.nextNode())) {
    const el = leafNode.parentElement;
    if (!el || !String(leafNode.nodeValue || '').trim() || el.closest('script, style, svg, noscript') || pointerOverrides.has(el)) continue;
    pointerOverrides.set(el, [el.style.getPropertyValue('pointer-events'), el.style.getPropertyPriority('pointer-events')]);
    el.style.setProperty('pointer-events', 'auto', 'important');
  }

  const restorePointerOverrides = () => {
    for (const [el, prev] of pointerOverrides) {
      if (prev[0]) el.style.setProperty('pointer-events', prev[0], prev[1]);
      else el.style.removeProperty('pointer-events');
    }
    pointerOverrides.clear();
  };

  try {
  const auditNodes = [];
  const processedEls = new Set();
  const walker = document.createTreeWalker(containerEl, NodeFilter.SHOW_TEXT, null);
  let tn;
  while ((tn = walker.nextNode()) && auditNodes.length < maxNodes) {
    const pe = tn.parentElement;
    if (!pe || pe.closest('script, style, svg, noscript')) continue;
    const rawText = (tn.nodeValue || '').replace(/\s+/g, ' ').trim();
    if (!rawText) continue;
    if (!isVisibleEl(pe, tn)) continue;

    // 聚合同一纯文本叶子元素（避免 React 插值把一段文案拆成多个碎片 textNode）
    const hasElementChildren = Array.from(pe.children || []).some((ch) => ch.tagName && ch.tagName.toLowerCase() !== 'br');
    let text = rawText;
    let targetRect = null;
    let lineCount = 1;

    if (!hasElementChildren) {
      if (processedEls.has(pe)) continue;
      processedEls.add(pe);
      text = (pe.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text) continue;
      const range = document.createRange();
      try {
        range.selectNodeContents(pe);
        const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0.5 && r.height > 0.5);
        if (rects.length > 0) {
          const lineYs = [];
          for (const rr of rects) {
            if (!lineYs.some((ly) => Math.abs(ly - rr.top) <= 3)) lineYs.push(rr.top);
          }
          lineCount = Math.max(1, lineYs.length);
          targetRect = range.getBoundingClientRect();
        }
      } catch {
        // fallback below
      }
    } else {
      const range = document.createRange();
      try {
        range.selectNodeContents(tn);
        const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0.5 && r.height > 0.5);
        if (rects.length > 0) {
          const lineYs = [];
          for (const rr of rects) {
            if (!lineYs.some((ly) => Math.abs(ly - rr.top) <= 3)) lineYs.push(rr.top);
          }
          lineCount = Math.max(1, lineYs.length);
          targetRect = range.getBoundingClientRect();
        }
      } catch {
        // fallback below
      }
    }

    if (!targetRect || targetRect.width < 0.5 || targetRect.height < 0.5) {
      targetRect = pe.getBoundingClientRect();
    }
    if (!targetRect || targetRect.width < 0.5 || targetRect.height < 0.5) continue;

    // 若祖先带有 clip-path（如滑动高亮选中的双层重叠文字），用 elementFromPoint 剔除被裁切遮蔽的文字层
    const cx = targetRect.left + targetRect.width / 2;
    const cy = targetRect.top + targetRect.height / 2;
    let clippedAncestor = pe;
    let hasClipPath = false;
    while (clippedAncestor && clippedAncestor !== containerEl) {
      const clipping = getComputedStyle(clippedAncestor).clipPath;
      if (clipping && clipping !== 'none') {
        hasClipPath = true;
        break;
      }
      clippedAncestor = clippedAncestor.parentElement;
    }
    if (hasClipPath && typeof document.elementFromPoint === 'function' && cx >= 0 && cx < window.innerWidth && cy >= 0 && cy < window.innerHeight) {
      const painted = document.elementFromPoint(cx, cy);
      if (painted && painted !== pe && !pe.contains(painted) && !(painted.contains(pe) && pe.getBoundingClientRect().height <= 0.5)) {
        continue;
      }
    }

    const cs = getComputedStyle(pe);
    const backdrop = getOpaqueBackdrop(pe);
    const fgRgba = parseRgba(cs.color);
    const blendedFg = blend(fgRgba, backdrop);
    const colorHex = toHex(blendedFg) || '#000000';
    const vp = findVisualParent(pe);
    const vpRect = vp ? vp.getBoundingClientRect() : cRect;
    const borders = getBorderWithAncestorFallback(pe);

    // 推断基础语义角色
    let role = 'text';
    if (pe.closest('[data-slot="submenu-footer"]')) {
      role = 'footer-link';
    } else if (pe.closest('header nav, [role="banner"] nav')) {
      role = 'nav-trigger';
    } else if (pe.closest('[data-slot="header-actions"]')) {
      role = 'action';
    } else if (pe.closest('h1, h2, h3, h4, h5, h6')) {
      role = 'group-heading';
    }

    auditNodes.push({
      kind: 'text',
      text,
      role,
      relBox: {
        x: Math.round(targetRect.left - originX),
        y: Math.round(targetRect.top - originY),
        w: Math.round(targetRect.width),
        h: Math.round(targetRect.height),
      },
      insets: {
        top: Math.max(0, Math.round(targetRect.top - vpRect.top)),
        right: Math.max(0, Math.round(vpRect.right - targetRect.right)),
        bottom: Math.max(0, Math.round(vpRect.bottom - targetRect.bottom)),
        left: Math.max(0, Math.round(targetRect.left - vpRect.left)),
      },
      styles: {
        color: cs.color,
        colorHex,
        backgroundColor: cs.backgroundColor,
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        lineHeight: cs.lineHeight,
        lineCount,
        borderTop: borders.borderTop,
        borderRight: borders.borderRight,
        borderBottom: borders.borderBottom,
        borderLeft: borders.borderLeft,
        borderRadius: cs.borderRadius,
        boxShadow: cs.boxShadow && cs.boxShadow !== 'none' ? cs.boxShadow : 'none',
      },
      _elRef: pe,
    });
  }

  // 采集可见 SVG 图标节点
  const svgs = Array.from(containerEl.querySelectorAll('svg'));
  for (const svg of svgs) {
    if (auditNodes.length >= maxNodes + 60) break;
    if (!isVisibleEl(svg)) continue;
    const sr = svg.getBoundingClientRect();
    const cs = getComputedStyle(svg);
    const backdrop = getOpaqueBackdrop(svg);
    const fgRgba = parseRgba(cs.color);
    const colorHex = toHex(blend(fgRgba, backdrop)) || '#000000';
    const vp = findVisualParent(svg);
    const vpRect = vp ? vp.getBoundingClientRect() : cRect;
    auditNodes.push({
      kind: 'svg',
      text: (svg.getAttribute('aria-label') || '').trim(),
      role: 'icon',
      relBox: {
        x: Math.round(sr.left - originX),
        y: Math.round(sr.top - originY),
        w: Math.round(sr.width),
        h: Math.round(sr.height),
      },
      insets: {
        top: Math.max(0, Math.round(sr.top - vpRect.top)),
        right: Math.max(0, Math.round(vpRect.right - sr.right)),
        bottom: Math.max(0, Math.round(vpRect.bottom - sr.bottom)),
        left: Math.max(0, Math.round(sr.left - vpRect.left)),
      },
      styles: {
        color: cs.color,
        colorHex,
        backgroundColor: cs.backgroundColor,
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        lineHeight: cs.lineHeight,
        lineCount: 1,
        borderTop: 'none',
        borderRight: 'none',
        borderBottom: 'none',
        borderLeft: 'none',
        borderRadius: cs.borderRadius,
        boxShadow: 'none',
      },
    });
  }

  // 同文本同坐标（|Δx| <= 2 && |Δy| <= 2）的重叠文字层去重：仅保留最后绘制层
  for (let i = auditNodes.length - 1; i >= 0; i--) {
    const later = auditNodes[i];
    if (later.kind !== 'text') continue;
    for (let j = i - 1; j >= 0; j--) {
      const earlier = auditNodes[j];
      if (
        earlier.kind === 'text' &&
        earlier.text === later.text &&
        Math.abs(earlier.relBox.x - later.relBox.x) <= 2 &&
        Math.abs(earlier.relBox.y - later.relBox.y) <= 2
      ) {
        auditNodes.splice(j, 1);
        i--;
      }
    }
  }

  // 自动识别同 Y 水平平级行组（|Δy| <= 10px 且横向跨度 >= 容器宽度 40%，至少 3 项单行短文本）
  const rowCandidates = auditNodes.filter(
    (n) => n.kind === 'text' && n.text.length <= 42 && n.styles.lineCount === 1
  );
  const rowClusters = [];
  for (const node of rowCandidates) {
    const cy = node.relBox.y + node.relBox.h / 2;
    let group = rowClusters.find((g) => Math.abs(g.centerY - cy) <= 10);
    if (!group) {
      group = { centerY: cy, nodes: [] };
      rowClusters.push(group);
    }
    group.nodes.push(node);
  }

  const detectTopDividerForNodes = (nodes) => {
    const els = nodes.map((n) => n._elRef).filter(Boolean);
    if (els.length < 2) return false;
    // 寻找这些节点的最小公共祖先（不超过 containerEl）
    const getAncs = (el) => {
      const arr = [];
      let cur = el;
      while (cur && cur !== document.body) {
        arr.push(cur);
        if (cur === containerEl) break;
        cur = cur.parentElement;
      }
      return arr;
    };
    let common = getAncs(els[0]);
    for (let i = 1; i < els.length; i++) {
      const set = new Set(getAncs(els[i]));
      common = common.filter((a) => set.has(a));
    }
    const groupTop = Math.min(...nodes.map((n) => originY + n.relBox.y));
    // 1. 检查公共祖先自身（非 containerEl）是否带 borderTop
    for (const anc of common) {
      if (anc === containerEl) break;
      const acs = getComputedStyle(anc);
      if (formatBorderSide(acs, 'Top') !== 'none') return true;
      // 检查紧邻的前一个兄弟元素是否有 borderBottom 或是一条独立细横线
      const prev = anc.previousElementSibling;
      if (prev) {
        const pcs = getComputedStyle(prev);
        if (formatBorderSide(pcs, 'Bottom') !== 'none') return true;
        const pr = prev.getBoundingClientRect();
        if (pr.height > 0 && pr.height <= 3 && pr.width >= cRect.width * 0.4) return true;
      }
    }
    // 2. 检查容器内是否有紧贴在该行组上方 36px 内的可见横向分割线或带 borderBottom 的主体块
    const allEls = Array.from(containerEl.querySelectorAll('div, hr, ul, section'));
    for (const el of allEls) {
      if (el === containerEl) continue;
      const er = el.getBoundingClientRect();
      if (er.width < cRect.width * 0.45) continue;
      const ecs = getComputedStyle(el);
      const distBottom = groupTop - er.bottom;
      if (distBottom >= -4 && distBottom <= 36) {
        if (formatBorderSide(ecs, 'Bottom') !== 'none') return true;
        if (er.height > 0 && er.height <= 3 && parseRgba(ecs.backgroundColor)?.a > 0.05) return true;
      }
      const distTop = groupTop - er.top;
      if (distTop >= 0 && distTop <= 28 && er.bottom > groupTop) {
        if (formatBorderSide(ecs, 'Top') !== 'none') return true;
      }
    }
    return false;
  };

  const getCommonAncestorInContainer = (nodes) => {
    const els = nodes.map((n) => n._elRef).filter(Boolean);
    if (els.length < 2) return containerEl;
    const getAncs = (el) => {
      const arr = [];
      let cur = el;
      while (cur && cur !== document.body) {
        arr.push(cur);
        if (cur === containerEl) break;
        cur = cur.parentElement;
      }
      return arr;
    };
    let common = getAncs(els[0]);
    for (let i = 1; i < els.length; i++) {
      const set = new Set(getAncs(els[i]));
      common = common.filter((a) => set.has(a));
    }
    return common[0] || containerEl;
  };

  const siblingGroups = [];
  for (const g of rowClusters) {
    if (g.nodes.length < 3) continue;
    const sorted = g.nodes.slice().sort((a, b) => a.relBox.x - b.relBox.x);
    const minX = sorted[0].relBox.x;
    const maxRight = Math.max(...sorted.map((n) => n.relBox.x + n.relBox.w));
    const spanWidth = Math.max(0, maxRight - minX);
    const spanRatio = cRect.width > 0 ? Number((spanWidth / cRect.width).toFixed(3)) : 0;
    if (spanRatio >= 0.4) {
      // 过滤多列网格中偶然同 Y 的普通行：真正的水平平级行组，其最小公共祖先内的文本节点应主要属于该行（占比 >= 0.65）
      const commonAnc = getCommonAncestorInContainer(sorted);
      const ancTextNodesCount = auditNodes.filter(
        (n) => n.kind === 'text' && n._elRef && commonAnc.contains(n._elRef)
      ).length;
      if (ancTextNodesCount > 0 && sorted.length / ancTextNodesCount < 0.65) {
        continue;
      }

      const avgY = Math.round(sorted.reduce((s, n) => s + n.relBox.y, 0) / sorted.length);
      siblingGroups.push({
        y: avgY,
        spanWidth,
        spanRatio,
        hasTopDivider: detectTopDividerForNodes(sorted),
        items: sorted.map((n) => ({
          text: n.text,
          x: n.relBox.x,
          y: n.relBox.y,
          w: n.relBox.w,
          h: n.relBox.h,
          colorHex: n.styles.colorHex,
        })),
      });
    }
  }
  siblingGroups.sort((a, b) => a.y - b.y);

  // 清除临时 DOM 引用属性
  const cleanNodes = auditNodes.map((n) => {
    const copy = { ...n };
    delete copy._elRef;
    return copy;
  });

  return {
    auditNodes: cleanNodes,
    siblingGroups,
    containerBox: {
      x: Math.round(cRect.left),
      y: Math.round(cRect.top),
      width: Math.round(cRect.width),
      height: Math.round(cRect.height),
    },
  };
  } finally {
    restorePointerOverrides();
  }
}

/**
 * 在 Playwright Page 中对指定容器执行全量 6 维审计节点采集。
 */
async function captureFullAuditNodes(page, containerSelector, options = {}) {
  return page
    .evaluate(
      ({ sel, opts, fnSrc }) => {
        const el = document.querySelector(sel);
        if (!el) return { auditNodes: [], siblingGroups: [], containerBox: null };
        const fn = new Function(`return (${fnSrc});`)();
        return fn(el, opts || {});
      },
      { sel: containerSelector, opts: options, fnSrc: extractFullAuditNodesInDom.toString() }
    )
    .catch(() => ({ auditNodes: [], siblingGroups: [], containerBox: null }));
}

/**
 * 依据实测 hex 颜色与产品主色/前景色/次级色，判定语义色角色（primary / foreground / muted）。
 */
function classifyColorRole(colorHex, palette = {}) {
  const rgb = parseCssColorToRgba(colorHex);
  if (!rgb) return 'foreground';
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));

  // 1. 高饱和彩色或接近品牌主色 -> primary
  if (palette.primaryHex) {
    const dPrimary = computeColorDeltaE(colorHex, palette.primaryHex);
    if (dPrimary <= 22 && s >= 0.35) return 'primary';
  }
  if (s >= 0.48 && l >= 0.25 && l <= 0.72) return 'primary';

  // 2. 与标题深色对比，若明显偏浅灰则判定为 muted
  const fgRef = palette.foregroundHex || '#262626';
  const dFg = computeColorDeltaE(colorHex, fgRef);
  if (dFg >= 16 && l >= 0.32) return 'muted';
  if (l >= 0.36 && s < 0.25) return 'muted';

  return 'foreground';
}

/**
 * 通用 Component / Block Snapshot 采集器（适用于任意选择器对应的区块或组件）。
 */
async function captureComponentSnapshot(page, context, config) {
  const {
    id,
    kind = 'section',
    selector,
    sourceUrl = '',
    viewport = { width: 1440, height: 900, deviceScaleFactor: 1 },
    snapshotsDir = null,
    fontAudit = null,
    scrollIntoView = false,
  } = config;

  const box = await page
    .evaluate(
      ({ sel, doScroll }) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        if (doScroll) el.scrollIntoView({ behavior: 'instant', block: 'start' });
        const r = el.getBoundingClientRect();
        if (r.width < 10 || r.height < 10) return null;
        return {
          x: Math.round(r.x),
          y: Math.round(r.y),
          width: Math.round(r.width),
          height: Math.round(r.height),
        };
      },
      { sel: selector, doScroll: scrollIntoView }
    )
    .catch(() => null);

  if (!box) return null;
  if (scrollIntoView) await page.waitForTimeout(180);

  // 重新获取滚动后的视口内坐标
  const finalBox = await page
    .evaluate((sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: Math.max(0, Math.round(r.x)),
        y: Math.max(0, Math.round(r.y)),
        width: Math.round(r.width),
        height: Math.round(r.height),
      };
    }, selector)
    .catch(() => box);

  const dom = await captureElementDomTree(page, selector, { maxDepth: 5, maxNodes: 100 });
  const fullAudit = await captureFullAuditNodes(page, selector, { maxNodes: 240 });
  let screenshotRel = null;
  if (snapshotsDir && finalBox) {
    const outPath = path.join(snapshotsDir, id, 'rest.png');
    const saved = await takeClippedScreenshot(page, finalBox, outPath, 0);
    if (saved) screenshotRel = `source/snapshots/${id}/rest.png`;
  }

  return {
    schemaVersion: '1.0.0',
    id,
    kind,
    sourceUrl,
    capturedAt: new Date().toISOString(),
    viewport,
    svgRefs: [],
    ...(fontAudit ? { fontAudit } : {}),
    states: {
      rest: {
        ...(screenshotRel ? { screenshot: screenshotRel } : {}),
        trigger: { action: 'rest' },
        boundingBox: finalBox || box,
        ...(dom ? { dom } : {}),
        ...(fullAudit && fullAudit.auditNodes && fullAudit.auditNodes.length > 0 ? { auditNodes: fullAudit.auditNodes } : {}),
        ...(fullAudit && fullAudit.siblingGroups && fullAudit.siblingGroups.length > 0 ? { siblingGroups: fullAudit.siblingGroups } : {}),
      },
    },
    slots: {},
  };
}

/**
 * 共享容器图标提取器：扫描指定容器内的 inline <svg>（含 <use> 展开）与 Iconify CSS mask-image data:image/svg+xml，
 * 过滤 >40px 插画与 BrandLogo，去重写入共享 svgRegistry 并返回去重后的 svgRefs 列表。
 */
async function collectIconsInContainer(page, selector, svgRegistry, options = {}) {
  const {
    maxIcons = 48,
    excludeBrandLogo = true,
    scopeLabel = 'main',
  } = options;

  if (!page || !selector || !svgRegistry) return [];

  const rawIcons = await page
    .evaluate(
      ({ sel, limit, skipLogo }) => {
        const root = document.querySelector(sel);
        if (!root) return [];

        const isVisible = (el) => {
          if (!el || el.nodeType !== 1) return false;
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05) return false;
          const r = el.getBoundingClientRect();
          return r.width >= 8 && r.height >= 8;
        };

        const isBrandLogoNode = (el) => {
          if (!skipLogo) return false;
          if (el.closest('[data-mdss-brand-logo="1"]')) return true;
          const header = el.closest('header, [role="banner"]');
          if (!header) return false;
          const link = el.closest('a');
          if (link) {
            const href = (link.getAttribute('href') || '').trim();
            if (href === '/' || href === './' || /logo|brand/i.test(String(link.className || ''))) return true;
          }
          if (/logo|brand/i.test(String(el.getAttribute('class') || ''))) return true;
          return false;
        };

        const readMetaFromContext = (el) => {
          const parentCtrl = el.closest('button, a, [role="button"], [role="tab"], [role="menuitem"], li');
          const cls = typeof el.className === 'string'
            ? el.className
            : (el.className && el.className.baseVal) || '';
          const parentCls = parentCtrl && typeof parentCtrl.className === 'string' ? parentCtrl.className : '';
          const iconClassHint =
            /iconify--|(?:^|\s)(?:icon|lucide|ri|mdi|fa|ant-icon|gitee-icon)[_-]/i.test(cls)
              ? cls
              : /iconify--|(?:^|\s)(?:icon|lucide|ri|mdi|fa|ant-icon|gitee-icon)[_-]/i.test(parentCls)
                ? parentCls
                : '';
          const dataIcon =
            el.getAttribute('data-icon') ||
            el.getAttribute('data-lucide') ||
            (parentCtrl && (parentCtrl.getAttribute('data-icon') || parentCtrl.getAttribute('data-testid'))) ||
            '';
          const ariaLabel =
            el.getAttribute('aria-label') ||
            el.getAttribute('title') ||
            (parentCtrl && (parentCtrl.getAttribute('aria-label') || parentCtrl.getAttribute('title'))) ||
            '';
          let label = '';
          if (parentCtrl) {
            const txt = (parentCtrl.textContent || '').replace(/\s+/g, ' ').trim();
            if (txt && txt.length <= 24) label = txt;
          }
          return { iconClassHint, dataIcon, ariaLabel, label };
        };

        const serializeSvgWithUse = (svgEl) => {
          const clone = svgEl.cloneNode(true);
          const uses = Array.from(clone.querySelectorAll('use'));
          for (const u of uses) {
            const href = u.getAttribute('href') || u.getAttribute('xlink:href') || '';
            if (href.startsWith('#') && href.length > 1) {
              const target = document.getElementById(href.slice(1));
              if (target) {
                const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
                g.innerHTML = target.innerHTML;
                if (!clone.getAttribute('viewBox') && target.getAttribute('viewBox')) {
                  clone.setAttribute('viewBox', target.getAttribute('viewBox'));
                }
                u.replaceWith(g);
              }
            }
          }
          const r = svgEl.getBoundingClientRect();
          if (!clone.getAttribute('viewBox')) {
            const w = Math.max(1, Math.round(r.width));
            const h = Math.max(1, Math.round(r.height));
            clone.setAttribute('viewBox', `0 0 ${w} ${h}`);
          }
          clone.removeAttribute('class');
          clone.removeAttribute('style');
          return clone.outerHTML;
        };

        const out = [];
        const seenEl = new Set();

        // 1. 扫描 inline <svg>
        for (const svg of Array.from(root.querySelectorAll('svg'))) {
          if (out.length >= limit) break;
          if (!isVisible(svg) || isBrandLogoNode(svg)) continue;
          const r = svg.getBoundingClientRect();
          if (r.width > 40 || r.height > 40 || r.width < 8 || r.height < 8) continue;
          // 排除极窄装饰分割线（宽高比超过 4）
          if (Math.max(r.width, r.height) / Math.max(1, Math.min(r.width, r.height)) > 4) continue;
          const html = serializeSvgWithUse(svg);
          if (!html || !html.startsWith('<svg') || html.length > 16384) continue;
          seenEl.add(svg);
          const meta = readMetaFromContext(svg);
          out.push({
            source: 'inline-svg',
            svgHtml: html,
            width: Math.round(r.width),
            height: Math.round(r.height),
            ...meta,
          });
        }

        // 2. 扫描 Iconify CSS mask-image: url("data:image/svg+xml,...")
        if (out.length < limit) {
          const candidates = Array.from(
            root.querySelectorAll('span, i, em, [class*="icon" i], [class*="iconify" i]')
          );
          for (const el of candidates) {
            if (out.length >= limit) break;
            if (seenEl.has(el) || !isVisible(el) || isBrandLogoNode(el)) continue;
            const r = el.getBoundingClientRect();
            if (r.width > 40 || r.height > 40 || r.width < 8 || r.height < 8) continue;
            const cs = getComputedStyle(el);
            const maskVal =
              cs.maskImage && cs.maskImage !== 'none'
                ? cs.maskImage
                : cs.webkitMaskImage && cs.webkitMaskImage !== 'none'
                  ? cs.webkitMaskImage
                  : cs.backgroundImage && cs.backgroundImage.includes('data:image/svg+xml')
                    ? cs.backgroundImage
                    : '';
            if (!maskVal || !maskVal.includes('data:image/svg+xml')) continue;
            const meta = readMetaFromContext(el);
            out.push({
              source: 'css-mask-svg',
              dataUri: maskVal,
              width: Math.round(r.width),
              height: Math.round(r.height),
              ...meta,
            });
          }
        }

        return out;
      },
      { sel: selector, limit: maxIcons, skipLogo: excludeBrandLogo }
    )
    .catch(() => []);

  const refs = [];
  const seenRefs = new Set();

  for (const item of rawIcons) {
    if (svgRegistry.size >= 120) break;
    let svgHtml = item.svgHtml || null;
    if (!svgHtml && item.dataUri) {
      const m = String(item.dataUri).match(/data:image\/svg\+xml(?:;charset=[^;,]+)?(;base64)?,([^"')]+)/i);
      if (m) {
        try {
          svgHtml = m[1]
            ? Buffer.from(m[2], 'base64').toString('utf8')
            : decodeURIComponent(m[2]);
        } catch {
          svgHtml = null;
        }
      }
    }
    if (!svgHtml || !svgHtml.trim().startsWith('<svg')) continue;
    const refId = registerSvgAsset(svgRegistry, svgHtml, {
      iconClassHint: item.iconClassHint || '',
      dataIcon: item.dataIcon || '',
      ariaLabel: item.ariaLabel || '',
      label: item.label || scopeLabel,
      width: item.width,
      height: item.height,
    });
    if (refId && !seenRefs.has(refId)) {
      seenRefs.add(refId);
      refs.push(refId);
    }
  }

  return refs;
}

/**
 * 采集 B 端业务 Block 静态快照（如 page-header-tabs / toolbar-bar）：
 * - 捕获纯净 rest.png、dom、auditNodes
 * - 提取语义槽位 slots: { titleRow, actionControls, tabs, icons, dropdownPanels }
 * - 共享 svgRegistry 入库业务图标，并打标 data-mdss-biz-block 供阶段 1.6 交互探活精准回查
 */
async function captureBusinessBlockSnapshot(page, context, config) {
  const {
    id,
    selector,
    sourceUrl = '',
    viewport = { width: 1440, height: 900, deviceScaleFactor: 1 },
    snapshotsDir = null,
    fontAudit = null,
    svgRegistry = new Map(),
    gatePolicy = 'when-block-present',
    scrollIntoView = false,
  } = config;

  // 在目标容器打持久属性，避免阶段 1.5 交互改变 DOM 顺序后找不到节点
  const tagged = await page
    .evaluate(
      ({ sel, blockId }) => {
        const el = document.querySelector(sel);
        if (!el) return false;
        el.setAttribute('data-mdss-biz-block', blockId);
        return true;
      },
      { sel: selector, blockId: id }
    )
    .catch(() => false);
  if (!tagged) return null;

  const blockSel = `[data-mdss-biz-block="${id}"]`;
  const baseSnap = await captureComponentSnapshot(page, context, {
    id,
    kind: 'block',
    selector: blockSel,
    sourceUrl,
    viewport,
    snapshotsDir,
    fontAudit,
    scrollIntoView,
  });
  if (!baseSnap) return null;

  const svgRefs = await collectIconsInContainer(page, blockSel, svgRegistry, {
    maxIcons: 32,
    excludeBrandLogo: true,
    scopeLabel: id,
  });

  const blockSlots = await page
    .evaluate((sel) => {
      const root = document.querySelector(sel);
      if (!root) return { titleRow: null, actionControls: [], tabs: [] };

      const isVis = (el) => {
        if (!el || el.nodeType !== 1) return false;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05) return false;
        const r = el.getBoundingClientRect();
        return r.width > 2 && r.height > 2;
      };
      const cleanTxt = (el) => (el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '');

      // 1. 标题行
      const headingEl = root.querySelector('h1, h2, [class*="title" i], [class*="breadcrumb" i]');
      const titleText = headingEl ? cleanTxt(headingEl).slice(0, 120) : '';
      const badges = Array.from(root.querySelectorAll('[class*="badge" i], [class*="tag" i], [data-slot="badge"]'))
        .filter(isVis)
        .map((b) => cleanTxt(b))
        .filter((t) => t && t.length <= 24)
        .slice(0, 6);

      // 2. 二级 Tabs / 水平导航
      const tabEls = Array.from(
        root.querySelectorAll('[role="tab"], .ant-tabs-tab, [data-slot="tabs-trigger"], ul[role="menu"] > li > a, ul[role="menu"] > li, nav a')
      ).filter(isVis);
      const tabs = [];
      const seenTabs = new Set();
      for (const t of tabEls) {
        const label = cleanTxt(t).slice(0, 48);
        if (!label || seenTabs.has(label)) continue;
        seenTabs.add(label);
        const active =
          t.getAttribute('aria-selected') === 'true' ||
          t.getAttribute('aria-current') === 'page' ||
          /(?:^|\s|-)active(?:\s|$|-)|selected/i.test(String(t.className || ''));
        tabs.push({ label, active });
        if (tabs.length >= 16) break;
      }

      // 3. 紧凑操作控件（如 Watch / Star / Fork / 服务）
      const actionControls = [];
      const seenActions = new Set();
      for (const ctrl of Array.from(root.querySelectorAll('button, [role="button"], .ant-dropdown-trigger, .el-dropdown-link'))) {
        if (!isVis(ctrl)) continue;
        if (ctrl.closest('[role="tab"]')) continue;
        const r = ctrl.getBoundingClientRect();
        if (r.height < 20 || r.height > 52 || r.width < 24 || r.width > 260) continue;
        const rawText = cleanTxt(ctrl).slice(0, 48);
        if (!rawText || seenActions.has(rawText)) continue;
        seenActions.add(rawText);
        const hasDropdownSignal =
          Boolean(ctrl.getAttribute('aria-haspopup') || ctrl.getAttribute('aria-expanded')) ||
          /dropdown/i.test(String(ctrl.className || '')) ||
          /[▾▼⌄∨]/.test(rawText) ||
          Array.from(ctrl.querySelectorAll('svg, i, span')).some((ic) => {
            const icRect = ic.getBoundingClientRect();
            const cls = typeof ic.className === 'string' ? ic.className : (ic.className && ic.className.baseVal) || '';
            return (
              icRect.width >= 6 &&
              icRect.width <= 18 &&
              icRect.left >= r.left + r.width * 0.5 &&
              /caret|chevron|arrow|down|triangle|dropdown/i.test(cls)
            );
          });
        actionControls.push({ label: rawText, hasDropdownSignal });
        if (actionControls.length >= 12) break;
      }

      return {
        titleRow: titleText || badges.length > 0 ? { text: titleText, badges } : null,
        actionControls,
        tabs,
      };
    }, blockSel)
    .catch(() => ({ titleRow: null, actionControls: [], tabs: [] }));

  return {
    ...baseSnap,
    kind: 'block',
    gatePolicy,
    svgRefs,
    slots: {
      ...(blockSlots.titleRow ? { titleRow: blockSlots.titleRow } : {}),
      actionControls: blockSlots.actionControls || [],
      tabs: blockSlots.tabs || [],
      icons: svgRefs,
      dropdownPanels: {},
    },
  };
}

/**
 * 阶段 1.6 业务 Block 交互探活：
 * 1. 多信号发现主内容区下拉触发器（含无 ARIA 的 Watch ▾ / 服务 ▾），真实点击并捕获 body Portal 浮层差集，
 *    提取全部菜单项（含非 <a> 项）、截 unionBox 为 open-<slug>.png 并采集浮层 auditNodes；
 * 2. 对非激活态二级 Tab 执行 measureRealHoverDiff 真实指针 Hover 采样并落盘 tab-rest.png / tab-hover.png。
 */
async function probeBusinessBlockInteractions(page, context, snapshot, options = {}) {
  const {
    snapshotsDir = null,
    svgRegistry = new Map(),
    maxDropdowns = 4,
  } = options;

  if (!page || !snapshot || !snapshot.id) return snapshot;

  const blockSel = `[data-mdss-biz-block="${snapshot.id}"]`;
  const blockExists = await page
    .evaluate((sel) => Boolean(document.querySelector(sel)), blockSel)
    .catch(() => false);
  if (!blockExists) return snapshot;

  await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
  await page.waitForTimeout(120);

  const snapSvgSet = new Set(snapshot.svgRefs || []);
  snapshot.slots = snapshot.slots || {};
  snapshot.slots.dropdownPanels = snapshot.slots.dropdownPanels || {};
  snapshot.states = snapshot.states || {};

  // 1. 发现主内容区业务 Block 内的下拉触发器（显式 ARIA + 无 ARIA 多信号）
  const triggers = await page
    .evaluate(
      ({ sel, limit }) => {
        const root = document.querySelector(sel);
        if (!root) return [];

        const DESTRUCTIVE_RE =
          /(?:删除|注销|退出|登出|清空|移除|销毁|购买|支付|结算|提交订单|delete|remove|logout|sign\s*out|pay|purchase|destroy)/i;

        const isVis = (el) => {
          if (!el || el.nodeType !== 1) return false;
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05) return false;
          const r = el.getBoundingClientRect();
          return r.width >= 20 && r.height >= 18;
        };

        const stripTriggerLabel = (raw) => {
          const cleaned = String(raw || '')
            .replace(/[▾▼⌄∨›»]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
          // 剥离尾部计数角标（如 "Watch 1" / "Star 128" -> "Watch" / "Star"），保留纯数字本身不动
          const noCount = cleaned.replace(/\s+\d+(?:\.\d+)?[kKmM+]?$/, '').trim();
          return noCount || cleaned;
        };

        // 清理旧标记
        root.querySelectorAll('[data-mdss-biz-trigger]').forEach((n) => n.removeAttribute('data-mdss-biz-trigger'));

        const candidates = Array.from(
          root.querySelectorAll('button, [role="button"], a, [role="menuitem"], .ant-dropdown-trigger, .el-dropdown-link')
        );

        const picked = [];
        const seenLabels = new Set();

        for (const el of candidates) {
          if (picked.length >= limit) break;
          if (!isVis(el)) continue;
          const r = el.getBoundingClientRect();
          if (r.width > 280 || r.height > 56) continue;

          const rawText = (el.textContent || '').replace(/\s+/g, ' ').trim();
          if (!rawText || rawText.length > 40 || DESTRUCTIVE_RE.test(rawText)) continue;

          const hasAriaSignal =
            Boolean(el.getAttribute('aria-haspopup')) ||
            el.hasAttribute('aria-expanded') ||
            el.hasAttribute('data-state') ||
            /dropdown|popover|menu-trigger/i.test(String(el.className || ''));

          const hasCaretChar = /[▾▼⌄∨]/.test(rawText);
          const hasTrailingArrow = Array.from(el.querySelectorAll('svg, i, span')).some((ic) => {
            if (!isVis(ic)) return false;
            const icr = ic.getBoundingClientRect();
            if (icr.width < 5 || icr.width > 18 || icr.height < 5 || icr.height > 18) return false;
            const cls = typeof ic.className === 'string' ? ic.className : (ic.className && ic.className.baseVal) || '';
            const isRightSide = icr.left >= r.left + r.width * 0.45;
            if (/caret|chevron|arrow|down|triangle|dropdown/i.test(cls)) return true;
            // 按钮右侧尾随的小型倒三角/箭头 SVG（且按钮不止一个图标或有文字）
            if (ic.tagName.toLowerCase() === 'svg' && isRightSide && rawText.length >= 2) {
              const allSvgs = el.querySelectorAll('svg');
              if (allSvgs.length >= 2 || icr.width <= 14) return true;
            }
            return false;
          });

          // 对于普通 <a> 链接，若无明确下拉信号且 href 指向真实路由，避免误点跳页
          if (el.tagName === 'A') {
            const href = (el.getAttribute('href') || '').trim();
            const isSafeHref = !href || href === '#' || href.startsWith('javascript:');
            if (!hasAriaSignal && !(isSafeHref && (hasCaretChar || hasTrailingArrow))) continue;
          }

          if (!hasAriaSignal && !hasCaretChar && !hasTrailingArrow) continue;

          const label = stripTriggerLabel(rawText);
          if (!label || seenLabels.has(label.toLowerCase())) continue;
          seenLabels.add(label.toLowerCase());

          const idx = picked.length;
          el.setAttribute('data-mdss-biz-trigger', String(idx));
          const tag = el.tagName.toLowerCase();
          const selectorHint = hasAriaSignal
            ? `${tag}[aria-haspopup], ${tag}[aria-expanded], button, [role="button"], [role="menuitem"]`
            : 'button, [role="button"], [role="menuitem"], a';
          picked.push({
            idx,
            label,
            rawText,
            selectorHint,
            rect: { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) },
          });
        }
        return picked;
      },
      { sel: blockSel, limit: maxDropdowns }
    )
    .catch(() => []);

  for (const trig of triggers) {
    const trigSel = `${blockSel} [data-mdss-biz-trigger="${trig.idx}"]`;
    const beforeUrl = page.url();
    try {
      // 点击前给当前已可见的潜在浮层/菜单打上基线标记，确保后续只捕获“新增出现”的 Portal 浮层
      await page
        .evaluate(() => {
          document.querySelectorAll('[data-mdss-pre-overlay],[data-mdss-biz-open-panel]').forEach((n) => {
            n.removeAttribute('data-mdss-pre-overlay');
            n.removeAttribute('data-mdss-biz-open-panel');
          });
          const overlaySel =
            '[role="menu"], [role="listbox"], .ant-dropdown, .ant-popover, [data-radix-popper-content-wrapper], .dropdown-menu, [data-state="open"], body > div';
          for (const el of Array.from(document.querySelectorAll(overlaySel))) {
            const cs = getComputedStyle(el);
            const r = el.getBoundingClientRect();
            const vis =
              cs.display !== 'none' &&
              cs.visibility !== 'hidden' &&
              parseFloat(cs.opacity || '1') >= 0.05 &&
              r.width > 10 &&
              r.height > 10;
            if (vis) el.setAttribute('data-mdss-pre-overlay', '1');
          }
        })
        .catch(() => {});

      const loc = page.locator(trigSel).first();
      await loc.click({ timeout: 2500 }).catch(async () => {
        await page.mouse.click(trig.rect.x + trig.rect.width / 2, trig.rect.y + trig.rect.height / 2);
      });
      await page.waitForTimeout(240);

      // 防跳转守卫
      if (page.url() !== beforeUrl) {
        await page.goBack({ waitUntil: 'domcontentloaded', timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(200);
        continue;
      }

      // 捕获新出现的 Portal 浮层差集（排除常驻水平导航 ul[role="menu"]）
      const panelInfo = await page
        .evaluate(
          ({ bSel, tSel }) => {
            const blockEl = document.querySelector(bSel);
            const trigEl = document.querySelector(tSel);
            if (!blockEl || !trigEl) return null;
            const blockRect = blockEl.getBoundingClientRect();
            const trigRect = trigEl.getBoundingClientRect();

            const isPanelVis = (el) => {
              if (!el || el.nodeType !== 1) return false;
              const cs = getComputedStyle(el);
              if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05) return false;
              const r = el.getBoundingClientRect();
              return r.width >= 60 && r.height >= 28;
            };

            const isItemVis = (el) => {
              if (!el || el.nodeType !== 1) return false;
              const cs = getComputedStyle(el);
              if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05) return false;
              const r = el.getBoundingClientRect();
              return r.width >= 16 && r.height >= 14;
            };

            const isHorizontalPersistentNav = (el) => {
              if (el.getAttribute('data-mdss-pre-overlay') === '1') return true;
              const cs = getComputedStyle(el);
              const isOutOfFlow = cs.position === 'fixed' || cs.position === 'absolute';
              if (!isOutOfFlow && el.tagName === 'UL' && el.getAttribute('role') === 'menu') return true;
              return false;
            };

            const prioritySels = [
              '[data-radix-popper-content-wrapper]',
              '.ant-dropdown:not(.ant-dropdown-hidden)',
              '.ant-popover:not(.ant-popover-hidden)',
              '[role="menu"]',
              '[role="listbox"]',
              '.dropdown-menu',
              '[data-state="open"]',
            ];

            let panelEl = null;
            for (const s of prioritySels) {
              const found = Array.from(document.querySelectorAll(s)).filter((el) => {
                if (!isPanelVis(el)) return false;
                if (isHorizontalPersistentNav(el)) return false;
                if (el === blockEl || el.contains(blockEl) || el === trigEl || el.contains(trigEl)) return false;
                // 对通用 [data-state="open"]，要求脱离文档流，避免把 Radix 触发按钮或常驻折叠面板误判为浮层
                if (s === '[data-state="open"]') {
                  const cs = getComputedStyle(el);
                  if (cs.position !== 'fixed' && cs.position !== 'absolute') return false;
                }
                const r = el.getBoundingClientRect();
                // 过滤全屏容器
                if (r.width >= window.innerWidth * 0.9 && r.height >= window.innerHeight * 0.7) return false;
                return true;
              });
              if (found.length > 0) {
                // 选择最靠近触发器的浮层
                found.sort((a, b) => {
                  const ar = a.getBoundingClientRect();
                  const br = b.getBoundingClientRect();
                  const da = Math.hypot(ar.left - trigRect.left, ar.top - trigRect.bottom);
                  const db = Math.hypot(br.left - trigRect.left, br.top - trigRect.bottom);
                  return da - db;
                });
                panelEl = found[0];
                break;
              }
            }

            // 兜底：查找 document.body 下新出现的 fixed/absolute 近邻浮层
            if (!panelEl) {
              const allNodes = Array.from(document.querySelectorAll('body *')).filter((el) => {
                if (el.getAttribute('data-mdss-pre-overlay') === '1') return false;
                if (el === blockEl || el.contains(blockEl) || el === trigEl || el.contains(trigEl)) return false;
                if (!isPanelVis(el)) return false;
                const cs = getComputedStyle(el);
                if (cs.position !== 'fixed' && cs.position !== 'absolute') return false;
                const r = el.getBoundingClientRect();
                if (r.width >= window.innerWidth * 0.85 || r.height >= window.innerHeight * 0.7) return false;
                const dist = Math.hypot(r.left - trigRect.left, r.top - trigRect.bottom);
                return dist <= 360 && (el.textContent || '').trim().length >= 2;
              });
              if (allNodes.length > 0) {
                // 取最外层的新增浮层容器（其父节点不是命中集内元素）
                const set = new Set(allNodes);
                const roots = allNodes.filter((n) => !set.has(n.parentElement));
                panelEl = roots[0] || allNodes[0];
              }
            }

            if (!panelEl) return null;
            panelEl.setAttribute('data-mdss-biz-open-panel', '1');

            const pRect = panelEl.getBoundingClientRect();
            const pCs = getComputedStyle(panelEl);

            // 提取菜单项（兼容非 <a> 的 li / role="menuitem" / role="option" / button / ant-dropdown-menu-item，使用菜单项尺寸门槛而非浮层容器门槛）
            const itemSels = '[role="menuitem"], [role="option"], .ant-dropdown-menu-item, li, a, button';
            const rawItems = Array.from(panelEl.querySelectorAll(itemSels)).filter((it) => {
              if (!isItemVis(it)) return false;
              // 避免既取 <li> 又取其内唯一的 <a>/<button> 造成重复
              if (it.tagName === 'LI' && it.querySelector('a, button, [role="menuitem"]')) {
                const inner = it.querySelector('a, button, [role="menuitem"]');
                if (inner && (inner.textContent || '').trim() === (it.textContent || '').trim()) return false;
              }
              return true;
            });

            const items = [];
            const seenItemText = new Set();
            for (const it of rawItems) {
              const txt = (it.textContent || '').replace(/\s+/g, ' ').trim();
              if (!txt || txt.length > 120 || seenItemText.has(txt)) continue;
              seenItemText.add(txt);
              const selected =
                it.getAttribute('aria-selected') === 'true' ||
                it.getAttribute('aria-checked') === 'true' ||
                /(?:^|\s|-)(?:active|selected|checked)(?:\s|$|-)/i.test(String(it.className || ''));
              items.push({ label: txt, selected });
              if (items.length >= 20) break;
            }

            const minX = Math.max(0, Math.floor(Math.min(blockRect.left, pRect.left)));
            const minY = Math.max(0, Math.floor(Math.min(blockRect.top, pRect.top)));
            const maxX = Math.ceil(Math.max(blockRect.right, pRect.right));
            const maxY = Math.ceil(Math.max(blockRect.bottom, pRect.bottom));

            return {
              items,
              panelStyles: {
                backgroundColor: pCs.backgroundColor,
                borderRadius: pCs.borderRadius,
                boxShadow: pCs.boxShadow,
                borderColor: pCs.borderTopColor,
              },
              panelRect: {
                x: Math.max(0, Math.round(pRect.left)),
                y: Math.max(0, Math.round(pRect.top)),
                width: Math.round(pRect.width),
                height: Math.round(pRect.height),
              },
              unionBox: {
                x: minX,
                y: minY,
                width: Math.max(10, maxX - minX),
                height: Math.max(10, maxY - minY),
              },
            };
          },
          { bSel: blockSel, tSel: trigSel }
        )
        .catch(() => null);

      if (panelInfo && panelInfo.items && panelInfo.items.length >= 2) {
        const panelSel = '[data-mdss-biz-open-panel="1"]';
        const panelSvgRefs = await collectIconsInContainer(page, panelSel, svgRegistry, {
          maxIcons: 16,
          excludeBrandLogo: true,
          scopeLabel: `${snapshot.id}-${trig.label}`,
        });
        for (const r of panelSvgRefs) snapSvgSet.add(r);

        const panelDom = await captureElementDomTree(page, panelSel, { maxDepth: 4, maxNodes: 80 });
        const panelAudit = await captureFullAuditNodes(page, panelSel, { maxNodes: 120 });

        const stateSlug = slugifyId(trig.label, `dropdown-${trig.idx}`);
        let openShotRel = null;
        if (snapshotsDir && panelInfo.unionBox) {
          const outPath = path.join(snapshotsDir, snapshot.id, `open-${stateSlug}.png`);
          const saved = await takeClippedScreenshot(page, panelInfo.unionBox, outPath, 4);
          if (saved) openShotRel = `source/snapshots/${snapshot.id}/open-${stateSlug}.png`;
        }

        snapshot.slots.dropdownPanels[trig.label] = {
          triggerText: trig.label,
          triggerRawText: trig.rawText,
          panelStyles: panelInfo.panelStyles,
          items: panelInfo.items,
          ...(panelSvgRefs.length > 0 ? { iconRefs: panelSvgRefs } : {}),
        };

        snapshot.states[`open:${trig.label}`] = {
          ...(openShotRel ? { screenshot: openShotRel } : {}),
          trigger: {
            action: 'click',
            text: trig.label,
            rawText: trig.rawText,
            selectorHint: trig.selectorHint,
          },
          boundingBox: panelInfo.unionBox,
          panelBoundingBox: panelInfo.panelRect,
          ...(panelDom ? { dom: panelDom } : {}),
          ...(panelAudit && panelAudit.auditNodes && panelAudit.auditNodes.length > 0
            ? { auditNodes: panelAudit.auditNodes }
            : {}),
          ...(panelAudit && panelAudit.siblingGroups && panelAudit.siblingGroups.length > 0
            ? { siblingGroups: panelAudit.siblingGroups }
            : {}),
        };
      }
    } catch {
      // 单个下拉触发器失败不阻断其余交互探活
    } finally {
      await page.keyboard.press('Escape').catch(() => {});
      await page.mouse.click(4, 4).catch(() => {});
      await page.waitForTimeout(160);
      await page
        .evaluate(() => {
          document.querySelectorAll('[data-mdss-pre-overlay],[data-mdss-biz-open-panel]').forEach((n) => {
            n.removeAttribute('data-mdss-pre-overlay');
            n.removeAttribute('data-mdss-biz-open-panel');
          });
        })
        .catch(() => {});
    }
  }

  // 2. 二级 Tab 真实指针 Hover 采样（挑 1 个非激活态 Tab 复用 measureRealHoverDiff）
  try {
    const tabSample = await page
      .evaluate((sel) => {
        const root = document.querySelector(sel);
        if (!root) return null;
        root.querySelectorAll('[data-mdss-tab-hover-sample]').forEach((n) => n.removeAttribute('data-mdss-tab-hover-sample'));
        const isVis = (el) => {
          if (!el || el.nodeType !== 1) return false;
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05) return false;
          const r = el.getBoundingClientRect();
          return r.width >= 24 && r.height >= 20;
        };
        const candidates = Array.from(
          root.querySelectorAll('[role="tab"], .ant-tabs-tab, [data-slot="tabs-trigger"], ul[role="menu"] > li > a, ul[role="menu"] > li > button, ul[role="menu"] > li, nav a')
        ).filter((el) => {
          if (!isVis(el)) return false;
          // 若 <li> 内含交互子控件 <a>/<button>，优先由交互子节点参与采样，避免选到无 hover 态的外层 <li>
          if (el.tagName === 'LI' && el.querySelector(':scope > a, :scope > button')) return false;
          return true;
        });
        for (const t of candidates) {
          const isActive =
            t.getAttribute('aria-selected') === 'true' ||
            t.getAttribute('aria-current') === 'page' ||
            /(?:^|\s|-)active(?:\s|$|-)|selected/i.test(String(t.className || ''));
          if (isActive) continue;
          const label = (t.textContent || '').replace(/\s+/g, ' ').trim();
          if (!label || label.length > 36) continue;
          t.setAttribute('data-mdss-tab-hover-sample', '1');
          return { label };
        }
        return null;
      }, blockSel)
      .catch(() => null);

    if (tabSample) {
      const restPngPath = snapshotsDir ? path.join(snapshotsDir, snapshot.id, 'tab-rest.png') : null;
      const hoverPngPath = snapshotsDir ? path.join(snapshotsDir, snapshot.id, 'tab-hover.png') : null;
      const restPngRel = snapshotsDir ? `source/snapshots/${snapshot.id}/tab-rest.png` : null;
      const hoverPngRel = snapshotsDir ? `source/snapshots/${snapshot.id}/tab-hover.png` : null;

      const hoverDiff = await measureRealHoverDiff(page, `${blockSel} [data-mdss-tab-hover-sample="1"]`, {
        waitMs: 240,
        screenshotRestPath: restPngPath,
        screenshotHoverPath: hoverPngPath,
        screenshotRestRel: restPngRel,
        screenshotHoverRel: hoverPngRel,
      });
      await page.mouse.move(4, 4).catch(() => {});

      if (hoverDiff && snapshot.states.rest) {
        snapshot.states.rest.interactionDiffs = snapshot.states.rest.interactionDiffs || {};
        snapshot.states.rest.interactionDiffs.tabHover = {
          tabText: tabSample.label,
          method: hoverDiff.method,
          ...(hoverDiff.screenshotRest ? { screenshotRest: hoverDiff.screenshotRest } : {}),
          ...(hoverDiff.screenshotHover ? { screenshotHover: hoverDiff.screenshotHover } : {}),
          changedNodeRole: hoverDiff.changedNodeRole,
          restBackgroundColor: hoverDiff.restBackgroundColor,
          backgroundColor: hoverDiff.backgroundColor,
          backgroundColorHex: hoverDiff.backgroundColorHex,
          color: hoverDiff.color,
          borderRadius: hoverDiff.borderRadius,
          borderColor: hoverDiff.borderColor,
          deltaE: hoverDiff.deltaE,
        };
      }
      await page
        .evaluate(() => {
          document.querySelectorAll('[data-mdss-tab-hover-sample]').forEach((n) => n.removeAttribute('data-mdss-tab-hover-sample'));
        })
        .catch(() => {});
    }
  } catch {
    // Tab hover 失败不阻断流程
  }

  snapshot.svgRefs = Array.from(snapSvgSet);
  snapshot.slots.icons = snapshot.svgRefs;

  // 若已存在 snapshotsDir，即时回写增强后的 spec.json
  if (snapshotsDir) {
    try {
      const specDir = path.join(snapshotsDir, snapshot.id);
      fs.mkdirSync(specDir, { recursive: true });
      fs.writeFileSync(path.join(specDir, 'spec.json'), JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
    } catch {
      // ignore write error
    }
  }

  return snapshot;
}

/**
 * 采集 AppShell 完整渲染态快照（rest 含容器/触发器/右侧动作区 + 每个下拉菜单 open:<trigger> 态）。
 */
async function captureAppShellSnapshot(page, context, cdp, options = {}) {
  const {
    sourceUrl = '',
    viewport = { width: 1440, height: 900, deviceScaleFactor: 1 },
    snapshotsDir = null,
    svgRegistry = new Map(),
    fontAudit = null,
    navSubmenus = [],
    headerNavItems = [],
    palette = {},
  } = options;

  // 确保页面位于顶部
  await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
  await page.waitForTimeout(150);

  // 1. 采集 header rest 态几何、内部容器、导航触发器图标、右侧动作区
  const restExtract = await page
    .evaluate(async (navLabels) => {
      const header = document.querySelector('header, [role="banner"]');
      if (!header) return null;
      const hRect = header.getBoundingClientRect();
      if (hRect.width < 200 || hRect.height < 24) return null;
      const hCs = getComputedStyle(header);

      const isVis = (el) => {
        if (!el || el.nodeType !== 1) return false;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
        const r = el.getBoundingClientRect();
        return r.width > 4 && r.height > 4;
      };

      const spriteCache = (window.__mdssSpriteCache = window.__mdssSpriteCache || new Map());
      async function fetchSpriteDoc(spriteUrl) {
        const absUrl = new URL(spriteUrl, window.location.href).href;
        if (spriteCache.has(absUrl)) return spriteCache.get(absUrl);
        const preloaded = window.__mdssPreloadedSprites && window.__mdssPreloadedSprites[absUrl];
        if (typeof preloaded === 'string' && preloaded.trim()) {
          const parsed = new DOMParser().parseFromString(preloaded, 'image/svg+xml');
          spriteCache.set(absUrl, parsed);
          return parsed;
        }
        try {
          const resp = await fetch(absUrl, { credentials: 'same-origin' });
          if (!resp.ok) {
            spriteCache.set(absUrl, null);
            return null;
          }
          const txt = await resp.text();
          const parsed = new DOMParser().parseFromString(txt, 'image/svg+xml');
          spriteCache.set(absUrl, parsed);
          return parsed;
        } catch {
          spriteCache.set(absUrl, null);
          return null;
        }
      }

      async function serializeSvgInPage(origSvg) {
        if (!origSvg) return null;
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
          c.removeAttribute('class');
          c.removeAttribute('style');
        }
        for (const n of toRemove) {
          if (n.parentNode) n.parentNode.removeChild(n);
        }

        // 内联解析同页与外部 SVG Sprite 的 <use href="...">
        const useNodes = Array.from(clone.querySelectorAll('use'));
        for (const useEl of useNodes) {
          const href = useEl.getAttribute('href') || useEl.getAttribute('xlink:href') || '';
          if (!href) continue;
          let targetSym = null;
          if (href.startsWith('#')) {
            targetSym = document.getElementById(href.slice(1));
          } else if (href.includes('#')) {
            const hashIdx = href.indexOf('#');
            const spriteUrl = href.slice(0, hashIdx);
            const symId = href.slice(hashIdx + 1);
            const spriteDoc = await fetchSpriteDoc(spriteUrl);
            if (spriteDoc && symId) {
              targetSym = spriteDoc.getElementById(symId);
            }
          }
          if (targetSym) {
            const symVb = targetSym.getAttribute('viewBox');
            if (symVb && !clone.getAttribute('viewBox')) {
              clone.setAttribute('viewBox', symVb);
            }
            const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            for (const attr of ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin']) {
              const v = targetSym.getAttribute(attr) || useEl.getAttribute(attr);
              if (v) g.setAttribute(attr, v);
            }
            const tag = targetSym.tagName ? targetSym.tagName.toLowerCase() : '';
            if (tag === 'symbol' || tag === 'svg') {
              Array.from(targetSym.childNodes).forEach((child) => {
                g.appendChild(document.importNode(child, true));
              });
            } else {
              const symClone = document.importNode(targetSym, true);
              if (symClone.removeAttribute) symClone.removeAttribute('id');
              g.appendChild(symClone);
            }
            if (useEl.parentNode) useEl.parentNode.replaceChild(g, useEl);
          }
        }

        // 保留根 <svg> 来自 CSS/Tailwind 的关键描边与填充属性，防止移除 class 后退化为实心黑块
        const rootCs = getComputedStyle(origSvg);
        if (!clone.getAttribute('fill') && rootCs.fill === 'none') {
          clone.setAttribute('fill', 'none');
        }
        if (!clone.getAttribute('stroke') && rootCs.stroke && rootCs.stroke !== 'none' && rootCs.stroke !== 'rgba(0, 0, 0, 0)') {
          clone.setAttribute('stroke', rootCs.stroke === rootCs.color ? 'currentColor' : rootCs.stroke);
          if (!clone.getAttribute('stroke-width') && rootCs.strokeWidth) {
            clone.setAttribute('stroke-width', rootCs.strokeWidth);
          }
          if (!clone.getAttribute('stroke-linecap') && rootCs.strokeLinecap && rootCs.strokeLinecap !== 'butt') {
            clone.setAttribute('stroke-linecap', rootCs.strokeLinecap);
          }
          if (!clone.getAttribute('stroke-linejoin') && rootCs.strokeLinejoin && rootCs.strokeLinejoin !== 'miter') {
            clone.setAttribute('stroke-linejoin', rootCs.strokeLinejoin);
          }
        }

        const r = origSvg.getBoundingClientRect();
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        const w = Math.max(8, Math.round(r.width) || 16);
        const h = Math.max(8, Math.round(r.height) || 16);
        if (!clone.getAttribute('viewBox')) {
          clone.setAttribute('viewBox', `0 0 ${w} ${h}`);
        }
        clone.setAttribute('width', String(w));
        clone.setAttribute('height', String(h));
        clone.removeAttribute('class');
        clone.removeAttribute('style');
        return { html: clone.outerHTML, width: w, height: h };
      }

      // 寻找内部内容容器（带 max-width 或水平 padding 的直接/次级包裹层）
      let containerInfo = {
        maxWidth: hCs.maxWidth && hCs.maxWidth !== 'none' ? hCs.maxWidth : `${Math.round(hRect.width)}px`,
        height: `${Math.round(hRect.height)}px`,
        paddingX: hCs.paddingLeft || '24px',
        backgroundColor: hCs.backgroundColor,
        borderBottom:
          parseFloat(hCs.borderBottomWidth) > 0
            ? `${hCs.borderBottomWidth} ${hCs.borderBottomStyle} ${hCs.borderBottomColor}`
            : 'none',
      };
      const containerCandidates = Array.from(header.querySelectorAll(':scope > div, :scope > nav, :scope > div > div')).filter(isVis);
      for (const el of containerCandidates) {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        if (r.width >= hRect.width * 0.65 && r.height >= hRect.height * 0.5) {
          const mw = cs.maxWidth && cs.maxWidth !== 'none' ? cs.maxWidth : null;
          if (mw || parseFloat(cs.paddingLeft) >= 12) {
            containerInfo = {
              maxWidth: mw || `${Math.round(r.width)}px`,
              height: `${Math.round(hRect.height)}px`,
              paddingX: cs.paddingLeft || '24px',
              backgroundColor: hCs.backgroundColor,
              borderBottom: containerInfo.borderBottom,
            };
            break;
          }
        }
      }

      const navLabelSet = new Set((navLabels || []).map((s) => s.toLowerCase()));

      // 辅助函数：精准读取元素内部首个可见文本节点父元素的排版样式（避免外层 button 与内层 span 字号不一致）
      const getVisibleTextCs = (rootEl) => {
        const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null);
        let tn;
        while ((tn = walker.nextNode())) {
          const pe = tn.parentElement;
          if (!pe || pe.closest('script, style, svg, noscript')) continue;
          const pcs = getComputedStyle(pe);
          if (pcs.display === 'none' || pcs.visibility === 'hidden' || parseFloat(pcs.opacity) < 0.05) continue;
          const s = (tn.nodeValue || '').replace(/\s+/g, ' ').trim();
          if (s) return pcs;
        }
        return getComputedStyle(rootEl);
      };

      // 寻找代表性导航触发器（带下拉图标或首个主导航按钮）
      let navTrigger = null;
      const allHeaderControls = Array.from(header.querySelectorAll('a, button, [role="button"]')).filter((el) => {
        if (!isVis(el)) return false;
        const r = el.getBoundingClientRect();
        return r.top >= hRect.top - 8 && r.bottom <= hRect.bottom + 8 && r.width >= 16 && r.height >= 16;
      });

      let navMaxRight = hRect.left + hRect.width * 0.45;
      for (const el of allHeaderControls) {
        const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (navLabelSet.has(txt.toLowerCase())) {
          const r = el.getBoundingClientRect();
          if (r.right > navMaxRight) navMaxRight = r.right;
          if (!navTrigger && (el.querySelector('svg') || el.hasAttribute('aria-expanded') || el.getAttribute('aria-haspopup'))) {
            el.setAttribute('data-mdss-nav-trigger-sample', '1');
            const cs = getComputedStyle(el);
            const textCs = getVisibleTextCs(el);
            const svg = el.querySelector('svg');
            navTrigger = {
              label: txt,
              hasIcon: Boolean(svg),
              svg: svg ? await serializeSvgInPage(svg) : null,
              restStyles: {
                color: textCs.color || cs.color,
                backgroundColor: cs.backgroundColor,
                borderColor: cs.borderTopColor,
                borderWidth: cs.borderTopWidth,
                borderRadius: cs.borderRadius,
                fontSize: textCs.fontSize || cs.fontSize,
                lineHeight: textCs.lineHeight || cs.lineHeight,
                fontWeight: textCs.fontWeight || cs.fontWeight,
                padding: cs.padding,
              },
            };
          }
        }
      }

      // 提取顶栏右侧所有可见动作元素（Login / Contact sales / Search icon button / Start building 等）
      const headerActions = [];
      const seenActionKey = new Set();
      let actionIdx = 0;
      const rightStartX = Math.max(hRect.left + hRect.width * 0.55, navMaxRight + 8);
      for (const el of allHeaderControls) {
        const r = el.getBoundingClientRect();
        if (r.left < rightStartX) continue;
        // 避免把外层容器里的嵌套子按钮重复录入
        if (el.parentElement && el.parentElement.closest('a, button, [role="button"]')) continue;
        const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (navLabelSet.has(txt.toLowerCase())) continue;
        const ariaLabel = (el.getAttribute('aria-label') || el.getAttribute('title') || '').trim();
        const svg = el.querySelector('svg');
        const key = `${txt.toLowerCase()}|${ariaLabel.toLowerCase()}|${Math.round(r.left / 10)}`;
        if (seenActionKey.has(key)) continue;
        seenActionKey.add(key);

        const cs = getComputedStyle(el);
        const textCs = getVisibleTextCs(el);
        const isIconOnly = !txt && Boolean(svg);
        if (!txt && !isIconOnly) continue;
        if (txt.length > 36) continue;

        const hasBorder = parseFloat(cs.borderTopWidth) >= 0.5 && cs.borderTopStyle !== 'none' && cs.borderTopColor !== 'rgba(0, 0, 0, 0)';
        const bgNonTransparent = cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent';
        let variant = 'ghost';
        if (isIconOnly) variant = 'icon';
        else if (bgNonTransparent && !/^rgb\(255,\s*255,\s*255\)$/.test(cs.backgroundColor)) variant = 'primary';
        else if (hasBorder) variant = 'outline';

        const probeAttr = `action-${actionIdx++}`;
        el.setAttribute('data-mdss-header-action', probeAttr);
        headerActions.push({
          probeAttr,
          kind: isIconOnly ? 'icon-button' : el.tagName === 'A' ? 'link' : 'button',
          label: txt || ariaLabel || 'Action',
          ...(ariaLabel ? { ariaLabel } : {}),
          ...(el.getAttribute('href') ? { href: el.getAttribute('href') } : {}),
          variant,
          svg: svg ? await serializeSvgInPage(svg) : null,
          box: { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) },
          styles: {
            color: textCs.color || cs.color,
            backgroundColor: cs.backgroundColor,
            borderColor: cs.borderTopColor,
            borderWidth: cs.borderTopWidth,
            borderRadius: cs.borderRadius,
            fontSize: textCs.fontSize || cs.fontSize,
            lineHeight: textCs.lineHeight || cs.lineHeight,
            fontWeight: textCs.fontWeight || cs.fontWeight,
            padding: cs.padding,
            height: `${Math.round(r.height)}px`,
          },
        });
      }

      headerActions.sort((a, b) => a.box.x - b.box.x);

      // 提取顶栏搜索输入框槽位（如 <input placeholder="搜开源"> / search / 查找）
      let headerSearch = null;
      const searchInputCandidates = Array.from(
        header.querySelectorAll('input[type="search"], input[type="text"], input:not([type])')
      ).filter((inp) => {
        if (!isVis(inp)) return false;
        const t = (inp.getAttribute('type') || 'text').toLowerCase();
        if (['hidden', 'checkbox', 'radio', 'password', 'submit', 'button'].includes(t)) return false;
        const r = inp.getBoundingClientRect();
        if (r.width < 60 || r.width > 520 || r.height < 14 || r.height > 50) return false;
        if (r.top < hRect.top - 8 || r.bottom > hRect.bottom + 8) return false;
        const meta = [
          t,
          inp.getAttribute('placeholder') || '',
          inp.getAttribute('aria-label') || '',
          inp.getAttribute('name') || '',
          inp.getAttribute('id') || '',
          typeof inp.className === 'string' ? inp.className : '',
        ].join(' ');
        const hasSearchCue =
          t === 'search' ||
          /search|find|query|keyword|搜|查找/i.test(meta) ||
          Boolean(inp.closest('[role="search"], form')) ||
          Boolean(inp.parentElement && inp.parentElement.querySelector('svg'));
        return hasSearchCue;
      });
      if (searchInputCandidates.length > 0) {
        const inp = searchInputCandidates[0];
        const inpRect = inp.getBoundingClientRect();
        const inpCs = getComputedStyle(inp);
        // 优先取带可见边框/背景的搜索框外层容器（宽度与高度接近输入框）作为几何盒
        let boxEl = inp;
        let cur = inp.parentElement;
        for (let depth = 0; depth < 3 && cur && cur !== header; depth++) {
          const cr = cur.getBoundingClientRect();
          const ccs = getComputedStyle(cur);
          const cbw = parseFloat(ccs.borderTopWidth) || 0;
          const hasBoxStyle = cbw >= 0.5 && ccs.borderTopStyle !== 'none';
          if (hasBoxStyle && cr.width >= inpRect.width && cr.width <= inpRect.width + 80 && cr.height <= 46) {
            boxEl = cur;
            break;
          }
          cur = cur.parentElement;
        }
        const boxRect = boxEl.getBoundingClientRect();
        const boxCs = getComputedStyle(boxEl);
        const iconSvg = boxEl.querySelector('svg') || (inp.parentElement && inp.parentElement.querySelector('svg'));
        const iconRect = iconSvg ? iconSvg.getBoundingClientRect() : null;
        const iconPosition =
          iconRect && iconRect.width > 0 && iconRect.left > boxRect.left + boxRect.width * 0.5 ? 'right' : 'left';
        headerSearch = {
          placeholder: (inp.getAttribute('placeholder') || inp.getAttribute('aria-label') || '搜索').trim(),
          ariaLabel: (inp.getAttribute('aria-label') || inp.getAttribute('placeholder') || '搜索').trim(),
          width: `${Math.round(boxRect.width)}px`,
          height: `${Math.round(boxRect.height)}px`,
          iconPosition,
          box: {
            x: Math.round(boxRect.x),
            y: Math.round(boxRect.y),
            width: Math.round(boxRect.width),
            height: Math.round(boxRect.height),
          },
          styles: {
            borderRadius: boxCs.borderRadius,
            borderColor: boxCs.borderTopColor,
            backgroundColor: boxCs.backgroundColor,
            fontSize: inpCs.fontSize,
          },
        };
      }

      return {
        headerBox: {
          x: Math.max(0, Math.round(hRect.x)),
          y: Math.max(0, Math.round(hRect.y)),
          width: Math.round(hRect.width),
          height: Math.round(hRect.height),
        },
        container: containerInfo,
        navTrigger,
        headerActions,
        ...(headerSearch ? { headerSearch } : {}),
      };
    }, (headerNavItems || []).map((n) => n.label))
    .catch(() => null);

  if (!restExtract) return null;

  const snapshotSvgRefs = new Set();
  // 注册导航触发器 SVG
  let navTriggerSlot = null;
  if (restExtract.navTrigger) {
    let triggerIconRef = null;
    if (restExtract.navTrigger.svg) {
      triggerIconRef = registerSvgAsset(svgRegistry, restExtract.navTrigger.svg.html, {
        nameHint: 'nav-chevron',
        width: restExtract.navTrigger.svg.width,
        height: restExtract.navTrigger.svg.height,
      });
      if (triggerIconRef) snapshotSvgRefs.add(triggerIconRef);
    }
    const triggerHover = await measurePseudoDiffWithCdp(page, cdp, '[data-mdss-nav-trigger-sample="1"]', ['hover']);
    navTriggerSlot = {
      label: restExtract.navTrigger.label,
      hasIcon: restExtract.navTrigger.hasIcon,
      ...(triggerIconRef ? { iconRef: triggerIconRef } : {}),
      restStyles: restExtract.navTrigger.restStyles,
      ...(triggerHover && triggerHover.forced ? { hoverStyles: triggerHover.forced, hoverDiff: triggerHover.diff } : {}),
      activeStyles: null,
    };
  }

  // 注册右侧动作区 SVG 与 CDP hover 差值
  const headerActionsSlot = [];
  for (const act of restExtract.headerActions || []) {
    let iconRef = null;
    if (act.svg) {
      iconRef = registerSvgAsset(svgRegistry, act.svg.html, {
        nameHint: act.ariaLabel || act.label || 'header-action',
        width: act.svg.width,
        height: act.svg.height,
      });
      if (iconRef) snapshotSvgRefs.add(iconRef);
    }
    const hoverRes = await measurePseudoDiffWithCdp(page, cdp, `[data-mdss-header-action="${act.probeAttr}"]`, ['hover']);
    headerActionsSlot.push({
      kind: act.kind,
      label: act.label,
      ...(act.ariaLabel ? { ariaLabel: act.ariaLabel } : {}),
      ...(act.href ? { href: act.href } : {}),
      variant: act.variant,
      ...(iconRef ? { iconRef } : {}),
      styles: act.styles,
      ...(hoverRes && hoverRes.diff && Object.keys(hoverRes.diff).length > 0 ? { hoverStyles: hoverRes.forced, hoverDiff: hoverRes.diff } : {}),
    });
  }

  // 采集 rest 态截图、DOM 树与 6 维全量审计节点
  const restDom = await captureElementDomTree(page, 'header, [role="banner"]', { maxDepth: 5, maxNodes: 110 });
  const restFullAudit = await captureFullAuditNodes(page, 'header, [role="banner"]', { maxNodes: 160 });
  let restScreenshotRel = null;
  if (snapshotsDir) {
    const restPath = path.join(snapshotsDir, 'app-shell', 'rest.png');
    const saved = await takeClippedScreenshot(page, restExtract.headerBox, restPath, 0);
    if (saved) restScreenshotRel = 'source/snapshots/app-shell/rest.png';
  }

  const states = {
    rest: {
      ...(restScreenshotRel ? { screenshot: restScreenshotRel } : {}),
      trigger: { action: 'rest' },
      boundingBox: restExtract.headerBox,
      ...(restDom ? { dom: restDom } : {}),
      ...(restFullAudit && restFullAudit.auditNodes && restFullAudit.auditNodes.length > 0 ? { auditNodes: restFullAudit.auditNodes } : {}),
      ...(restFullAudit && restFullAudit.siblingGroups && restFullAudit.siblingGroups.length > 0 ? { siblingGroups: restFullAudit.siblingGroups } : {}),
    },
  };

  // 2. 逐个展开下拉菜单，采集 open:<trigger> 态快照 + 面板几何/双层框/多列聚类/SVG 图标/Hover 差值
  const submenuPanels = {};
  const menusToCapture = (navSubmenus || []).slice(0, 6);

  for (const menu of menusToCapture) {
    const triggerLabel = menu.trigger;
    const triggerMode = menu.triggerMode || 'hover';
    try {
      // 记录展开前可见链接
      const beforeKeys = await page.evaluate(() => {
        const list = [];
        for (const a of Array.from(document.querySelectorAll('a[href]'))) {
          const cs = getComputedStyle(a);
          const r = a.getBoundingClientRect();
          if (cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.1 && r.width > 10 && r.height > 10 && r.top >= 0 && r.top < window.innerHeight) {
            list.push(`${a.getAttribute('href')}|${(a.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40)}`);
          }
        }
        return list;
      });

      const trigPos = await page.evaluate((targetLabel) => {
        const header = document.querySelector('header, [role="banner"]');
        if (!header) return null;
        const hRect = header.getBoundingClientRect();
        const el = Array.from(header.querySelectorAll('a, button')).find((c) => {
          const cs = getComputedStyle(c);
          if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
          const r = c.getBoundingClientRect();
          if (r.top > hRect.bottom + 10) return false;
          return (c.textContent || '').replace(/\s+/g, ' ').trim() === targetLabel;
        });
        if (!el) return null;
        el.setAttribute('data-mdss-active-trigger', '1');
        const r = el.getBoundingClientRect();
        return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, headerBottom: hRect.bottom };
      }, triggerLabel);

      if (!trigPos) continue;

      if (triggerMode === 'click') {
        await page.mouse.click(trigPos.cx, trigPos.cy);
      } else {
        await page.mouse.move(trigPos.cx, trigPos.cy);
      }
      await page.waitForTimeout(380);

      // 在页面内解析展开的下拉面板结构、多层视觉壳层栈、多列聚类、列间分割线及菜单项 SVG 图标
      const panelData = await page
        .evaluate(async ({ prevList, hBottom, vpWidth, extractSurfaceFnSrc }) => {
          const extractLayers = new Function(`return (${extractSurfaceFnSrc});`)();
          const prevSet = new Set(prevList);
          const getEffectiveRect = (el) => {
            const r = el.getBoundingClientRect();
            if (r.width >= 6 && r.height >= 4) return r;
            const cs = getComputedStyle(el);
            const clipped =
              cs.overflow === 'hidden' ||
              cs.overflow === 'clip' ||
              cs.overflowY === 'hidden' ||
              cs.overflowY === 'clip';
            if (clipped) return r;
            try {
              const range = document.createRange();
              range.selectNodeContents(el);
              const tr = range.getBoundingClientRect();
              if (tr.width >= 6 && tr.height >= 4) return tr;
            } catch {
              // ignore
            }
            return r;
          };
          const isVis = (el) => {
            if (!el || el.nodeType !== 1) return false;
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.15) return false;
            const r = getEffectiveRect(el);
            return r.width >= 6 && r.height >= 4 && r.top >= hBottom - 24 && r.top < window.innerHeight - 10;
          };

          const spriteCache = (window.__mdssSpriteCache = window.__mdssSpriteCache || new Map());
          async function fetchSpriteDoc(spriteUrl) {
            const absUrl = new URL(spriteUrl, window.location.href).href;
            if (spriteCache.has(absUrl)) return spriteCache.get(absUrl);
            const preloaded = window.__mdssPreloadedSprites && window.__mdssPreloadedSprites[absUrl];
            if (typeof preloaded === 'string' && preloaded.trim()) {
              const parsed = new DOMParser().parseFromString(preloaded, 'image/svg+xml');
              spriteCache.set(absUrl, parsed);
              return parsed;
            }
            try {
              const resp = await fetch(absUrl, { credentials: 'same-origin' });
              if (!resp.ok) {
                spriteCache.set(absUrl, null);
                return null;
              }
              const txt = await resp.text();
              const parsed = new DOMParser().parseFromString(txt, 'image/svg+xml');
              spriteCache.set(absUrl, parsed);
              return parsed;
            } catch {
              spriteCache.set(absUrl, null);
              return null;
            }
          }

          async function serializeSvgInPage(origSvg) {
            if (!origSvg) return null;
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
              c.removeAttribute('class');
              c.removeAttribute('style');
            }
            for (const n of toRemove) {
              if (n.parentNode) n.parentNode.removeChild(n);
            }

            // 内联解析同页与外部 SVG Sprite 的 <use href="...">
            const useNodes = Array.from(clone.querySelectorAll('use'));
            for (const useEl of useNodes) {
              const href = useEl.getAttribute('href') || useEl.getAttribute('xlink:href') || '';
              if (!href) continue;
              let targetSym = null;
              if (href.startsWith('#')) {
                targetSym = document.getElementById(href.slice(1));
              } else if (href.includes('#')) {
                const hashIdx = href.indexOf('#');
                const spriteUrl = href.slice(0, hashIdx);
                const symId = href.slice(hashIdx + 1);
                const spriteDoc = await fetchSpriteDoc(spriteUrl);
                if (spriteDoc && symId) {
                  targetSym = spriteDoc.getElementById(symId);
                }
              }
              if (targetSym) {
                const symVb = targetSym.getAttribute('viewBox');
                if (symVb && !clone.getAttribute('viewBox')) {
                  clone.setAttribute('viewBox', symVb);
                }
                const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
                for (const attr of ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin']) {
                  const v = targetSym.getAttribute(attr) || useEl.getAttribute(attr);
                  if (v) g.setAttribute(attr, v);
                }
                const tag = targetSym.tagName ? targetSym.tagName.toLowerCase() : '';
                if (tag === 'symbol' || tag === 'svg') {
                  Array.from(targetSym.childNodes).forEach((child) => {
                    g.appendChild(document.importNode(child, true));
                  });
                } else {
                  const symClone = document.importNode(targetSym, true);
                  if (symClone.removeAttribute) symClone.removeAttribute('id');
                  g.appendChild(symClone);
                }
                if (useEl.parentNode) useEl.parentNode.replaceChild(g, useEl);
              }
            }

            const rootCs = getComputedStyle(origSvg);
            if (!clone.getAttribute('fill') && rootCs.fill === 'none') {
              clone.setAttribute('fill', 'none');
            }
            if (!clone.getAttribute('stroke') && rootCs.stroke && rootCs.stroke !== 'none' && rootCs.stroke !== 'rgba(0, 0, 0, 0)') {
              clone.setAttribute('stroke', rootCs.stroke === rootCs.color ? 'currentColor' : rootCs.stroke);
              if (!clone.getAttribute('stroke-width') && rootCs.strokeWidth) {
                clone.setAttribute('stroke-width', rootCs.strokeWidth);
              }
              if (!clone.getAttribute('stroke-linecap') && rootCs.strokeLinecap && rootCs.strokeLinecap !== 'butt') {
                clone.setAttribute('stroke-linecap', rootCs.strokeLinecap);
              }
              if (!clone.getAttribute('stroke-linejoin') && rootCs.strokeLinejoin && rootCs.strokeLinejoin !== 'miter') {
                clone.setAttribute('stroke-linejoin', rootCs.strokeLinejoin);
              }
            }

            const r = origSvg.getBoundingClientRect();
            clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
            const w = Math.max(8, Math.round(r.width) || 20);
            const h = Math.max(8, Math.round(r.height) || 20);
            if (!clone.getAttribute('viewBox')) clone.setAttribute('viewBox', `0 0 ${w} ${h}`);
            clone.setAttribute('width', String(w));
            clone.setAttribute('height', String(h));
            clone.removeAttribute('class');
            clone.removeAttribute('style');
            return { html: clone.outerHTML, width: w, height: h };
          }

          const newLinks = Array.from(document.querySelectorAll('a[href]')).filter((a) => {
            if (!isVis(a)) return false;
            const txt = (a.textContent || '').replace(/\s+/g, ' ').trim();
            return !prevSet.has(`${a.getAttribute('href')}|${txt.slice(0, 40)}`);
          });
          if (newLinks.length < 2) return null;

          // 读取触发器展开后的激活样式（兼容 border / ring boxShadow / outline）
          const activeTriggerEl = document.querySelector('[data-mdss-active-trigger="1"]');
          let activeTriggerStyles = null;
          if (activeTriggerEl) {
            const acs = getComputedStyle(activeTriggerEl);
            const hasRingShadow = Boolean(acs.boxShadow && acs.boxShadow !== 'none' && /0px 0px 0px [12]px/i.test(acs.boxShadow));
            activeTriggerStyles = {
              color: acs.color,
              backgroundColor: acs.backgroundColor,
              borderColor: acs.borderTopColor,
              borderWidth: parseFloat(acs.borderTopWidth) > 0 ? acs.borderTopWidth : hasRingShadow ? '1px' : '0px',
              borderRadius: acs.borderRadius,
              boxShadow: acs.boxShadow,
            };
          }

          // 找所有新链接的最小公共祖先面板
          function getAncestors(el) {
            const arr = [];
            let cur = el;
            while (cur && cur !== document.body) {
              arr.push(cur);
              cur = cur.parentElement;
            }
            return arr;
          }
          let common = getAncestors(newLinks[0]);
          for (let i = 1; i < newLinks.length; i++) {
            const set = new Set(getAncestors(newLinks[i]));
            common = common.filter((a) => set.has(a));
          }
          let innerPanel = common[0] || newLinks[0].parentElement;
          let outerPanel = innerPanel;

          // 向上最多 6 层寻找具有可见背景/阴影/圆角的最外层面板（支持中间动画包装层与多层嵌套框）
          let cur = innerPanel;
          for (let step = 0; step < 6 && cur && cur.parentElement && cur.parentElement !== document.body; step++) {
            const parent = cur.parentElement;
            const pr = parent.getBoundingClientRect();
            const cr = cur.getBoundingClientRect();
            const pcs = getComputedStyle(parent);
            if (pr.height > window.innerHeight * 0.9 || pr.top < hBottom - 80) break;
            const parentHasChrome =
              (pcs.boxShadow && pcs.boxShadow !== 'none') ||
              (parseFloat(pcs.borderRadius) >= 4 && pcs.backgroundColor !== 'rgba(0, 0, 0, 0)') ||
              parseFloat(pcs.borderTopWidth) >= 0.5 ||
              (pcs.backdropFilter && pcs.backdropFilter !== 'none');
            if (parentHasChrome && pr.width <= vpWidth && pr.height <= cr.height + 140) {
              outerPanel = parent;
            }
            cur = parent;
          }

          outerPanel.setAttribute('data-mdss-open-panel', '1');
          const oRect = outerPanel.getBoundingClientRect();
          const oCs = getComputedStyle(outerPanel);

          // 使用通用视觉壳层栈提取器沿 outerPanel → innerPanel 完整提取 surfaceLayers（含伪元素与 inset-shadow）
          const surfaceLayers = extractLayers(outerPanel, innerPanel);
          const hasInnerFrame = surfaceLayers.length >= 2;
          const innerLayer = hasInnerFrame ? surfaceLayers[1] : null;

          const isFloatingCard =
            oRect.width <= vpWidth - 32 &&
            (parseFloat(oCs.borderRadius) >= 4 || (oCs.boxShadow && oCs.boxShadow !== 'none') || oRect.left >= 16);
          const mode = isFloatingCard ? 'floating-card' : 'full-width';

          const parseRgbaInPage = (str) => {
            if (!str || typeof str !== 'string') return null;
            const s = str.trim().toLowerCase();
            if (s === 'transparent' || s === 'none') return { r: 0, g: 0, b: 0, a: 0 };
            const m = s.match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
            if (!m) return null;
            let a = 1;
            if (m[4] !== undefined) a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
            return {
              r: Math.max(0, Math.min(255, Math.round(parseFloat(m[1])))),
              g: Math.max(0, Math.min(255, Math.round(parseFloat(m[2])))),
              b: Math.max(0, Math.min(255, Math.round(parseFloat(m[3])))),
              a: Number.isFinite(a) ? Math.max(0, Math.min(1, a)) : 1,
            };
          };
          const toHexInPage = (rgb) => {
            if (!rgb) return null;
            const h = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
            return `#${h(rgb.r)}${h(rgb.g)}${h(rgb.b)}`;
          };
          const blendInPage = (fg, bg) => {
            if (!fg) return bg;
            const a = fg.a === undefined ? 1 : fg.a;
            if (a >= 0.999) return { r: fg.r, g: fg.g, b: fg.b };
            if (a <= 0.001) return bg;
            return {
              r: Math.round(fg.r * a + bg.r * (1 - a)),
              g: Math.round(fg.g * a + bg.g * (1 - a)),
              b: Math.round(fg.b * a + bg.b * (1 - a)),
            };
          };
          const getOpaqueBackdropInPage = (el) => {
            let curEl = el;
            let guard = 0;
            while (curEl && curEl.nodeType === 1 && guard < 16) {
              const bg = parseRgbaInPage(getComputedStyle(curEl).backgroundColor);
              if (bg && bg.a >= 0.95) return { r: bg.r, g: bg.g, b: bg.b };
              curEl = curEl.parentElement;
              guard++;
            }
            return { r: 255, g: 255, b: 255 };
          };
          const getElColorHex = (el) => {
            if (!el) return null;
            const fg = parseRgbaInPage(getComputedStyle(el).color);
            const bg = getOpaqueBackdropInPage(el);
            return toHexInPage(blendInPage(fg, bg));
          };
          const hasVisibleBorderSide = (cs, side) => {
            const w = parseFloat(cs[`border${side}Width`] || '0');
            const st = cs[`border${side}Style`] || 'none';
            const rgba = parseRgbaInPage(cs[`border${side}Color`] || '');
            return w >= 0.5 && st !== 'none' && Boolean(rgba && rgba.a > 0.02);
          };

          // 使用 outerPanel 内所有可见链接（而不仅限于 newLinks），避免与页面 Footer 同名的底栏链接被 prevSet 过滤丢失
          const panelLinks = Array.from(outerPanel.querySelectorAll('a[href]')).filter((a) => isVis(a));
          const linksToExtract = panelLinks.length >= newLinks.length ? panelLinks : newLinks;

          // 提取每个菜单项的坐标、文案、描述、实测排版字号/颜色与 SVG 图标
          const rawItems = [];
          const sampleCandidates = [];
          const typographySamples = [];
          const seenItem = new Set();
          for (let idx = 0; idx < linksToExtract.length; idx++) {
            const a = linksToExtract[idx];
            const r = getEffectiveRect(a);
            const walker = document.createTreeWalker(a, NodeFilter.SHOW_TEXT, null);
            const segEntries = [];
            const seenSegText = new Set();
            let tn;
            while ((tn = walker.nextNode())) {
              const pe = tn.parentElement;
              if (!pe || pe.closest('script, style, svg, noscript')) continue;
              const pcs = getComputedStyle(pe);
              if (pcs.display === 'none' || pcs.visibility === 'hidden' || parseFloat(pcs.opacity) < 0.05) continue;
              const s = (tn.nodeValue || '').replace(/\s+/g, ' ').trim();
              if (s && !seenSegText.has(s)) {
                seenSegText.add(s);
                segEntries.push({ text: s, el: pe });
              }
            }
            const label = segEntries[0] ? segEntries[0].text : '';
            const description = segEntries.length > 1 ? segEntries.slice(1).map((e) => e.text).join(' ').slice(0, 120) : '';
            if (!label || label.length > 60 || seenItem.has(label.toLowerCase())) continue;
            seenItem.add(label.toLowerCase());

            const titleEl = segEntries[0] ? segEntries[0].el : a;
            const descEl = segEntries.length > 1 ? segEntries[1].el : null;
            const titleRect = titleEl ? titleEl.getBoundingClientRect() : null;
            const visibleSvgs = Array.from(a.querySelectorAll('svg')).filter((el) => {
              const sr = el.getBoundingClientRect();
              return sr.width > 0 && sr.height > 0;
            });
            // 区分主图标（位于标题左侧/上方）与尾随小箭头（位于标题右侧且 <= 16px）
            const leadingSvgEl =
              visibleSvgs.find((el) => {
                const sr = el.getBoundingClientRect();
                const maxDim = Math.max(sr.width, sr.height);
                const isTrailingArrow =
                  titleRect &&
                  titleRect.width > 0 &&
                  sr.left >= titleRect.right - 4 &&
                  maxDim <= 16;
                return !isTrailingArrow;
              }) || null;
            const trailingSvgEl =
              visibleSvgs.find((el) => {
                if (el === leadingSvgEl) return false;
                const sr = el.getBoundingClientRect();
                const maxDim = Math.max(sr.width, sr.height);
                return titleRect && titleRect.width > 0 && sr.left >= titleRect.right - 4 && maxDim <= 18;
              }) || null;
            const svgEl = leadingSvgEl || visibleSvgs[0] || null;
            const cs = getComputedStyle(a);
            // 优先挑选带描述/主图标或高度 >= 36px 的真实卡片菜单项，跳过纯分组标题短链接
            const candidateScore = (description ? 10 : 0) + (leadingSvgEl ? 6 : 0) + (r.height >= 36 ? 4 : 0);
            sampleCandidates.push({ el: a, score: candidateScore, idx });

            // 采集真实菜单项的标题/描述计算样式、实测色值与主图标尺寸（排除尾随小箭头污染）
            const titleCs = getComputedStyle(titleEl);
            const descCs = descEl ? getComputedStyle(descEl) : null;
            const titleColorHex = getElColorHex(titleEl);
            const descColorHex = descEl ? getElColorHex(descEl) : null;
            const svgRect = leadingSvgEl ? leadingSvgEl.getBoundingClientRect() : null;
            const measuredIconSize =
              svgRect && svgRect.width > 0 && svgRect.height > 0
                ? Math.round(Math.max(svgRect.width, svgRect.height))
                : null;
            typographySamples.push({
              score: candidateScore,
              titleFontSize: titleCs.fontSize,
              titleLineHeight: titleCs.lineHeight,
              titleFontWeight: titleCs.fontWeight,
              ...(titleColorHex ? { titleColorHex } : {}),
              ...(descCs ? { descFontSize: descCs.fontSize, descLineHeight: descCs.lineHeight } : {}),
              ...(descColorHex ? { descColorHex } : {}),
              ...(measuredIconSize ? { iconSize: measuredIconSize } : {}),
            });

            // 检查列分组标题（非链接元素）
            let group = null;
            let groupStyle = null;
            let p = a.parentElement;
            for (let d = 0; d < 4 && p && p !== outerPanel; d++) {
              const gh = p.querySelector(':scope > h2, :scope > h3, :scope > h4, :scope > p, :scope > span');
              if (gh && !gh.contains(a) && !gh.querySelector('a')) {
                const gt = (gh.textContent || '').replace(/\s+/g, ' ').trim();
                if (gt && gt.length >= 2 && gt.length <= 36 && gt !== label) {
                  const gcs = getComputedStyle(gh);
                  group = gt;
                  groupStyle = {
                    colorHex: getElColorHex(gh),
                    fontSize: gcs.fontSize,
                    fontWeight: gcs.fontWeight,
                  };
                  break;
                }
              }
              p = p.parentElement;
            }

            rawItems.push({
              label,
              ...(description ? { description } : {}),
              ...(group ? { group, groupStyle } : {}),
              href: a.getAttribute('href') || '#',
              svg: svgEl ? await serializeSvgInPage(svgEl) : null,
              hasLeadingSvg: Boolean(leadingSvgEl),
              trailingSvg: trailingSvgEl ? await serializeSvgInPage(trailingSvgEl) : null,
              x: Math.round(r.left),
              y: Math.round(r.top),
              width: Math.round(r.width),
              height: Math.round(r.height),
              borderRadius: cs.borderRadius,
              titleColorHex,
              titleFontSize: titleCs.fontSize,
              titleFontWeight: titleCs.fontWeight,
              descColorHex,
              _el: a,
            });
          }

          // 按候选评分降序（同分按原始顺序）标记前 4 个代表性菜单项，避免第 0 项为无 Hover 的分组标题链接
          sampleCandidates
            .sort((a, b) => b.score - a.score || a.idx - b.idx)
            .slice(0, 4)
            .forEach((cand, cIdx) => {
              cand.el.setAttribute('data-mdss-panel-item-sample', String(cIdx));
            });

          // 二维区域切分 Step 1：先识别并分离面板底部独立横向栏（panelFooter），防止混入多列主网格
          let panelFooterRaw = null;
          let mainRawItems = rawItems;
          if (rawItems.length >= 4) {
            const maxY = Math.max(...rawItems.map((it) => it.y));
            const bottomRow = rawItems.filter((it) => Math.abs(it.y - maxY) <= 14);
            const upperItems = rawItems.filter((it) => Math.abs(it.y - maxY) > 14);
            const upperHasDesc = upperItems.some((it) => Boolean(it.description));
            const bottomAllNoDesc = bottomRow.length >= 2 && bottomRow.every((it) => !it.description);
            const sortedBottom = bottomRow.slice().sort((a, b) => a.x - b.x);
            const bottomMinX = sortedBottom.length > 0 ? sortedBottom[0].x : 0;
            const bottomMaxRight = sortedBottom.length > 0 ? Math.max(...sortedBottom.map((it) => it.x + it.width)) : 0;
            const bottomSpanRatio = oRect.width > 0 ? (bottomMaxRight - bottomMinX) / oRect.width : 0;
            const maxUpperBottom = upperItems.length > 0 ? Math.max(...upperItems.map((it) => it.y + it.height)) : 0;
            const verticallySeparated = upperItems.length > 0 && maxY >= maxUpperBottom - 6;

            if (bottomAllNoDesc && upperHasDesc && bottomSpanRatio >= 0.35 && verticallySeparated) {
              // 检测底栏顶部分割线（底栏公共祖先 borderTop、或上方主网格块 borderBottom / 内框底边 / 细横线）
              let hasTopDivider = false;
              const bottomEls = sortedBottom.map((it) => it._el).filter(Boolean);
              if (bottomEls.length >= 2) {
                let commonFoot = getAncestors(bottomEls[0]);
                for (let i = 1; i < bottomEls.length; i++) {
                  const s = new Set(getAncestors(bottomEls[i]));
                  commonFoot = commonFoot.filter((anc) => s.has(anc));
                }
                for (const anc of commonFoot) {
                  if (anc === outerPanel) break;
                  const acs = getComputedStyle(anc);
                  if (hasVisibleBorderSide(acs, 'Top')) {
                    hasTopDivider = true;
                    break;
                  }
                  const prevSib = anc.previousElementSibling;
                  if (prevSib) {
                    const pcs = getComputedStyle(prevSib);
                    if (hasVisibleBorderSide(pcs, 'Bottom')) {
                      hasTopDivider = true;
                      break;
                    }
                    const pr = prevSib.getBoundingClientRect();
                    if (pr.height > 0 && pr.height <= 3 && pr.width >= oRect.width * 0.45) {
                      hasTopDivider = true;
                      break;
                    }
                  }
                }
              }
              if (!hasTopDivider) {
                // 兜底检查 outerPanel 内部位于底栏上方 40px 内的横线或带 borderBottom 的主体容器
                const candDivs = Array.from(outerPanel.querySelectorAll('div, hr, ul, section'));
                for (const el of candDivs) {
                  if (el === outerPanel) continue;
                  const er = el.getBoundingClientRect();
                  if (er.width < oRect.width * 0.45) continue;
                  const ecs = getComputedStyle(el);
                  const dist = maxY - er.bottom;
                  if (dist >= -4 && dist <= 40 && (hasVisibleBorderSide(ecs, 'Bottom') || (er.height <= 3 && er.height > 0))) {
                    hasTopDivider = true;
                    break;
                  }
                }
              }

              // 按相邻项最大水平间隙（>= 60px）切分 leftItems 与 rightItems，否则按面板水平中线切分
              let splitIdx = -1;
              let maxGap = 0;
              for (let i = 0; i < sortedBottom.length - 1; i++) {
                const gap = sortedBottom[i + 1].x - (sortedBottom[i].x + sortedBottom[i].width);
                if (gap > maxGap) {
                  maxGap = gap;
                  splitIdx = i + 1;
                }
              }
              let leftRaw = [];
              let rightRaw = [];
              if (maxGap >= 60 && splitIdx > 0) {
                leftRaw = sortedBottom.slice(0, splitIdx);
                rightRaw = sortedBottom.slice(splitIdx);
              } else if (sortedBottom.length > 0 && sortedBottom[0].x >= oRect.left + oRect.width * 0.35) {
                leftRaw = [];
                rightRaw = sortedBottom;
              } else {
                const centerX = oRect.left + oRect.width / 2;
                leftRaw = sortedBottom.filter((it) => it.x + it.width / 2 < centerX);
                rightRaw = sortedBottom.filter((it) => it.x + it.width / 2 >= centerX);
              }

              const mapFooterRaw = (it) => ({
                label: it.label,
                href: it.href,
                svg: it.trailingSvg || it.svg || null,
                colorHex: it.titleColorHex || null,
                fontSize: it.titleFontSize || null,
                fontWeight: it.titleFontWeight || null,
              });

              panelFooterRaw = {
                hasTopDivider,
                leftItems: leftRaw.map(mapFooterRaw),
                rightItems: rightRaw.map(mapFooterRaw),
              };
              const bottomSet = new Set(sortedBottom);
              mainRawItems = rawItems.filter((it) => !bottomSet.has(it));
            }
          }

          // 二维区域切分 Step 2：对主内容项按 X 坐标聚类分列（容差 40px），列按 X 升序，列内按 Y 升序
          const colClusters = [];
          for (const item of mainRawItems) {
            let targetCol = colClusters.find((c) => Math.abs(c.anchorX - item.x) <= 40);
            if (!targetCol) {
              targetCol = { anchorX: item.x, items: [] };
              colClusters.push(targetCol);
            }
            targetCol.items.push(item);
          }
          colClusters.sort((a, b) => a.anchorX - b.anchorX);
          for (const col of colClusters) {
            col.items.sort((a, b) => a.y - b.y);
          }

          // 检测列间纵向分割线（border-right / border-left 或列间竖线元素）
          const dividerEls = Array.from(outerPanel.querySelectorAll('div, span, hr, li, ul')).filter((el) => {
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden') return false;
            const r = el.getBoundingClientRect();
            const hasVerticalBorder =
              (parseFloat(cs.borderRightWidth) >= 0.5 && cs.borderRightStyle !== 'none' && cs.borderRightColor !== 'rgba(0, 0, 0, 0)') ||
              (parseFloat(cs.borderLeftWidth) >= 0.5 && cs.borderLeftStyle !== 'none' && cs.borderLeftColor !== 'rgba(0, 0, 0, 0)');
            const isThinVerticalLine = r.width > 0 && r.width <= 3 && r.height >= 40 && cs.backgroundColor !== 'rgba(0, 0, 0, 0)';
            return hasVerticalBorder || isThinVerticalLine;
          });

          const headingSamples = [];
          const columns = colClusters.map((col, idx) => {
            let hasDividerRight = false;
            if (idx < colClusters.length - 1) {
              const colRight = Math.max(...col.items.map((it) => it.x + it.width));
              const nextLeft = Math.min(...colClusters[idx + 1].items.map((it) => it.x));
              hasDividerRight = dividerEls.some((el) => {
                const r = el.getBoundingClientRect();
                const cs = getComputedStyle(el);
                if (r.width <= 3 && r.x >= colRight - 20 && r.x <= nextLeft + 20) return true;
                if (parseFloat(cs.borderRightWidth) >= 0.5 && Math.abs(r.right - colRight) <= 32) return true;
                if (parseFloat(cs.borderLeftWidth) >= 0.5 && Math.abs(r.left - nextLeft) <= 32) return true;
                return false;
              });
            }

            // 识别首项列头：若首项无描述、无主图标，且同列其余项带描述（或首项颜色与其余项不同）
            let heading = null;
            let headingHref = null;
            let headingColorHex = null;
            let headingFontSize = null;
            let headingFontWeight = null;
            let colItems = col.items.slice();

            if (colItems.length >= 2) {
              const first = colItems[0];
              const rest = colItems.slice(1);
              const restHasDesc = rest.some((it) => Boolean(it.description));
              const restColor = rest.find((it) => it.titleColorHex)?.titleColorHex || null;
              const colorDiffers = Boolean(first.titleColorHex && restColor && first.titleColorHex.toLowerCase() !== restColor.toLowerCase());
              const weightDiffers = Boolean(first.titleFontWeight && rest[0] && first.titleFontWeight !== rest[0].titleFontWeight);
              if (!first.description && !first.hasLeadingSvg && (restHasDesc || colorDiffers || weightDiffers)) {
                heading = first.label;
                headingHref = first.href && first.href !== '#' ? first.href : null;
                headingColorHex = first.titleColorHex || null;
                headingFontSize = first.titleFontSize || null;
                headingFontWeight = first.titleFontWeight || null;
                colItems = rest;
              }
            }

            if (!heading) {
              const groupItem = colItems.find((it) => it.group);
              if (groupItem) {
                heading = groupItem.group;
                if (groupItem.groupStyle) {
                  headingColorHex = groupItem.groupStyle.colorHex || null;
                  headingFontSize = groupItem.groupStyle.fontSize || null;
                  headingFontWeight = groupItem.groupStyle.fontWeight || null;
                }
              }
            }

            if (heading) {
              headingSamples.push({
                colorHex: headingColorHex,
                fontSize: headingFontSize,
                fontWeight: headingFontWeight,
              });
            }

            // 清理临时 DOM 引用
            const cleanColItems = colItems.map((it) => {
              const c = { ...it };
              delete c._el;
              delete c.groupStyle;
              return c;
            });

            return {
              ...(heading ? { heading } : {}),
              ...(headingHref ? { headingHref } : {}),
              ...(headingColorHex ? { headingColorHex } : {}),
              hasDividerRight,
              items: cleanColItems,
            };
          });

          // 汇总该面板高质量菜单项的实测排版字号、色彩与图标尺寸（按众数聚合，排除个别异类项干扰）
          const pickMode = (arr) => {
            const counts = new Map();
            let best = null;
            let bestCnt = 0;
            for (const v of arr) {
              if (v === null || v === undefined || v === '') continue;
              const key = String(v);
              const next = (counts.get(key) || 0) + 1;
              counts.set(key, next);
              if (next > bestCnt) {
                bestCnt = next;
                best = v;
              }
            }
            return best;
          };
          const richTypoSamples = typographySamples.filter((s) => s.descFontSize && s.iconSize);
          const descTypoSamples = typographySamples.filter((s) => s.descFontSize);
          const typoPool =
            richTypoSamples.length > 0
              ? richTypoSamples
              : descTypoSamples.length > 0
                ? descTypoSamples
                : typographySamples;
          let itemTypography = null;
          if (typoPool.length > 0) {
            const titleFontSize = pickMode(typoPool.map((s) => s.titleFontSize));
            const titleLineHeight = pickMode(typoPool.map((s) => s.titleLineHeight));
            const titleFontWeight = pickMode(typoPool.map((s) => s.titleFontWeight));
            const titleColorHex = pickMode(typoPool.map((s) => s.titleColorHex).filter(Boolean));
            const descFontSize = pickMode(typoPool.map((s) => s.descFontSize).filter(Boolean));
            const descLineHeight = pickMode(typoPool.map((s) => s.descLineHeight).filter(Boolean));
            const descColorHex = pickMode(typoPool.map((s) => s.descColorHex).filter(Boolean));
            const headingColorHex = pickMode(headingSamples.map((s) => s.colorHex).filter(Boolean));
            const headingFontSize = pickMode(headingSamples.map((s) => s.fontSize).filter(Boolean));
            const headingFontWeight = pickMode(headingSamples.map((s) => s.fontWeight).filter(Boolean));
            const iconSize = pickMode(typoPool.map((s) => s.iconSize).filter((v) => typeof v === 'number'));
            itemTypography = {
              ...(titleFontSize ? { titleFontSize } : {}),
              ...(titleLineHeight ? { titleLineHeight } : {}),
              ...(titleFontWeight ? { titleFontWeight } : {}),
              ...(titleColorHex ? { titleColorHex } : {}),
              ...(descFontSize ? { descFontSize } : {}),
              ...(descLineHeight ? { descLineHeight } : {}),
              ...(descColorHex ? { descColorHex } : {}),
              ...(headingFontSize ? { headingFontSize } : {}),
              ...(headingFontWeight ? { headingFontWeight } : {}),
              ...(headingColorHex ? { headingColorHex } : {}),
              ...(typeof iconSize === 'number' ? { iconSize } : {}),
            };
          }

          return {
            mode,
            activeTriggerStyles,
            ...(itemTypography ? { itemTypography } : {}),
            ...(panelFooterRaw ? { panelFooterRaw } : {}),
            panelBox: {
              x: Math.max(0, Math.round(oRect.x)),
              y: Math.max(0, Math.round(oRect.y)),
              width: Math.round(oRect.width),
              height: Math.round(oRect.height),
            },
            panelStyles: {
              width: `${Math.round(oRect.width)}px`,
              maxWidth: oCs.maxWidth && oCs.maxWidth !== 'none' ? oCs.maxWidth : `${Math.round(oRect.width)}px`,
              borderRadius: oCs.borderRadius,
              boxShadow: oCs.boxShadow,
              backgroundColor: oCs.backgroundColor,
              borderColor: oCs.borderTopColor,
              borderWidth: oCs.borderTopWidth,
              padding: oCs.padding,
              hasInnerFrame,
              ...(hasInnerFrame && innerLayer
                ? {
                    innerFrameStyles: {
                      borderRadius: innerLayer.borderRadius,
                      border: innerLayer.border,
                      backgroundColor: innerLayer.backgroundColor,
                      padding: innerLayer.padding,
                      boxShadow: innerLayer.boxShadow,
                      source: innerLayer.source,
                    },
                  }
                : {}),
            },
            surfaceLayers,
            columns,
          };
        }, { prevList: beforeKeys, hBottom: trigPos.headerBottom, vpWidth: viewport.width, extractSurfaceFnSrc: extractSurfaceLayerStack.toString() })
        .catch(() => null);

      if (panelData && panelData.columns && panelData.columns.length > 0) {
        if (navTriggerSlot && !navTriggerSlot.activeStyles && panelData.activeTriggerStyles) {
          navTriggerSlot.activeStyles = panelData.activeTriggerStyles;
        }

        // 先截取包含顶栏 + 下拉面板的联合区域截图（在鼠标移入菜单项之前，保持 open 态纯净）
        const unionTop = Math.min(restExtract.headerBox.y, panelData.panelBox.y);
        const unionBottom = Math.max(
          restExtract.headerBox.y + restExtract.headerBox.height,
          panelData.panelBox.y + panelData.panelBox.height
        );
        const unionBox = {
          x: 0,
          y: Math.max(0, unionTop),
          width: viewport.width,
          height: Math.min(viewport.height - Math.max(0, unionTop), unionBottom - unionTop + 16),
        };
        const stateSlug = `open-${slugifyId(triggerLabel, 'menu')}`;
        let openShotRel = null;
        if (snapshotsDir) {
          const shotPath = path.join(snapshotsDir, 'app-shell', `${stateSlug}.png`);
          const saved = await takeClippedScreenshot(page, unionBox, shotPath, 0);
          if (saved) openShotRel = `source/snapshots/app-shell/${stateSlug}.png`;
        }
        const panelDom = await captureElementDomTree(page, '[data-mdss-open-panel="1"]', { maxDepth: 5, maxNodes: 110 });
        const panelFullAudit = await captureFullAuditNodes(page, '[data-mdss-open-panel="1"]', { maxNodes: 260 });

        // 通过真实指针 page.mouse.move 依次探测候选代表性菜单项（最多 4 个），遇到首个可见 Hover 变化 (ΔE >= 1.0) 即采纳；
        // 且仅在尚未有面板产出「真实可见 Hover (ΔE >= 1.0)」局部截图时写入/覆盖 source/snapshots/app-shell/item-{rest,hover}.png。
        const hasVisibleHoverShotAlready = Object.values(submenuPanels).some(
          (p) =>
            p &&
            p.interactionDiffs &&
            p.interactionDiffs.menuItemHover &&
            p.interactionDiffs.menuItemHover.screenshotHover &&
            typeof p.interactionDiffs.menuItemHover.deltaE === 'number' &&
            p.interactionDiffs.menuItemHover.deltaE >= 1.0
        );
        const itemRestPath =
          snapshotsDir && !hasVisibleHoverShotAlready ? path.join(snapshotsDir, 'app-shell', 'item-rest.png') : null;
        const itemHoverPath =
          snapshotsDir && !hasVisibleHoverShotAlready ? path.join(snapshotsDir, 'app-shell', 'item-hover.png') : null;
        let realItemHover = null;
        for (let sampleIdx = 0; sampleIdx < 4; sampleIdx++) {
          const sampleSel = `[data-mdss-panel-item-sample="${sampleIdx}"]`;
          const res = await measureRealHoverDiff(page, sampleSel, {
            waitMs: 260,
            screenshotRestPath: itemRestPath,
            screenshotHoverPath: itemHoverPath,
            screenshotRestRel: itemRestPath ? 'source/snapshots/app-shell/item-rest.png' : null,
            screenshotHoverRel: itemHoverPath ? 'source/snapshots/app-shell/item-hover.png' : null,
          });
          if (!res) break;
          if (!realItemHover || (typeof res.deltaE === 'number' && res.deltaE > (realItemHover.deltaE || 0))) {
            realItemHover = res;
          }
          if (typeof res.deltaE === 'number' && res.deltaE >= 1.0) break;
        }

        // 注册每项 SVG 图标
        const normalizedColumns = panelData.columns.map((col) => ({
          ...(col.heading ? { heading: col.heading } : {}),
          ...(col.headingHref ? { headingHref: col.headingHref } : {}),
          ...(col.headingColorHex ? { headingColorHex: col.headingColorHex } : {}),
          hasDividerRight: Boolean(col.hasDividerRight),
          items: col.items.map((it) => {
            let iconRef = null;
            if (it.svg) {
              iconRef = registerSvgAsset(svgRegistry, it.svg.html, {
                nameHint: it.label,
                width: it.svg.width,
                height: it.svg.height,
              });
              if (iconRef) snapshotSvgRefs.add(iconRef);
            }
            return {
              label: it.label,
              ...(it.description ? { description: it.description } : {}),
              href: it.href,
              ...(iconRef ? { iconRef } : {}),
            };
          }),
        }));

        // 归一化面板底部独立横向栏 panelFooter（注册图标并计算 colorRole）
        let normalizedPanelFooter = null;
        if (panelData.panelFooterRaw) {
          const normalizeFooterItem = (fi) => {
            let iconRef = null;
            if (fi.svg) {
              iconRef = registerSvgAsset(svgRegistry, fi.svg.html, {
                nameHint: fi.label,
                width: fi.svg.width,
                height: fi.svg.height,
              });
              if (iconRef) snapshotSvgRefs.add(iconRef);
            }
            const colorRole = classifyColorRole(fi.colorHex, {
              ...palette,
              foregroundHex: (panelData.itemTypography && panelData.itemTypography.titleColorHex) || palette.foregroundHex,
            });
            return {
              label: fi.label,
              href: fi.href || '#',
              ...(iconRef ? { iconRef } : {}),
              colorRole,
              ...(fi.colorHex ? { colorHex: fi.colorHex } : {}),
            };
          };
          normalizedPanelFooter = {
            hasTopDivider: Boolean(panelData.panelFooterRaw.hasTopDivider),
            leftItems: (panelData.panelFooterRaw.leftItems || []).map(normalizeFooterItem),
            rightItems: (panelData.panelFooterRaw.rightItems || []).map(normalizeFooterItem),
          };
        }

        // 根据识别出的列头/菜单项/底栏语义，细化 auditNodes 中各文本节点的 role
        const headingSet = new Set(normalizedColumns.map((c) => c.heading).filter(Boolean));
        const titleSet = new Set(normalizedColumns.flatMap((c) => c.items.map((i) => i.label)).filter(Boolean));
        const descSet = new Set(normalizedColumns.flatMap((c) => c.items.map((i) => i.description)).filter(Boolean));
        const footerLeftSet = new Set(
          ((normalizedPanelFooter && normalizedPanelFooter.leftItems) || []).map((i) => i.label).filter(Boolean)
        );
        const footerRightSet = new Set(
          ((normalizedPanelFooter && normalizedPanelFooter.rightItems) || []).map((i) => i.label).filter(Boolean)
        );
        const refinedAuditNodes = ((panelFullAudit && panelFullAudit.auditNodes) || []).map((n) => {
          if (n.kind !== 'text') return n;
          let role = n.role;
          if (footerLeftSet.has(n.text)) role = 'footer-cta';
          else if (footerRightSet.has(n.text)) role = 'footer-link';
          else if (headingSet.has(n.text)) role = 'group-heading';
          else if (titleSet.has(n.text)) role = 'item-title';
          else if (descSet.has(n.text)) role = 'item-desc';
          return { ...n, role };
        });

        submenuPanels[triggerLabel] = {
          mode: panelData.mode,
          triggerMode,
          panelStyles: panelData.panelStyles,
          surfaceLayers: panelData.surfaceLayers || [],
          ...(panelData.itemTypography ? { itemTypography: panelData.itemTypography } : {}),
          ...(normalizedPanelFooter ? { panelFooter: normalizedPanelFooter } : {}),
          ...(realItemHover
            ? {
                itemHoverStyles: {
                  backgroundColor: realItemHover.backgroundColor,
                  backgroundColorHex: realItemHover.backgroundColorHex,
                  restBackgroundColor: realItemHover.restBackgroundColor,
                  color: realItemHover.color,
                  titleColor: realItemHover.titleColor,
                  borderColor: realItemHover.borderColor,
                  borderRadius: realItemHover.borderRadius,
                  titleColorChanged: realItemHover.titleColorChanged,
                  changedNodeRole: realItemHover.changedNodeRole,
                  deltaE: realItemHover.deltaE,
                },
                interactionDiffs: {
                  menuItemHover: {
                    method: realItemHover.method,
                    ...(realItemHover.screenshotRest ? { screenshotRest: realItemHover.screenshotRest } : {}),
                    ...(realItemHover.screenshotHover ? { screenshotHover: realItemHover.screenshotHover } : {}),
                    changedNodeRole: realItemHover.changedNodeRole,
                    restBackgroundColor: realItemHover.restBackgroundColor,
                    backgroundColor: realItemHover.backgroundColor,
                    backgroundColorHex: realItemHover.backgroundColorHex,
                    borderRadius: realItemHover.borderRadius,
                    borderColor: realItemHover.borderColor,
                    boxShadow: realItemHover.boxShadow,
                    titleColorChanged: realItemHover.titleColorChanged,
                    deltaE: realItemHover.deltaE,
                  },
                },
              }
            : {}),
          columns: normalizedColumns,
        };

        states[`open:${triggerLabel}`] = {
          ...(openShotRel ? { screenshot: openShotRel } : {}),
          trigger: { action: triggerMode, selectorHint: 'header nav button, header nav a', text: triggerLabel },
          boundingBox: unionBox,
          ...(panelData.surfaceLayers && panelData.surfaceLayers.length > 0 ? { surfaceLayers: panelData.surfaceLayers } : {}),
          ...(panelData.itemTypography ? { typography: panelData.itemTypography } : {}),
          ...(submenuPanels[triggerLabel].interactionDiffs ? { interactionDiffs: submenuPanels[triggerLabel].interactionDiffs } : {}),
          ...(panelDom ? { dom: panelDom } : {}),
          ...(refinedAuditNodes.length > 0 ? { auditNodes: refinedAuditNodes } : {}),
          ...(panelFullAudit && panelFullAudit.siblingGroups && panelFullAudit.siblingGroups.length > 0
            ? { siblingGroups: panelFullAudit.siblingGroups }
            : {}),
        };
      }

      // 清理临时属性并收起菜单
      await page
        .evaluate(() => {
          document.querySelectorAll('[data-mdss-active-trigger],[data-mdss-open-panel],[data-mdss-panel-item-sample]').forEach((n) => {
            n.removeAttribute('data-mdss-active-trigger');
            n.removeAttribute('data-mdss-open-panel');
            n.removeAttribute('data-mdss-panel-item-sample');
          });
        })
        .catch(() => {});
      await page.mouse.move(4, 4);
      await page.keyboard.press('Escape').catch(() => {});
      await page.waitForTimeout(160);
    } catch {
      // 单个菜单失败跳过，不影响其余菜单
    }
  }

  // 3. 探测状态迁移动效（enter / exit / switch）
  let transitions = null;
  const capturedTriggers = Object.keys(submenuPanels).map((label) => ({
    label,
    triggerMode: submenuPanels[label].triggerMode || 'hover',
  }));
  if (capturedTriggers.length > 0) {
    transitions = await probeStateTransitions(page, capturedTriggers).catch(() => null);
  }

  return {
    schemaVersion: '1.0.0',
    id: 'app-shell',
    kind: 'block',
    sourceUrl,
    capturedAt: new Date().toISOString(),
    viewport,
    svgRefs: Array.from(snapshotSvgRefs),
    ...(fontAudit ? { fontAudit } : {}),
    ...(transitions ? { transitions } : {}),
    states,
    slots: {
      container: restExtract.container,
      ...(navTriggerSlot ? { navTrigger: navTriggerSlot } : {}),
      ...(restExtract.headerSearch ? { headerSearch: restExtract.headerSearch } : {}),
      headerActions: headerActionsSlot,
      submenuPanels,
    },
  };
}

/**
 * 静态区块快照采集（hero / comparison-table / footer 等）：
 * 必须在会改变页面状态的交互探针之前执行，避免脏状态污染默认基准图；
 * 并对 footer、hero、comparison-table 做精准容器收敛。
 */
async function captureStaticSectionSnapshots(page, context, options = {}) {
  const {
    sourceUrl = '',
    viewport = { width: 1440, height: 900, deviceScaleFactor: 1 },
    snapshotsDir = null,
    lightMeasurement = {},
    fontAudit = null,
    svgRegistry = new Map(),
  } = options;

  const snapshots = [];

  // 1. 入口页代表性 section / 业务 Block（最多前 2 个高优先级区块：page-header-tabs / toolbar-bar / hero / comparison-table / pricing-grid / feature-grid）
  const repSections = (lightMeasurement.pageSections || []).slice(0, 2);
  for (let i = 0; i < repSections.length; i++) {
    const sec = repSections[i];
    const secId = slugifyId(sec.kind || `section-${i + 1}`, `section-${i + 1}`);
    const marked = await page
      .evaluate(
        ({ idx, secIdx, secKind, headingHint }) => {
          const isVis = (el) => {
            if (!el || el.nodeType !== 1) return false;
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05) return false;
            const r = el.getBoundingClientRect();
            return r.width >= 200 && r.height >= 40;
          };

          // 优先使用静态测量阶段已打标的精确区块节点
          let target = secIdx ? document.querySelector(`[data-mdss-section-idx="${secIdx}"]`) : null;
          if (!target) {
            const mainRoot = document.querySelector('main') || document.body;
            const candidates = Array.from(mainRoot.querySelectorAll('section, article, :scope > div')).filter((el) => {
              const r = el.getBoundingClientRect();
              return r.width >= 320 && r.height >= 80;
            });
            if (headingHint) {
              // 优先选包含标题且面积最紧致的候选，避免框进整页外框
              const matched = candidates.filter((el) => (el.textContent || '').includes(headingHint.slice(0, 24)));
              if (matched.length > 0) {
                matched.sort((a, b) => {
                  const ar = a.getBoundingClientRect();
                  const br = b.getBoundingClientRect();
                  return ar.width * ar.height - br.width * br.height;
                });
                target = matched[0];
              }
            }
            if (!target) target = candidates[idx] || null;
          }
          if (!target) return false;

          // 语义内层容器收敛：避免 page-header-tabs / hero / comparison-table 把整页外框或兄弟公告条一并框入
          if (secKind === 'page-header-tabs') {
            const isTransientNoticeBanner = (node, containerRect) => {
              if (!node || !node.matches) return false;
              const cs = getComputedStyle(node);
              if (cs.display === 'none' || cs.visibility === 'hidden') return false;
              const r = node.getBoundingClientRect();
              if (r.width < 120 || r.height < 20 || r.height > 88) return false;
              if (node.matches('[role="alert"], .ant-alert, [class*="announcement" i], [class*="notice-bar" i], [class*="banner-notice" i]')) {
                return true;
              }
              // 通用识别无 role="alert" 的顶部可关闭临时提示/警告横条（不含导航/标题，带关闭按钮 × 且宽占容器 >= 65%）
              if (
                containerRect &&
                r.width >= containerRect.width * 0.65 &&
                !node.querySelector('h1, h2, [role="tablist"], .ant-tabs, nav') &&
                Boolean(
                  node.querySelector('button[aria-label*="close" i], button[aria-label*="关闭"], [class*="close" i], svg[class*="close" i]') ||
                  /未声明|许可证|LICENSE|公告|提醒|维护通知|已过期|Deprecated|Warning/i.test((node.textContent || '').trim())
                )
              ) {
                return true;
              }
              return false;
            };
            const hasAlertInside = (el) => {
              if (!el) return false;
              const er = el.getBoundingClientRect();
              const explicitAlerts = Array.from(
                el.querySelectorAll('[role="alert"], .ant-alert, [class*="announcement" i], [class*="notice-bar" i], [class*="banner-notice" i]')
              );
              if (explicitAlerts.some((al) => isTransientNoticeBanner(al, er))) return true;
              // 检查直接子元素或浅层子元素中的无 ARIA 可关闭提示横条
              return Array.from(el.children).some((ch) => isTransientNoticeBanner(ch, er));
            };

            // 若当前容器混入了公告/提示横条或高度偏大，寻找不含公告条的最小公共祖先（LCA）
            if (hasAlertInside(target) || target.getBoundingClientRect().height > 340) {
              const titleAnchor = target.querySelector('h1, h2, [class*="breadcrumb" i], [class*="repo-title" i]');
              const navAnchor = target.querySelector('[role="tablist"], .ant-tabs, [data-slot="tabs"], ul[role="menu"], nav');
              const ctrlAnchor = target.querySelector('button, [role="button"]');
              const anchors = [titleAnchor, navAnchor, ctrlAnchor].filter(Boolean);

              if (anchors.length > 0) {
                const primary = anchors[0];
                // 向上找同时包含核心锚点但不包含临时公告条的最紧致容器
                // 当标题与二级导航同时存在时，严禁只命中标题+按钮行而切丢二级导航
                let cur = primary.parentElement;
                let bestLca = null;
                while (cur && cur !== document.body) {
                  const cr = cur.getBoundingClientRect();
                  const hasBothTitleAndNav =
                    titleAnchor && navAnchor
                      ? cur.contains(titleAnchor) && cur.contains(navAnchor)
                      : anchors.filter((a) => cur.contains(a)).length >= Math.min(2, anchors.length);
                  if (hasBothTitleAndNav && !hasAlertInside(cur) && cr.width >= 320 && cr.height >= 56 && cr.height <= 360) {
                    bestLca = cur;
                    break;
                  }
                  if (cur === target) break;
                  cur = cur.parentElement;
                }
                if (bestLca) {
                  target = bestLca;
                } else {
                  // 若兄弟公告条与页头直接共享父元素，优先挑选不含 alert 且同时保留标题与导航的直接子容器
                  const tr = target.getBoundingClientRect();
                  const cleanChildren = Array.from(target.children).filter((ch) => {
                    if (!isVis(ch) || hasAlertInside(ch)) return false;
                    if (isTransientNoticeBanner(ch, tr)) return false;
                    const cr = ch.getBoundingClientRect();
                    return cr.height >= 56 && cr.height <= 340;
                  });
                  const fullCleanChild = cleanChildren.find(
                    (ch) =>
                      (!titleAnchor || ch.contains(titleAnchor)) &&
                      (!navAnchor || ch.contains(navAnchor))
                  );
                  if (fullCleanChild) {
                    target = fullCleanChild;
                  } else if (!navAnchor) {
                    const fallbackChild = cleanChildren.find((ch) =>
                      Boolean(ch.querySelector('h1, h2, [role="tablist"], ul[role="menu"], nav, button'))
                    );
                    if (fallbackChild) target = fallbackChild;
                  }
                }
              }
            }
          } else if (secKind === 'comparison-table') {
            const tableEl = target.querySelector('table, [role="table"]');
            if (tableEl && isVis(tableEl)) {
              let best = tableEl;
              let cur = tableEl.parentElement;
              const tRect = tableEl.getBoundingClientRect();
              while (cur && cur !== target && cur !== document.body) {
                const cr = cur.getBoundingClientRect();
                // 若紧邻外层容器包含表格标题但没有扩张到整页其它区块，则收敛至该语义内层容器
                const hasHeading = Boolean(cur.querySelector('h2, h3, [role="tablist"]'));
                const reasonableHeight = cr.height <= Math.max(tRect.height + 360, tRect.height * 1.45);
                if (hasHeading && reasonableHeight && cr.width >= 320) {
                  best = cur;
                  break;
                }
                cur = cur.parentElement;
              }
              target = best;
            }
          } else if (secKind === 'hero') {
            const tr = target.getBoundingClientRect();
            const nestedSections = target.querySelectorAll('section').length;
            if (tr.height > 1100 || nestedSections >= 2) {
              const h1 = target.querySelector('h1');
              if (h1 && isVis(h1)) {
                let best = null;
                let cur = h1.parentElement;
                while (cur && cur !== target && cur !== document.body) {
                  const cr = cur.getBoundingClientRect();
                  if (cr.width >= 320 && cr.height >= 120 && cr.height <= 980 && cur.querySelectorAll('section').length <= 1) {
                    best = cur;
                  }
                  if (cur.tagName === 'SECTION' && best) break;
                  cur = cur.parentElement;
                }
                if (best) target = best;
              }
            }
          }

          target.setAttribute('data-mdss-sec-snap', String(idx));
          return true;
        },
        { idx: i, secIdx: sec.index || null, secKind: sec.kind || '', headingHint: sec.heading || '' }
      )
      .catch(() => false);
    if (marked) {
      const snapId = snapshots.some((s) => s.id === secId) ? `${secId}-${i + 1}` : secId;
      const isBusinessBlock = sec.kind === 'page-header-tabs' || sec.kind === 'toolbar-bar';
      const snap = isBusinessBlock
        ? await captureBusinessBlockSnapshot(page, context, {
            id: snapId,
            selector: `[data-mdss-sec-snap="${i}"]`,
            sourceUrl,
            viewport,
            snapshotsDir,
            fontAudit,
            svgRegistry,
            gatePolicy: 'when-block-present',
            scrollIntoView: i > 0,
          })
        : await captureComponentSnapshot(page, context, {
            id: snapId,
            kind: 'section',
            selector: `[data-mdss-sec-snap="${i}"]`,
            sourceUrl,
            viewport,
            snapshotsDir,
            fontAudit,
            scrollIntoView: i > 0,
          });
      if (snap) snapshots.push(snap);
    }
  }

  // 2. 全局 footer 快照（优先页面最底部、不在 <article>/<section> 内部的全局 <footer> / [role="contentinfo"]）
  if (lightMeasurement.layout && lightMeasurement.layout.hasFooter) {
    const footerMarked = await page
      .evaluate(() => {
        document.querySelectorAll('[data-mdss-footer-snap]').forEach((el) => el.removeAttribute('data-mdss-footer-snap'));
        let target = document.querySelector('[data-mdss-global-footer="1"]');
        if (!target) {
          const vw = window.innerWidth || 1440;
          const all = Array.from(document.querySelectorAll('footer, [role="contentinfo"]')).filter((el) => {
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') < 0.05) return false;
            const r = el.getBoundingClientRect();
            return r.height >= 48 && r.width >= vw * 0.45;
          });
          const topLevel = all.filter((el) => !el.closest('article, section'));
          const pool = topLevel.length > 0 ? topLevel : all;
          pool.sort((a, b) => {
            const aBottom = a.getBoundingClientRect().bottom + window.scrollY;
            const bBottom = b.getBoundingClientRect().bottom + window.scrollY;
            if (Math.abs(bBottom - aBottom) > 80) return bBottom - aBottom;
            return b.querySelectorAll('a').length - a.querySelectorAll('a').length;
          });
          target = pool[0] || null;
        }
        if (!target) return false;
        target.setAttribute('data-mdss-footer-snap', '1');
        return true;
      })
      .catch(() => false);

    const footerSnap = await captureComponentSnapshot(page, context, {
      id: 'footer',
      kind: 'block',
      selector: footerMarked ? '[data-mdss-footer-snap="1"]' : 'footer, [role="contentinfo"]',
      sourceUrl,
      viewport,
      snapshotsDir,
      fontAudit,
      scrollIntoView: true,
    });
    if (footerSnap) snapshots.push(footerSnap);
  }

  await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
  return snapshots;
}

/**
 * 默认通用快照采集入口：采集 app-shell、footer 及代表性 section，并返回去重 SVG 资产列表。
 */
async function captureDefaultSnapshots(page, context, options = {}) {
  const {
    sourceUrl = '',
    viewport = { width: 1440, height: 900, deviceScaleFactor: 1 },
    snapshotsDir = null,
    lightMeasurement = {},
    interactions = {},
    fontFaces = null,
    skipStaticSections = false,
    svgRegistry = new Map(),
    preCapturedSnapshots = [],
  } = options;

  const snapshots = [];
  const fontAudit = fontFaces
    ? {
        usedFamilies: (fontFaces.families || []).map((f) => f.family),
        hasCommercialFallback: Boolean(fontFaces.hasCommercialFallback),
      }
    : null;

  let cdp = null;
  try {
    cdp = await context.newCDPSession(page);
    await cdp.send('DOM.enable').catch(() => {});
    await cdp.send('CSS.enable').catch(() => {});
  } catch {
    cdp = null;
  }

  try {
    // 1. app-shell 快照
    if (lightMeasurement.layout && lightMeasurement.layout.hasGlobalHeader) {
      const appShellSnap = await captureAppShellSnapshot(page, context, cdp, {
        sourceUrl,
        viewport,
        snapshotsDir,
        svgRegistry,
        fontAudit,
        navSubmenus: (interactions && interactions.navSubmenus) || [],
        headerNavItems: (lightMeasurement.layout && lightMeasurement.layout.headerNavItems) || [],
        palette: {
          primaryHex: lightMeasurement.primaryHex || null,
          foregroundHex: lightMeasurement.foregroundHex || null,
          mutedFgHex: lightMeasurement.mutedFgHex || null,
        },
      });
      if (appShellSnap) snapshots.push(appShellSnap);
    }

    // 2. 静态区块快照（若未在交互探针前提前采集，则在此补采）
    const businessBlocksToProbe = [];
    if (!skipStaticSections) {
      const staticSnaps = await captureStaticSectionSnapshots(page, context, {
        sourceUrl,
        viewport,
        snapshotsDir,
        lightMeasurement,
        fontAudit,
        svgRegistry,
      });
      for (const s of staticSnaps) {
        if (!snapshots.some((x) => x.id === s.id)) {
          snapshots.push(s);
          if (s.kind === 'block' && s.id !== 'app-shell' && s.id !== 'footer') {
            businessBlocksToProbe.push(s);
          }
        }
      }
    } else if (Array.isArray(preCapturedSnapshots)) {
      for (const s of preCapturedSnapshots) {
        if (s && s.kind === 'block' && s.id !== 'app-shell' && s.id !== 'footer') {
          businessBlocksToProbe.push(s);
        }
      }
    }

    // 3. 阶段 1.6 业务 Block 交互态与二级 Tab Hover 探活
    for (const bizSnap of businessBlocksToProbe) {
      await probeBusinessBlockInteractions(page, context, bizSnap, {
        snapshotsDir,
        svgRegistry,
      }).catch(() => {});
    }

    // 4. 补扫 main 主内容区高频小图标入共享 svgRegistry（排除 >40px 插画与 BrandLogo，上限 48）
    const mainSelector = await page
      .evaluate(() => (document.querySelector('main') ? 'main' : 'body'))
      .catch(() => 'body');
    await collectIconsInContainer(page, mainSelector, svgRegistry, {
      maxIcons: 48,
      excludeBrandLogo: true,
      scopeLabel: 'main',
    }).catch(() => []);

    // 恢复滚动到顶部
    await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
  } finally {
    if (cdp) await cdp.detach().catch(() => {});
  }

  return {
    snapshots,
    svgAssets: Array.from(svgRegistry.values()),
  };
}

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
 * 解析并规范化浏览器采集 Locale（显式指定 > 宿主机系统环境 > Intl 默认值）
 */
function resolveBrowserLocale(explicitLocale = null) {
  const normalize = (raw) => {
    if (!raw || typeof raw !== 'string') return null;
    const cleaned = raw.trim().split('.')[0].split('@')[0].replace(/_/g, '-');
    if (!cleaned || /^(c|posix)$/i.test(cleaned)) return null;
    const m = cleaned.match(/^([a-zA-Z]{2,3})(?:-([a-zA-Z]{4}))?(?:-([a-zA-Z]{2}|\d{3}))?$/);
    if (!m) return null;
    const lang = m[1].toLowerCase();
    const script = m[2] ? `${m[2][0].toUpperCase()}${m[2].slice(1).toLowerCase()}` : null;
    const region = m[3] ? m[3].toUpperCase() : null;
    return [lang, script, region].filter(Boolean).join('-');
  };

  const fromExplicit = normalize(explicitLocale);
  if (fromExplicit) return fromExplicit;

  const fromEnv = normalize(process.env.LC_ALL || process.env.LC_MESSAGES || process.env.LANG || '');
  if (fromEnv) return fromEnv;

  try {
    const intlLocale = Intl.DateTimeFormat().resolvedOptions().locale;
    const fromIntl = normalize(intlLocale);
    if (fromIntl) return fromIntl;
  } catch {
    // ignore
  }
  return 'en-US';
}

function buildAcceptLanguageHeader(locale) {
  const norm = resolveBrowserLocale(locale);
  const baseLang = norm.split('-')[0];
  if (baseLang === 'en') return `${norm},en;q=0.9`;
  return `${norm},${baseLang};q=0.9,en-US;q=0.7,en;q=0.6`;
}

function buildDefaultTempAuthPath(targetUrl = '') {
  const hash = crypto.createHash('sha1').update(String(targetUrl || 'mdss')).digest('hex').slice(0, 10);
  return path.join(os.tmpdir(), `mdss-auth-state-${hash}.json`);
}

/**
 * 校验并规范化鉴权采集参数（通用，不耦合具体站点）
 */
function parseAuthOptions(options = {}) {
  const cdpUrl = typeof options.cdpUrl === 'string' && options.cdpUrl.trim() ? options.cdpUrl.trim() : null;
  const storageState = options.storageState || null;
  const interactiveLogin = Boolean(options.interactiveLogin);
  const loginTimeoutMs = Math.max(10000, Number(options.loginTimeoutMs) || 120000);
  const saveStorageState =
    typeof options.saveStorageState === 'string' && options.saveStorageState.trim()
      ? options.saveStorageState.trim()
      : null;
  const locale = resolveBrowserLocale(options.locale || null);
  const sanitize = options.sanitize !== false;

  if (cdpUrl && !/^(?:https?|wss?):\/\//i.test(cdpUrl)) {
    throw new Error(`--cdp-url 必须为合法的 http(s):// 或 ws(s):// 地址，收到: ${cdpUrl}`);
  }
  if (typeof storageState === 'string') {
    const resolvedStatePath = path.resolve(storageState);
    if (!fs.existsSync(resolvedStatePath)) {
      throw new Error(`--storage-state 指定的文件不存在: ${resolvedStatePath}`);
    }
  }
  const activeModes = [cdpUrl ? 'cdp-reuse' : null, storageState ? 'storage-state' : null, interactiveLogin ? 'interactive-login' : null].filter(Boolean);
  if (activeModes.length > 1) {
    throw new Error(`鉴权采集模式互斥，请仅选择其一（当前同时传入了: ${activeModes.join(', ')}）`);
  }

  return {
    cdpUrl,
    storageState: typeof storageState === 'string' ? path.resolve(storageState) : storageState,
    interactiveLogin,
    loginTimeoutMs,
    saveStorageState: saveStorageState ? path.resolve(saveStorageState) : null,
    locale,
    sanitize,
    authMode: activeModes[0] || 'anonymous',
  };
}

/**
 * 通用检测当前页面是否停留在登录墙 / SSO 认证页
 */
function looksLikeLoginWall(currentUrl = '', pageTitle = '', signals = {}) {
  const urlStr = String(currentUrl || '').toLowerCase();
  const titleStr = String(pageTitle || '').toLowerCase();
  const urlLooksAuth = /(?:\/|^)(?:login|signin|sign-in|log-in|sso|oauth|auth\/login|account\/login|passport|cas\/login)(?:[/?#]|$)/i.test(urlStr);
  const titleLooksAuth = /\b(?:sign in|log in|login|sso|authenticate|single sign-on)\b|登录|统一认证|身份验证/i.test(titleStr);
  const hasPasswordInput = Boolean(signals.hasPasswordInput);
  const visibleTextLength = Number(signals.visibleTextLength || 0);
  if (urlLooksAuth && (hasPasswordInput || titleLooksAuth || visibleTextLength < 1200)) return true;
  if (hasPasswordInput && titleLooksAuth && visibleTextLength < 1600) return true;
  return false;
}

/**
 * 交互式登录等待器：等待用户完成登录后自动接管，支持 URL 离开登录页自动检测或终端回车确认。
 */
async function waitForInteractiveLogin(page, targetUrl, loginTimeoutMs = 120000) {
  let targetOrigin = '';
  try {
    targetOrigin = new URL(targetUrl).origin;
  } catch {
    targetOrigin = '';
  }

  console.error(
    `\n🔐 [MDSS Interactive Login] 已打开浏览器，请在 ${Math.round(loginTimeoutMs / 1000)} 秒内完成登录。登录完成后程序将自动接管采集（也可在此终端直接按 Enter 立即开始）...`
  );

  let settled = false;
  let rl = null;
  let enterPromise = new Promise(() => {});
  if (process.stdin && process.stdin.isTTY) {
    rl = readline.createInterface({ input: process.stdin, output: process.stderr });
    enterPromise = new Promise((resolve) => {
      rl.once('line', () => resolve('manual-enter'));
    });
  }

  const deadline = Date.now() + loginTimeoutMs;
  const pollPromise = (async () => {
    // 初始等待 2 秒，让页面完成可能的 SSO 重定向
    await page.waitForTimeout(2000).catch(() => {});
    while (!settled && Date.now() < deadline) {
      try {
        const curUrl = page.url();
        const sig = await page
          .evaluate(() => ({
            title: document.title || '',
            hasPasswordInput: Boolean(document.querySelector('input[type="password"]')),
            visibleTextLength: (document.body && document.body.innerText ? document.body.innerText.trim().length : 0),
          }))
          .catch(() => ({ title: '', hasPasswordInput: true, visibleTextLength: 0 }));

        const onLoginWall = looksLikeLoginWall(curUrl, sig.title, sig);
        const sameOrigin = !targetOrigin || curUrl.startsWith(targetOrigin);
        if (!onLoginWall && sameOrigin && sig.visibleTextLength > 80) {
          return 'auto-detected';
        }
      } catch {
        // 页面导航跳转中，继续轮询
      }
      await page.waitForTimeout(1000).catch(() => {});
    }
    return 'timeout';
  })();

  const result = await Promise.race([pollPromise, enterPromise]);
  settled = true;
  if (rl) rl.close();
  if (result === 'timeout') {
    throw new Error(`等待交互式登录超时（${Math.round(loginTimeoutMs / 1000)}s），请重试或改用 --cdp-url / --storage-state`);
  }
}

/**
 * 统一获取浏览器会话（支持 anonymous / cdp-reuse / storage-state / interactive-login）
 * 注意：cdp-reuse 模式仅关闭自己新建的探测 tab，绝不关闭用户已登录的浏览器！
 */
async function acquireBrowserSession(pw, executablePath, options = {}) {
  const {
    viewport = { width: 1440, height: 900 },
    auth = parseAuthOptions(options),
  } = options;

  const defaultUserAgent =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

  if (auth.authMode === 'cdp-reuse') {
    const browser = await pw.chromium.connectOverCDP(auth.cdpUrl);
    try {
      const existingContexts = browser.contexts();
      const reusedExistingContext = existingContexts.length > 0;
      const context = reusedExistingContext
        ? existingContexts[0]
        : await browser.newContext({ viewport, deviceScaleFactor: 1, userAgent: defaultUserAgent, colorScheme: 'light' });
      const page = await context.newPage();
      await page.setViewportSize(viewport).catch(() => {});
      return {
        browser,
        context,
        page,
        authMode: 'cdp-reuse',
        ownsBrowser: false,
        ownsContext: !reusedExistingContext,
        cleanup: async () => {
          await page.close().catch(() => {});
          if (!reusedExistingContext) {
            await context.close().catch(() => {});
          }
          // Playwright 对 connectOverCDP 的 browser.close() 仅断开 CDP 连接，不会关闭用户的 Chrome 进程，且可避免 Node 进程挂起
          await browser.close().catch(() => {});
        },
      };
    } catch (err) {
      await browser.close().catch(() => {});
      throw err;
    }
  }

  const headless = auth.authMode !== 'interactive-login';
  const launchArgs = [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-blink-features=AutomationControlled',
  ];
  if (headless) launchArgs.push('--disable-gpu');

  const resolvedProxy = resolveProxyConfig({
    proxy: options.proxy || null,
    targetUrl: options.targetUrl || '',
  });
  const launchOpts = {
    headless,
    executablePath,
    args: launchArgs,
  };
  if (resolvedProxy && resolvedProxy.server) {
    const pwProxy = toPlaywrightProxy(resolvedProxy.server);
    if (pwProxy) launchOpts.proxy = pwProxy;
  }

  const browser = await pw.chromium.launch(launchOpts);

  try {
    const browserLocale = resolveBrowserLocale(auth.locale || options.locale || null);
    const contextOptions = {
      viewport,
      deviceScaleFactor: 1,
      userAgent: defaultUserAgent,
      colorScheme: 'light',
      locale: browserLocale,
      extraHTTPHeaders: {
        'Accept-Language': buildAcceptLanguageHeader(browserLocale),
      },
    };
    if (auth.authMode === 'storage-state' && auth.storageState) {
      contextOptions.storageState = auth.storageState;
    }

    const context = await browser.newContext(contextOptions);
    const page = await context.newPage();
    return {
      browser,
      context,
      page,
      authMode: auth.authMode,
      ownsBrowser: true,
      ownsContext: true,
      cleanup: async () => {
        await context.close().catch(() => {});
        await browser.close().catch(() => {});
      },
    };
  } catch (err) {
    await browser.close().catch(() => {});
    throw err;
  }
}

/**
 * 在 Headless Chrome（或鉴权会话）中对单个 URL 执行完整渲染态实测
 * @param {string} targetUrl
 * @param {object} options
 * @returns {Promise<{available: boolean, ok: boolean, reason?: string, data?: object}>}
 */
/**
 * 常见图表库指纹库（用于 URL 建档时识别源站图表库与远程脚本地址）
 */
const CHART_LIBRARY_FINGERPRINTS = [
  { id: 'echarts', scriptRe: /(?:^|[/@._-])echarts(?:[-._][a-z0-9.]+)*\.(?:m?js|cjs)(?:\?|$|#)|\/echarts@/i, globalNames: ['echarts'], domSelectors: ['[_echarts_instance_]', '[data-echarts-id]'] },
  { id: 'chart.js', scriptRe: /(?:^|[/@._-])chart(?:\.umd|\.esm|\.bundle)?(?:[-._][a-z0-9.]+)*\.(?:m?js)(?:\?|$|#)|\/chart\.js@/i, globalNames: ['Chart'], domSelectors: ['canvas[data-chartjs]'] },
  { id: 'highcharts', scriptRe: /(?:^|[/@._-])highcharts(?:[-._][a-z0-9.]+)*\.m?js(?:\?|$|#)|code\.highcharts\.com/i, globalNames: ['Highcharts'], domSelectors: ['.highcharts-container', '.highcharts-root'] },
  { id: 'apexcharts', scriptRe: /(?:^|[/@._-])apexcharts(?:[-._][a-z0-9.]+)*\.m?js(?:\?|$|#)|\/apexcharts@/i, globalNames: ['ApexCharts'], domSelectors: ['.apexcharts-canvas', '.apexcharts-svg'] },
  { id: 'recharts', scriptRe: /(?:^|[/@._-])recharts(?:[-._][a-z0-9.]+)*\.m?js(?:\?|$|#)|\/recharts@/i, globalNames: ['Recharts'], domSelectors: ['.recharts-wrapper', '.recharts-surface'] },
  { id: '@antv/g2', scriptRe: /(?:^|[/@._-])g2(?:plot)?(?:[-._][a-z0-9.]+)*\.m?js(?:\?|$|#)|\/@antv\/g2/i, globalNames: ['G2', 'G2Plot'], domSelectors: ['.g2-tooltip', '[data-g2-chart]'] },
  { id: 'lightweight-charts', scriptRe: /lightweight-charts(?:[-._][a-z0-9.]+)*\.m?js(?:\?|$|#)/i, globalNames: ['LightweightCharts'], domSelectors: ['.tv-lightweight-charts'] },
  { id: 'plotly.js', scriptRe: /(?:^|[/@._-])plotly(?:[-._][a-z0-9.]+)*\.m?js(?:\?|$|#)|cdn\.plot\.ly/i, globalNames: ['Plotly'], domSelectors: ['.js-plotly-plot', '.plotly'] },
  { id: 'd3', scriptRe: /(?:^|[/@._-])d3(?:[-._]v?\d[a-z0-9.]*|(?:\.min))?\.m?js(?:\?|$|#)|\/d3@/i, globalNames: ['d3'], domSelectors: [] },
];

const NEUTRAL_CHART_HEX_SET = new Set([
  '#000000', '#ffffff', '#f8fafc', '#f1f5f9', '#e2e8f0', '#cbd5e1',
  '#94a3b8', '#64748b', '#475569', '#334155', '#1e293b', '#0f172a',
  '#f9fafb', '#f3f4f6', '#e5e7eb', '#d1d5db', '#9ca3af', '#6b7280',
  '#4b5563', '#374151', '#1f2937', '#111827', '#fafafa', '#f5f5f5',
  '#eeeeee', '#e0e0e0', '#cccccc', '#999999', '#666666', '#333333',
  '#111111', '#222222', '#444444', '#555555', '#777777', '#888888',
]);

function normalizeHex6(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{8}$/.test(s)) {
    const a = parseInt(s.slice(7, 9), 16) / 255;
    if (a < 0.2) return null;
    return s.slice(0, 7);
  }
  if (/^#[0-9a-f]{3}$/.test(s)) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  }
  const rgb = s.match(
    /^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})(?:\s*[,/]\s*([\d.]+)(%)?)?\s*\)$/
  );
  if (rgb) {
    let a = 1;
    if (rgb[4] !== undefined) {
      a = parseFloat(rgb[4]);
      if (rgb[5] === '%') a /= 100;
    }
    if (a < 0.2) return null;
    const hex = [rgb[1], rgb[2], rgb[3]]
      .map((n) => Math.max(0, Math.min(255, parseInt(n, 10))).toString(16).padStart(2, '0'))
      .join('');
    return `#${hex}`;
  }
  return null;
}

/**
 * 纯函数：根据采集到的脚本 URL、全局对象、DOM 指纹与图表颜色信号，推导产品图表档案配置
 */
function detectChartingFromSignals(signals = {}) {
  const scriptUrls = Array.isArray(signals.scriptUrls) ? signals.scriptUrls.filter((u) => typeof u === 'string' && u.trim()) : [];
  const globals = new Set((Array.isArray(signals.globals) ? signals.globals : []).map((g) => String(g)));
  const domFingerprints = new Set((Array.isArray(signals.domFingerprints) ? signals.domFingerprints : []).map((d) => String(d)));
  const rawChartColors = Array.isArray(signals.chartColors) ? signals.chartColors : [];
  const usesCssVars = Boolean(signals.usesCssVars);
  const source = signals.source || 'browser-probe';

  const detectedLibraries = [];
  const matchedScripts = [];
  const scriptByLib = new Map();

  for (const fp of CHART_LIBRARY_FINGERPRINTS) {
    let matched = false;
    for (const url of scriptUrls) {
      if (fp.scriptRe.test(url)) {
        matched = true;
        if (!scriptByLib.has(fp.id)) scriptByLib.set(fp.id, url);
        if (!matchedScripts.includes(url)) matchedScripts.push(url);
      }
    }
    if (fp.globalNames.some((g) => globals.has(g))) {
      matched = true;
    }
    if (fp.domSelectors.some((sel) => domFingerprints.has(sel)) || domFingerprints.has(fp.id)) {
      matched = true;
    }
    if (matched && !detectedLibraries.includes(fp.id)) {
      detectedLibraries.push(fp.id);
    }
  }

  // 去重并过滤纯黑白/中性灰，仅保留具有统计系列辨识度的固定色号
  const fixedPalette = [];
  for (const c of rawChartColors) {
    const hex = normalizeHex6(c);
    if (!hex || NEUTRAL_CHART_HEX_SET.has(hex)) continue;
    if (!fixedPalette.includes(hex)) {
      fixedPalette.push(hex);
      if (fixedPalette.length >= 12) break;
    }
  }

  const primaryLib = detectedLibraries.length > 0 ? detectedLibraries[0] : null;
  const primaryScriptUrl = primaryLib ? (scriptByLib.get(primaryLib) || matchedScripts[0] || null) : (matchedScripts[0] || null);
  const colorMode = fixedPalette.length >= 1 && !usesCssVars ? 'fixed' : 'token';

  return {
    library: primaryLib,
    detectedLibraries,
    scriptUrl: primaryScriptUrl,
    scriptUrls: matchedScripts,
    colorMode,
    fixedPalette: colorMode === 'fixed' ? fixedPalette : [],
    source,
  };
}

/**
 * 纯函数：从静态 HTML 文本中回退探测图表库、远程脚本地址与 DOM 指纹
 */
function detectChartingFromHtml(html = '', baseUrl = '') {
  if (!html || typeof html !== 'string') {
    return detectChartingFromSignals({ source: 'html-static' });
  }
  const scriptUrls = [];
  for (const m of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)) {
    const rawSrc = m[1].trim();
    if (!rawSrc) continue;
    try {
      const resolved = baseUrl ? new URL(rawSrc, baseUrl).href : rawSrc;
      scriptUrls.push(resolved);
    } catch {
      scriptUrls.push(rawSrc);
    }
  }
  const domFingerprints = [];
  if (/_echarts_instance_|data-echarts-id/i.test(html)) domFingerprints.push('[_echarts_instance_]');
  if (/recharts-wrapper|recharts-surface/i.test(html)) domFingerprints.push('.recharts-wrapper');
  if (/highcharts-container|highcharts-root/i.test(html)) domFingerprints.push('.highcharts-container');
  if (/apexcharts-canvas|apexcharts-svg/i.test(html)) domFingerprints.push('.apexcharts-canvas');
  if (/js-plotly-plot/i.test(html)) domFingerprints.push('.js-plotly-plot');
  if (/tv-lightweight-charts/i.test(html)) domFingerprints.push('.tv-lightweight-charts');
  if (/data-chartjs/i.test(html)) domFingerprints.push('canvas[data-chartjs]');
  if (/g2-tooltip|data-g2-chart/i.test(html)) domFingerprints.push('.g2-tooltip');

  return detectChartingFromSignals({
    scriptUrls,
    domFingerprints,
    source: 'html-static',
  });
}

/**
 * 浏览器实测：探测页面已加载的图表库、远程 <script> 地址、DOM 指纹与源站图表固定色盘
 */
async function probeChartingProfile(page) {
  try {
    const signals = await page.evaluate(() => {
      const scriptUrls = Array.from(document.querySelectorAll('script[src]'))
        .map((s) => s.src || s.getAttribute('src') || '')
        .filter(Boolean);

      const candidateGlobals = ['echarts', 'Chart', 'Highcharts', 'ApexCharts', 'Recharts', 'G2', 'G2Plot', 'LightweightCharts', 'Plotly', 'd3'];
      const globals = candidateGlobals.filter((name) => {
        try {
          return typeof window[name] !== 'undefined' && window[name] !== null;
        } catch {
          return false;
        }
      });

      const selectorChecks = [
        '[_echarts_instance_]',
        '[data-echarts-id]',
        '.highcharts-container',
        '.highcharts-root',
        '.apexcharts-canvas',
        '.apexcharts-svg',
        '.recharts-wrapper',
        '.recharts-surface',
        '.g2-tooltip',
        '.tv-lightweight-charts',
        '.js-plotly-plot',
      ];
      const domFingerprints = selectorChecks.filter((sel) => {
        try {
          return Boolean(document.querySelector(sel));
        } catch {
          return false;
        }
      });

      const chartColors = [];
      let usesCssVars = false;

      // 1. 若存在 ECharts 实例，优先直接从 option.color / series.itemStyle 提取真实系列色
      if (window.echarts && typeof window.echarts.getInstanceByDom === 'function') {
        document.querySelectorAll('[_echarts_instance_]').forEach((el) => {
          try {
            const inst = window.echarts.getInstanceByDom(el);
            const opt = inst && typeof inst.getOption === 'function' ? inst.getOption() : null;
            if (opt) {
              if (Array.isArray(opt.color)) {
                opt.color.forEach((c) => {
                  if (typeof c === 'string') chartColors.push(c);
                });
              }
              if (Array.isArray(opt.series)) {
                opt.series.forEach((s) => {
                  if (s && s.itemStyle && typeof s.itemStyle.color === 'string') chartColors.push(s.itemStyle.color);
                  if (s && s.lineStyle && typeof s.lineStyle.color === 'string') chartColors.push(s.lineStyle.color);
                });
              }
            }
          } catch {
            // ignore
          }
        });
      }

      // 1.5 若存在 Chart.js 实例，提取数据集 borderColor / backgroundColor
      if (window.Chart && window.Chart.instances) {
        const instances = Array.isArray(window.Chart.instances)
          ? window.Chart.instances
          : Object.values(window.Chart.instances);
        instances.forEach((inst) => {
          try {
            const datasets = inst && inst.data && Array.isArray(inst.data.datasets) ? inst.data.datasets : [];
            datasets.forEach((ds) => {
              const pushColor = (val) => {
                if (typeof val === 'string') chartColors.push(val);
                else if (Array.isArray(val)) val.forEach((v) => { if (typeof v === 'string') chartColors.push(v); });
              };
              pushColor(ds && ds.borderColor);
              pushColor(ds && ds.backgroundColor);
            });
          } catch {
            // ignore
          }
        });
      }

      // 2. 扫描已知图表容器内的 SVG 图形 fill/stroke（兼容 Recharts / Highcharts / ApexCharts / ECharts SVG 渲染器）
      const chartRoots = document.querySelectorAll(
        '[_echarts_instance_], .recharts-wrapper, .highcharts-container, .apexcharts-canvas, .js-plotly-plot'
      );
      chartRoots.forEach((root) => {
        root.querySelectorAll('svg path, svg rect, svg circle, svg line').forEach((node) => {
          const fillAttr = node.getAttribute('fill') || '';
          const strokeAttr = node.getAttribute('stroke') || '';
          if (/var\(--/.test(fillAttr) || /var\(--/.test(strokeAttr)) {
            usesCssVars = true;
          }
          if (fillAttr && fillAttr !== 'none' && !fillAttr.startsWith('url(') && !/var\(/.test(fillAttr)) {
            chartColors.push(fillAttr);
          }
          if (strokeAttr && strokeAttr !== 'none' && !strokeAttr.startsWith('url(') && !/var\(/.test(strokeAttr)) {
            chartColors.push(strokeAttr);
          }
        });
      });

      return { scriptUrls, globals, domFingerprints, chartColors, usesCssVars };
    });

    return detectChartingFromSignals({ ...signals, source: 'browser-probe' });
  } catch {
    return detectChartingFromSignals({ source: 'browser-probe' });
  }
}

/**
 * 统一底座：Playwright 网络层被动嗅探器
 * 零额外请求收集真实加载成功的远程资源元数据（font / stylesheet / script / svg / image / lottie），
 * 绕过跨域 document.styleSheets.cssRules 与浏览器内 fetch() 的 CORS 限制。
 */
function createNetworkAssetSniffer() {
  const fonts = new Map();
  const stylesheets = new Map();
  const scripts = new Map();
  const svgs = new Map();
  const images = new Map();
  const lottieJsons = new Map();
  const pendingReads = new Set();
  let stylesheetTextReads = 0;
  let svgTextReads = 0;

  const trackRead = (promise) => {
    pendingReads.add(promise);
    promise.finally(() => pendingReads.delete(promise));
    return promise;
  };

  const recordResponse = (res) => {
    try {
      const status = typeof res.status === 'function' ? res.status() : 0;
      if (status < 200 || status >= 400) return;
      const url = typeof res.url === 'function' ? res.url() : '';
      if (!url || !/^https?:\/\//i.test(url)) return;
      const req = typeof res.request === 'function' ? res.request() : null;
      const resourceType = req && typeof req.resourceType === 'function' ? req.resourceType() : '';
      const headers = typeof res.headers === 'function' ? (res.headers() || {}) : {};
      const contentType = String(headers['content-type'] || headers['Content-Type'] || '').toLowerCase();

      if (resourceType === 'font' || /\.(?:woff2?|ttf|otf|eot)(?:\?|#|$)/i.test(url) || /font\//i.test(contentType)) {
        if (fonts.size < 80 && !fonts.has(url)) {
          fonts.set(url, { url, contentType, status });
        }
        return;
      }

      if (resourceType === 'stylesheet' || contentType.includes('text/css') || /\.css(?:\?|#|$)/i.test(url)) {
        if (stylesheets.size < 40 && !stylesheets.has(url)) {
          const entry = { url, contentType, status, text: null };
          stylesheets.set(url, entry);
          if (stylesheetTextReads < 24 && typeof res.text === 'function') {
            stylesheetTextReads++;
            return trackRead(
              Promise.resolve()
                .then(() => res.text())
                .then((raw) => {
                  if (raw && raw.length <= 512 * 1024) entry.text = raw;
                })
                .catch(() => {})
            );
          }
        }
        return;
      }

      if (resourceType === 'script' || /javascript/i.test(contentType) || /\.m?js(?:\?|#|$)/i.test(url)) {
        if (scripts.size < 120 && !scripts.has(url)) {
          scripts.set(url, { url, contentType, status });
        }
        return;
      }

      if (contentType.includes('image/svg+xml') || /\.svg(?:\?|#|$)/i.test(url)) {
        if (svgs.size < 32 && !svgs.has(url)) {
          const entry = { url, contentType, status, text: null };
          svgs.set(url, entry);
          if (svgTextReads < 24 && typeof res.text === 'function') {
            svgTextReads++;
            return trackRead(
              Promise.resolve()
                .then(() => res.text())
                .then((raw) => {
                  if (raw && raw.length <= 256 * 1024 && /<svg\b/i.test(raw)) entry.text = raw;
                })
                .catch(() => {})
            );
          }
        }
        return;
      }

      if (resourceType === 'image' || contentType.startsWith('image/')) {
        if (images.size < 80 && !images.has(url)) {
          images.set(url, { url, contentType, status });
        }
        return;
      }

      if (contentType.includes('application/json') || /\.json(?:\?|#|$)/i.test(url)) {
        if (lottieJsons.size < 12 && !lottieJsons.has(url)) {
          const urlHint = /lottie|bodymovin|anim|motion/i.test(url);
          if (urlHint) {
            lottieJsons.set(url, { url, contentType, status });
          } else if (typeof res.text === 'function') {
            return trackRead(
              Promise.resolve()
                .then(() => res.text())
                .then((raw) => {
                  if (
                    lottieJsons.size < 12 &&
                    !lottieJsons.has(url) &&
                    raw &&
                    raw.length <= 512 * 1024 &&
                    /"v"\s*:\s*"[\d.]+"/.test(raw.slice(0, 400)) &&
                    /"layers"\s*:\s*\[/.test(raw.slice(0, 2000))
                  ) {
                    lottieJsons.set(url, { url, contentType, status });
                  }
                })
                .catch(() => {})
            );
          }
        }
      }
    } catch {
      // 被动嗅探器永不抛出异常
    }
  };

  return {
    attach(page) {
      if (page && typeof page.on === 'function') {
        page.on('response', recordResponse);
      }
    },
    recordResponse,
    async flush(timeoutMs = 1500) {
      if (pendingReads.size === 0) return;
      const tasks = Array.from(pendingReads);
      await Promise.race([
        Promise.allSettled(tasks),
        new Promise((resolve) => setTimeout(resolve, timeoutMs)),
      ]);
    },
    getSvgText(url) {
      const hit = svgs.get(url);
      return hit && hit.text ? hit.text : null;
    },
    getStylesheetText(url) {
      const hit = stylesheets.get(url);
      return hit && hit.text ? hit.text : null;
    },
    getSummary() {
      return {
        fonts: Array.from(fonts.values()),
        stylesheets: Array.from(stylesheets.values()),
        scripts: Array.from(scripts.values()),
        svgs: Array.from(svgs.values()).map(({ url, contentType, status }) => ({ url, contentType, status })),
        images: Array.from(images.values()),
        lottieJsons: Array.from(lottieJsons.values()),
      };
    },
  };
}

/**
 * 分类远程样式表用途：icon-font / font / domain-lib / app-css
 */
function classifyRemoteStylesheet(url = '') {
  const s = String(url || '');
  if (!s) return 'app-css';
  if (ICON_FONT_URL_RE.test(s)) return 'icon-font';
  if (/fonts\.googleapis\.com|use\.typekit\.net|fonts\.bunny\.net|api\.fontshare\.com|fonts\.loli\.net|cdn\.jsdelivr\.net\/.*font|chinese-fonts-cdn|fonts\.bytedance\.com/i.test(s)) {
    return 'font';
  }
  if (/katex|prism|highlight\.js|hljs|animate\.css|swiper|mapbox-gl|leaflet|fullcalendar|ag-grid|quill|vditor|codemirror|monaco|handsontable/i.test(s)) {
    return 'domain-lib';
  }
  return 'app-css';
}

/**
 * 跨域外部 SVG Sprite 文本拉取：优先从被动嗅探缓存读取，未命中时通过 Playwright Node 侧 request.get 绕过页面 CORS。
 */
async function resolveExternalSpriteXml(absUrl, { networkSniffer = null, page = null } = {}) {
  if (!absUrl || !/^https?:\/\//i.test(absUrl)) return null;
  if (networkSniffer && typeof networkSniffer.getSvgText === 'function') {
    const cached = networkSniffer.getSvgText(absUrl);
    if (cached) return cached;
  }
  if (page && typeof page.context === 'function') {
    try {
      const ctx = page.context();
      if (ctx && ctx.request && typeof ctx.request.get === 'function') {
        const resp = await ctx.request.get(absUrl, { timeout: 5000 });
        if (resp && resp.ok()) {
          const txt = await resp.text();
          if (txt && /<svg\b/i.test(txt)) return txt;
        }
      }
    } catch {
      // ignore network fallback error
    }
  }
  return null;
}

/**
 * 预拉取页面中所有外部 SVG Sprite (<use href="url#id">) 并注入 window.__mdssPreloadedSprites，
 * 让页面内 fetchSpriteDoc 零 CORS 障碍解析跨域 Sprite。
 */
async function preloadExternalSprites(page, networkSniffer = null) {
  try {
    const spriteUrls = await page.evaluate(() => {
      const urls = new Set();
      document.querySelectorAll('svg use').forEach((useEl) => {
        const href = useEl.getAttribute('href') || useEl.getAttribute('xlink:href') || '';
        const hashIdx = href.indexOf('#');
        if (hashIdx > 0) {
          const rawUrl = href.slice(0, hashIdx).trim();
          if (!rawUrl) return;
          try {
            const abs = new URL(rawUrl, window.location.href).href;
            if (/^https?:\/\//i.test(abs)) urls.add(abs);
          } catch {
            // ignore
          }
        }
      });
      return Array.from(urls).slice(0, 12);
    });
    if (!spriteUrls || spriteUrls.length === 0) return {};
    const preloaded = {};
    for (const absUrl of spriteUrls) {
      const xml = await resolveExternalSpriteXml(absUrl, { networkSniffer, page });
      if (xml) preloaded[absUrl] = xml;
    }
    if (Object.keys(preloaded).length > 0) {
      await page.evaluate((map) => {
        window.__mdssPreloadedSprites = { ...(window.__mdssPreloadedSprites || {}), ...map };
      }, preloaded);
    }
    return preloaded;
  } catch {
    return {};
  }
}

/**
 * 垂直领域库四信号指纹表（沿用 probeChartingProfile 范式：脚本 URL + 样式表 URL + 全局对象 + DOM 指纹）
 */
const DOMAIN_LIBRARY_FINGERPRINTS = [
  // 1. 代码高亮 / 编辑器
  { id: 'prismjs', category: 'code-editor', scriptRe: /\bprism(?:js)?(?:[.-][\w.-]+)?\.m?js\b/i, styleRe: /\bprism(?:js)?(?:[.-][\w.-]+)?\.css\b/i, globalNames: ['Prism'], domSelectors: ['pre[class*="language-"]', 'code[class*="language-"]'] },
  { id: 'highlight.js', category: 'code-editor', scriptRe: /\b(?:highlight|hljs)(?:[.-][\w.-]+)?\.m?js\b/i, styleRe: /\b(?:highlight|hljs)(?:[.-][\w.-]+)?\.css\b/i, globalNames: ['hljs'], domSelectors: ['code.hljs', '.hljs'] },
  { id: 'shiki', category: 'code-editor', scriptRe: /\bshiki(?:[.-][\w.-]+)?\.m?js\b/i, styleRe: null, globalNames: [], domSelectors: ['pre.shiki', '.shiki'] },
  { id: 'monaco-editor', category: 'code-editor', scriptRe: /monaco-editor|\/vs\/editor\/editor\.main/i, styleRe: /monaco-editor|\/vs\/editor\/editor\.main/i, globalNames: ['monaco'], domSelectors: ['.monaco-editor'] },
  { id: 'codemirror', category: 'code-editor', scriptRe: /\bcodemirror(?:[.-][\w.-]+)?\.m?js\b/i, styleRe: /\bcodemirror(?:[.-][\w.-]+)?\.css\b/i, globalNames: ['CodeMirror'], domSelectors: ['.cm-editor', '.CodeMirror'] },

  // 2. 公式 / 流程图 / 画布
  { id: 'katex', category: 'diagram-math', scriptRe: /\bkatex(?:[.-][\w.-]+)?\.m?js\b/i, styleRe: /\bkatex(?:[.-][\w.-]+)?\.css\b/i, globalNames: ['katex'], domSelectors: ['.katex', '.katex-display'] },
  { id: 'mathjax', category: 'diagram-math', scriptRe: /\bmathjax\b|tex-mml-chtml|tex-svg/i, styleRe: null, globalNames: ['MathJax'], domSelectors: ['mjx-container', '.MathJax'] },
  { id: 'mermaid', category: 'diagram-math', scriptRe: /\bmermaid(?:[.-][\w.-]+)?\.m?js\b/i, styleRe: null, globalNames: ['mermaid'], domSelectors: ['.mermaid', '[data-processed="true"].mermaid'] },
  { id: 'react-flow', category: 'diagram-math', scriptRe: /reactflow|@xyflow/i, styleRe: /reactflow|@xyflow/i, globalNames: [], domSelectors: ['.react-flow', '.react-flow__renderer'] },
  { id: 'antv-x6', category: 'diagram-math', scriptRe: /@antv\/x6|antv-x6|\bx6(?:\.min)?\.js\b/i, styleRe: null, globalNames: ['X6'], domSelectors: ['.x6-graph', '.x6-graph-svg'] },
  { id: 'antv-g6', category: 'diagram-math', scriptRe: /@antv\/g6|antv-g6|\bg6(?:\.min)?\.js\b/i, styleRe: null, globalNames: ['G6'], domSelectors: ['.g6-component-tooltip', '[data-g6-graph]'] },

  // 3. 动效 / 3D / 轮播
  { id: 'lottie', category: 'motion-3d-carousel', scriptRe: /\blottie(?:[-_](?:web|light|svg|player))?(?:[.-][\w.-]+)?\.m?js\b|bodymovin/i, styleRe: null, globalNames: ['lottie', 'bodymovin'], domSelectors: ['lottie-player', 'dotlottie-player'] },
  { id: 'rive', category: 'motion-3d-carousel', scriptRe: /@rive-app|rive(?:\.min)?\.js/i, styleRe: null, globalNames: ['rive'], domSelectors: ['canvas[data-rive]'] },
  { id: 'spline', category: 'motion-3d-carousel', scriptRe: /@splinetool|spline-viewer/i, styleRe: null, globalNames: [], domSelectors: ['spline-viewer'] },
  { id: 'three.js', category: 'motion-3d-carousel', scriptRe: /\bthree(?:\.(?:min|module|core))?(?:[.-][\w.-]+)?\.m?js\b/i, styleRe: null, globalNames: ['THREE'], domSelectors: ['canvas[data-engine*="three"]'] },
  { id: 'gsap', category: 'motion-3d-carousel', scriptRe: /\bgsap(?:[.-][\w.-]+)?\.m?js\b|TweenMax/i, styleRe: null, globalNames: ['gsap', 'TweenMax'], domSelectors: [] },
  { id: 'swiper', category: 'motion-3d-carousel', scriptRe: /\bswiper(?:[.-][\w.-]+)?\.m?js\b/i, styleRe: /\bswiper(?:[.-][\w.-]+)?\.css\b/i, globalNames: ['Swiper'], domSelectors: ['.swiper', '.swiper-container', '.swiper-wrapper'] },
  { id: 'animate.css', category: 'motion-3d-carousel', scriptRe: null, styleRe: /\banimate(?:\.min)?\.css\b/i, globalNames: [], domSelectors: ['.animate__animated'] },

  // 4. 地图引擎
  { id: 'amap', category: 'maps', scriptRe: /webapi\.amap\.com\/maps|amap/i, styleRe: null, globalNames: ['AMap'], domSelectors: ['.amap-container'] },
  { id: 'bmap', category: 'maps', scriptRe: /api\.map\.baidu\.com/i, styleRe: null, globalNames: ['BMap', 'BMapGL'], domSelectors: ['.BMap_mask', '.anchorBL'] },
  { id: 'mapbox-gl', category: 'maps', scriptRe: /mapbox-gl(?:[.-][\w.-]+)?\.m?js/i, styleRe: /mapbox-gl(?:[.-][\w.-]+)?\.css/i, globalNames: ['mapboxgl'], domSelectors: ['.mapboxgl-map'] },
  { id: 'leaflet', category: 'maps', scriptRe: /\bleaflet(?:[.-][\w.-]+)?\.m?js\b/i, styleRe: /\bleaflet(?:[.-][\w.-]+)?\.css\b/i, globalNames: ['L'], domSelectors: ['.leaflet-container'] },
  { id: 'google-maps', category: 'maps', scriptRe: /maps\.googleapis\.com\/maps\/api\/js/i, styleRe: null, globalNames: [], domSelectors: ['.gm-style'] },

  // 5. 富文本 / Markdown
  { id: 'tiptap', category: 'rich-text', scriptRe: /@tiptap|prosemirror/i, styleRe: null, globalNames: [], domSelectors: ['.ProseMirror', '.tiptap'] },
  { id: 'quill', category: 'rich-text', scriptRe: /\bquill(?:[.-][\w.-]+)?\.m?js\b/i, styleRe: /\bquill(?:[.-][\w.-]+)?\.css\b/i, globalNames: ['Quill'], domSelectors: ['.ql-editor', '.ql-container'] },
  { id: 'vditor', category: 'rich-text', scriptRe: /\bvditor(?:[.-][\w.-]+)?\.m?js\b/i, styleRe: /\bvditor(?:[.-][\w.-]+)?\.css\b/i, globalNames: ['Vditor'], domSelectors: ['.vditor'] },
  { id: 'marked', category: 'rich-text', scriptRe: /\bmarked(?:[.-][\w.-]+)?\.m?js\b/i, styleRe: null, globalNames: ['marked'], domSelectors: [] },
  { id: 'markdown-it', category: 'rich-text', scriptRe: /\bmarkdown-it(?:[.-][\w.-]+)?\.m?js\b/i, styleRe: null, globalNames: ['markdownit'], domSelectors: [] },

  // 6. 复杂网格 / 日历 / PDF
  { id: 'ag-grid', category: 'grid-calendar-pdf', scriptRe: /ag-grid(?:[.-][\w.-]+)?\.m?js/i, styleRe: /ag-grid(?:[.-][\w.-]+)?\.css|ag-theme-/i, globalNames: ['agGrid'], domSelectors: ['.ag-root-wrapper', '.ag-theme-alpine', '.ag-theme-quartz'] },
  { id: 'handsontable', category: 'grid-calendar-pdf', scriptRe: /handsontable(?:[.-][\w.-]+)?\.m?js/i, styleRe: /handsontable(?:[.-][\w.-]+)?\.css/i, globalNames: ['Handsontable'], domSelectors: ['.handsontable'] },
  { id: 'vtable', category: 'grid-calendar-pdf', scriptRe: /@visactor\/vtable|\bvtable(?:[.-][\w.-]+)?\.m?js\b/i, styleRe: null, globalNames: ['VTable'], domSelectors: ['.vtable'] },
  { id: 'fullcalendar', category: 'grid-calendar-pdf', scriptRe: /fullcalendar(?:[.-][\w.-]+)?\.m?js/i, styleRe: /fullcalendar(?:[.-][\w.-]+)?\.css/i, globalNames: ['FullCalendar'], domSelectors: ['.fc-view-harness', '.fc'] },
  { id: 'pdf.js', category: 'grid-calendar-pdf', scriptRe: /\bpdf(?:\.min|\.worker)?\.m?js\b|pdfjs-dist/i, styleRe: /pdf_viewer\.css/i, globalNames: ['pdfjsLib'], domSelectors: ['.pdfViewer', '#viewer.pdfViewer'] },
];

/**
 * 纯函数：根据四信号（scriptUrls / stylesheetUrls / globals / domFingerprints / lottieUrls）识别页面垂直领域库
 */
function detectDomainLibrariesFromSignals(signals = {}) {
  const scriptUrls = Array.isArray(signals.scriptUrls) ? signals.scriptUrls.filter((u) => typeof u === 'string' && u.trim()) : [];
  const stylesheetUrls = Array.isArray(signals.stylesheetUrls) ? signals.stylesheetUrls.filter((u) => typeof u === 'string' && u.trim()) : [];
  const globals = new Set((Array.isArray(signals.globals) ? signals.globals : []).map((g) => String(g)));
  const domFingerprints = new Set((Array.isArray(signals.domFingerprints) ? signals.domFingerprints : []).map((d) => String(d)));
  const lottieUrls = Array.isArray(signals.lottieUrls) ? signals.lottieUrls.filter((u) => typeof u === 'string' && u.trim()) : [];
  const source = signals.source || 'browser-probe';

  const detected = [];
  const byCategory = {};
  const matchedScripts = [];
  const matchedStylesheets = [];

  for (const fp of DOMAIN_LIBRARY_FINGERPRINTS) {
    let matched = false;
    const libScripts = [];
    const libStyles = [];

    if (fp.scriptRe) {
      for (const url of scriptUrls) {
        if (fp.scriptRe.test(url)) {
          matched = true;
          if (!libScripts.includes(url)) libScripts.push(url);
          if (!matchedScripts.includes(url)) matchedScripts.push(url);
        }
      }
    }
    if (fp.styleRe) {
      for (const url of stylesheetUrls) {
        if (fp.styleRe.test(url)) {
          matched = true;
          if (!libStyles.includes(url)) libStyles.push(url);
          if (!matchedStylesheets.includes(url)) matchedStylesheets.push(url);
        }
      }
    }
    if (fp.globalNames.some((g) => globals.has(g))) {
      // Leaflet 的单字母全局对象 L 仅在有 DOM/脚本/样式佐证时才信任，避免误报
      if (fp.id === 'leaflet') {
        if (libScripts.length > 0 || libStyles.length > 0 || fp.domSelectors.some((sel) => domFingerprints.has(sel))) {
          matched = true;
        }
      } else {
        matched = true;
      }
    }
    if (fp.domSelectors.some((sel) => domFingerprints.has(sel)) || domFingerprints.has(fp.id)) {
      matched = true;
    }
    if (fp.id === 'lottie' && lottieUrls.length > 0) {
      matched = true;
    }

    if (matched) {
      detected.push({
        id: fp.id,
        category: fp.category,
        ...(libScripts.length > 0 ? { scriptUrls: libScripts } : {}),
        ...(libStyles.length > 0 ? { stylesheetUrls: libStyles } : {}),
        ...(fp.id === 'lottie' && lottieUrls.length > 0 ? { lottieUrls } : {}),
      });
      if (!byCategory[fp.category]) byCategory[fp.category] = [];
      if (!byCategory[fp.category].includes(fp.id)) byCategory[fp.category].push(fp.id);
    }
  }

  return {
    detected,
    libraries: detected.map((d) => d.id),
    byCategory,
    scriptUrls: matchedScripts,
    stylesheetUrls: matchedStylesheets,
    lottieUrls,
    source,
  };
}

/**
 * 纯函数：从静态 HTML 文本中回退探测垂直领域库
 */
function detectDomainLibrariesFromHtml(html = '', baseUrl = '') {
  if (!html || typeof html !== 'string') {
    return detectDomainLibrariesFromSignals({ source: 'html-static' });
  }
  const resolveUrl = (raw) => {
    try {
      return baseUrl ? new URL(raw, baseUrl).href : raw;
    } catch {
      return raw;
    }
  };
  const scriptUrls = [];
  for (const m of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)) {
    const raw = m[1].trim();
    if (raw) scriptUrls.push(resolveUrl(raw));
  }
  const stylesheetUrls = [];
  for (const m of html.matchAll(/<link\b[^>]*rel\s*=\s*["'][^"']*stylesheet[^"']*["'][^>]*href\s*=\s*["']([^"']+)["']|<link\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*rel\s*=\s*["'][^"']*stylesheet[^"']*["']/gi)) {
    const raw = (m[1] || m[2] || '').trim();
    if (raw) stylesheetUrls.push(resolveUrl(raw));
  }
  const domFingerprints = [];
  if (/class=["'][^"']*language-/i.test(html)) domFingerprints.push('code[class*="language-"]');
  if (/class=["'][^"']*\bhljs\b/i.test(html)) domFingerprints.push('.hljs');
  if (/class=["'][^"']*\bshiki\b/i.test(html)) domFingerprints.push('.shiki');
  if (/class=["'][^"']*\bmonaco-editor\b/i.test(html)) domFingerprints.push('.monaco-editor');
  if (/class=["'][^"']*\bcm-editor\b/i.test(html)) domFingerprints.push('.cm-editor');
  if (/class=["'][^"']*\bkatex\b/i.test(html)) domFingerprints.push('.katex');
  if (/<mjx-container\b/i.test(html)) domFingerprints.push('mjx-container');
  if (/class=["'][^"']*\bmermaid\b/i.test(html)) domFingerprints.push('.mermaid');
  if (/class=["'][^"']*\breact-flow\b/i.test(html)) domFingerprints.push('.react-flow');
  if (/<(?:dot)?lottie-player\b/i.test(html)) domFingerprints.push('lottie-player');
  if (/<spline-viewer\b/i.test(html)) domFingerprints.push('spline-viewer');
  if (/class=["'][^"']*\bswiper-wrapper\b/i.test(html)) domFingerprints.push('.swiper-wrapper');
  if (/class=["'][^"']*\banimate__animated\b/i.test(html)) domFingerprints.push('.animate__animated');
  if (/class=["'][^"']*\bmapboxgl-map\b/i.test(html)) domFingerprints.push('.mapboxgl-map');
  if (/class=["'][^"']*\bleaflet-container\b/i.test(html)) domFingerprints.push('.leaflet-container');
  if (/class=["'][^"']*\bProseMirror\b/i.test(html)) domFingerprints.push('.ProseMirror');
  if (/class=["'][^"']*\bql-editor\b/i.test(html)) domFingerprints.push('.ql-editor');
  if (/class=["'][^"']*\bag-root-wrapper\b/i.test(html)) domFingerprints.push('.ag-root-wrapper');
  if (/class=["'][^"']*\bfc-view-harness\b/i.test(html)) domFingerprints.push('.fc-view-harness');

  return detectDomainLibrariesFromSignals({
    scriptUrls,
    stylesheetUrls,
    domFingerprints,
    source: 'html-static',
  });
}

/**
 * 浏览器实测：探测页面已加载的垂直领域库
 */
async function probeDomainLibrariesProfile(page, networkSniffer = null) {
  try {
    const candidateGlobals = Array.from(
      new Set(DOMAIN_LIBRARY_FINGERPRINTS.flatMap((fp) => fp.globalNames))
    );
    const selectorChecks = Array.from(
      new Set(DOMAIN_LIBRARY_FINGERPRINTS.flatMap((fp) => fp.domSelectors))
    );

    const signals = await page.evaluate(({ globalList, selList }) => {
      const scriptUrls = Array.from(document.querySelectorAll('script[src]'))
        .map((s) => s.src || s.getAttribute('src') || '')
        .filter(Boolean);
      const stylesheetUrls = Array.from(document.querySelectorAll('link[rel*="stylesheet" i][href]'))
        .map((l) => l.href || l.getAttribute('href') || '')
        .filter(Boolean);
      const globals = globalList.filter((name) => {
        try {
          return typeof window[name] !== 'undefined' && window[name] !== null;
        } catch {
          return false;
        }
      });
      const domFingerprints = selList.filter((sel) => {
        try {
          return Boolean(document.querySelector(sel));
        } catch {
          return false;
        }
      });
      return { scriptUrls, stylesheetUrls, globals, domFingerprints };
    }, { globalList: candidateGlobals, selList: selectorChecks });

    const mergedScripts = new Set(signals.scriptUrls || []);
    const mergedStyles = new Set(signals.stylesheetUrls || []);
    const lottieUrls = [];

    if (networkSniffer && typeof networkSniffer.getSummary === 'function') {
      const net = networkSniffer.getSummary();
      for (const s of net.scripts || []) if (s && s.url) mergedScripts.add(s.url);
      for (const s of net.stylesheets || []) if (s && s.url) mergedStyles.add(s.url);
      for (const l of net.lottieJsons || []) if (l && l.url && !lottieUrls.includes(l.url)) lottieUrls.push(l.url);
    }

    return detectDomainLibrariesFromSignals({
      scriptUrls: Array.from(mergedScripts),
      stylesheetUrls: Array.from(mergedStyles),
      globals: signals.globals,
      domFingerprints: signals.domFingerprints,
      lottieUrls,
      source: 'browser-probe',
    });
  } catch {
    return detectDomainLibrariesFromSignals({ source: 'browser-probe' });
  }
}

/**
 * 浏览器实测：提取视觉媒体与品牌资产清单
 * 覆盖：绝对化 faviconUrl、ogImage、深浅双态 Brand Logo、关键区块 CSS background-image/mask-image、核心 img/picture/video poster。
 */
async function probeMediaAssets(page, baseUrl = '') {
  try {
    return await page.evaluate((fallbackBase) => {
      const resolveAbs = (raw) => {
        if (!raw || typeof raw !== 'string') return null;
        const trimmed = raw.trim();
        if (!trimmed || trimmed.startsWith('data:')) return trimmed.startsWith('data:') ? trimmed : null;
        try {
          return new URL(trimmed, window.location.href || fallbackBase).href;
        } catch {
          return null;
        }
      };

      // 1. Favicon & OG Image
      const iconLinks = Array.from(document.querySelectorAll('link[rel*="icon" i][href]'));
      const preferredIcon =
        iconLinks.find((l) => /svg|png|ico/i.test(l.getAttribute('href') || '')) || iconLinks[0] || null;
      const faviconUrl = preferredIcon ? resolveAbs(preferredIcon.getAttribute('href') || preferredIcon.href) : null;
      const ogMeta = document.querySelector('meta[property="og:image"], meta[name="twitter:image"]');
      const ogImage = ogMeta ? resolveAbs(ogMeta.getAttribute('content') || '') : null;

      // 2. 核心 <img> / <picture> / <video poster>
      const images = [];
      const seenImgUrl = new Set();
      const NON_BRAND_MEDIA_HINT_RE =
        /(?:icon[_-](?:star|eye|watch|fork|search|close|bell|menu|user)|notification-star|\bstar\b|\beye\b|\bwatch\b|\bfork\b|\bnotif|\bbell\b|\bsearch\b|\bclose\b|\bavatar\b|\bportrait\b|\buser\b|\bprofile\b|qrcode|beian|openatom|12377)/i;
      const inferRole = (el, rect) => {
        const cls = String(el.className || '');
        const alt = String(el.getAttribute('alt') || '');
        const src = String(el.currentSrc || el.getAttribute('src') || '');
        const hint = `${cls} ${alt} ${src}`.toLowerCase();
        const isInTopNav = Boolean(el.closest('header, nav, [role="banner"]'));
        const hasBrandHint = /(?:logo|brand|wordmark)/.test(hint);
        const isSmallActionIcon = NON_BRAND_MEDIA_HINT_RE.test(hint) || (rect.width <= 18 && rect.height <= 18);
        if (isInTopNav && !isSmallActionIcon && (hasBrandHint || (rect.height <= 64 && (rect.width >= 20 || rect.height >= 20)))) {
          return 'logo';
        }
        if (/avatar|portrait|user|profile/.test(hint) || (rect.width <= 72 && rect.height <= 72 && Math.abs(rect.width - rect.height) <= 8)) return 'avatar';
        if (rect.top < 720 && rect.width >= 360 && rect.height >= 160) return 'hero';
        if (/banner|cover|backdrop|bg/.test(hint)) return 'banner';
        if (/illustrat|empty|graphic/.test(hint)) return 'illustration';
        return 'content';
      };

      document.querySelectorAll('img, video[poster]').forEach((el) => {
        if (images.length >= 50) return;
        const isVideo = el.tagName.toLowerCase() === 'video';
        const rawUrl = isVideo
          ? el.getAttribute('poster')
          : (el.currentSrc || el.getAttribute('src') || '');
        const absUrl = resolveAbs(rawUrl);
        if (!absUrl || absUrl.startsWith('data:') || seenImgUrl.has(absUrl)) return;
        const rect = el.getBoundingClientRect();
        const w = Math.round(rect.width || el.naturalWidth || 0);
        const h = Math.round(rect.height || el.naturalHeight || 0);
        if (w < 12 && h < 12) return; // 跳过 1px 统计像素
        seenImgUrl.add(absUrl);
        images.push({
          url: absUrl,
          tag: isVideo ? 'video-poster' : (el.closest('picture') ? 'picture-img' : 'img'),
          width: w,
          height: h,
          naturalWidth: isVideo ? null : (el.naturalWidth || 0),
          naturalHeight: isVideo ? null : (el.naturalHeight || 0),
          alt: String(el.getAttribute('alt') || '').trim().slice(0, 80) || null,
          role: inferRole(el, rect),
        });
      });

      // 3. 关键区块 CSS background-image / mask-image
      const cssImages = [];
      const seenCssUrl = new Set();
      const extractCssUrls = (val) => {
        if (!val || val === 'none') return [];
        const found = [];
        const re = /url\((['"]?)([^'")]+)\1\)/gi;
        let m;
        while ((m = re.exec(val)) !== null) {
          const u = resolveAbs(m[2]);
          if (u && /^https?:\/\//i.test(u)) found.push(u);
        }
        return found;
      };

      const blockEls = document.querySelectorAll('header, nav, section, main, article, aside, footer, [class*="hero" i], [class*="banner" i], [class*="logo" i], [class*="brand" i], [class*="card" i], [style*="background"]');
      for (const el of Array.from(blockEls)) {
        if (cssImages.length >= 30) break;
        const cs = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        if (rect.width < 12 || rect.height < 12) continue;
        const bgUrls = extractCssUrls(cs.backgroundImage);
        const maskUrls = extractCssUrls(cs.maskImage || cs.webkitMaskImage);
        const pairs = [
          ...bgUrls.map((u) => ({ property: 'background-image', url: u })),
          ...maskUrls.map((u) => ({ property: 'mask-image', url: u })),
        ];
        for (const p of pairs) {
          if (seenCssUrl.has(p.url)) continue;
          seenCssUrl.add(p.url);
          const tag = el.tagName.toLowerCase();
          const idPart = el.id ? `#${el.id}` : '';
          const clsPart = typeof el.className === 'string' && el.className.trim()
            ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}`
            : '';
          cssImages.push({
            url: p.url,
            property: p.property,
            selector: `${tag}${idPart}${clsPart}`.slice(0, 80),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          });
        }
      }

      // 4. 深浅双态 Brand Logo 识别（header / nav / aside 左上角品牌 <a> 内的 img 与 CSS 背景 Logo）
      const brandLogos = { light: null, dark: null, cssBackgroundLogos: [] };
      const headerRoots = Array.from(document.querySelectorAll('header, [role="banner"], nav, aside')).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.top < 140 && r.height > 0 && r.width > 0;
      });
      const logoImgCandidates = [];
      const seenLogoImgUrl = new Set();
      for (const root of headerRoots) {
        root.querySelectorAll('img').forEach((img) => {
          const absUrl = resolveAbs(img.currentSrc || img.getAttribute('src') || '');
          if (!absUrl || absUrl.startsWith('data:') || seenLogoImgUrl.has(absUrl)) return;
          const r = img.getBoundingClientRect();
          const w = Math.round(r.width || img.naturalWidth || 0);
          const h = Math.round(r.height || img.naturalHeight || 0);
          const cls = `${img.className || ''} ${img.parentElement ? img.parentElement.className || '' : ''}`.toLowerCase();
          const hint = `${cls} ${img.getAttribute('alt') || ''} ${absUrl}`.toLowerCase();
          if (NON_BRAND_MEDIA_HINT_RE.test(hint)) return;
          if (w > 0 && h > 0 && w <= 18 && h <= 18) return;
          const anchor = img.closest('a');
          const anchorHref = anchor ? (anchor.getAttribute('href') || '').trim() : '';
          const anchorMeta = anchor
            ? `${anchor.className || ''} ${anchor.id || ''} ${anchor.getAttribute('aria-label') || ''} ${anchor.getAttribute('title') || ''}`.toLowerCase()
            : '';
          const isHomeAnchor =
            anchorHref === '/' ||
            anchorHref === './' ||
            (window.location && anchorHref === `${window.location.origin}/`) ||
            (window.location && anchorHref === window.location.origin) ||
            /logo|brand|home/.test(anchorMeta);
          const hasBrandHint = /logo|brand|wordmark/.test(hint);
          if (!hasBrandHint && !isHomeAnchor) return;
          seenLogoImgUrl.add(absUrl);
          let score = 0;
          if (isHomeAnchor) score += 45;
          if (hasBrandHint) score += 40;
          if (r.left >= 0 && r.left < 280 && r.top >= 0 && r.top < 100) score += 25;
          if (w >= 48 || w / Math.max(1, h) >= 1.5) score += 15;
          const natW = img.naturalWidth || 0;
          const natH = img.naturalHeight || 0;
          const aspectRatio = natW > 0 && natH > 0 ? Number((natW / natH).toFixed(3)) : w > 0 && h > 0 ? Number((w / h).toFixed(3)) : null;
          logoImgCandidates.push({ absUrl, hint, score, width: w, height: h, naturalWidth: natW, naturalHeight: natH, aspectRatio });
        });
        root.querySelectorAll('a, div, span').forEach((el) => {
          if (brandLogos.cssBackgroundLogos.length >= 4) return;
          const hint = `${el.id || ''} ${typeof el.className === 'string' ? el.className : ''}`.toLowerCase();
          if (!/logo|brand|wordmark/.test(hint)) return;
          const cs = getComputedStyle(el);
          for (const u of extractCssUrls(cs.backgroundImage)) {
            if (!brandLogos.cssBackgroundLogos.includes(u)) {
              brandLogos.cssBackgroundLogos.push(u);
            }
          }
        });
      }
      logoImgCandidates.sort((a, b) => b.score - a.score);
      for (const item of logoImgCandidates) {
        const meta = {
          url: item.absUrl,
          width: item.width,
          height: item.height,
          naturalWidth: item.naturalWidth,
          naturalHeight: item.naturalHeight,
          aspectRatio: item.aspectRatio,
        };
        if (/dark:block|dark-logo|logo-dark|logo-white|white\.svg|white\.png/.test(item.hint)) {
          if (!brandLogos.dark) {
            brandLogos.dark = item.absUrl;
            brandLogos.darkMeta = meta;
          }
        } else if (/dark:hidden|light-logo|logo-light|logo-black/.test(item.hint)) {
          if (!brandLogos.light) {
            brandLogos.light = item.absUrl;
            brandLogos.lightMeta = meta;
          }
        } else if (!brandLogos.light) {
          brandLogos.light = item.absUrl;
          brandLogos.lightMeta = meta;
        }
      }

      return {
        schemaVersion: '1.0.0',
        capturedAt: new Date().toISOString(),
        faviconUrl,
        ogImage,
        brandLogos,
        images,
        cssImages,
      };
    }, baseUrl);
  } catch {
    return {
      schemaVersion: '1.0.0',
      capturedAt: new Date().toISOString(),
      faviconUrl: null,
      ogImage: null,
      brandLogos: { light: null, dark: null, cssBackgroundLogos: [] },
      images: [],
      cssImages: [],
    };
  }
}

/**
 * 轻量无 Referer 可访问性探测（区分 hotlink-ok vs blocked-403-or-cors vs unreachable）
 * 默认最多探测 12 个 URL，并发限制 4，超时 3000ms。支持通过 fetchImpl 注入 mock 便于单测。
 */
async function probeHotlinkAccess(urls = [], options = {}) {
  const {
    maxUrls = 12,
    concurrency = 4,
    timeoutMs = 3000,
    fetchImpl = typeof fetch === 'function' ? fetch : null,
  } = options;

  const uniqueUrls = Array.from(
    new Set((Array.isArray(urls) ? urls : []).filter((u) => typeof u === 'string' && /^https?:\/\//i.test(u)))
  ).slice(0, maxUrls);

  if (!fetchImpl || uniqueUrls.length === 0) {
    return {};
  }

  const results = {};
  let cursor = 0;

  const checkOne = async (url) => {
    const attempt = async (method) => {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
      try {
        const res = await fetchImpl(url, {
          method,
          redirect: 'follow',
          referrerPolicy: 'no-referrer',
          headers: { 'User-Agent': 'Mozilla/5.0 MDSS-Asset-Probe/1.0' },
          ...(controller ? { signal: controller.signal } : {}),
        });
        return { status: res.status, ok: Boolean(res.ok) };
      } finally {
        if (timer) clearTimeout(timer);
      }
    };

    try {
      let r = await attempt('HEAD');
      if (r.status === 405 || r.status === 501) {
        r = await attempt('GET');
      }
      if (r.status >= 200 && r.status < 400) {
        results[url] = { status: 'hotlink-ok', httpStatus: r.status };
      } else if (r.status === 401 || r.status === 403 || r.status === 451) {
        results[url] = { status: 'blocked-403-or-cors', httpStatus: r.status };
      } else {
        results[url] = { status: 'unreachable', httpStatus: r.status };
      }
    } catch (err) {
      results[url] = { status: 'unreachable', error: err && err.message ? err.message : 'network-error' };
    }
  };

  const workers = Array.from({ length: Math.min(concurrency, uniqueUrls.length) }, async () => {
    while (cursor < uniqueUrls.length) {
      const idx = cursor++;
      await checkOne(uniqueUrls[idx]);
    }
  });
  await Promise.all(workers);
  return results;
}

async function probeUrlWithBrowser(targetUrl, options = {}) {
  const {
    timeoutMs = 20000,
    screenshotPath = null,
    fullPageScreenshotPath = null,
    snapshotsDir = null,
    viewport = { width: 1440, height: 900 },
    captureHtml = false,
  } = options;

  let auth;
  try {
    auth = parseAuthOptions(options);
  } catch (err) {
    return { available: true, ok: false, reason: err.message };
  }

  const pw = loadPlaywrightCore();
  if (!pw) {
    return { available: false, ok: false, reason: '未安装 playwright-core' };
  }
  const executablePath = auth.authMode === 'cdp-reuse' ? null : findChromeExecutable();
  if (auth.authMode !== 'cdp-reuse' && !executablePath) {
    return { available: false, ok: false, reason: '未检测到本机 Chrome/Chromium 可执行文件' };
  }

  let session = null;
  let capturedStorageState = null;
  let savedStorageStatePath = null;
  try {
    session = await acquireBrowserSession(pw, executablePath, {
      viewport,
      auth,
      proxy: options.proxy || null,
      targetUrl,
    });
    const { context, page } = session;
    page.setDefaultTimeout(timeoutMs);

    // 统一底座：挂载 Playwright 网络层被动嗅探器（零额外请求收集 font/stylesheet/script/svg/image/lottie）
    const networkSniffer = createNetworkAssetSniffer();
    networkSniffer.attach(page);

    const response = await page.goto(targetUrl, {
      waitUntil: 'domcontentloaded',
      timeout: timeoutMs,
    });

    if (auth.authMode === 'interactive-login') {
      await waitForInteractiveLogin(page, targetUrl, auth.loginTimeoutMs);
      // 登录后若当前页不是目标页，再导航回目标页确保采集目标路由
      const curAfterLogin = page.url();
      if (curAfterLogin !== targetUrl && looksLikeLoginWall(curAfterLogin, await page.title().catch(() => ''), {})) {
        await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: timeoutMs }).catch(() => {});
      }
      capturedStorageState = await context.storageState().catch(() => null);
      if (capturedStorageState) {
        // 默认持久化到系统临时目录（0600 权限，绝不放仓库内），防止后续任意步骤报错导致用户反复重新登录
        const targetStateFile = auth.saveStorageState || buildDefaultTempAuthPath(targetUrl);
        fs.mkdirSync(path.dirname(targetStateFile), { recursive: true });
        fs.writeFileSync(targetStateFile, JSON.stringify(capturedStorageState, null, 2) + '\n', {
          encoding: 'utf8',
          mode: 0o600,
        });
        savedStorageStatePath = targetStateFile;
      }
    } else {
      const status = response ? response.status() : 0;
      if (status >= 400) {
        return {
          available: true,
          ok: false,
          status,
          authMode: auth.authMode,
          reason: `浏览器访问目标页面返回 HTTP ${status}`,
        };
      }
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

    // 隐藏常见 Cookie Consent / 隐私浮层与自动弹出的非模态推广引导浮层，防止污染基准截图与交互探测
    await dismissCookieBanners(page);
    await dismissPromotionalOverlays(page);
    await page.waitForTimeout(120);

    // 检测是否停留在登录墙
    const loginSignals = await page
      .evaluate(() => ({
        title: document.title || '',
        hasPasswordInput: Boolean(document.querySelector('input[type="password"]')),
        visibleTextLength: document.body && document.body.innerText ? document.body.innerText.trim().length : 0,
      }))
      .catch(() => ({ title: '', hasPasswordInput: false, visibleTextLength: 0 }));
    const loginWallDetected = looksLikeLoginWall(page.url(), loginSignals.title, loginSignals);

    let renderedHtml = null;
    let renderedCssChunks = [];
    if (captureHtml || auth.authMode !== 'anonymous') {
      renderedHtml = await page.content().catch(() => null);
      renderedCssChunks = await page
        .evaluate(() => {
          const chunks = [];
          for (const sheet of Array.from(document.styleSheets || [])) {
            try {
              const rules = Array.from(sheet.cssRules || []).map((r) => r.cssText).join('\n');
              if (rules) chunks.push(rules);
            } catch {
              // 跨域 stylesheet 不可读时跳过
            }
          }
          return chunks.slice(0, 8);
        })
        .catch(() => []);
    }

    // 采集桌面端首屏与整页参考截图
    if (screenshotPath) {
      fs.mkdirSync(path.dirname(screenshotPath), { recursive: true });
      await page.screenshot({ path: screenshotPath, fullPage: false }).catch(() => {});
    }
    if (fullPageScreenshotPath) {
      fs.mkdirSync(path.dirname(fullPageScreenshotPath), { recursive: true });
      await page.screenshot({ path: fullPageScreenshotPath, fullPage: true }).catch(() => {});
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

      function blendOnBg(fg, bg) {
        if (!fg) return bg || { r: 0, g: 0, b: 0, a: 1 };
        const a = typeof fg.a === 'number' ? Math.max(0, Math.min(1, fg.a)) : 1;
        if (a >= 0.999) return { r: fg.r, g: fg.g, b: fg.b, a: 1 };
        const b = bg || { r: 255, g: 255, b: 255, a: 1 };
        return {
          r: Math.round(fg.r * a + b.r * (1 - a)),
          g: Math.round(fg.g * a + b.g * (1 - a)),
          b: Math.round(fg.b * a + b.b * (1 - a)),
          a: 1,
        };
      }

      function resolveBodyForegroundHex(rawFg, bgRgba, darkMode) {
        const blended = blendOnBg(rawFg || { r: 0, g: 0, b: 0, a: 1 }, bgRgba);
        let hex = rgbToHex(blended);
        const isPureExtreme = (!darkMode && hex === '#000000') || (darkMode && hex === '#ffffff');
        if (isPureExtreme) {
          const scopeRoot = document.querySelector('main') || document.body;
          const fgCounts = new Map();
          const nodes = scopeRoot ? Array.from(scopeRoot.querySelectorAll('h1, h2, h3, p, span, a, li, td, div')) : [];
          let sampled = 0;
          for (const el of nodes) {
            if (sampled >= 220) break;
            if (!isVisible(el)) continue;
            const txt = (el.textContent || '').trim();
            if (!txt || txt.length > 240) continue;
            const hasDirectText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim().length >= 2);
            if (!hasDirectText) continue;
            sampled++;
            const c = parseRgba(getComputedStyle(el).color);
            if (!c || c.a < 0.35) continue;
            const eff = blendOnBg(c, getEffectiveBg(el));
            const effHex = rgbToHex(eff);
            if ((!darkMode && effHex === '#000000') || (darkMode && effHex === '#ffffff')) continue;
            const effHsl = rgbToHsl(eff);
            const isHighContrastBody = darkMode
              ? effHsl.l >= 68 && effHsl.l <= 96 && effHsl.s <= 30
              : effHsl.l >= 5 && effHsl.l <= 40 && effHsl.s <= 30;
            if (!isHighContrastBody) continue;
            const weight = Math.min(4, Math.ceil(txt.length / 12));
            fgCounts.set(effHex, (fgCounts.get(effHex) || 0) + weight);
          }
          if (fgCounts.size > 0) {
            hex = Array.from(fgCounts.entries()).sort((a, b) => b[1] - a[1])[0][0];
          }
        }
        return hex;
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
      const isDarkDefault = bodyBgHsl.l <= 22;
      const rawBodyFgRgba = parseRgba(bodyCs.color) || { r: 0, g: 0, b: 0, a: 1 };
      const bodyFgRgba = blendOnBg(rawBodyFgRgba, bodyBgRgba);
      const bodyFgHex = resolveBodyForegroundHex(rawBodyFgRgba, bodyBgRgba, isDarkDefault);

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

        // 真实可见搜索框判定（支持中英文搜索输入框、搜索图标触发按钮以及 Quick Find / ⌘K 命令面板触发器）
        const searchInputs = Array.from(
          headerEl.querySelectorAll(
            'input[type="search"], input[type="text"], input:not([type]), [role="search"], button[aria-label*="search" i], a[aria-label*="search" i], [role="button"][aria-label*="search" i], button, [role="button"]'
          )
        ).filter((el) => {
          if (!isVisible(el)) return false;
          const r = el.getBoundingClientRect();
          const isInput = el.tagName === 'INPUT';
          if (isInput) {
            const t = (el.getAttribute('type') || 'text').toLowerCase();
            if (['hidden', 'checkbox', 'radio', 'password', 'submit', 'button'].includes(t)) return false;
            const meta = [
              t,
              el.getAttribute('placeholder') || '',
              el.getAttribute('aria-label') || '',
              el.getAttribute('name') || '',
              el.getAttribute('id') || '',
            ].join(' ');
            const looksLikeSearchInput =
              t === 'search' ||
              /search|find|query|keyword|搜|查找/i.test(meta) ||
              Boolean(el.closest('[role="search"], form'));
            if (!looksLikeSearchInput) return false;
          }
          const isExplicitSearch =
            isInput ||
            el.getAttribute('role') === 'search' ||
            /search|find|搜|查找/i.test(el.getAttribute('aria-label') || '');
          if (!isExplicitSearch) {
            const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
            if (!/(?:quick\s*find|search|搜索|查找)/i.test(txt) && !/(?:⌘\s*K|Ctrl\s*\+\s*K)/i.test(txt)) {
              return false;
            }
            if (txt.length > 48) return false;
          }
          const minW = isInput ? 60 : 16;
          const minH = isInput ? 14 : 16;
          return r.width >= minW && r.height >= minH && r.top >= hRect.top - 6 && r.bottom <= hRect.bottom + 6;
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

        // --- 无损自包含 SVG Logo 提取（剔除隐藏图层与通用/业务 UI 图标，固化真实渲染色）---
        const headerLeftLimit = hRect.left + hRect.width * 0.38;
        const UI_ICON_NOISE_RE =
          /\b(?:search|magnif|find|close|dismiss|chevron|caret|arrow|bell|notif|help|question|setting|gear|cog|menu|hamburger|sidebar|collapse|expand|toggle|theme|sun|moon|globe|lang|plus|add|user|avatar|profile|filter|sort|star|eye|watch|fork|branch|issue|pull|wiki|bookmark|heart|like|share|copy|edit|pencil|delete|trash|download|upload|link|external|lock|unlock|shield|check|info|warn|alert|error|spinner|loading|refresh|sync|mail|inbox|message|chat|comment|folder|file|play|pause|more|dots|ellipsis)\b|icon-(?:star|eye|watch|fork|search|close|menu|bell|user|setting|plus|edit|trash|share|copy|check|lock|shield|git|branch|issue|pull)|搜索|查找|关闭|菜单|通知|设置|帮助|收藏|星标|关注|克隆|分支|消息|评论|分享|复制|编辑|删除/i;
        const ICON_LIBRARY_CLASS_RE =
          /\b(?:iconify|iconify--[a-z0-9_-]+|lucide-[a-z0-9_-]+|icon-[a-z0-9_-]+|fa-[a-z0-9_-]+|el-icon|anticon|ri-[a-z0-9_-]+|tabler-icon|heroicon)\b/i;
        const BRAND_HINT_RE = /(?:logo|brand|wordmark)/i;
        const ACTION_TEXT_RE = /^(?:star|unstar|watch|unwatch|fork|search|login|sign\s*in|sign\s*up|收藏|星标|关注|克隆|搜索|登录|注册|\d+(?:\.\d+)?[kKmM]?)$/i;

        // 检测导航栏左上角是否已存在显式可见品牌 <img>（如 <a href="/"><img alt="gitee logo" .../></a>）
        const hasExplicitHeaderBrandImg = Array.from(headerEl.querySelectorAll('img')).some((img) => {
          if (!isVisible(img)) return false;
          const r = img.getBoundingClientRect();
          if (r.top >= 120 || r.left >= headerLeftLimit || (r.width < 20 && r.height < 20)) return false;
          const meta = `${img.getAttribute('alt') || ''} ${img.className || ''} ${img.currentSrc || img.getAttribute('src') || ''}`.toLowerCase();
          if (UI_ICON_NOISE_RE.test(meta)) return false;
          const anchor = img.closest('a');
          const href = anchor ? (anchor.getAttribute('href') || '').trim() : '';
          return (
            BRAND_HINT_RE.test(meta) ||
            href === '/' ||
            href === './' ||
            (window.location && (href === window.location.origin || href === `${window.location.origin}/`))
          );
        });

        const isLikelyUiIcon = (svg) => {
          const ownMeta = [
            svg.getAttribute('id') || '',
            svg.getAttribute('class') || '',
            svg.getAttribute('aria-label') || '',
            svg.getAttribute('data-icon') || '',
            svg.getAttribute('data-testid') || '',
          ].join(' ');
          const hasExplicitBrand = BRAND_HINT_RE.test(ownMeta);
          if (hasExplicitBrand && !UI_ICON_NOISE_RE.test(ownMeta)) return false;
          // 命中通用图标库类名（如 iconify--gitee icon-star / lucide-star / icon-eye）一律视为业务 UI 图标
          if (ICON_LIBRARY_CLASS_RE.test(ownMeta) && !hasExplicitBrand) return true;
          if (UI_ICON_NOISE_RE.test(ownMeta)) return true;

          // 排除搜索框、输入框容器及通用动作按钮内的图标（如搜索放大镜、Star/Watch/Fork 按钮）
          if (svg.closest('[role="search"], form[role="search"], [class*="search" i], [id*="search" i]')) {
            return true;
          }
          const nearInteractive = svg.closest('button, a, label, [role="button"], [role="combobox"]');
          if (nearInteractive) {
            if (nearInteractive.querySelector('input, textarea')) return true;
            const pMeta = [
              nearInteractive.getAttribute('class') || '',
              nearInteractive.getAttribute('id') || '',
              nearInteractive.getAttribute('aria-label') || '',
              nearInteractive.getAttribute('title') || '',
              nearInteractive.getAttribute('data-testid') || '',
            ].join(' ');
            const parentHasBrand = BRAND_HINT_RE.test(pMeta);
            if (!parentHasBrand && UI_ICON_NOISE_RE.test(pMeta)) return true;
            const nearText = (nearInteractive.textContent || '').replace(/\s+/g, ' ').trim();
            if (!parentHasBrand && nearText && nearText.split(/\s+/).some((tok) => ACTION_TEXT_RE.test(tok))) {
              return true;
            }
          }

          // 无任何品牌标识的小尺寸正方形图标（<= 20x20），若既不在首页品牌链接内、或顶栏已有品牌 <img>，一律排除
          const r = svg.getBoundingClientRect();
          const anchor = svg.closest('a');
          const href = anchor ? (anchor.getAttribute('href') || '').trim() : '';
          const isHomeAnchor =
            href === '/' ||
            href === './' ||
            (window.location && (href === window.location.origin || href === `${window.location.origin}/`)) ||
            /^https?:\/\/[^/]+\/?$/.test(href);
          if (hasExplicitHeaderBrandImg && !hasExplicitBrand && !(anchor && BRAND_HINT_RE.test(`${anchor.className || ''} ${anchor.id || ''} ${anchor.getAttribute('aria-label') || ''}`))) {
            return true;
          }
          if (!hasExplicitBrand && r.width <= 20 && r.height <= 20 && !isHomeAnchor) {
            return true;
          }
          return false;
        };

        const scoreLogoCandidate = (svg) => {
          const r = svg.getBoundingClientRect();
          let score = 0;
          const chainMeta = [
            svg.getAttribute('id') || '',
            svg.getAttribute('class') || '',
            svg.getAttribute('aria-label') || '',
            svg.parentElement ? `${svg.parentElement.getAttribute('class') || ''} ${svg.parentElement.getAttribute('aria-label') || ''}` : '',
          ].join(' ');
          if (BRAND_HINT_RE.test(chainMeta)) score += 60;
          const anchor = svg.closest('a');
          if (anchor) {
            const href = (anchor.getAttribute('href') || '').trim();
            if (href === '/' || href === './' || /^https?:\/\/[^/]+\/?$/.test(href) || /dashboard|home|workspace/i.test(href)) {
              score += 35;
            } else {
              score += 15;
            }
          }
          if (r.width / Math.max(1, r.height) >= 1.6) score += 25; // 横向 wordmark 标志
          if (r.left < 160 && r.top < 88) score += 20;
          if (r.width >= 24 || r.height >= 24) score += 10;
          return score;
        };

        const rawHeaderCandidates = Array.from(
          headerEl.querySelectorAll('a svg, [class*="logo" i] svg, [class*="brand" i] svg, svg[id*="logo" i], svg[aria-label*="logo" i], svg[aria-label*="wordmark" i]')
        );
        // 兼容侧边栏架构（如 B 端工作台 Logo 位于左侧 <aside> 顶部而非 header 内）
        const sidebarLogoRoots = Array.from(document.querySelectorAll('aside, [role="navigation"]')).filter((el) => {
          if (!isVisible(el)) return false;
          const r = el.getBoundingClientRect();
          return r.left < 80 && r.top < 120 && r.width >= 48 && r.width <= 360;
        });
        const rawSidebarCandidates = sidebarLogoRoots.flatMap((root) =>
          Array.from(
            root.querySelectorAll('a svg, [class*="logo" i] svg, [class*="brand" i] svg, svg[id*="logo" i], svg[aria-label*="logo" i], svg[aria-label*="wordmark" i]')
          )
        );

        const logoCandidates = [...rawHeaderCandidates, ...rawSidebarCandidates]
          .filter((svg) => {
            if (!isVisible(svg)) return false;
            if (isLikelyUiIcon(svg)) return false;
            const r = svg.getBoundingClientRect();
            return r.top < 120 && r.left < headerLeftLimit && r.width >= 14 && r.width <= 320 && r.height >= 10 && r.height <= 80;
          })
          .sort((a, b) => scoreLogoCandidate(b) - scoreLogoCandidate(a));

        // 去重并按最高置信度保留属于同一品牌链接（或最左上角品牌容器）的 SVG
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
      const styledButtonRadiusSamples = [];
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
        const normRad = isPill ? 9999 : Math.round(radPx);
        buttonRadiusSamples.push(normRad);
        if (hasFilledBg || hasVisibleBorder) {
          styledButtonRadiusSamples.push(normRad);
        }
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

      let modeButtonRadius =
        styledButtonRadiusSamples.length > 0
          ? pickMode(styledButtonRadiusSamples)
          : pickMode(buttonRadiusSamples);
      if (modeButtonRadius === 0) {
        const positiveButtonSamples = styledButtonRadiusSamples.filter((v) => v > 0);
        const positiveInputSamples = inputRadiusSamples.filter((v) => v > 0);
        if (positiveButtonSamples.length > 0) {
          modeButtonRadius = pickMode(positiveButtonSamples);
        } else if (positiveInputSamples.length > 0) {
          modeButtonRadius = pickMode(positiveInputSamples);
        }
      }
      const modeButtonHeight = pickMode(buttonHeightSamples);
      const modeInputHeight = pickMode(inputHeightSamples);
      const modeCardRadius = pickMode(cardRadiusSamples);

      // --- 1.1 Typography 全阶梯实测（h1/h2/h3/p/label/small 字号、字重、行高、字距）---
      function measureTextRole(selector, { minPx = 10, maxPx = 96, limit = 40 } = {}) {
        const sizeSamples = [];
        const weightSamples = [];
        const lhSamples = [];
        const lsSamples = [];
        const els = Array.from(document.querySelectorAll(selector)).slice(0, limit);
        for (const el of els) {
          if (!isVisible(el)) continue;
          const txt = (el.textContent || '').trim();
          if (txt.length < 2) continue;
          const cs = getComputedStyle(el);
          const fs = Math.round(parseFloat(cs.fontSize) || 0);
          if (fs < minPx || fs > maxPx) continue;
          sizeSamples.push(fs);
          const fw = parseInt(cs.fontWeight, 10);
          if (fw >= 300 && fw <= 900) weightSamples.push(fw);
          const lh = parseFloat(cs.lineHeight);
          if (lh > 0 && fs > 0) {
            const ratio = Number((lh / fs).toFixed(2));
            if (ratio >= 1.0 && ratio <= 2.2) lhSamples.push(ratio);
          }
          if (cs.letterSpacing && cs.letterSpacing !== 'normal') {
            const ls = parseFloat(cs.letterSpacing);
            if (!Number.isNaN(ls) && Math.abs(ls) <= 4) {
              lsSamples.push(`${Number(ls.toFixed(2))}px`);
            }
          }
        }
        const sz = pickMode(sizeSamples);
        const wt = pickMode(weightSamples);
        const lh = pickMode(lhSamples);
        const ls = pickMode(lsSamples);
        return {
          fontSize: sz !== null ? `${sz}px` : null,
          fontWeight: wt !== null ? String(wt) : null,
          lineHeight: lh !== null ? String(lh) : null,
          letterSpacing: ls || null,
          sampleCount: sizeSamples.length,
        };
      }

      const typoH1 = measureTextRole('main h1, h1', { minPx: 24, maxPx: 96, limit: 12 });
      const typoH2 = measureTextRole('main h2, h2', { minPx: 18, maxPx: 64, limit: 24 });
      const typoH3 = measureTextRole('main h3, h3', { minPx: 15, maxPx: 40, limit: 32 });
      const typoBody = measureTextRole('main p, p', { minPx: 13, maxPx: 22, limit: 60 });
      const typoLabel = measureTextRole('button, nav a, label', { minPx: 11, maxPx: 18, limit: 60 });
      const typoCaption = measureTextRole('small, figcaption, time, footer a', { minPx: 10, maxPx: 15, limit: 40 });
      const bodyFontSizePx = Math.round(parseFloat(bodyCs.fontSize) || 0);
      const dispPx = typoH1.fontSize ? parseInt(typoH1.fontSize, 10) : 0;
      const headPx = typoH2.fontSize ? parseInt(typoH2.fontSize, 10) : 0;
      const titlePx = typoH3.fontSize ? parseInt(typoH3.fontSize, 10) : 0;
      // 防止营销页巨型 h2 与 h1 撞车（同为 56px）导致常规页面 text-heading 过大
      let resolvedHeading = typoH2.fontSize;
      if (dispPx >= 40 && headPx >= dispPx - 4) {
        const midHeading = measureTextRole('main h2, h2, main h3, h3', { minPx: 22, maxPx: 38, limit: 24 });
        const fallbackPx = Math.max(24, Math.min(36, Math.round(dispPx * 0.56)));
        resolvedHeading = midHeading.fontSize || `${Math.max(fallbackPx, titlePx ? titlePx + 6 : 28)}px`;
      }
      const typography = {
        textDisplay: typoH1.fontSize,
        textHeading: resolvedHeading,
        textTitle: typoH3.fontSize,
        textBody: typoBody.fontSize || (bodyFontSizePx >= 13 && bodyFontSizePx <= 20 ? `${bodyFontSizePx}px` : null),
        textLabel: typoLabel.fontSize,
        textCaption: typoCaption.fontSize,
        emphasisWeight: typoH1.fontWeight || typoH2.fontWeight || typoH3.fontWeight || null,
        mediumWeight: typoLabel.fontWeight || null,
        bodyLineHeight: typoBody.lineHeight,
        headingLineHeight: typoH1.lineHeight || typoH2.lineHeight || null,
        headingLetterSpacing: typoH1.letterSpacing || typoH2.letterSpacing || null,
        roles: { h1: typoH1, h2: typoH2, h3: typoH3, body: typoBody, label: typoLabel, caption: typoCaption },
      };

      // --- 1.2 Spacing & Size 实测（主容器最大宽 / 卡片内边距 / 区块留白）---
      const containerWidthSamples = [];
      const cardPaddingSamples = [];
      const sectionPaddingSamples = [];
      const borderWidthSamples = [];
      const popoverRadiusSamples = [];

      const containerCandidates = Array.from(document.querySelectorAll('main > div, main section > div, header > div')).slice(0, 120);
      for (const el of containerCandidates) {
        if (!isVisible(el)) continue;
        const cs = getComputedStyle(el);
        const mw = parseFloat(cs.maxWidth);
        if (!Number.isNaN(mw) && mw >= 960 && mw <= 1600) {
          containerWidthSamples.push(Math.round(mw));
        } else {
          const r = el.getBoundingClientRect();
          if (r.width >= 960 && r.width <= 1440 && r.left >= 24 && Math.abs((vw - r.right) - r.left) <= 24) {
            containerWidthSamples.push(Math.round(r.width / 8) * 8);
          }
        }
      }

      const cardCandidates = Array.from(document.querySelectorAll('main article, main [data-slot="card"], main section div')).slice(0, 260);
      for (const el of cardCandidates) {
        if (!isVisible(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 180 || r.width > 640 || r.height < 80 || r.height > 1200) continue;
        const cs = getComputedStyle(el);
        const bw = parseFloat(cs.borderTopWidth) || 0;
        const bgRgba = parseRgba(cs.backgroundColor);
        const hasShadow = Boolean(cs.boxShadow && cs.boxShadow !== 'none');
        const hasSurface = bw >= 0.5 || hasShadow || (bgRgba && bgRgba.a >= 0.85 && rgbToHex(bgRgba) !== bodyBgHex);
        if (!hasSurface) continue;
        const pad = Math.round(parseFloat(cs.paddingLeft) || parseFloat(cs.paddingTop) || 0);
        if (pad >= 12 && pad <= 48) cardPaddingSamples.push(pad);
        if (bw >= 0.5 && bw <= 3) borderWidthSamples.push(Number(bw.toFixed(1)));
      }

      const sectionCandidates = Array.from(document.querySelectorAll('main section, main > div')).slice(0, 40);
      for (const el of sectionCandidates) {
        if (!isVisible(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.width < vw * 0.6 || r.height < 100) continue;
        const cs = getComputedStyle(el);
        const pt = Math.round(parseFloat(cs.paddingTop) || 0);
        if (pt >= 24 && pt <= 128) sectionPaddingSamples.push(pt);
      }

      const popoverCandidates = Array.from(document.querySelectorAll('[role="dialog"], [role="menu"], [data-slot="popover"], dialog, nav [class*="rounded"]')).slice(0, 40);
      for (const el of popoverCandidates) {
        const cs = getComputedStyle(el);
        const rad = Math.round(parseFloat(cs.borderTopLeftRadius) || 0);
        if (rad >= 4 && rad <= 24) popoverRadiusSamples.push(rad);
      }

      const modeContainerMaxWidth = pickMode(containerWidthSamples);
      const modePaddingCard = pickMode(cardPaddingSamples);
      const modePaddingPage = pickMode(sectionPaddingSamples);
      const modeBorderWidth = pickMode(borderWidthSamples);
      const modePopoverRadius = pickMode(popoverRadiusSamples);

      // --- 1.3 Elevation 实测（扫描卡片/悬浮面板/吸顶栏/弹窗真实 boxShadow 分级，自动清洗全零透明占位层）---
      function cleanBoxShadow(raw) {
        if (!raw || raw === 'none') return '';
        const layers = [];
        let buf = '';
        let depth = 0;
        for (let i = 0; i < raw.length; i++) {
          const ch = raw[i];
          if (ch === '(') depth++;
          else if (ch === ')') depth = Math.max(0, depth - 1);
          if (ch === ',' && depth === 0) {
            layers.push(buf.trim());
            buf = '';
          } else {
            buf += ch;
          }
        }
        if (buf.trim()) layers.push(buf.trim());
        const kept = layers.filter((layer) => {
          if (!layer || layer === 'none') return false;
          // 剔除透明占位层（如 rgba(0, 0, 0, 0) / transparent）
          if (/rgba\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*0(?:\.0+)?\s*\)|transparent/i.test(layer)) {
            return false;
          }
          // 剔除全 0px 无偏移无模糊无扩展的无效层
          const pxNums = Array.from(layer.matchAll(/(-?[\d.]+)px/g)).map((m) => Math.abs(parseFloat(m[1]) || 0));
          if (pxNums.length > 0 && pxNums.every((n) => n === 0)) return false;
          return true;
        });
        return kept.join(', ');
      }

      const shadowMap = new Map();
      const shadowEls = Array.from(document.querySelectorAll('header, article, section, dialog, [role="dialog"], [role="menu"], button, div')).slice(0, 320);
      for (const el of shadowEls) {
        if (!isVisible(el)) continue;
        const cs = getComputedStyle(el);
        const sh = cleanBoxShadow(String(cs.boxShadow || '').trim());
        if (!sh || sh === 'none') continue;
        // 忽略纯 0px 模糊的描边环（inset 或 0px 0px 0px）
        const blurMatches = Array.from(sh.matchAll(/(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px/g));
        if (blurMatches.length === 0) continue;
        const maxBlur = Math.max(...blurMatches.map((m) => parseFloat(m[3]) || 0));
        const maxY = Math.max(...blurMatches.map((m) => Math.abs(parseFloat(m[2]) || 0)));
        if (maxBlur < 1 && maxY < 1) continue;
        const score = maxBlur + maxY * 1.5;
        const prev = shadowMap.get(sh);
        shadowMap.set(sh, { count: (prev ? prev.count : 0) + 1, score });
      }
      const rankedShadows = Array.from(shadowMap.entries())
        .map(([value, info]) => ({ value, count: info.count, score: info.score }))
        .sort((a, b) => a.score - b.score);
      const lowCandidates = rankedShadows.filter((s) => s.score <= 10);
      const medCandidates = rankedShadows.filter((s) => s.score > 10 && s.score <= 28);
      const highCandidates = rankedShadows.filter((s) => s.score > 28);
      const pickBestShadow = (arr) => (arr.length > 0 ? [...arr].sort((a, b) => b.count - a.count)[0].value : null);
      const elevation = {
        shadowLow: pickBestShadow(lowCandidates),
        shadowMed: pickBestShadow(medCandidates),
        shadowHigh: pickBestShadow(highCandidates),
        sampleCount: rankedShadows.length,
      };

      // --- 1.4 Icons 实测（页面可见小尺寸 SVG 图标默认尺寸与描边粗细）---
      const iconSizeSamples = [];
      const iconStrokeSamples = [];
      let visibleIconCount = 0;
      const svgEls = Array.from(document.querySelectorAll('svg')).slice(0, 240);
      for (const svg of svgEls) {
        if (!isVisible(svg)) continue;
        const r = svg.getBoundingClientRect();
        // 仅统计 12px–32px 的标准 UI 图标，排除 Logo 与大型插画
        if (r.width < 12 || r.width > 32 || r.height < 12 || r.height > 32) continue;
        if (Math.abs(r.width - r.height) > 6) continue;
        visibleIconCount++;
        iconSizeSamples.push(Math.round(r.width));
        const strokeEl = svg.querySelector('[stroke-width]') || svg.querySelector('path, line, circle, polyline, rect');
        if (strokeEl) {
          const swAttr = strokeEl.getAttribute('stroke-width') || svg.getAttribute('stroke-width');
          const swVal = parseFloat(swAttr || getComputedStyle(strokeEl).strokeWidth || '0');
          if (swVal >= 0.75 && swVal <= 3) {
            iconStrokeSamples.push(Number(swVal.toFixed(2)));
          }
        }
      }
      const modeIconMd = pickMode(iconSizeSamples);
      const modeIconStroke = pickMode(iconStrokeSamples);
      const icons = {
        iconMd: modeIconMd !== null ? `${modeIconMd}px` : null,
        iconStrokeWidth: modeIconStroke !== null ? String(modeIconStroke) : null,
        visibleIconCount,
      };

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

      // --- 真实页面业务区块扫描（供阶段 2 AI 针对性抽象真实 Blocks & Templates）---
      const pageSections = [];
      const mainRoot = document.querySelector('main') || document.body;
      let rawSectionEls = Array.from(mainRoot.querySelectorAll(':scope > section, :scope > div > section, :scope > article, astro-island section'));
      if (rawSectionEls.length < 2) {
        rawSectionEls = Array.from(mainRoot.children).filter(
          (el) => !['HEADER', 'FOOTER', 'NAV', 'SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName)
        );
      }
      const getCleanText = (node) => {
        if (!node) return '';
        const cloned = node.cloneNode(true);
        cloned.querySelectorAll('script, style, noscript').forEach((n) => n.remove());
        return (cloned.textContent || '').replace(/\s+/g, ' ').trim();
      };
      // 展平仅有单一容器包裹的顶层节点（高度门槛放宽至 36px，确保紧凑 toolbar-bar 不被提前过滤）
      const flatSectionEls = [];
      for (const el of rawSectionEls) {
        if (!isVisible(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.height < 36 || r.width < 320) continue;
        const innerSections = Array.from(el.querySelectorAll(':scope > section'));
        if (innerSections.length >= 2 && el.tagName === 'DIV') {
          for (const s of innerSections) flatSectionEls.push(s);
        } else if (rawSectionEls.length === 1 && el.tagName === 'DIV') {
          const directBlocks = Array.from(el.children).filter((ch) => {
            if (!isVisible(ch)) return false;
            if (['HEADER', 'FOOTER', 'SCRIPT', 'STYLE', 'NOSCRIPT'].includes(ch.tagName)) return false;
            const cr = ch.getBoundingClientRect();
            return cr.width >= 320 && cr.height >= 36;
          });
          if (directBlocks.length >= 2) {
            for (const b of directBlocks) flatSectionEls.push(b);
          } else {
            flatSectionEls.push(el);
          }
        } else {
          flatSectionEls.push(el);
        }
      }

      for (const sec of flatSectionEls) {
        if (!isVisible(sec)) continue;
        const r = sec.getBoundingClientRect();
        if (r.height < 36 || r.width < 320) continue;
        // 跳过纯顶栏公告提示条本身，不把它误标成首个业务区块
        if (sec.matches('[role="alert"], .ant-alert, [class*="announcement" i], [class*="notice-bar" i]') && r.height < 90) {
          continue;
        }

        const headingEl = sec.querySelector('h1, h2, h3');
        const heading = headingEl ? getCleanText(headingEl).slice(0, 120) : null;
        const paraEl = Array.from(sec.querySelectorAll('p')).find((p) => {
          if (!isVisible(p)) return false;
          const t = getCleanText(p);
          return t.length >= 16 && t !== heading;
        });
        const subheading = paraEl ? getCleanText(paraEl).slice(0, 180) : null;

        const hasTable = Array.from(sec.querySelectorAll('table, [role="table"]')).some(isVisible);
        const hasTabs = Array.from(sec.querySelectorAll('[role="tablist"], [data-slot="tabs"], .ant-tabs')).some(isVisible);
        const hasAccordion = Array.from(sec.querySelectorAll('details, button[aria-expanded]')).filter(isVisible).length >= 2;
        const hasForm = Array.from(sec.querySelectorAll('form, input[type="email"], input[type="text"], textarea')).some(isVisible);

        const ctaTexts = [];
        for (const btn of Array.from(sec.querySelectorAll('a, button, [role="button"]'))) {
          if (!isVisible(btn)) continue;
          const br = btn.getBoundingClientRect();
          if (br.width < 44 || br.height < 24 || br.height > 72) continue;
          const txt = (btn.textContent || '').replace(/\s+/g, ' ').trim();
          if (txt.length >= 2 && txt.length <= 40 && !ctaTexts.includes(txt)) {
            ctaTexts.push(txt);
            if (ctaTexts.length >= 5) break;
          }
        }

        // 统计子卡片/列网格特征
        const subHeadings = Array.from(sec.querySelectorAll('h2, h3, h4'))
          .filter((h) => h !== headingEl && isVisible(h))
          .map((h) => (h.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 64))
          .filter(Boolean);
        const uniqueSubHeadings = [...new Set(subHeadings)].slice(0, 8);

        let maxGridCols = 1;
        for (const g of [sec, ...Array.from(sec.querySelectorAll('div, ul')).slice(0, 40)]) {
          if (!isVisible(g)) continue;
          const gcs = getComputedStyle(g);
          if (gcs.display.includes('grid') && gcs.gridTemplateColumns && gcs.gridTemplateColumns !== 'none') {
            const cols = gcs.gridTemplateColumns.split(/\s+/).filter((t) => t && t !== '0px').length;
            if (cols >= 2 && cols <= 6 && cols > maxGridCols) maxGridCols = cols;
          }
        }

        const secText = (sec.textContent || '').slice(0, 1200);
        const hasPricePattern = /\$\s*\d+|\/\s*(?:mo|month|year)|free\s+plan|enterprise/i.test(secText);
        const secBgRgba = parseRgba(getComputedStyle(sec).backgroundColor);
        const secBgHex = secBgRgba && secBgRgba.a >= 0.8 ? rgbToHex(secBgRgba) : bodyBgHex;
        const secBgHsl = secBgRgba && secBgRgba.a >= 0.8 ? rgbToHsl(secBgRgba) : bodyBgHsl;

        // 检测 B 端业务页头 + 二级 Tabs（page-header-tabs）与紧凑工具栏（toolbar-bar）
        const h1InSec = sec.querySelector('h1');
        const h1FontPx = h1InSec ? parseFloat(getComputedStyle(h1InSec).fontSize || '0') : 0;
        const hasResourcePathTitle = Boolean(
          (heading && /\S+\s*\/\s*\S+/.test(heading)) ||
            sec.querySelector('[aria-label*="breadcrumb" i], [class*="breadcrumb" i]') ||
            (heading &&
              h1FontPx <= 30 &&
              Array.from(sec.querySelectorAll('[class*="badge" i], [class*="tag" i], [data-slot="badge"]')).some(isVisible))
        );

        const navLinkEls = Array.from(
          sec.querySelectorAll('[role="tab"], .ant-tabs-tab, [data-slot="tabs-trigger"], ul[role="menu"] > li > a, ul[role="menu"] > li, nav a')
        ).filter(isVisible);
        let hasHorizontalSubNav = hasTabs;
        if (!hasHorizontalSubNav && navLinkEls.length >= 4) {
          // 检测是否存在 >= 4 个同行水平排列的二级导航项
          const rowBuckets = new Map();
          for (const el of navLinkEls) {
            const nr = el.getBoundingClientRect();
            const rowKey = Math.round(nr.top / 16);
            rowBuckets.set(rowKey, (rowBuckets.get(rowKey) || 0) + 1);
          }
          for (const cnt of rowBuckets.values()) {
            if (cnt >= 4) {
              hasHorizontalSubNav = true;
              break;
            }
          }
        }

        const compactActionBtns = Array.from(
          sec.querySelectorAll('button, [role="button"], .ant-dropdown-trigger, .el-dropdown-link')
        ).filter((b) => {
          if (!isVisible(b) || b.closest('[role="tab"]')) return false;
          const br = b.getBoundingClientRect();
          return br.height >= 22 && br.height <= 44 && br.width >= 24 && br.width <= 220;
        });
        let hasCompactActionGroup = false;
        if (compactActionBtns.length >= 2) {
          const btnRows = new Map();
          for (const b of compactActionBtns) {
            const rk = Math.round(b.getBoundingClientRect().top / 18);
            btnRows.set(rk, (btnRows.get(rk) || 0) + 1);
          }
          for (const cnt of btnRows.values()) {
            if (cnt >= 2) {
              hasCompactActionGroup = true;
              break;
            }
          }
        }

        const bizHeaderSignals =
          (hasResourcePathTitle ? 1 : 0) +
          (hasHorizontalSubNav ? 1 : 0) +
          (hasCompactActionGroup ? 1 : 0);
        const isPageHeaderTabs =
          r.top < 360 &&
          r.height >= 64 &&
          r.height <= 320 &&
          (!h1InSec || h1FontPx <= 30) &&
          bizHeaderSignals >= 2;

        const toolbarControls = Array.from(
          sec.querySelectorAll('button, [role="button"], input, select, [role="combobox"]')
        ).filter((c) => {
          if (!isVisible(c)) return false;
          const cr = c.getBoundingClientRect();
          return cr.height >= 22 && cr.height <= 48;
        });
        const isToolbarBar =
          !isPageHeaderTabs &&
          !h1InSec &&
          !hasTable &&
          r.height >= 36 &&
          r.height <= 120 &&
          toolbarControls.length >= 2;

        let kind = 'content-section';
        const isAppDashboardSurface = Boolean(sidebarEl) && (hasTable || r.height > window.innerHeight * 0.85);
        if (isPageHeaderTabs) {
          kind = 'page-header-tabs';
        } else if (isToolbarBar) {
          kind = 'toolbar-bar';
        } else if (pageSections.length === 0 && !isAppDashboardSurface && (sec.querySelector('h1') || r.top < 260)) {
          kind = 'hero';
        } else if (hasTable) {
          kind = 'comparison-table';
        } else if (hasPricePattern && (maxGridCols >= 2 || uniqueSubHeadings.length >= 3)) {
          kind = 'pricing-grid';
        } else if (/faq|frequently asked|questions/i.test(heading || '') || hasAccordion) {
          kind = 'faq';
        } else if (hasForm) {
          kind = 'form-section';
        } else if ((secBgHsl.s >= 35 || secBgHsl.l <= 18) && r.height <= 640 && ctaTexts.length > 0) {
          kind = 'cta-banner';
        } else if (maxGridCols >= 2 && uniqueSubHeadings.length >= 2) {
          kind = 'feature-grid';
        }

        const layoutHint =
          kind === 'page-header-tabs'
            ? 'header-tabs'
            : kind === 'toolbar-bar'
              ? 'toolbar-row'
              : hasTable
                ? 'table'
                : hasAccordion
                  ? 'accordion'
                  : maxGridCols >= 2
                    ? `grid-${maxGridCols}col`
                    : 'single-column';

        if (!heading && !subheading && ctaTexts.length === 0 && !hasTable && !isPageHeaderTabs && !isToolbarBar) continue;

        const secIdx = pageSections.length + 1;
        sec.setAttribute('data-mdss-section-idx', String(secIdx));
        pageSections.push({
          index: secIdx,
          tag: sec.tagName.toLowerCase(),
          kind,
          heading,
          subheading,
          bgHex: secBgHex,
          width: Math.round(r.width),
          height: Math.round(r.height),
          layoutHint,
          cardCount: uniqueSubHeadings.length,
          hasTable,
          hasTabs,
          hasAccordion,
          hasForm,
          ctaTexts,
          sampleItems: uniqueSubHeadings.slice(0, 6),
        });
      }

      // --- 真实页脚 Footer 专项实测（优先页面最底部、不在 <article>/<section> 内部的全局页脚，避免误命中卡片内小 <footer>）---
      let footerData = null;
      const allFooterCandidates = Array.from(document.querySelectorAll('footer, [role="contentinfo"]')).filter((el) => {
        if (!isVisible(el)) return false;
        const r = el.getBoundingClientRect();
        return r.height >= 48 && r.width >= vw * 0.5;
      });
      const globalFooters = allFooterCandidates.filter((el) => !el.closest('article, section'));
      const footerCandidates = globalFooters.length > 0 ? globalFooters : allFooterCandidates;
      footerCandidates.sort((a, b) => {
        const aBottom = a.getBoundingClientRect().bottom + window.scrollY;
        const bBottom = b.getBoundingClientRect().bottom + window.scrollY;
        if (Math.abs(bBottom - aBottom) > 80) return bBottom - aBottom;
        const aLinks = a.querySelectorAll('a').length;
        const bLinks = b.querySelectorAll('a').length;
        return bLinks - aLinks;
      });
      const footerEl = footerCandidates[0] || null;
      if (footerEl) {
        footerEl.setAttribute('data-mdss-global-footer', '1');
        const fRect = footerEl.getBoundingClientRect();
        const fCs = getComputedStyle(footerEl);
        const fBgRgba = parseRgba(fCs.backgroundColor);
        const fBgHex = fBgRgba && fBgRgba.a >= 0.8 ? rgbToHex(fBgRgba) : bodyBgHex;

        // 识别页脚链接分组（常见形态：每列有标题 h2/h3/h4/p/button/span + ul/div > a）
        const groups = [];
        const seenGroupTitles = new Set();
        const colCandidates = Array.from(footerEl.querySelectorAll('nav > div, div > div, section, ul')).filter((el) => {
          if (!isVisible(el)) return false;
          const links = Array.from(el.querySelectorAll(':scope > ul a, :scope > div > a, :scope > li > a, :scope > a')).filter(isVisible);
          return links.length >= 2 && links.length <= 20;
        });

        for (const col of colCandidates) {
          if (groups.length >= 8) break;
          // 查找该列标题
          const headEl = col.querySelector(':scope > h2, :scope > h3, :scope > h4, :scope > h5, :scope > p, :scope > button, :scope > span, :scope > div:first-child');
          let title = headEl && !headEl.querySelector('a') ? getCleanText(headEl) : '';
          if (!title && col.tagName === 'UL' && col.previousElementSibling) {
            title = getCleanText(col.previousElementSibling);
          }
          title = title.slice(0, 40).trim();
          // 过滤纯符号分隔符（如 "|" / "/" / "•"）以及过短的无效列标题
          if (!title || title.length < 2 || !/[a-zA-Z0-9\u4e00-\u9fa5]/.test(title) || seenGroupTitles.has(title.toLowerCase())) continue;

          const linkEls = Array.from(col.querySelectorAll('a')).filter(isVisible);
          const links = [];
          const seenLabels = new Set();
          for (const a of linkEls) {
            const label = getCleanText(a).slice(0, 48);
            const href = a.getAttribute('href') || '#';
            if (!label || label.toLowerCase() === title.toLowerCase() || seenLabels.has(label.toLowerCase())) continue;
            seenLabels.add(label.toLowerCase());
            links.push({ label, href });
            if (links.length >= 10) break;
          }
          if (links.length >= 2) {
            seenGroupTitles.add(title.toLowerCase());
            groups.push({ title, links });
          }
        }

        // Phase 4 增强：若常规带标题列不足 2 组，支持提取无 headEl 标题的多 <nav> / 纵列链接组
        if (groups.length < 2) {
          const navCols = Array.from(footerEl.querySelectorAll('nav, ul')).filter((el) => {
            if (!isVisible(el)) return false;
            // 仅取不包含其他候选 nav 的叶子纵列
            if (el.tagName === 'NAV' && el.querySelector('nav')) return false;
            const links = Array.from(el.querySelectorAll('a')).filter(isVisible);
            if (links.length < 2 || links.length > 16) return false;
            // 验证链接基本呈纵向排列（至少存在 2 个不同 y 坐标）
            const ys = new Set(links.map((a) => Math.round(a.getBoundingClientRect().top / 12)));
            return ys.size >= 2;
          });
          if (navCols.length >= 2) {
            const untitledGroups = [];
            const seenHrefSet = new Set();
            for (const col of navCols) {
              if (untitledGroups.length >= 8) break;
              const colLinks = [];
              for (const a of Array.from(col.querySelectorAll('a')).filter(isVisible)) {
                const label = getCleanText(a).slice(0, 48);
                const href = a.getAttribute('href') || '#';
                const key = `${label.toLowerCase()}|${href}`;
                if (!label || seenHrefSet.has(key)) continue;
                seenHrefSet.add(key);
                colLinks.push({ label, href });
                if (colLinks.length >= 10) break;
              }
              if (colLinks.length >= 2) {
                const headEl = col.querySelector(':scope > h2, :scope > h3, :scope > h4, :scope > h5, :scope > p, :scope > span');
                const maybeTitle = headEl && !headEl.querySelector('a') ? getCleanText(headEl).slice(0, 40).trim() : '';
                const hasValidTitle = maybeTitle.length >= 2 && /[a-zA-Z0-9\u4e00-\u9fa5]/.test(maybeTitle);
                untitledGroups.push({
                  title: hasValidTitle ? maybeTitle : '',
                  ...(!hasValidTitle ? { untitled: true } : {}),
                  links: colLinks,
                });
              }
            }
            if (untitledGroups.length >= 2 && untitledGroups.length > groups.length) {
              groups.splice(0, groups.length, ...untitledGroups);
            }
          }
        }

        // 兜底：若未分组，平铺提取页脚主链接
        const flatLinks = [];
        if (groups.length === 0) {
          const seen = new Set();
          for (const a of Array.from(footerEl.querySelectorAll('a')).filter(isVisible)) {
            const label = getCleanText(a).slice(0, 48);
            const href = a.getAttribute('href') || '#';
            if (!label || seen.has(label.toLowerCase())) continue;
            seen.add(label.toLowerCase());
            flatLinks.push({ label, href });
            if (flatLinks.length >= 16) break;
          }
        }

        // Phase 4 增强：识别页脚底部独立深底备案栏（filingBar，如 ICP / 公网安备 / 增值电信许可证）
        let filingBar = null;
        const fBgHsl = fBgRgba && fBgRgba.a >= 0.8 ? rgbToHsl(fBgRgba) : bodyBgHsl;
        const FILING_RE = /(?:ICP备|公网安备|备案|许可证|营业执照|网信算备|粤公网安备|京ICP|沪ICP|粤ICP|版权所有|©|Copyright)/i;
        const barCandidates = Array.from(footerEl.querySelectorAll('div, section')).filter((el) => {
          if (!isVisible(el) || el === footerEl) return false;
          const br = el.getBoundingClientRect();
          if (br.width < fRect.width * 0.7 || br.height < 28 || br.height > 140) return false;
          if (br.top < fRect.top + fRect.height * 0.45) return false;
          const bcs = getComputedStyle(el);
          const bBg = parseRgba(bcs.backgroundColor);
          if (!bBg || bBg.a < 0.85) return false;
          const bHsl = rgbToHsl(bBg);
          const isDarkerBand = bHsl.l <= 35 && fBgHsl.l - bHsl.l >= 12;
          const hasFilingText = FILING_RE.test(getCleanText(el));
          return isDarkerBand || (hasFilingText && rgbToHex(bBg) !== fBgHex);
        });
        if (barCandidates.length > 0) {
          barCandidates.sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom);
          const barEl = barCandidates[0];
          const barCs = getComputedStyle(barEl);
          const barBgRgba = parseRgba(barCs.backgroundColor);
          const barFgRgba = parseRgba(barCs.color);
          const barItems = [];
          const seenBarText = new Set();
          for (const a of Array.from(barEl.querySelectorAll('a')).filter(isVisible)) {
            const label = getCleanText(a).slice(0, 80);
            if (!label || seenBarText.has(label)) continue;
            seenBarText.add(label);
            barItems.push({ label, href: a.getAttribute('href') || '#' });
            if (barItems.length >= 12) break;
          }
          for (const node of Array.from(barEl.querySelectorAll('span, p, small, div')).filter(isVisible)) {
            if (node.querySelector('a') || node.children.length > 0) continue;
            const label = getCleanText(node).slice(0, 100);
            if (!label || label.length < 3 || seenBarText.has(label)) continue;
            seenBarText.add(label);
            barItems.push({ label, href: null });
            if (barItems.length >= 14) break;
          }
          if (barItems.length > 0) {
            filingBar = {
              bgHex: rgbToHex(barBgRgba),
              textHex: rgbToHex(blendOnBg(barFgRgba, barBgRgba)),
              height: Math.round(barEl.getBoundingClientRect().height),
              items: barItems,
            };
          }
        }

        // 提取底部版权与法律链接
        const allFooterTexts = Array.from(footerEl.querySelectorAll('p, span, small, div'))
          .filter((el) => isVisible(el) && el.children.length === 0)
          .map((el) => getCleanText(el))
          .filter(Boolean);
        const copyright = allFooterTexts.find((t) => /©|copyright|\b20\d{2}\b/i.test(t) && t.length <= 120) || null;

        const legalLinks = [];
        const seenLegal = new Set();
        for (const a of Array.from(footerEl.querySelectorAll('a')).filter(isVisible)) {
          const label = getCleanText(a);
          if (/privacy|terms|cookie|security|trust|legal|disclosure|sitemap|accessibility|status/i.test(label) && label.length <= 36) {
            if (!seenLegal.has(label.toLowerCase())) {
              seenLegal.add(label.toLowerCase());
              legalLinks.push({ label, href: a.getAttribute('href') || '#' });
              if (legalLinks.length >= 8) break;
            }
          }
        }

        footerData = {
          height: Math.round(fRect.height),
          bgHex: fBgHex,
          groups,
          flatLinks,
          copyright,
          legalLinks,
          ...(filingBar ? { filingBar } : {}),
        };
      }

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
          popover: modePopoverRadius !== null ? `${modePopoverRadius}px` : null,
          borderWidth: modeBorderWidth !== null ? `${modeBorderWidth}px` : null,
          isPillButton: modeButtonRadius === 9999,
        },
        sizing: {
          buttonHeight: modeButtonHeight !== null ? `${modeButtonHeight}px` : null,
          controlHeight: modeInputHeight !== null ? `${modeInputHeight}px` : null,
          containerMaxWidth: modeContainerMaxWidth !== null ? `${modeContainerMaxWidth}px` : null,
          paddingCard: modePaddingCard !== null ? `${modePaddingCard}px` : null,
          paddingPage: modePaddingPage !== null ? `${modePaddingPage}px` : null,
        },
        typography,
        elevation,
        icons,
        layout: {
          hasGlobalHeader: Boolean(headerEl),
          hasSidebar: Boolean(sidebarEl),
          hasFooter: Boolean(footerData),
          headerHeight,
          sidebarWidth: sidebarEl ? `${Math.round(sidebarEl.getBoundingClientRect().width)}px` : null,
          navAlignment,
          hasHeaderSearch,
          hasHeaderCta,
          headerNavItems,
        },
        brandLogoSvgs,
        footer: footerData,
        pageSections,
        domAudit,
        blockAudit,
      };
    });

    // 1.45 干净采集前置：先等待被动嗅探器挂起的响应体读取落定，再采集 @font-face、预拉取跨域 SVG Sprite 与静态区块快照
    await networkSniffer.flush(1500).catch(() => {});
    const fontFaces = await probeFontFaces(page, networkSniffer).catch(() => null);
    await preloadExternalSprites(page, networkSniffer).catch(() => ({}));
    const fontAuditPre = fontFaces
      ? {
          usedFamilies: (fontFaces.families || []).map((f) => f.family),
          hasCommercialFallback: Boolean(fontFaces.hasCommercialFallback),
        }
      : null;
    const sharedSvgRegistry = new Map();
    let preInteractionStaticSnapshots = [];
    try {
      preInteractionStaticSnapshots = await captureStaticSectionSnapshots(page, context, {
        sourceUrl: targetUrl,
        viewport: { width: viewport.width, height: viewport.height, deviceScaleFactor: 1 },
        snapshotsDir,
        lightMeasurement,
        fontAudit: fontAuditPre,
        svgRegistry: sharedSvgRegistry,
      });
    } catch {
      preInteractionStaticSnapshots = [];
    }

    // 1.5 主动交互态与动效实测（Motion Tokens / 顶栏 Hover 子菜单 / Hover & Active 样式差值 / Tab 键盘 Focus-visible / 滚动吸顶态）
    const interactions = {
      motion: { durationFast: null, durationNormal: null, durationPanel: null, easeSmooth: null, activeScale: null, samples: [] },
      navSubmenus: [],
      hoverStates: {
        primaryButton: null,
        secondaryButton: null,
        card: null,
        primaryHoverHex: null,
        cardHoverBorderHex: null,
        controlHoverBorderHex: null,
      },
      bySection: [],
      summary: {
        sectionsProbed: 0,
        primitivesDetected: [],
        hasContainerChildLinkage: false,
        hasTableRowHover: false,
        hasClickStateToggle: false,
        hasInputFocus: false,
      },
      focusVisible: null,
      stickyHeader: null,
      stateMatrix: null,
    };

    try {
      // (a) 全局真实 Motion Token 实测（含 durationFast / durationNormal / durationPanel / easeSmooth）
      interactions.motion = await page.evaluate(() => {
        const fastCounts = new Map();
        const normalCounts = new Map();
        const panelCounts = new Map();
        const easeCounts = new Map();
        const els = Array.from(document.querySelectorAll('button, a, [role="button"], [role="tab"], header nav a, article, [role="menu"], [role="dialog"], nav')).slice(0, 180);
        for (const el of els) {
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          const durs = String(cs.transitionDuration || '').split(',').map((s) => s.trim());
          // 保留完整 cubic-bezier(...) 函数，不被逗号劈裂
          const eases = String(cs.transitionTimingFunction || '').match(/cubic-bezier\([^)]+\)|ease-in-out|ease-out|ease-in/g) || [];
          const isPanelLike = /NAV|DIALOG|ASIDE/.test(el.tagName) || /menu|dialog|panel|drawer|popover/i.test(String(el.getAttribute('role') || el.className || ''));
          for (const d of durs) {
            const m = d.match(/^([\d.]+)(m?s)$/);
            if (!m) continue;
            const ms = m[2] === 'ms' ? Math.round(parseFloat(m[1])) : Math.round(parseFloat(m[1]) * 1000);
            if (ms >= 60 && ms <= 220) {
              const key = `${ms}ms`;
              fastCounts.set(key, (fastCounts.get(key) || 0) + 1);
            }
            if (ms >= 150 && ms <= 400) {
              const key = `${ms}ms`;
              normalCounts.set(key, (normalCounts.get(key) || 0) + 1);
            }
            if ((isPanelLike && ms >= 160 && ms <= 500) || (ms >= 220 && ms <= 500)) {
              const key = `${ms}ms`;
              panelCounts.set(key, (panelCounts.get(key) || 0) + (isPanelLike ? 3 : 1));
            }
          }
          for (const ez of eases) {
            easeCounts.set(ez, (easeCounts.get(ez) || 0) + 1);
          }
        }
        const pickTop = (map) => (map.size > 0 ? Array.from(map.entries()).sort((a, b) => b[1] - a[1])[0][0] : null);
        return {
          durationFast: pickTop(fastCounts),
          durationNormal: pickTop(normalCounts) || pickTop(fastCounts),
          durationPanel: pickTop(panelCounts) || pickTop(normalCounts),
          easeSmooth: pickTop(easeCounts),
          activeScale: null,
          samples: Array.from(easeCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, c]) => ({ easing: k, count: c })),
        };
      });

      // (b) 顶栏导航 Hover / Click 子菜单（Mega Menu / Dropdown）实测
      const navTriggerLabels = (lightMeasurement.layout.headerNavItems || []).slice(0, 6).map((n) => n.label);
      if (navTriggerLabels.length > 0 && lightMeasurement.layout.hasGlobalHeader) {
        for (const label of navTriggerLabels) {
          try {
            // 定位顶栏中对应文字的可见导航触发器坐标
            const triggerInfo = await page.evaluate((targetLabel) => {
              const header = document.querySelector('header, [role="banner"]');
              if (!header) return null;
              const hRect = header.getBoundingClientRect();
              const controls = Array.from(header.querySelectorAll('a, button')).filter((el) => {
                const cs = getComputedStyle(el);
                if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
                const r = el.getBoundingClientRect();
                if (r.width < 10 || r.height < 10 || r.top > hRect.bottom + 10) return false;
                const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
                return txt === targetLabel;
              });
              const el = controls[0];
              if (!el) return null;
              const r = el.getBoundingClientRect();
              return {
                cx: r.left + r.width / 2,
                cy: r.top + r.height / 2,
                headerBottom: hRect.bottom,
                hasPopupHint: Boolean(
                  el.getAttribute('aria-haspopup') ||
                  el.hasAttribute('aria-expanded') ||
                  el.querySelector('svg')
                ),
              };
            }, label);

            if (!triggerInfo || !triggerInfo.hasPopupHint) continue;

            // 先记录 hover 前全局所有可见链接（用于精确计算 hover 后新展开的子菜单链接差集）
            const beforeHrefSet = await page.evaluate(() => {
              const s = [];
              for (const a of Array.from(document.querySelectorAll('a[href]'))) {
                const cs = getComputedStyle(a);
                const r = a.getBoundingClientRect();
                if (cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.1 && r.width > 10 && r.height > 10 && r.top >= 0 && r.top < window.innerHeight) {
                  const txt = (a.textContent || '').replace(/\s+/g, ' ').trim();
                  s.push(`${a.getAttribute('href')}|${txt.slice(0, 40)}`);
                }
              }
              return s;
            });

            await page.mouse.move(triggerInfo.cx, triggerInfo.cy);
            await page.waitForTimeout(420);

            const extractOpenPanel = async (prevHrefs, headerBottom) =>
              page.evaluate(({ prevList, hBottom }) => {
                const prevSet = new Set(prevList);
                const isVis = (el) => {
                  const cs = getComputedStyle(el);
                  if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.15) return false;
                  const r = el.getBoundingClientRect();
                  return r.width > 16 && r.height > 12 && r.top >= hBottom - 24 && r.top < window.innerHeight - 20;
                };
                const clean = (el) => {
                  const c = el.cloneNode(true);
                  c.querySelectorAll('script, style, svg').forEach((n) => n.remove());
                  return (c.textContent || '').replace(/\s+/g, ' ').trim();
                };

                // 直接基于全局新增可见链接差集识别展开的子菜单项（不依赖特定 role/类名）
                const newVisibleLinks = Array.from(document.querySelectorAll('a[href]')).filter((a) => {
                  if (!isVis(a)) return false;
                  const txt = (a.textContent || '').replace(/\s+/g, ' ').trim();
                  const key = `${a.getAttribute('href')}|${txt.slice(0, 40)}`;
                  return !prevSet.has(key);
                });

                if (newVisibleLinks.length < 2) return null;

                const items = [];
                const seen = new Set();
                for (const a of newVisibleLinks) {
                  const href = a.getAttribute('href') || '#';
                  const fullTxt = clean(a);
                  if (!fullTxt || fullTxt.length < 2 || fullTxt.length > 140) continue;
                  // 使用 TreeWalker 提取所有独立可见 TextNode，彻底避免紧邻节点文本无空格粘连（如 "Browser RunAutomated browsers"）
                  const walker = document.createTreeWalker(a, NodeFilter.SHOW_TEXT, null);
                  const rawSegments = [];
                  let textNode;
                  while ((textNode = walker.nextNode())) {
                    const parentEl = textNode.parentElement;
                    if (!parentEl || parentEl.closest('script, style, svg, noscript')) continue;
                    const pcs = getComputedStyle(parentEl);
                    if (pcs.display === 'none' || pcs.visibility === 'hidden' || parseFloat(pcs.opacity) < 0.05) continue;
                    const seg = (textNode.nodeValue || '').replace(/\s+/g, ' ').trim();
                    if (seg) rawSegments.push(seg);
                  }
                  const uniqTexts = [...new Set(rawSegments)];
                  let itemLabel = uniqTexts[0] || fullTxt;
                  let description = uniqTexts.length > 1 ? uniqTexts.slice(1).join(' ').slice(0, 96) : '';
                  if (!itemLabel || itemLabel.length > 56 || seen.has(itemLabel.toLowerCase())) continue;
                  seen.add(itemLabel.toLowerCase());

                  let group = null;
                  let p = a.parentElement;
                  for (let depth = 0; depth < 4 && p && p !== document.body; depth++) {
                    const gh = p.querySelector(':scope > h2, :scope > h3, :scope > h4, :scope > p, :scope > span');
                    if (gh && !gh.contains(a) && !gh.querySelector('a')) {
                      const gt = clean(gh);
                      if (gt && gt.length >= 2 && gt.length <= 36 && gt !== itemLabel) {
                        group = gt;
                        break;
                      }
                    }
                    p = p.parentElement;
                  }

                  items.push({
                    ...(group ? { group } : {}),
                    label: itemLabel,
                    ...(description ? { description } : {}),
                    href,
                  });
                  if (items.length >= 48) break;
                }
                return items.length >= 2 ? items : null;
              }, { prevList: beforeHrefSet, hBottom: triggerInfo.headerBottom });

            let triggerMode = 'hover';
            let children = await extractOpenPanel(beforeHrefSet, triggerInfo.headerBottom);
            if (!children) {
              // 若 hover 未展开，尝试点击展开（仅点击不跳转的按钮）
              triggerMode = 'click';
              await page.mouse.click(triggerInfo.cx, triggerInfo.cy).catch(() => {});
              await page.waitForTimeout(280);
              children = await extractOpenPanel(beforeHrefSet, triggerInfo.headerBottom);
            }

            if (children && children.length >= 2) {
              interactions.navSubmenus.push({ trigger: label, triggerMode, itemCount: children.length, items: children });
              const navEntry = (lightMeasurement.layout.headerNavItems || []).find((n) => n.label === label);
              if (navEntry) {
                navEntry.children = children;
              }
            }

            // 收起面板
            await page.mouse.move(8, 8);
            await page.keyboard.press('Escape').catch(() => {});
            await page.waitForTimeout(160);
          } catch {
            // 单项探测失败跳过
          }
        }
      }

      // (c) 核心控件 Rest vs Hover 样式差值实测（主按钮 / 次按钮 / 卡片，支持 CSS Color 4）
      const hoverTargets = await page.evaluate((primaryHexHint) => {
        const isVis = (el) => {
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.1) return false;
          const r = el.getBoundingClientRect();
          return r.width > 40 && r.height > 24 && r.top >= 10 && r.top < window.innerHeight - 10;
        };
        const c = document.createElement('canvas');
        c.width = 1;
        c.height = 1;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        const toHex = (str) => {
          if (!str || str === 'transparent' || str === 'none') return null;
          try {
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = 'rgba(0,0,0,0)';
            ctx.fillStyle = str;
            ctx.fillRect(0, 0, 1, 1);
            const d = ctx.getImageData(0, 0, 1, 1).data;
            if (d[3] < 200) return null;
            const h = (n) => n.toString(16).padStart(2, '0');
            return `#${h(d[0])}${h(d[1])}${h(d[2])}`;
          } catch {
            return null;
          }
        };
        const tag = (el, key) => {
          el.setAttribute('data-mdss-hover-probe', key);
          const r = el.getBoundingClientRect();
          return { key, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
        };
        const out = [];
        const btns = Array.from(document.querySelectorAll('button, a[href], [role="button"]')).filter((el) => {
          if (!isVis(el)) return false;
          const r = el.getBoundingClientRect();
          return r.height >= 28 && r.height <= 64 && r.width >= 56 && r.width <= 420;
        });
        const primaryBtn = btns.find((el) => {
          const hex = toHex(getComputedStyle(el).backgroundColor);
          return hex && primaryHexHint && hex.toLowerCase() === primaryHexHint.toLowerCase();
        });
        if (primaryBtn) out.push(tag(primaryBtn, 'primaryButton'));
        const secondaryBtn = btns.find((el) => {
          if (el === primaryBtn) return false;
          const cs = getComputedStyle(el);
          return parseFloat(cs.borderTopWidth) >= 0.5 && parseFloat(cs.paddingLeft) >= 8;
        });
        if (secondaryBtn) out.push(tag(secondaryBtn, 'secondaryButton'));
        const cardEl = Array.from(document.querySelectorAll('main article, main div[class*="rounded"]')).find((el) => {
          if (!isVis(el)) return false;
          const r = el.getBoundingClientRect();
          return r.width >= 200 && r.width <= 520 && r.height >= 120 && r.height <= 500;
        });
        if (cardEl) out.push(tag(cardEl, 'card'));
        return out;
      }, lightMeasurement.colors.primaryHex);

      for (const t of hoverTargets) {
        try {
          const readStyle = (key) =>
            page.evaluate((k) => {
              const el = document.querySelector(`[data-mdss-hover-probe="${k}"]`);
              if (!el) return null;
              const cs = getComputedStyle(el);
              const c = document.createElement('canvas');
              c.width = 1;
              c.height = 1;
              const ctx = c.getContext('2d', { willReadFrequently: true });
              const toHex = (str) => {
                if (!str || str === 'transparent' || str === 'none') return null;
                try {
                  ctx.clearRect(0, 0, 1, 1);
                  ctx.fillStyle = 'rgba(0,0,0,0)';
                  ctx.fillStyle = str;
                  ctx.fillRect(0, 0, 1, 1);
                  const d = ctx.getImageData(0, 0, 1, 1).data;
                  if (d[3] < 60) return null;
                  const h = (n) => n.toString(16).padStart(2, '0');
                  return `#${h(d[0])}${h(d[1])}${h(d[2])}`;
                } catch {
                  return null;
                }
              };
              return {
                bg: cs.backgroundColor,
                bgHex: toHex(cs.backgroundColor),
                color: cs.color,
                colorHex: toHex(cs.color),
                border: cs.borderTopColor,
                borderHex: toHex(cs.borderTopColor),
                borderWidth: cs.borderTopWidth,
                outline: cs.outlineColor,
                outlineWidth: cs.outlineWidth,
                outlineStyle: cs.outlineStyle,
                outlineHex: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 ? toHex(cs.outlineColor) : null,
                shadow: cs.boxShadow,
                transform: cs.transform,
                opacity: cs.opacity,
              };
            }, key);
          const rest = await readStyle(t.key);
          await page.mouse.move(t.cx, t.cy);
          await page.waitForTimeout(240);
          const hovered = await readStyle(t.key);

          // 对主按钮额外探测 :active 按压缩放反馈（不触发导航跳转，移开后再释放）
          if (t.key === 'primaryButton') {
            try {
              await page.mouse.down();
              await page.waitForTimeout(80);
              const activeStyle = await readStyle(t.key);
              await page.mouse.move(8, 8);
              await page.mouse.up();
              if (activeStyle && activeStyle.transform && activeStyle.transform !== 'none' && activeStyle.transform !== hovered?.transform) {
                const mm = activeStyle.transform.match(/^matrix\(\s*([\d.]+)\s*,/);
                if (mm) {
                  const sc = Number(parseFloat(mm[1]).toFixed(3));
                  if (sc >= 0.9 && sc <= 0.995) {
                    interactions.motion.activeScale = String(sc);
                  }
                }
              }
            } catch {
              await page.mouse.up().catch(() => {});
            }
          } else {
            await page.mouse.move(8, 8);
          }

          await page.waitForTimeout(100);
          if (rest && hovered) {
            const changes = {};
            for (const prop of ['bg', 'color', 'border', 'borderWidth', 'outline', 'outlineWidth', 'shadow', 'transform', 'opacity']) {
              if (rest[prop] !== hovered[prop]) {
                changes[prop] = { from: rest[prop], to: hovered[prop] };
              }
            }
            interactions.hoverStates[t.key] = { changed: Object.keys(changes).length > 0, changes };
            if (t.key === 'primaryButton' && changes.bg && hovered.bgHex) {
              interactions.hoverStates.primaryHoverHex = hovered.bgHex;
            }
            if (t.key === 'card' && (changes.border || changes.outline) && (hovered.borderHex || hovered.outlineHex)) {
              interactions.hoverStates.cardHoverBorderHex = hovered.borderHex || hovered.outlineHex;
            }
            if (t.key === 'secondaryButton' && changes.border && hovered.borderHex) {
              interactions.hoverStates.controlHoverBorderHex = hovered.borderHex;
            }
          }
        } catch {
          // ignore
        }
      }

      // (c2) 逐区块 4 类通用交互原语实测（零站点/零业务词硬编码，覆盖 container-child-hover / table-row / click-state-toggle / control-hover / input-focus）
      try {
        const sectionsToProbe = [
          ...(lightMeasurement.pageSections || []).slice(0, 8),
          { index: 0, kind: 'main-unsectioned', heading: 'Main (unsectioned blocks)' },
        ];
        interactions.summary.sectionsProbed = sectionsToProbe.length;
        const detectedPrimitiveSet = new Set();

        const readElemSnap = (probeAttrVal) =>
          page.evaluate((attrVal) => {
            const el = document.querySelector(`[data-mdss-sec-probe="${attrVal}"]`);
            if (!el) return null;
            const c = document.createElement('canvas');
            c.width = 1;
            c.height = 1;
            const ctx = c.getContext('2d', { willReadFrequently: true });
            const toHex = (str, minAlpha = 5) => {
              if (!str || str === 'transparent' || str === 'none') return null;
              try {
                ctx.clearRect(0, 0, 1, 1);
                ctx.fillStyle = 'rgba(0,0,0,0)';
                ctx.fillStyle = str;
                ctx.fillRect(0, 0, 1, 1);
                const d = ctx.getImageData(0, 0, 1, 1).data;
                if (d[3] < minAlpha) return null;
                const h = (n) => n.toString(16).padStart(2, '0');
                return `#${h(d[0])}${h(d[1])}${h(d[2])}`;
              } catch {
                return null;
              }
            };
            const toAlpha = (str) => {
              if (!str || str === 'transparent' || str === 'none') return 0;
              try {
                ctx.clearRect(0, 0, 1, 1);
                ctx.fillStyle = 'rgba(0,0,0,0)';
                ctx.fillStyle = str;
                ctx.fillRect(0, 0, 1, 1);
                return Number((ctx.getImageData(0, 0, 1, 1).data[3] / 255).toFixed(2));
              } catch {
                return 0;
              }
            };
            const extractShadowColorHex = (shadowStr) => {
              if (!shadowStr || shadowStr === 'none') return null;
              const matches = shadowStr.match(/(?:rgba?|oklch|oklab|color)\([^)]+\)|#[0-9a-fA-F]{3,8}/g) || [];
              for (const cm of matches) {
                const hex = toHex(cm, 120);
                if (hex && hex !== '#000000' && hex !== '#ffffff') return hex;
              }
              return null;
            };
            const extractShadowSpread = (shadowStr) => {
              if (!shadowStr || shadowStr === 'none') return null;
              let maxSpread = 0;
              for (const m of shadowStr.matchAll(/0px\s+0px\s+0px\s+([\d.]+)px/g)) {
                const val = parseFloat(m[1]) || 0;
                if (val > maxSpread) maxSpread = val;
              }
              return maxSpread > 0 ? `${maxSpread}px` : null;
            };
            const cs = getComputedStyle(el);
            return {
              bg: cs.backgroundColor,
              bgHex: toHex(cs.backgroundColor, 5),
              bgAlpha: toAlpha(cs.backgroundColor),
              color: cs.color,
              colorHex: toHex(cs.color, 60),
              border: cs.borderTopColor,
              borderHex: toHex(cs.borderTopColor, 60),
              borderWidth: cs.borderTopWidth,
              borderBottom: cs.borderBottomColor,
              borderBottomWidth: cs.borderBottomWidth,
              outline: cs.outlineColor,
              outlineWidth: cs.outlineWidth,
              outlineHex: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 ? toHex(cs.outlineColor, 60) : null,
              shadow: cs.boxShadow,
              shadowRingHex: extractShadowColorHex(cs.boxShadow),
              shadowRingWidth: extractShadowSpread(cs.boxShadow),
              transform: cs.transform,
              opacity: cs.opacity,
              textDecoration: cs.textDecorationLine,
            };
          }, probeAttrVal);

        const diffSnap = (a, b, props) => {
          const out = {};
          if (!a || !b) return out;
          for (const p of props) {
            if (a[p] !== b[p]) out[p] = { from: a[p], to: b[p] };
          }
          return out;
        };

        for (const sec of sectionsToProbe) {
          const secPatterns = [];
          try {
            // 在当前区块内通用定位 4 类交互原语的代表目标（无任何站点/文案硬编码；secIdx===0 时扫描 main 内不属于任何 <section> 的独立块）
            const targets = await page.evaluate((secIdx) => {
              document.querySelectorAll('[data-mdss-sec-probe]').forEach((n) => n.removeAttribute('data-mdss-sec-probe'));
              const root = secIdx === 0
                ? (document.querySelector('main') || document.body)
                : document.querySelector(`[data-mdss-section-idx="${secIdx}"]`);
              if (!root) return null;
              const isExcluded = (el) => secIdx === 0 && Boolean(el.closest('[data-mdss-section-idx], header, footer, nav'));
              const isVis = (el) => {
                if (!el || el.nodeType !== 1 || isExcluded(el)) return false;
                const cs = getComputedStyle(el);
                if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.1) return false;
                const r = el.getBoundingClientRect();
                return r.width > 1 && r.height > 1;
              };
              const out = { repeatItem: null, tableRow: null, toggleTrigger: null, standaloneControl: null, formInput: null };

              // 1) 重复容器项（卡片/列表项，不限标签名；扫描区块内全部候选避免大型组合区块被过早截断）
              const itemCandidates = [];
              for (const el of Array.from(root.querySelectorAll('article, li, div')).slice(0, 1500)) {
                if (!isVis(el)) continue;
                const r = el.getBoundingClientRect();
                if (r.width < 160 || r.width > 640 || r.height < 80 || r.height > 780) continue;
                const parent = el.parentElement;
                if (!parent) continue;
                const siblings = Array.from(parent.children).filter((sib) => {
                  if (sib === el || !isVis(sib)) return false;
                  const sr = sib.getBoundingClientRect();
                  return Math.abs(sr.width - r.width) <= r.width * 0.35 && Math.abs(sr.height - r.height) <= Math.max(120, r.height * 0.5);
                });
                if (siblings.length < 1) continue;
                const cs = getComputedStyle(el);
                const hasSurface =
                  (parseFloat(cs.borderTopWidth) || 0) >= 0.5 ||
                  (parseFloat(cs.borderTopLeftRadius) || 0) >= 4 ||
                  (cs.boxShadow && cs.boxShadow !== 'none') ||
                  el.tagName === 'ARTICLE' ||
                  el.tagName === 'LI';
                if (!hasSurface) continue;
                const childControls = Array.from(el.querySelectorAll('a[href], button, [role="button"]')).filter((c) => {
                  if (!isVis(c)) return false;
                  const cr = c.getBoundingClientRect();
                  return cr.width >= 36 && cr.height >= 18 && cr.height <= 68;
                });
                const childIcons = Array.from(el.querySelectorAll('svg')).filter((s) => {
                  if (!isVis(s)) return false;
                  const sr = s.getBoundingClientRect();
                  return sr.width >= 10 && sr.width <= 32 && sr.height >= 10 && sr.height <= 32;
                });
                const hasGroup = /\bgroup(?:\/|\b)/.test(String(el.className || ''));
                const hasButtonLikeChild = childControls.some((c) => {
                  const bcs = getComputedStyle(c);
                  return c.tagName === 'BUTTON' || (parseFloat(bcs.borderTopWidth) || 0) >= 0.5 || (parseFloat(bcs.paddingLeft) || 0) >= 10;
                });
                itemCandidates.push({
                  el,
                  childControl: childControls[0] || null,
                  childIcon: childIcons[0] || null,
                  score:
                    (hasGroup ? 25 : 0) +
                    (hasButtonLikeChild ? 20 : childControls.length > 0 ? 10 : 0) +
                    (childIcons.length > 0 ? 5 : 0) +
                    Math.min(siblings.length, 4) * 3,
                  area: r.width * r.height,
                });
              }
              const leafItems = itemCandidates.filter(
                (c) => !itemCandidates.some((other) => other.el !== c.el && c.el.contains(other.el))
              );
              leafItems.sort((a, b) => b.score - a.score || a.area - b.area);
              // 按父容器去重取最多 2 个不同网格/列表组的代表项（避免大型组合区块中静态卡片组挤占交互卡片组）
              const pickedItems = [];
              const seenParents = new Set();
              for (const item of leafItems) {
                const p = item.el.parentElement;
                if (seenParents.has(p)) continue;
                seenParents.add(p);
                pickedItems.push(item);
                if (pickedItems.length >= 2) break;
              }
              out.repeatItems = [];
              pickedItems.forEach((pickedItem, idx) => {
                const itemKey = `repeatItem_${idx}`;
                const childKey = `repeatItemChild_${idx}`;
                const iconKey = `repeatItemIcon_${idx}`;
                pickedItem.el.setAttribute('data-mdss-sec-probe', itemKey);
                if (pickedItem.childControl) pickedItem.childControl.setAttribute('data-mdss-sec-probe', childKey);
                if (pickedItem.childIcon) pickedItem.childIcon.setAttribute('data-mdss-sec-probe', iconKey);
                out.repeatItems.push({
                  itemKey,
                  childKey,
                  iconKey,
                  tag: pickedItem.el.tagName.toLowerCase(),
                  label: (pickedItem.el.querySelector('h1, h2, h3, h4')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 48) || null,
                  hasChildControl: Boolean(pickedItem.childControl),
                  childControlText: pickedItem.childControl ? (pickedItem.childControl.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40) : null,
                  hasChildIcon: Boolean(pickedItem.childIcon),
                });
              });
              const pickedItem = pickedItems[0] || null;

              // 2) 表格数据行
              const trEl = Array.from(root.querySelectorAll('tbody tr, [role="row"]')).find((tr) => {
                if (!isVis(tr)) return false;
                const r = tr.getBoundingClientRect();
                return r.height >= 24 && r.height <= 120 && r.width >= 200;
              });
              if (trEl) {
                trEl.setAttribute('data-mdss-sec-probe', 'tableRow');
                out.tableRow = { tag: trEl.tagName.toLowerCase() };
              }

              // 3) 点击状态切换控件（Tab / Accordion / Toggle，仅选非跨页跳转控件；记录原激活 Tab 以便测完复原不污染后续区块）
              const tabCandidates = Array.from(root.querySelectorAll('[role="tab"]')).filter(isVis);
              const activeTab = tabCandidates.find((t) => t.getAttribute('aria-selected') === 'true') || tabCandidates[0] || null;
              const inactiveTab = tabCandidates.find((t) => t.getAttribute('aria-selected') === 'false') || tabCandidates[1] || null;
              const accordionBtn = Array.from(root.querySelectorAll('button[aria-expanded], details > summary, button[aria-pressed]')).find(isVis) || null;
              const pickedToggle = inactiveTab || accordionBtn;
              if (pickedToggle) {
                const isSafeHref = pickedToggle.tagName !== 'A' || /^#/.test(pickedToggle.getAttribute('href') || '#');
                if (isSafeHref) {
                  pickedToggle.setAttribute('data-mdss-sec-probe', 'toggleTrigger');
                  if (inactiveTab && activeTab && activeTab !== inactiveTab) {
                    activeTab.setAttribute('data-mdss-sec-probe', 'toggleRestore');
                  }
                  const toggleIcon = Array.from(pickedToggle.querySelectorAll('svg')).find(isVis);
                  if (toggleIcon) toggleIcon.setAttribute('data-mdss-sec-probe', 'toggleIcon');
                  out.toggleTrigger = {
                    role: pickedToggle.getAttribute('role') || (pickedToggle.hasAttribute('aria-expanded') || pickedToggle.tagName === 'SUMMARY' ? 'accordion' : 'toggle'),
                    label: (pickedToggle.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 48),
                    hasIcon: Boolean(toggleIcon),
                    hasRestoreTab: Boolean(inactiveTab && activeTab && activeTab !== inactiveTab),
                  };
                }
              }

              // 4) 区块内独立 CTA / 带图标链接（排除 repeatItem 内已测子控件）
              const standalone = Array.from(root.querySelectorAll('a[href], button, [role="button"]')).find((c) => {
                if (!isVis(c)) return false;
                if (pickedItem && pickedItem.el.contains(c)) return false;
                if (pickedToggle && (c === pickedToggle || pickedToggle.contains(c))) return false;
                const r = c.getBoundingClientRect();
                const txt = (c.textContent || '').replace(/\s+/g, ' ').trim();
                return r.width >= 48 && r.height >= 24 && r.height <= 68 && txt.length >= 2 && txt.length <= 48;
              });
              if (standalone) {
                standalone.setAttribute('data-mdss-sec-probe', 'standaloneControl');
                const icon = Array.from(standalone.querySelectorAll('svg')).find(isVis);
                if (icon) icon.setAttribute('data-mdss-sec-probe', 'standaloneIcon');
                out.standaloneControl = {
                  label: (standalone.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40),
                  hasIcon: Boolean(icon),
                };
              }

              // 5) 区块内输入控件
              const inp = Array.from(
                root.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]), select, textarea')
              ).find(isVis);
              if (inp) {
                inp.setAttribute('data-mdss-sec-probe', 'formInput');
                out.formInput = { tag: inp.tagName.toLowerCase(), type: inp.getAttribute('type') || inp.tagName.toLowerCase() };
              }

              return out;
            }, sec.index);

            if (!targets) continue;

            // --- 原语 1A: 重复容器项（卡片/列表项）两级复合 Hover（每区块最多测 2 个不同网格组）---
            for (const rep of (targets.repeatItems || [])) {
              const coords = await page.evaluate(({ iKey, cKey }) => {
                const el = document.querySelector(`[data-mdss-sec-probe="${iKey}"]`);
                if (!el) return null;
                el.scrollIntoView({ block: 'center', behavior: 'instant' });
                const cr = el.getBoundingClientRect();
                const child = document.querySelector(`[data-mdss-sec-probe="${cKey}"]`);
                const br = child ? child.getBoundingClientRect() : null;
                let hx = cr.left + cr.width * 0.5;
                let hy = cr.top + Math.min(28, Math.max(10, cr.height * 0.15));
                if (br && hy >= br.top - 4 && hy <= br.bottom + 4) hy = cr.top + 8;
                return {
                  hx,
                  hy,
                  cx: br ? br.left + br.width * 0.5 : null,
                  cy: br ? br.top + br.height * 0.5 : null,
                };
              }, { iKey: rep.itemKey, cKey: rep.childKey });
              if (coords) {
                await page.mouse.move(8, 8);
                await page.waitForTimeout(100);
                const restItem = await readElemSnap(rep.itemKey);
                const restChild = rep.hasChildControl ? await readElemSnap(rep.childKey) : null;
                const restIcon = rep.hasChildIcon ? await readElemSnap(rep.iconKey) : null;

                // Stage 1: Hover 容器外层
                await page.mouse.move(coords.hx, coords.hy);
                await page.waitForTimeout(220);
                const s1Item = await readElemSnap(rep.itemKey);
                const s1Child = rep.hasChildControl ? await readElemSnap(rep.childKey) : null;
                const s1Icon = rep.hasChildIcon ? await readElemSnap(rep.iconKey) : null;

                // Stage 2: 若含子按钮/链接，继续 Hover 子控件
                let s2Child = null;
                if (coords.cx !== null && coords.cy !== null) {
                  await page.mouse.move(coords.cx, coords.cy);
                  await page.waitForTimeout(200);
                  s2Child = await readElemSnap(rep.childKey);
                }
                await page.mouse.move(8, 8);
                await page.waitForTimeout(80);

                const containerChanges = diffSnap(restItem, s1Item, ['bg', 'border', 'borderWidth', 'outline', 'outlineWidth', 'shadow', 'transform']);
                const childLinkageChanges = diffSnap(restChild, s1Child, ['bg', 'color', 'border', 'borderWidth', 'shadow', 'transform', 'textDecoration']);
                const iconLinkageChanges = diffSnap(restIcon, s1Icon, ['color', 'transform', 'opacity']);
                const childDirectChanges = diffSnap(s1Child, s2Child, ['bg', 'color', 'border', 'borderWidth', 'shadow', 'transform', 'textDecoration']);

                const containerChanged = Object.keys(containerChanges).length > 0;
                const childLinked = Object.keys(childLinkageChanges).length > 0 || Object.keys(iconLinkageChanges).length > 0;
                const childDirectChanged = Object.keys(childDirectChanges).length > 0;

                if (containerChanged || childLinked || childDirectChanged) {
                  const highlightHex =
                    (containerChanges.border && s1Item.borderHex) ||
                    (containerChanges.outline && s1Item.outlineHex) ||
                    (containerChanges.shadow && s1Item.shadowRingHex) ||
                    null;
                  const highlightWidth =
                    (containerChanges.borderWidth && s1Item.borderWidth) ||
                    (containerChanges.outlineWidth && s1Item.outlineWidth) ||
                    (containerChanges.shadow && s1Item.shadowRingWidth) ||
                    null;

                  secPatterns.push({
                    primitive: 'container-child-hover',
                    targetKind: 'repeat-item',
                    sampleLabel: rep.label,
                    childControlText: rep.childControlText,
                    containerChanged,
                    hasChildLinkage: childLinked,
                    hasChildDirectHighlight: childDirectChanged,
                    highlightHex,
                    highlightWidth,
                    stage1Container: { changes: containerChanges },
                    ...(childLinked ? {
                      stage1Child: {
                        bgHex: s1Child?.bgHex || null,
                        bgAlpha: s1Child?.bgAlpha ?? null,
                        colorHex: s1Child?.colorHex || null,
                        borderHex: s1Child?.borderHex || null,
                        changes: childLinkageChanges,
                        ...(Object.keys(iconLinkageChanges).length > 0 ? { iconChanges: iconLinkageChanges } : {}),
                      },
                    } : {}),
                    ...(childDirectChanged ? {
                      stage2Child: {
                        bgHex: s2Child?.bgHex || null,
                        bgAlpha: s2Child?.bgAlpha ?? null,
                        colorHex: s2Child?.colorHex || null,
                        borderHex: s2Child?.borderHex || null,
                        changes: childDirectChanges,
                      },
                    } : {}),
                  });
                  detectedPrimitiveSet.add('container-child-hover');
                  if (childLinked) interactions.summary.hasContainerChildLinkage = true;

                  // 通用回填语义交互色 Token
                  if (!interactions.hoverStates.card || !interactions.hoverStates.card.changed) {
                    interactions.hoverStates.card = { changed: containerChanged, changes: containerChanges };
                  }
                  if (highlightHex && !interactions.hoverStates.cardHoverBorderHex) {
                    interactions.hoverStates.cardHoverBorderHex = highlightHex;
                  }
                  if (childLinked && s1Child?.borderHex && !interactions.hoverStates.controlHoverBorderHex) {
                    interactions.hoverStates.controlHoverBorderHex = s1Child.borderHex;
                  }
                  if (childDirectChanged && s2Child?.bgHex && s2Child.bgAlpha >= 0.85 && !interactions.hoverStates.primaryHoverHex) {
                    interactions.hoverStates.primaryHoverHex = s2Child.bgHex;
                  }
                }
              }
            }

            // --- 原语 1B: 表格数据行 Hover ---
            if (targets.tableRow) {
              const coords = await page.evaluate(() => {
                const tr = document.querySelector('[data-mdss-sec-probe="tableRow"]');
                if (!tr) return null;
                tr.scrollIntoView({ block: 'center', behavior: 'instant' });
                const r = tr.getBoundingClientRect();
                return { x: r.left + r.width * 0.3, y: r.top + r.height * 0.5 };
              });
              if (coords) {
                const restRow = await readElemSnap('tableRow');
                await page.mouse.move(coords.x, coords.y);
                await page.waitForTimeout(160);
                const hoverRow = await readElemSnap('tableRow');
                await page.mouse.move(8, 8);
                const rowChanges = diffSnap(restRow, hoverRow, ['bg', 'border', 'color']);
                if (Object.keys(rowChanges).length > 0) {
                  secPatterns.push({
                    primitive: 'container-child-hover',
                    targetKind: 'table-row',
                    hoverBgHex: hoverRow?.bgHex || null,
                    changes: rowChanges,
                  });
                  detectedPrimitiveSet.add('table-row-hover');
                  interactions.summary.hasTableRowHover = true;
                }
              }
            }

            // --- 原语 2: 点击状态切换（Tabs / Accordion / Toggle）---
            if (targets.toggleTrigger) {
              const beforeState = await page.evaluate((secIdx) => {
                const trig = document.querySelector('[data-mdss-sec-probe="toggleTrigger"]');
                const secEl = secIdx === 0
                  ? (document.querySelector('main') || document.body)
                  : document.querySelector(`[data-mdss-section-idx="${secIdx}"]`);
                if (!trig || !secEl) return null;
                trig.scrollIntoView({ block: 'center', behavior: 'instant' });
                const r = trig.getBoundingClientRect();
                return {
                  x: r.left + r.width * 0.5,
                  y: r.top + r.height * 0.5,
                  ariaSelected: trig.getAttribute('aria-selected'),
                  ariaExpanded: trig.getAttribute('aria-expanded'),
                  ariaPressed: trig.getAttribute('aria-pressed'),
                  sectionHeight: Math.round(secEl.getBoundingClientRect().height),
                };
              }, sec.index);
              if (beforeState) {
                const restTrig = await readElemSnap('toggleTrigger');
                const restTrigIcon = targets.toggleTrigger.hasIcon ? await readElemSnap('toggleIcon') : null;
                await page.mouse.click(beforeState.x, beforeState.y).catch(() => {});
                await page.waitForTimeout(220);
                const afterTrig = await readElemSnap('toggleTrigger');
                const afterTrigIcon = targets.toggleTrigger.hasIcon ? await readElemSnap('toggleIcon') : null;
                const afterState = await page.evaluate((secIdx) => {
                  const trig = document.querySelector('[data-mdss-sec-probe="toggleTrigger"]');
                  const secEl = document.querySelector(`[data-mdss-section-idx="${secIdx}"]`);
                  return {
                    ariaSelected: trig ? trig.getAttribute('aria-selected') : null,
                    ariaExpanded: trig ? trig.getAttribute('aria-expanded') : null,
                    ariaPressed: trig ? trig.getAttribute('aria-pressed') : null,
                    sectionHeight: secEl ? Math.round(secEl.getBoundingClientRect().height) : null,
                  };
                }, sec.index);

                const trigChanges = diffSnap(restTrig, afterTrig, ['bg', 'color', 'border', 'borderBottom', 'borderBottomWidth', 'shadow']);
                const iconChanges = diffSnap(restTrigIcon, afterTrigIcon, ['transform']);
                const ariaChanged =
                  beforeState.ariaSelected !== afterState.ariaSelected ||
                  beforeState.ariaExpanded !== afterState.ariaExpanded ||
                  beforeState.ariaPressed !== afterState.ariaPressed;
                const heightChanged = afterState.sectionHeight !== null && Math.abs(afterState.sectionHeight - beforeState.sectionHeight) >= 16;

                if (ariaChanged || heightChanged || Object.keys(trigChanges).length > 0 || Object.keys(iconChanges).length > 0) {
                  secPatterns.push({
                    primitive: 'click-state-toggle',
                    role: targets.toggleTrigger.role,
                    sampleLabel: targets.toggleTrigger.label,
                    ariaChanged,
                    heightChanged,
                    ...(heightChanged ? { heightDeltaPx: afterState.sectionHeight - beforeState.sectionHeight } : {}),
                    triggerChanges: trigChanges,
                    ...(Object.keys(iconChanges).length > 0 ? { iconChanges } : {}),
                  });
                  detectedPrimitiveSet.add('click-state-toggle');
                  interactions.summary.hasClickStateToggle = true;
                }
                // 测完点击切换后复原现场，避免切走 Tab 或展开面板影响后续区块的实测
                if (targets.toggleTrigger.hasRestoreTab) {
                  await page.evaluate(() => {
                    const restore = document.querySelector('[data-mdss-sec-probe="toggleRestore"]');
                    if (restore) restore.click();
                  }).catch(() => {});
                  await page.waitForTimeout(160);
                } else if (ariaChanged || heightChanged) {
                  await page.evaluate(() => {
                    const trig = document.querySelector('[data-mdss-sec-probe="toggleTrigger"]');
                    if (trig) trig.click();
                  }).catch(() => {});
                  await page.waitForTimeout(140);
                }
              }
            }

            // --- 原语 3: 区块内独立 CTA / 带图标链接 Hover ---
            if (targets.standaloneControl) {
              const coords = await page.evaluate(() => {
                const el = document.querySelector('[data-mdss-sec-probe="standaloneControl"]');
                if (!el) return null;
                el.scrollIntoView({ block: 'center', behavior: 'instant' });
                const r = el.getBoundingClientRect();
                return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
              });
              if (coords) {
                const restCtrl = await readElemSnap('standaloneControl');
                const restIcon = targets.standaloneControl.hasIcon ? await readElemSnap('standaloneIcon') : null;
                await page.mouse.move(coords.x, coords.y);
                await page.waitForTimeout(180);
                const hoverCtrl = await readElemSnap('standaloneControl');
                const hoverIcon = targets.standaloneControl.hasIcon ? await readElemSnap('standaloneIcon') : null;
                await page.mouse.move(8, 8);
                const ctrlChanges = diffSnap(restCtrl, hoverCtrl, ['bg', 'color', 'border', 'shadow', 'transform', 'opacity', 'textDecoration']);
                const iconChanges = diffSnap(restIcon, hoverIcon, ['transform', 'color']);
                if (Object.keys(ctrlChanges).length > 0 || Object.keys(iconChanges).length > 0) {
                  secPatterns.push({
                    primitive: 'control-hover',
                    sampleLabel: targets.standaloneControl.label,
                    changes: ctrlChanges,
                    ...(Object.keys(iconChanges).length > 0 ? { iconChanges } : {}),
                  });
                  detectedPrimitiveSet.add('control-hover');
                }
              }
            }

            // --- 原语 4: 区块内输入控件 Focus 态 ---
            if (targets.formInput) {
              const restInp = await readElemSnap('formInput');
              await page.evaluate(() => {
                const el = document.querySelector('[data-mdss-sec-probe="formInput"]');
                if (el) {
                  el.scrollIntoView({ block: 'center', behavior: 'instant' });
                  el.focus();
                }
              });
              await page.waitForTimeout(120);
              const focusInp = await readElemSnap('formInput');
              await page.evaluate(() => {
                const el = document.querySelector('[data-mdss-sec-probe="formInput"]');
                if (el) el.blur();
              });
              const inpChanges = diffSnap(restInp, focusInp, ['border', 'borderWidth', 'outline', 'outlineWidth', 'shadow']);
              if (Object.keys(inpChanges).length > 0) {
                secPatterns.push({
                  primitive: 'input-focus',
                  inputType: targets.formInput.type,
                  focusBorderHex: focusInp?.borderHex || focusInp?.outlineHex || focusInp?.shadowRingHex || null,
                  changes: inpChanges,
                });
                detectedPrimitiveSet.add('input-focus');
                interactions.summary.hasInputFocus = true;
              }
            }

            if (secPatterns.length > 0) {
              interactions.bySection.push({
                sectionIndex: sec.index,
                kind: sec.kind,
                heading: sec.heading || null,
                patterns: secPatterns,
              });
            }
          } catch {
            // 单区块探测失败不影响其余区块
          }
        }

        interactions.summary.primitivesDetected = Array.from(detectedPrimitiveSet);
        await page.evaluate(() => {
          document.querySelectorAll('[data-mdss-sec-probe]').forEach((n) => n.removeAttribute('data-mdss-sec-probe'));
          window.scrollTo(0, 0);
        });
        await page.waitForTimeout(120);
      } catch {
        // 逐区块通用交互探针异常不阻断主流程
      }

      // (d) 滚动吸顶顶栏态实测
      if (lightMeasurement.layout.hasGlobalHeader) {
        const readHeaderState = () =>
          page.evaluate(() => {
            const h = document.querySelector('header, [role="banner"]');
            if (!h) return null;
            const cs = getComputedStyle(h);
            const r = h.getBoundingClientRect();
            return {
              position: cs.position,
              height: Math.round(r.height),
              bg: cs.backgroundColor,
              shadow: cs.boxShadow,
              backdropFilter: cs.backdropFilter,
              borderBottom: cs.borderBottomColor,
            };
          });
        const atTop = await readHeaderState();
        await page.evaluate(() => window.scrollTo(0, 420));
        await page.waitForTimeout(260);
        const scrolled = await readHeaderState();
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(120);
        if (atTop && scrolled) {
          interactions.stickyHeader = {
            isSticky: atTop.position === 'fixed' || atTop.position === 'sticky' || scrolled.position === 'fixed' || scrolled.position === 'sticky',
            changesOnScroll: atTop.bg !== scrolled.bg || atTop.shadow !== scrolled.shadow || atTop.height !== scrolled.height,
            atTop,
            scrolled,
          };
        }
      }

      // (e) 键盘无障碍焦点环实测（真实按 Tab 键触发 :focus-visible）
      try {
        await page.evaluate(() => {
          if (document.activeElement && document.activeElement !== document.body) {
            document.activeElement.blur();
          }
        });
        for (let step = 0; step < 8; step++) {
          await page.keyboard.press('Tab');
          await page.waitForTimeout(60);
          const focused = await page.evaluate(() => {
            const el = document.activeElement;
            if (!el || el === document.body || el === document.documentElement) return null;
            const r = el.getBoundingClientRect();
            if (r.width < 10 || r.height < 10) return null;
            const cs = getComputedStyle(el);
            const outlineW = parseFloat(cs.outlineWidth) || 0;
            const outlineStyle = cs.outlineStyle || 'none';
            const hasOutline = outlineStyle !== 'none' && outlineW >= 1;
            const boxShadow = cs.boxShadow && cs.boxShadow !== 'none' ? cs.boxShadow : null;
            if (!hasOutline && !boxShadow) return null;
            const c = document.createElement('canvas');
            c.width = 1;
            c.height = 1;
            const ctx = c.getContext('2d', { willReadFrequently: true });
            const toHex = (str) => {
              if (!str || str === 'transparent' || str === 'none') return null;
              try {
                ctx.clearRect(0, 0, 1, 1);
                ctx.fillStyle = 'rgba(0,0,0,0)';
                ctx.fillStyle = str;
                ctx.fillRect(0, 0, 1, 1);
                const d = ctx.getImageData(0, 0, 1, 1).data;
                if (d[3] < 60) return null;
                const h = (n) => n.toString(16).padStart(2, '0');
                return `#${h(d[0])}${h(d[1])}${h(d[2])}`;
              } catch {
                return null;
              }
            };
            let ringWidth = hasOutline ? `${Math.round(outlineW)}px` : null;
            let ringHex = hasOutline ? toHex(cs.outlineColor) : null;
            if (!ringWidth && boxShadow) {
              const sm = boxShadow.match(/0px\s+0px\s+0px\s+([\d.]+)px/);
              if (sm) ringWidth = `${Math.round(parseFloat(sm[1]))}px`;
            }
            return {
              matchedTag: el.tagName.toLowerCase(),
              outlineStyle,
              outlineWidth: hasOutline ? `${Math.round(outlineW)}px` : '0px',
              ringWidth,
              ringHex,
              boxShadow,
            };
          });
          if (focused && (focused.ringWidth || focused.ringHex)) {
            interactions.focusVisible = focused;
            break;
          }
        }
        await page.keyboard.press('Escape').catch(() => {});
      } catch {
        // ignore
      }

      // (e2) 可见输入框真实点击聚焦态实测（采样 borderColor / borderWidth / boxShadow / outline）
      try {
        const inputTarget = await page.evaluate(() => {
          const sel = 'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="file"]):not([type="range"]), textarea';
          const list = Array.from(document.querySelectorAll(sel));
          for (const el of list) {
            if (el.disabled || el.readOnly) continue;
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) continue;
            const r = el.getBoundingClientRect();
            if (r.width < 80 || r.height < 18) continue;
            if (r.top < -50 || r.top > 1800) continue;
            el.setAttribute('data-mdss-focus-probe', '1');
            const wrapper = el.closest('.ant-input-affix-wrapper, .ant-input-outlined, form[role="search"], [class*="search" i]');
            const visualEl = wrapper && getComputedStyle(wrapper).borderTopWidth !== '0px' ? wrapper : el;
            const vcs = getComputedStyle(visualEl);
            return {
              restBorderColor: vcs.borderTopColor || vcs.borderColor || null,
              restBoxShadow: vcs.boxShadow || 'none',
            };
          }
          return null;
        });

        if (inputTarget) {
          const loc = page.locator('[data-mdss-focus-probe="1"]').first();
          await loc.scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => {});
          await loc.click({ timeout: 2000 }).catch(async () => {
            await page.evaluate(() => {
              const el = document.querySelector('[data-mdss-focus-probe="1"]');
              if (el) el.focus();
            });
          });
          await page.waitForTimeout(260);

          const measuredInputFocus = await page.evaluate(({ restBorderColor, restBoxShadow }) => {
            const el = document.querySelector('[data-mdss-focus-probe="1"]');
            if (!el) return null;
            const candidates = [el];
            const wrapper = el.closest('.ant-input-affix-wrapper, .ant-input-outlined, form[role="search"], [class*="search" i]');
            if (wrapper && wrapper !== el) candidates.unshift(wrapper);

            const normalizeShadow = (raw) => {
              if (!raw || raw === 'none') return null;
              if (raw.length > 320) return null;
              const parts = [];
              let depth = 0;
              let start = 0;
              for (let i = 0; i < raw.length; i++) {
                const ch = raw[i];
                if (ch === '(') depth++;
                else if (ch === ')' && depth > 0) depth--;
                else if (ch === ',' && depth === 0) {
                  parts.push(raw.slice(start, i).trim());
                  start = i + 1;
                }
              }
              parts.push(raw.slice(start).trim());
              const normalized = parts
                .filter(Boolean)
                .map((layer) => {
                  const cf = layer.match(/^(rgba?\([^)]+\)|hsla?\([^)]+\)|#[0-9a-fA-F]{3,8})\s+([-\d.]+px(?:\s+[-\d.]+px){1,3})(?:\s+(inset))?$/i);
                  if (cf) {
                    const lengths = cf[2].trim().split(/\s+/).map((t) => (t === '0px' ? '0' : t)).join(' ');
                    return `${cf[3] ? 'inset ' : ''}${lengths} ${cf[1].trim()}`.trim();
                  }
                  return layer;
                });
              return normalized.length > 0 ? normalized.join(', ') : null;
            };

            const isTransparent = (c) =>
              !c || c === 'transparent' || /^rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*0(?:\.0+)?\s*\)$/i.test(c.trim());

            const readState = (node) => {
              const cs = getComputedStyle(node);
              const borderColor = cs.borderTopColor || cs.borderColor || null;
              const borderWidth = cs.borderTopWidth || cs.borderWidth || null;
              const rawShadow = cs.boxShadow || 'none';
              const boxShadow = normalizeShadow(rawShadow);
              const outlineStyle = cs.outlineStyle || 'none';
              const outlineWidth = cs.outlineWidth || '0px';
              const outlineColor = cs.outlineColor || null;
              const outlineOffset = cs.outlineOffset || '0px';
              const hasOutline = outlineStyle !== 'none' && parseFloat(outlineWidth) >= 1;
              const borderChanged = Boolean(borderColor && restBorderColor && borderColor !== restBorderColor);
              const shadowChanged = Boolean(rawShadow && restBoxShadow && rawShadow !== restBoxShadow);
              // 仅在边框确实变色时采纳 borderColor；若边框未变色但有可见 outline，回退取 outlineColor；否则置空避免污染 --focus-border-color
              const resolvedFocusColor = borderChanged && !isTransparent(borderColor)
                ? borderColor
                : (hasOutline && !isTransparent(outlineColor) ? outlineColor : null);
              return {
                matchedTag: node.tagName.toLowerCase(),
                borderColor: resolvedFocusColor,
                borderWidth,
                boxShadow: shadowChanged
                  ? (boxShadow || (rawShadow === 'none' && borderChanged && !hasOutline ? 'none' : null))
                  : (rawShadow === 'none' && borderChanged && !hasOutline ? 'none' : null),
                outline: hasOutline ? `${outlineWidth} ${outlineStyle} ${outlineColor}` : 'none',
                outlineOffset: hasOutline ? outlineOffset : null,
                borderChanged,
                shadowChanged,
                hasOutline,
                score: (shadowChanged ? 4 : 0) + (boxShadow && shadowChanged ? 3 : 0) + (borderChanged ? 2 : 0) + (hasOutline ? 2 : 0),
              };
            };

            const best = candidates.map(readState).sort((a, b) => b.score - a.score)[0];
            el.blur();
            el.removeAttribute('data-mdss-focus-probe');
            // 无任何聚焦视觉变化时不返回静息态伪结果，避免静息灰边框污染 --focus-border-color
            if (!best || (!best.borderChanged && !best.shadowChanged && !best.hasOutline)) return null;
            return {
              matchedTag: best.matchedTag,
              borderColor: best.borderColor,
              borderWidth: best.borderWidth,
              boxShadow: best.boxShadow,
              outline: best.outline,
              ...(best.outlineOffset ? { outlineOffset: best.outlineOffset } : {}),
            };
          }, inputTarget);

          if (measuredInputFocus) {
            interactions.focusVisible = {
              ...(interactions.focusVisible || {}),
              inputFocus: measuredInputFocus,
            };
          }
          await page.keyboard.press('Escape').catch(() => {});
        }
      } catch {
        // ignore
      }

      // (f) 7 类交互事件与状态矩阵汇总（供 synthesis-brief.md 与 AI 阶段 2 参照）
      const da = lightMeasurement.domAudit || {};
      interactions.stateMatrix = {
        pointer: {
          measuredHoverControls: ['primaryButton', 'secondaryButton', 'card'].filter(
            (k) => interactions.hoverStates[k] && interactions.hoverStates[k].changed
          ),
          primitivesDetected: interactions.summary.primitivesDetected,
          hasContainerChildLinkage: interactions.summary.hasContainerChildLinkage,
          activeScale: interactions.motion.activeScale || '0.98 (default)',
        },
        keyboardFocus: {
          focusVisibleMeasured: Boolean(interactions.focusVisible),
          ringWidth: interactions.focusVisible ? interactions.focusVisible.ringWidth || null : null,
          ringHex: interactions.focusVisible ? interactions.focusVisible.ringHex || null : null,
          inputFocusMeasured: Boolean(interactions.focusVisible && interactions.focusVisible.inputFocus),
        },
        selectionExpand: {
          hasTabs: Boolean(da['tabs']),
          hasToggleButton: Boolean(da['toggle-button']),
          hasCollapsible: Boolean(da['collapsible'] || da['accordion']),
        },
        formValidation: {
          hasTextInput: Boolean(da['text-input']),
          hasSelect: Boolean(da['select']),
          hasField: Boolean(da['field']),
        },
        scrollResponsive: {
          isStickyHeader: Boolean(interactions.stickyHeader && interactions.stickyHeader.isSticky),
          changesOnScroll: Boolean(interactions.stickyHeader && interactions.stickyHeader.changesOnScroll),
        },
        overlayFloating: {
          navSubmenuCount: interactions.navSubmenus.length,
          hasDialogOrPopover: Boolean(da['dialog'] || da['popover'] || da['dropdown-menu']),
        },
        asyncFeedback: {
          hasSkeletonOrEmpty: Boolean(da['skeleton-and-empty']),
          hasProgress: Boolean(da['progress-and-spinner']),
          hasToastOrBanner: Boolean(da['toast'] || da['banner']),
        },
      };
    } catch {
      // 交互探针任何异常均不阻断主流程
    }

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
          if (!fg) return bg || { r: 0, g: 0, b: 0, a: 1 };
          const a = typeof fg.a === 'number' ? Math.max(0, Math.min(1, fg.a)) : 1;
          if (a >= 0.999) return { r: fg.r, g: fg.g, b: fg.b, a: 1 };
          const b = bg || { r: 255, g: 255, b: 255, a: 1 };
          return {
            r: Math.round(fg.r * a + b.r * (1 - a)),
            g: Math.round(fg.g * a + b.g * (1 - a)),
            b: Math.round(fg.b * a + b.b * (1 - a)),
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
        const isDarkMode = mode === 'dark';
        const rawFgRgba = parseRgba(getComputedStyle(document.body).color);
        const fgRgba = rawFgRgba ? blendOnBg(rawFgRgba, bgRgba) : null;
        let fgHex = rgbToHex(fgRgba);
        if ((!isDarkMode && fgHex === '#000000') || (isDarkMode && fgHex === '#ffffff')) {
          const scopeRoot = document.querySelector('main') || document.body;
          const fgCounts = new Map();
          const nodes = scopeRoot ? Array.from(scopeRoot.querySelectorAll('h1, h2, h3, p, span, a, li, td, div')) : [];
          let sampledFg = 0;
          for (const el of nodes) {
            if (sampledFg >= 220) break;
            if (!isVisible(el)) continue;
            const txt = (el.textContent || '').trim();
            if (!txt || txt.length > 240) continue;
            const hasDirectText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim().length >= 2);
            if (!hasDirectText) continue;
            sampledFg++;
            const c = parseRgba(getComputedStyle(el).color);
            if (!c || c.a < 0.35) continue;
            const eff = blendOnBg(c, getEffectiveBg(el));
            const effHex = rgbToHex(eff);
            if ((!isDarkMode && effHex === '#000000') || (isDarkMode && effHex === '#ffffff')) continue;
            const effHsl = rgbToHsl(eff);
            const ok = isDarkMode
              ? effHsl.l >= 68 && effHsl.l <= 96 && effHsl.s <= 30
              : effHsl.l >= 5 && effHsl.l <= 40 && effHsl.s <= 30;
            if (!ok) continue;
            fgCounts.set(effHex, (fgCounts.get(effHex) || 0) + Math.min(4, Math.ceil(txt.length / 12)));
          }
          if (fgCounts.size > 0) {
            fgHex = Array.from(fgCounts.entries()).sort((a, b) => b[1] - a[1])[0][0];
          }
        }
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

    // 1.55 探测源站图表库、垂直领域库与视觉媒体资产
    const charting = await probeChartingProfile(page);
    const domainLibraries = await probeDomainLibrariesProfile(page, networkSniffer);
    const media = await probeMediaAssets(page, targetUrl);
    if (options.probeHotlink !== false) {
      const mediaUrlsToCheck = [
        ...(media.images || []).slice(0, 8).map((i) => i.url),
        ...(media.cssImages || []).slice(0, 4).map((c) => c.url),
      ];
      if (mediaUrlsToCheck.length > 0) {
        const hotlinkMap = await probeHotlinkAccess(mediaUrlsToCheck, { maxUrls: 12, timeoutMs: 2500 }).catch(() => ({}));
        for (const img of media.images || []) {
          if (hotlinkMap[img.url]) img.hotlinkStatus = hotlinkMap[img.url].status;
        }
        for (const cImg of media.cssImages || []) {
          if (hotlinkMap[cImg.url]) cImg.hotlinkStatus = hotlinkMap[cImg.url].status;
        }
      }
    }

    const netSummary = networkSniffer.getSummary();
    const classifiedStylesheets = [];
    const seenStyleUrl = new Set();
    const rawStyleUrls = [
      ...((fontFaces && fontFaces.fontStylesheetUrls) || []),
      ...((fontFaces && fontFaces.iconStylesheetUrls) || []),
      ...((domainLibraries && domainLibraries.stylesheetUrls) || []),
      ...((netSummary.stylesheets || []).map((s) => s.url)),
    ];
    for (const sUrl of rawStyleUrls) {
      if (!sUrl || seenStyleUrl.has(sUrl)) continue;
      seenStyleUrl.add(sUrl);
      classifiedStylesheets.push({ url: sUrl, category: classifyRemoteStylesheet(sUrl) });
    }
    const remoteAssets = {
      faviconUrl: media.faviconUrl || null,
      fontStylesheetUrls: (fontFaces && fontFaces.fontStylesheetUrls) || [],
      iconStylesheetUrls: (fontFaces && fontFaces.iconStylesheetUrls) || [],
      stylesheets: classifiedStylesheets.slice(0, 40),
      lottieUrls: (netSummary.lottieJsons || []).map((l) => l.url),
    };

    // 1.6 采集 app-shell 交互态快照、业务 Block 交互/Hover 态快照并合并交互前已采集的干净静态区块快照（保持默认主题态，不受后续暗色探测影响）
    let snapshotBundle = { snapshots: [], svgAssets: [] };
    try {
      snapshotBundle = await captureDefaultSnapshots(page, context, {
        sourceUrl: targetUrl,
        viewport: { width: viewport.width, height: viewport.height, deviceScaleFactor: 1 },
        snapshotsDir,
        lightMeasurement,
        interactions,
        fontFaces,
        skipStaticSections: preInteractionStaticSnapshots.length > 0,
        svgRegistry: sharedSvgRegistry,
        preCapturedSnapshots: preInteractionStaticSnapshots,
      });
      if (preInteractionStaticSnapshots.length > 0) {
        for (const s of preInteractionStaticSnapshots) {
          if (!snapshotBundle.snapshots.some((x) => x.id === s.id)) {
            snapshotBundle.snapshots.push(s);
          }
        }
      }
      // 若从 app-shell 快照中测出更精确的顶栏容器最大宽度，同步写入 layout
      const appShellSnap = snapshotBundle.snapshots.find((s) => s.id === 'app-shell');
      if (appShellSnap && appShellSnap.slots && appShellSnap.slots.container && appShellSnap.slots.container.maxWidth) {
        lightMeasurement.layout.headerContainerMaxWidth = appShellSnap.slots.container.maxWidth;
      }
    } catch {
      snapshotBundle = {
        snapshots: preInteractionStaticSnapshots.slice(),
        svgAssets: Array.from(sharedSvgRegistry.values()),
      };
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

    // 归一化 Next.js next/font hash 字体名，保证 tokens.json 与 fonts.css 字体家族名一致
    if (lightMeasurement.fonts) {
      if (lightMeasurement.fonts.fontSans) {
        lightMeasurement.fonts.fontSans = normalizeFontStack(lightMeasurement.fonts.fontSans);
      }
      if (lightMeasurement.fonts.fontMono) {
        lightMeasurement.fonts.fontMono = normalizeFontStack(lightMeasurement.fonts.fontMono);
      }
    }

    // 字体授权 / 外链商业字体检测（统一复用 classifyFontFamily，避免与旧白名单脱节）
    const primaryFontFamily = lightMeasurement.fonts && lightMeasurement.fonts.fontSans
      ? normalizeFontFamilyName(lightMeasurement.fonts.fontSans.split(',')[0])
      : null;
    const primaryFontTier = primaryFontFamily ? classifyFontFamily(primaryFontFamily) : 'system';
    const isCustomWebFont = Boolean(
      primaryFontFamily && primaryFontTier === 'commercial-or-custom'
    );
    const fontAudit = {
      primaryFontFamily,
      licenseTier: primaryFontTier,
      isCustomWebFont,
      loadedFonts: (lightMeasurement.fonts && lightMeasurement.fonts.loadedFonts) || [],
    };

    const sanitizeStats = createSanitizeStats();
    let payloadData = {
      ...lightMeasurement,
      lightSupported,
      fontAudit,
      fontFaces,
      charting,
      domainLibraries,
      media,
      remoteAssets,
      interactions,
      snapshots: snapshotBundle.snapshots,
      svgAssets: snapshotBundle.svgAssets,
      dark: darkMeasurement,
      authMode: auth.authMode,
      loginWallDetected,
      finalUrl: page.url(),
      screenshotSaved: Boolean(screenshotPath && fs.existsSync(screenshotPath)),
      fullPageScreenshotSaved: Boolean(fullPageScreenshotPath && fs.existsSync(fullPageScreenshotPath)),
    };

    if (auth.sanitize) {
      payloadData = sanitizeObject(payloadData, sanitizeStats);
      if (renderedHtml) {
        renderedHtml = sanitizeHtmlSnapshot(renderedHtml, sanitizeStats);
      }
      if (renderedCssChunks.length > 0) {
        renderedCssChunks = renderedCssChunks.map((chunk) => sanitizeText(chunk, sanitizeStats));
      }
    }
    payloadData.sanitization = sanitizeStats;
    if (renderedHtml) payloadData.renderedHtml = renderedHtml;
    if (renderedCssChunks.length > 0) payloadData.renderedCssChunks = renderedCssChunks;

    return {
      available: true,
      ok: true,
      authMode: auth.authMode,
      browserLocale: auth.locale,
      savedStorageStatePath,
      capturedStorageState,
      data: payloadData,
    };
  } catch (err) {
    return {
      available: true,
      ok: false,
      authMode: auth.authMode,
      reason: `浏览器实测失败 (${err.message})`,
    };
  } finally {
    if (session) {
      await session.cleanup().catch(() => {});
    }
  }
}

/**
 * 复用单个 Chrome 实例（或已登录会话），对多个同源代表页批量扫描真实业务区块并保存整页参考截图
 * @param {Array<{route: string, url: string, slug: string}>} targets
 * @param {object} options
 */
async function probeMultiPagesSections(targets = [], options = {}) {
  const { timeoutMs = 15000, screenshotsDir = null, viewport = { width: 1440, height: 900 } } = options;
  if (!Array.isArray(targets) || targets.length === 0) return [];
  const pw = loadPlaywrightCore();
  let auth;
  try {
    auth = parseAuthOptions({
      cdpUrl: options.cdpUrl,
      storageState: options.storageState,
      interactiveLogin: false,
      sanitize: options.sanitize,
      locale: options.locale,
    });
  } catch {
    return [];
  }
  const executablePath = auth.authMode === 'cdp-reuse' ? null : findChromeExecutable();
  if (!pw || (auth.authMode !== 'cdp-reuse' && !executablePath)) return [];

  let session = null;
  const results = [];
  const sanitizeStats = createSanitizeStats();
  const firstTargetUrl = targets && targets[0] ? targets[0].url : '';
  try {
    session = await acquireBrowserSession(pw, executablePath, {
      viewport,
      auth,
      proxy: options.proxy || null,
      targetUrl: firstTargetUrl,
    });
    const { context } = session;
    // 多页扫描会为每个目标单独开 tab，先关闭 acquireBrowserSession 预建的空白 tab
    await session.page.close().catch(() => {});

    for (const target of targets) {
      const page = await context.newPage();
      page.setDefaultTimeout(timeoutMs);
      try {
        const resp = await page.goto(target.url, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
        if (!resp || resp.status() >= 400) continue;
        await Promise.race([
          page.waitForLoadState('networkidle').catch(() => {}),
          new Promise((r) => setTimeout(r, 3200)),
        ]);
        await page.waitForTimeout(200);

        let screenshotRel = null;
        if (screenshotsDir) {
          fs.mkdirSync(screenshotsDir, { recursive: true });
          const shotFile = path.join(screenshotsDir, `${target.slug}.png`);
          await page.screenshot({ path: shotFile, fullPage: true }).catch(() => {});
          if (fs.existsSync(shotFile)) screenshotRel = `source/screenshots/${target.slug}.png`;
        }

        const extracted = await page.evaluate(() => {
          function isVisible(el) {
            if (!el || el.nodeType !== 1) return false;
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
            const r = el.getBoundingClientRect();
            return r.width > 1 && r.height > 1;
          }
          function getCleanText(node) {
            if (!node) return '';
            const c = node.cloneNode(true);
            c.querySelectorAll('script, style, noscript').forEach((n) => n.remove());
            return (c.textContent || '').replace(/\s+/g, ' ').trim();
          }

          const title = document.title || null;
          const mainRoot = document.querySelector('main') || document.body;
          let rawSectionEls = Array.from(mainRoot.querySelectorAll(':scope > section, :scope > div > section, :scope > article, astro-island section'));
          if (rawSectionEls.length < 2) {
            rawSectionEls = Array.from(mainRoot.children).filter(
              (el) => !['HEADER', 'FOOTER', 'NAV', 'SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName)
            );
          }
          const flatSectionEls = [];
          for (const el of rawSectionEls) {
            if (!isVisible(el)) continue;
            const r = el.getBoundingClientRect();
            if (r.height < 60 || r.width < 320) continue;
            const innerSections = Array.from(el.querySelectorAll(':scope > section'));
            if (innerSections.length >= 2 && el.tagName === 'DIV') {
              for (const s of innerSections) flatSectionEls.push(s);
            } else {
              flatSectionEls.push(el);
            }
          }

          const sections = [];
          for (const sec of flatSectionEls) {
            if (!isVisible(sec)) continue;
            const r = sec.getBoundingClientRect();
            if (r.height < 60 || r.width < 320) continue;
            const headingEl = sec.querySelector('h1, h2, h3');
            const heading = headingEl ? getCleanText(headingEl).slice(0, 120) : null;
            const paraEl = Array.from(sec.querySelectorAll('p')).find((p) => {
              if (!isVisible(p)) return false;
              const t = getCleanText(p);
              return t.length >= 16 && t !== heading;
            });
            const subheading = paraEl ? getCleanText(paraEl).slice(0, 180) : null;
            const hasTable = Array.from(sec.querySelectorAll('table, [role="table"]')).some(isVisible);
            const hasTabs = Array.from(sec.querySelectorAll('[role="tablist"], [data-slot="tabs"]')).some(isVisible);
            const hasAccordion = Array.from(sec.querySelectorAll('details, button[aria-expanded]')).filter(isVisible).length >= 2;
            const hasForm = Array.from(sec.querySelectorAll('form, input[type="email"], input[type="text"], textarea')).some(isVisible);

            const ctaTexts = [];
            for (const btn of Array.from(sec.querySelectorAll('a, button, [role="button"]'))) {
              if (!isVisible(btn)) continue;
              const br = btn.getBoundingClientRect();
              if (br.width < 44 || br.height < 26 || br.height > 72) continue;
              const txt = getCleanText(btn);
              if (txt.length >= 2 && txt.length <= 40 && !ctaTexts.includes(txt)) {
                ctaTexts.push(txt);
                if (ctaTexts.length >= 5) break;
              }
            }
            const subHeadings = Array.from(sec.querySelectorAll('h2, h3, h4'))
              .filter((h) => h !== headingEl && isVisible(h))
              .map((h) => getCleanText(h).slice(0, 64))
              .filter(Boolean);
            const uniqueSubHeadings = [...new Set(subHeadings)].slice(0, 8);

            let maxGridCols = 1;
            for (const g of [sec, ...Array.from(sec.querySelectorAll('div, ul')).slice(0, 40)]) {
              if (!isVisible(g)) continue;
              const gcs = getComputedStyle(g);
              if (gcs.display.includes('grid') && gcs.gridTemplateColumns && gcs.gridTemplateColumns !== 'none') {
                const cols = gcs.gridTemplateColumns.split(/\s+/).filter((t) => t && t !== '0px').length;
                if (cols >= 2 && cols <= 6 && cols > maxGridCols) maxGridCols = cols;
              }
            }

            const secText = getCleanText(sec).slice(0, 1200);
            const hasPricePattern = /\$\s*\d+|\/\s*(?:mo|month|year)|free\s+plan|enterprise/i.test(secText);
            let kind = 'content-section';
            const hasSidebarOnPage = Boolean(document.querySelector('aside'));
            const isAppDashboardSurface = hasSidebarOnPage && (hasTable || r.height > window.innerHeight * 0.85);
            if (sections.length === 0 && !isAppDashboardSurface && (sec.querySelector('h1') || r.top < 260)) kind = 'hero';
            else if (hasTable) kind = 'comparison-table';
            else if (hasPricePattern && (maxGridCols >= 2 || uniqueSubHeadings.length >= 3)) kind = 'pricing-grid';
            else if (/faq|frequently asked|questions/i.test(heading || '') || hasAccordion) kind = 'faq';
            else if (hasForm) kind = 'form-section';
            else if (maxGridCols >= 2 && uniqueSubHeadings.length >= 2) kind = 'feature-grid';

            const layoutHint = hasTable ? 'table' : hasAccordion ? 'accordion' : maxGridCols >= 2 ? `grid-${maxGridCols}col` : 'single-column';
            if (!heading && !subheading && ctaTexts.length === 0 && !hasTable) continue;

            sections.push({
              index: sections.length + 1,
              tag: sec.tagName.toLowerCase(),
              kind,
              heading,
              subheading,
              width: Math.round(r.width),
              height: Math.round(r.height),
              layoutHint,
              cardCount: uniqueSubHeadings.length,
              hasTable,
              hasTabs,
              hasAccordion,
              hasForm,
              ctaTexts,
              sampleItems: uniqueSubHeadings.slice(0, 6),
            });
          }
          return { title, sections };
        });

        results.push({
          route: target.route,
          url: target.url,
          slug: target.slug,
          title: extracted.title,
          screenshot: screenshotRel,
          sectionCount: extracted.sections.length,
          sections: extracted.sections,
        });
      } catch {
        // 单页失败不影响其余代表页
      } finally {
        await page.close().catch(() => {});
      }
    }

  } catch {
    // ignore
  } finally {
    if (session) await session.cleanup().catch(() => {});
  }
  return auth.sanitize ? sanitizeObject(results, sanitizeStats) : results;
}

function parseProbeCliArgs(argv) {
  const opts = {
    url: null,
    screenshotPath: null,
    cdpUrl: null,
    storageState: null,
    interactiveLogin: false,
    loginTimeoutMs: 120000,
    saveStorageState: null,
    locale: null,
    proxy: null,
    sanitize: true,
  };
  const positional = [];
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    const nextVal = (flag) => {
      const v = argv[i + 1];
      if (!v || v.startsWith('--')) throw new Error(`参数 ${flag} 缺少取值`);
      i++;
      return v;
    };
    if (a === '--cdp-url') opts.cdpUrl = nextVal('--cdp-url');
    else if (a === '--storage-state') opts.storageState = nextVal('--storage-state');
    else if (a === '--interactive-login') opts.interactiveLogin = true;
    else if (a === '--login-timeout') opts.loginTimeoutMs = parseInt(nextVal('--login-timeout'), 10) || 120000;
    else if (a === '--save-storage-state') opts.saveStorageState = nextVal('--save-storage-state');
    else if (a === '--locale') opts.locale = nextVal('--locale');
    else if (a.startsWith('--locale=')) opts.locale = a.slice('--locale='.length);
    else if (a === '--proxy') opts.proxy = nextVal('--proxy');
    else if (a.startsWith('--proxy=')) opts.proxy = a.slice('--proxy='.length);
    else if (a === '--screenshot') opts.screenshotPath = nextVal('--screenshot');
    else if (a === '--no-sanitize') opts.sanitize = false;
    else if (!a.startsWith('--')) positional.push(a);
    else throw new Error(`未知参数: ${a}`);
  }
  if (positional[0]) opts.url = positional[0];
  if (positional[1] && !opts.screenshotPath) opts.screenshotPath = positional[1];
  return opts;
}

module.exports = {
  findChromeExecutable,
  loadPlaywrightCore,
  isBrowserProbeAvailable,
  resolveBrowserLocale,
  buildAcceptLanguageHeader,
  buildDefaultTempAuthPath,
  parseAuthOptions,
  looksLikeLoginWall,
  acquireBrowserSession,
  parseProbeCliArgs,
  rewriteSvgIds,
  extractCleanSvgAsset,
  dismissCookieBanners,
  dismissPromotionalOverlays,
  normalizeFontFamilyName,
  normalizeFontStack,
  isIconFontFamily,
  classifyFontFamily,
  parseFontFacesFromCss,
  dedupeAndPrioritizeFontFaces,
  probeFontFaces,
  createNetworkAssetSniffer,
  classifyRemoteStylesheet,
  resolveExternalSpriteXml,
  preloadExternalSprites,
  detectChartingFromSignals,
  detectChartingFromHtml,
  probeChartingProfile,
  DOMAIN_LIBRARY_FINGERPRINTS,
  detectDomainLibrariesFromSignals,
  detectDomainLibrariesFromHtml,
  probeDomainLibrariesProfile,
  probeMediaAssets,
  probeHotlinkAccess,
  measurePseudoDiffWithCdp,
  parseCssColorToRgba,
  blendRgbaOverRgb,
  rgbToHex,
  computeColorDeltaE,
  extractSurfaceLayerStack,
  extractFullAuditNodesInDom,
  captureFullAuditNodes,
  classifyColorRole,
  diffHoverSubtreeSnapshots,
  measureRealHoverDiff,
  probeStateTransitions,
  captureComponentSnapshot,
  collectIconsInContainer,
  captureBusinessBlockSnapshot,
  probeBusinessBlockInteractions,
  captureAppShellSnapshot,
  captureStaticSectionSnapshots,
  captureDefaultSnapshots,
  probeUrlWithBrowser,
  probeMultiPagesSections,
};

if (require.main === module) {
  let cliOpts;
  try {
    cliOpts = parseProbeCliArgs(process.argv);
  } catch (err) {
    console.error(`❌ 参数错误: ${err.message}`);
    process.exit(1);
  }
  if (!cliOpts.url) {
    console.error(
      '用法: node scripts/browser-probe.js <url> [screenshotPath] [--proxy <http://host:port>] [--cdp-url <url> | --storage-state <file> | --interactive-login] [--login-timeout <ms>] [--save-storage-state <file>]'
    );
    process.exit(1);
  }
  probeUrlWithBrowser(cliOpts.url, cliOpts)
    .then((res) => {
      // CLI stdout 绝不回显明文 capturedStorageState（Cookie/localStorage 凭据）
      const safeCliOutput = { ...res };
      if ('capturedStorageState' in safeCliOutput) {
        safeCliOutput.storageStateCaptured = Boolean(safeCliOutput.capturedStorageState);
        delete safeCliOutput.capturedStorageState;
      }
      console.log(JSON.stringify(safeCliOutput, null, 2));
      process.exit(res.ok ? 0 : 1);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
