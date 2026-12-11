#!/usr/bin/env node

/**
 * MDSS Probe Sanitization Guard — 采集素材自动脱敏守卫
 * ============================================================
 * 纯原生 Node.js（零第三方依赖）。
 * 在浏览器采集数据、DOM 骨架、Snapshot、evidence.md 落盘前自动检测并脱敏：
 *   - 鉴权凭据：Bearer Token / JWT / Cookie / Set-Cookie / API Key & Secret
 *   - URL 凭据：userinfo (user:pass@) 与敏感查询参数 (token/ticket/session/key/sig...)
 *   - 个人隐私 PII：真实邮箱（放行 example.com 等示例域）、中国大陆手机号、18 位身份证号
 *   - HTML 隐藏凭据：<input type="password" value="..."> 与隐藏 token 表单域
 *
 * 统计结果仅输出脱敏分类与命中次数，绝不回显原始敏感值。
 */

const SAFE_EMAIL_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'acme.com',
  'placeholder.com',
  'mdss.local',
  'localhost',
]);

const SENSITIVE_QUERY_KEYS = new Set([
  'token',
  'access_token',
  'id_token',
  'refresh_token',
  'auth',
  'auth_token',
  'ticket',
  'st',
  'session',
  'session_id',
  'sessionid',
  'sid',
  'apikey',
  'api_key',
  'key',
  'secret',
  'client_secret',
  'signature',
  'sig',
  'password',
  'passwd',
  'pwd',
  'jwt',
  'code',
]);

// 纯样式/视觉/哈希字段跳过 PII 正则，防止误伤颜色值、SVG 路径或时间戳
const SKIP_KEYS = new Set([
  'hash',
  'viewBox',
  'hex',
  'rgb',
  'rgba',
  'hsl',
  'backgroundColor',
  'color',
  'borderColor',
  'fill',
  'stroke',
  'boxShadow',
  'transform',
  'fontFamily',
  'fontSize',
  'lineHeight',
  'borderRadius',
  'width',
  'height',
]);

function createSanitizeStats() {
  return {
    totalRedactions: 0,
    byCategory: {
      authToken: 0,
      cookie: 0,
      secret: 0,
      urlParam: 0,
      email: 0,
      phone: 0,
      idCard: 0,
      htmlInput: 0,
    },
  };
}

function recordHit(stats, category, count = 1) {
  if (!stats || count <= 0) return;
  stats.totalRedactions += count;
  if (stats.byCategory && typeof stats.byCategory[category] === 'number') {
    stats.byCategory[category] += count;
  }
}

function sanitizeUrl(rawUrl, stats = null) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return rawUrl;
  try {
    const u = new URL(rawUrl);
    let changed = false;
    if (u.username || u.password) {
      u.username = '';
      u.password = '';
      recordHit(stats, 'urlParam', 1);
      changed = true;
    }
    for (const [k, v] of [...u.searchParams.entries()]) {
      if (SENSITIVE_QUERY_KEYS.has(k.toLowerCase()) && v && v !== '[REDACTED]' && v !== '%5BREDACTED%5D') {
        u.searchParams.set(k, '[REDACTED]');
        recordHit(stats, 'urlParam', 1);
        changed = true;
      }
    }
    return changed ? u.toString().replace(/%5BREDACTED%5D/gi, '[REDACTED]') : rawUrl;
  } catch {
    // 非完整 URL 时做轻量 query 参数正则清洗
    return rawUrl.replace(
      /([?&](?:token|access_token|id_token|refresh_token|auth|auth_token|ticket|session|session_id|sid|apikey|api_key|secret|signature|sig|password|pwd|jwt)=)([^&#\s"'<>]+)/gi,
      (full, prefix, val) => {
        if (val === '[REDACTED]' || /^%5BREDACTED%5D$/i.test(val)) return full;
        recordHit(stats, 'urlParam', 1);
        return `${prefix}[REDACTED]`;
      }
    );
  }
}

function sanitizeText(input, stats = null) {
  if (typeof input !== 'string' || input.length === 0) return input;
  let out = input;

  // 1. Authorization / Bearer Token
  out = out.replace(/\b(Bearer\s+)([A-Za-z0-9._~+/=-]{12,})/gi, (full, prefix, tok) => {
    if (tok === '[REDACTED_TOKEN]') return full;
    recordHit(stats, 'authToken', 1);
    return `${prefix}[REDACTED_TOKEN]`;
  });

  // 2. JWT (header.payload.signature)
  out = out.replace(/\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, () => {
    recordHit(stats, 'authToken', 1);
    return '[REDACTED_JWT]';
  });

  // 3. Cookie / Set-Cookie 头部与常见会话 Cookie 键值
  out = out.replace(/\b((?:Set-)?Cookie\s*:\s*)([^\r\n]+)/gi, (full, prefix, val) => {
    if (val.trim() === '[REDACTED_COOKIE]') return full;
    recordHit(stats, 'cookie', 1);
    return `${prefix}[REDACTED_COOKIE]`;
  });
  out = out.replace(
    /\b((?:JSESSIONID|PHPSESSID|connect\.sid|sessionid|session_id|csrftoken|csrf_token|auth_token|access_token|refresh_token)\s*=\s*)([^\s;,"'<>&#]{8,})/gi,
    (full, prefix, val) => {
      if (val === '[REDACTED_COOKIE]' || val === '[REDACTED]' || /^%5BREDACTED%5D$/i.test(val)) return full;
      recordHit(stats, 'cookie', 1);
      return `${prefix}[REDACTED_COOKIE]`;
    }
  );

  // 4. 常见 API Key / Secret 前缀与键值赋值
  out = out.replace(
    /\b(?:sk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{16,})\b/g,
    () => {
      recordHit(stats, 'secret', 1);
      return '[REDACTED_SECRET]';
    }
  );
  out = out.replace(
    /\b((?:api[_-]?key|secret[_-]?key|client[_-]?secret|private[_-]?key|access[_-]?secret)\s*[:=]\s*["']?)([A-Za-z0-9._+/=-]{12,})(["']?)/gi,
    (full, prefix, val, suffix) => {
      if (val === '[REDACTED_SECRET]') return full;
      recordHit(stats, 'secret', 1);
      return `${prefix}[REDACTED_SECRET]${suffix}`;
    }
  );

  // 5. 内嵌 URL 中的 userinfo 与敏感 query 参数
  out = out.replace(
    /\b(https?:\/\/)([^/\s:@"'<>]+:[^/\s@"'<>]+)(@)/gi,
    (full, proto, creds, at) => {
      if (creds === '[REDACTED_CREDENTIALS]') return full;
      recordHit(stats, 'urlParam', 1);
      return `${proto}[REDACTED_CREDENTIALS]${at}`;
    }
  );
  out = out.replace(
    /([?&](?:token|access_token|id_token|refresh_token|auth|auth_token|ticket|session|session_id|sid|apikey|api_key|secret|signature|sig|password|pwd|jwt)=)([^&#\s"'<>]+)/gi,
    (full, prefix, val) => {
      if (val === '[REDACTED]' || val === '[REDACTED_COOKIE]' || /^%5BREDACTED%5D$/i.test(val)) return full;
      recordHit(stats, 'urlParam', 1);
      return `${prefix}[REDACTED]`;
    }
  );

  // 6. 真实邮箱地址（放行示例域名）
  out = out.replace(/\b([A-Za-z0-9._%+-]{1,64})@([A-Za-z0-9.-]+\.[A-Za-z]{2,24})\b/g, (full, _user, domain) => {
    const lowerDomain = domain.toLowerCase();
    if (SAFE_EMAIL_DOMAINS.has(lowerDomain) || lowerDomain.endsWith('.example.com')) {
      return full;
    }
    recordHit(stats, 'email', 1);
    return '[REDACTED_EMAIL]';
  });

  // 7. 中国大陆 11 位手机号（含可选 +86 前缀，排除长数字串）
  out = out.replace(/(?<![\dA-Za-z_])(?:\+?86[\s-]?)?1[3-9]\d[\s-]?\d{4}[\s-]?\d{4}(?![\dA-Za-z_])/g, () => {
    recordHit(stats, 'phone', 1);
    return '[REDACTED_PHONE]';
  });

  // 8. 18 位中国身份证号（带出生年月基本校验）
  out = out.replace(
    /(?<![\dA-Za-z_])[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx](?![\dA-Za-z_])/g,
    () => {
      recordHit(stats, 'idCard', 1);
      return '[REDACTED_ID_CARD]';
    }
  );

  return out;
}

function sanitizeHtmlSnapshot(html, stats = null) {
  if (typeof html !== 'string' || html.length === 0) return html;
  let out = html;

  // 清洗 <input> 敏感默认值（兼容 type/name/value 任意属性先后顺序）
  out = out.replace(/<input\b[^>]*>/gi, (tag) => {
    const isPassword = /\btype\s*=\s*["']password["']/i.test(tag);
    const isSensitiveNamed = /\bname\s*=\s*["'][^"']*(?:token|csrf|secret|nonce|ticket|session|auth|password|passwd|pwd)[^"']*["']/i.test(tag);
    if (!isPassword && !isSensitiveNamed) return tag;
    return tag.replace(/(\bvalue\s*=\s*["'])([^"']+)(["'])/i, (full, prefix, val, suffix) => {
      if (val === '[REDACTED]') return full;
      if (!isPassword && val.length < 8) return full;
      recordHit(stats, 'htmlInput', 1);
      return `${prefix}[REDACTED]${suffix}`;
    });
  });

  return sanitizeText(out, stats);
}

function sanitizeObject(value, stats = null, keyName = '', seen = new WeakSet()) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    if (SKIP_KEYS.has(keyName)) return value;
    if (/url|href|src/i.test(keyName) && /^https?:\/\//i.test(value.trim())) {
      return sanitizeText(sanitizeUrl(value, stats), stats);
    }
    if (keyName === 'html' || keyName === 'domSkeleton') {
      return sanitizeHtmlSnapshot(value, stats);
    }
    return sanitizeText(value, stats);
  }
  if (typeof value !== 'object') return value;
  if (value instanceof Date || value instanceof RegExp) return value;
  if (seen.has(value)) return '[CIRCULAR]';
  seen.add(value);
  try {
    if (Array.isArray(value)) {
      return value.map((item) => sanitizeObject(item, stats, keyName, seen));
    }
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = sanitizeObject(v, stats, k, seen);
    }
    return out;
  } finally {
    seen.delete(value);
  }
}

function formatSanitizeSummary(stats) {
  if (!stats || !stats.totalRedactions) {
    return '未发现敏感凭据或隐私数据（0 处脱敏）';
  }
  const labels = {
    authToken: 'Token/JWT',
    cookie: 'Cookie',
    secret: 'API Key/Secret',
    urlParam: 'URL 敏感参数',
    email: '邮箱',
    phone: '手机号',
    idCard: '身份证号',
    htmlInput: '表单隐藏凭据',
  };
  const parts = Object.entries(stats.byCategory || {})
    .filter(([, count]) => count > 0)
    .map(([key, count]) => `${labels[key] || key} × ${count}`);
  return `已自动脱敏 ${stats.totalRedactions} 处敏感数据（${parts.join('、')}）`;
}

module.exports = {
  createSanitizeStats,
  sanitizeUrl,
  sanitizeText,
  sanitizeHtmlSnapshot,
  sanitizeObject,
  formatSanitizeSummary,
};
