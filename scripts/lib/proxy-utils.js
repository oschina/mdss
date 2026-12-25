'use strict';

/**
 * MDSS Proxy Utils — 轻量级零依赖代理配置解析与原生代理请求工具
 * ============================================================
 * 优先级：
 *   1. CLI 显式 --proxy <url>
 *   2. 环境变量 HTTPS_PROXY / HTTP_PROXY / ALL_PROXY（尊重 NO_PROXY）
 *   3. macOS 系统代理（scutil --proxy，自动尊重 ExceptionsList 与本地回环豁免）
 */

const http = require('http');
const net = require('net');
const tls = require('tls');
const zlib = require('zlib');
const { execFileSync } = require('child_process');

function normalizeProxyUrl(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)
    ? trimmed
    : `http://${trimmed}`;
  try {
    const u = new URL(withScheme);
    if (!['http:', 'https:', 'socks:', 'socks4:', 'socks5:'].includes(u.protocol)) {
      return null;
    }
    if (!u.hostname) return null;
    return u.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

/**
 * 将代理 URL 转为 Playwright chromium.launch({ proxy }) 规范对象：
 * Playwright 不接受把 user:pass 内嵌在 server URL 中，必须拆分为 { server, username, password }。
 */
function toPlaywrightProxy(proxyUrl) {
  const normalized = normalizeProxyUrl(proxyUrl);
  if (!normalized) return null;
  try {
    const u = new URL(normalized);
    const server = `${u.protocol}//${u.host}`;
    const out = { server };
    if (u.username) out.username = decodeURIComponent(u.username);
    if (u.password) out.password = decodeURIComponent(u.password);
    return out;
  } catch {
    return null;
  }
}

function isLoopbackHost(hostname) {
  const h = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  return (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '::1' ||
    h === '0.0.0.0' ||
    h.endsWith('.localhost')
  );
}

function matchesBypassPattern(hostname, rawPattern) {
  const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  const pat = String(rawPattern || '').trim().toLowerCase();
  if (!host || !pat) return false;
  if (pat === '*') return true;
  if (pat === host) return true;
  // 去掉端口部分（如 localhost:8080）
  const cleanPat = pat.replace(/:\d+$/, '');
  if (cleanPat === host) return true;
  if (cleanPat.startsWith('*.')) {
    const suffix = cleanPat.slice(1); // ".local"
    return host.endsWith(suffix) || host === suffix.slice(1);
  }
  if (cleanPat.startsWith('.')) {
    return host.endsWith(cleanPat) || host === cleanPat.slice(1);
  }
  // 简易网段前缀匹配（例如 169.254/16、127.0.0.0/8）
  if (cleanPat.includes('/')) {
    const prefix = cleanPat.split('/')[0].replace(/(\.0)+$/, '');
    if (prefix && (host === prefix || host.startsWith(`${prefix}.`))) return true;
  }
  return false;
}

function isHostBypassed(hostname, patterns = []) {
  if (isLoopbackHost(hostname)) return true;
  if (!Array.isArray(patterns) || patterns.length === 0) return false;
  return patterns.some((p) => matchesBypassPattern(hostname, p));
}

/**
 * 解析 macOS `scutil --proxy` 标准输出
 */
function parseMacOsSystemProxy(scutilOutput) {
  if (!scutilOutput || typeof scutilOutput !== 'string') return null;
  const readVal = (key) => {
    const m = scutilOutput.match(new RegExp(`^\\s*${key}\\s*:\\s*(.+)$`, 'm'));
    return m ? m[1].trim() : null;
  };

  const httpEnabled = readVal('HTTPEnable') === '1';
  const httpHost = readVal('HTTPProxy');
  const httpPort = readVal('HTTPPort');

  const httpsEnabled = readVal('HTTPSEnable') === '1';
  const httpsHost = readVal('HTTPSProxy');
  const httpsPort = readVal('HTTPSPort');

  const socksEnabled = readVal('SOCKSEnable') === '1';
  const socksHost = readVal('SOCKSProxy');
  const socksPort = readVal('SOCKSPort');

  const exceptions = [];
  const excBlock = scutilOutput.match(/ExceptionsList\s*:\s*<array>\s*\{([\s\S]*?)\}/);
  if (excBlock) {
    for (const m of excBlock[1].matchAll(/^\s*\d+\s*:\s*(.+)$/gm)) {
      const val = m[1].trim();
      if (val) exceptions.push(val);
    }
  }

  const httpProxy =
    httpEnabled && httpHost && httpPort ? normalizeProxyUrl(`http://${httpHost}:${httpPort}`) : null;
  const httpsProxy =
    httpsEnabled && httpsHost && httpsPort ? normalizeProxyUrl(`http://${httpsHost}:${httpsPort}`) : null;
  const socksProxy =
    socksEnabled && socksHost && socksPort ? normalizeProxyUrl(`socks5://${socksHost}:${socksPort}`) : null;

  if (!httpProxy && !httpsProxy && !socksProxy) return null;
  return { httpProxy, httpsProxy, socksProxy, exceptions };
}

function detectMacOsSystemProxy({ execFn = null, platform = process.platform } = {}) {
  if (platform !== 'darwin') return null;
  try {
    const out = execFn
      ? execFn()
      : execFileSync('scutil', ['--proxy'], {
          encoding: 'utf8',
          timeout: 1500,
          stdio: ['ignore', 'pipe', 'ignore'],
        });
    return parseMacOsSystemProxy(out);
  } catch {
    return null;
  }
}

/**
 * 综合解析目标 URL 的有效代理配置
 */
function resolveProxyConfig({
  proxy = null,
  targetUrl = '',
  env = process.env,
  detectSystem = true,
  systemProxyInfo = undefined,
} = {}) {
  // 1) 显式 --proxy 优先级最高（即便指向本地测试地址也允许显式指定）
  if (proxy) {
    const normalized = normalizeProxyUrl(proxy);
    if (!normalized) {
      throw new Error(`非法的 --proxy 代理地址: "${proxy}"（示例: http://127.0.0.1:7890）`);
    }
    return { server: normalized, source: 'cli' };
  }

  let protocol = 'https:';
  let hostname = '';
  if (targetUrl) {
    try {
      const u = new URL(targetUrl);
      protocol = u.protocol;
      hostname = u.hostname;
    } catch {
      // ignore invalid targetUrl
    }
  }

  // 本地回环地址绝不自动套用环境变量或系统代理，避免影响本地测试服务
  if (hostname && isLoopbackHost(hostname)) {
    return null;
  }

  const safeEnv = env || {};
  const noProxyRaw = safeEnv.NO_PROXY || safeEnv.no_proxy || '';
  const noProxyList = noProxyRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (hostname && isHostBypassed(hostname, noProxyList)) {
    return null;
  }

  // 2) 环境变量代理
  const envCandidates =
    protocol === 'http:'
      ? [safeEnv.HTTP_PROXY, safeEnv.http_proxy, safeEnv.ALL_PROXY, safeEnv.all_proxy]
      : [safeEnv.HTTPS_PROXY, safeEnv.https_proxy, safeEnv.HTTP_PROXY, safeEnv.http_proxy, safeEnv.ALL_PROXY, safeEnv.all_proxy];
  for (const cand of envCandidates) {
    const normalized = normalizeProxyUrl(cand);
    if (normalized) {
      return { server: normalized, source: 'env' };
    }
  }

  // 3) macOS 系统代理自动感知（可通过 MDSS_DISABLE_SYSTEM_PROXY=1 关闭）
  if (detectSystem && safeEnv.MDSS_DISABLE_SYSTEM_PROXY !== '1') {
    const sysInfo = systemProxyInfo !== undefined ? systemProxyInfo : detectMacOsSystemProxy();
    if (sysInfo) {
      if (hostname && isHostBypassed(hostname, sysInfo.exceptions)) {
        return null;
      }
      const picked =
        protocol === 'http:'
          ? sysInfo.httpProxy || sysInfo.httpsProxy || sysInfo.socksProxy
          : sysInfo.httpsProxy || sysInfo.httpProxy || sysInfo.socksProxy;
      if (picked) {
        return { server: picked, source: 'system-macos' };
      }
    }
  }

  return null;
}

function decodeBodyBuffer(buf, contentEncoding) {
  const enc = String(contentEncoding || '').toLowerCase();
  try {
    if (enc.includes('gzip')) return zlib.gunzipSync(buf).toString('utf8');
    if (enc.includes('deflate')) return zlib.inflateSync(buf).toString('utf8');
    if (enc.includes('br') && typeof zlib.brotliDecompressSync === 'function') {
      return zlib.brotliDecompressSync(buf).toString('utf8');
    }
  } catch {
    // fall through to utf8
  }
  return buf.toString('utf8');
}

/**
 * 通过 HTTP 代理（含 HTTPS CONNECT 隧道）拉取文本，零第三方依赖
 */
function fetchTextViaProxy(targetUrl, proxyUrl, { timeoutMs = 15000, headers = {}, maxRedirects = 4 } = {}) {
  return new Promise((resolve) => {
    let pUrl;
    let tUrl;
    try {
      pUrl = new URL(proxyUrl);
      tUrl = new URL(targetUrl);
    } catch (err) {
      resolve({ ok: false, error: `代理或目标地址非法: ${err.message}` });
      return;
    }

    if (pUrl.protocol !== 'http:') {
      resolve({
        ok: false,
        unsupportedForNodeFetch: true,
        error: `Node 原生抓取暂不支持 ${pUrl.protocol} 代理协议，将优先交由浏览器代理执行`,
      });
      return;
    }

    const proxyAuth =
      pUrl.username || pUrl.password
        ? `Basic ${Buffer.from(`${decodeURIComponent(pUrl.username)}:${decodeURIComponent(pUrl.password)}`).toString('base64')}`
        : null;
    const proxyPort = parseInt(pUrl.port, 10) || 80;
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };

    const handleHttpResponse = (res) => {
      const status = res.statusCode || 0;
      if ([301, 302, 303, 307, 308].includes(status) && res.headers.location && maxRedirects > 0) {
        res.resume();
        let nextUrl;
        try {
          nextUrl = new URL(res.headers.location, targetUrl).toString();
        } catch {
          finish({ ok: false, status });
          return;
        }
        fetchTextViaProxy(nextUrl, proxyUrl, { timeoutMs, headers, maxRedirects: maxRedirects - 1 }).then(finish);
        return;
      }
      if (status < 200 || status >= 300) {
        res.resume();
        finish({ ok: false, status });
        return;
      }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const text = decodeBodyBuffer(Buffer.concat(chunks), res.headers['content-encoding']);
        finish({ ok: true, text, status });
      });
      res.on('error', (err) => finish({ ok: false, error: err.message }));
    };

    if (tUrl.protocol === 'http:') {
      const reqHeaders = {
        Host: tUrl.host,
        'Accept-Encoding': 'gzip, deflate',
        ...headers,
      };
      if (proxyAuth) reqHeaders['Proxy-Authorization'] = proxyAuth;
      const req = http.request(
        {
          host: pUrl.hostname,
          port: proxyPort,
          method: 'GET',
          path: tUrl.toString(),
          headers: reqHeaders,
          timeout: timeoutMs,
        },
        handleHttpResponse
      );
      req.on('timeout', () => {
        req.destroy();
        finish({ ok: false, error: '代理请求超时' });
      });
      req.on('error', (err) => finish({ ok: false, error: `代理连接失败 (${err.message})` }));
      req.end();
      return;
    }

    // HTTPS 目标：通过 HTTP 代理建立 CONNECT 隧道，再在其上发起 TLS HTTP/1.1 请求
    const targetPort = parseInt(tUrl.port, 10) || 443;
    const connectHeaders = { Host: `${tUrl.hostname}:${targetPort}` };
    if (proxyAuth) connectHeaders['Proxy-Authorization'] = proxyAuth;

    const connectReq = http.request({
      host: pUrl.hostname,
      port: proxyPort,
      method: 'CONNECT',
      path: `${tUrl.hostname}:${targetPort}`,
      headers: connectHeaders,
      timeout: timeoutMs,
    });

    connectReq.on('connect', (res, socket, head) => {
      if (res.statusCode !== 200) {
        socket.destroy();
        finish({ ok: false, error: `代理 CONNECT 隧道拒绝 (HTTP ${res.statusCode})` });
        return;
      }
      if (head && head.length > 0) {
        socket.unshift(head);
      }
      socket.on('error', (err) => {
        finish({ ok: false, error: `代理隧道底层连接异常 (${err.message})` });
      });

      let tlsSocket;
      try {
        const tlsOpts = { socket };
        // RFC 6066 禁止将 IP 地址作为 TLS SNI servername，否则 Node.js 会抛出 ERR_INVALID_ARG_VALUE
        if (!net.isIP(tUrl.hostname)) {
          tlsOpts.servername = tUrl.hostname;
        }
        tlsSocket = tls.connect(tlsOpts);
      } catch (err) {
        socket.destroy();
        finish({ ok: false, error: `代理 TLS 隧道建立失败 (${err.message})` });
        return;
      }

      tlsSocket.on('error', (err) => {
        tlsSocket.destroy();
        socket.destroy();
        finish({ ok: false, error: `代理 HTTPS 请求失败 (${err.message})` });
      });

      // 注意：Node.js 中仅当省略 agent（保持 undefined）时 http.request 才会直接调用 options.createConnection；
      // 若传 agent: false 会新建默认 http.Agent 反而绕过 createConnection 与 TLS 隧道。
      const req = http.request(
        {
          host: tUrl.hostname,
          port: targetPort,
          method: 'GET',
          path: `${tUrl.pathname || '/'}${tUrl.search || ''}`,
          headers: {
            Host: tUrl.host,
            Connection: 'close',
            'Accept-Encoding': 'gzip, deflate',
            ...headers,
          },
          createConnection: () => tlsSocket,
          timeout: timeoutMs,
        },
        handleHttpResponse
      );
      req.on('timeout', () => {
        req.destroy();
        tlsSocket.destroy();
        socket.destroy();
        finish({ ok: false, error: '代理 HTTPS 请求超时' });
      });
      req.on('error', (err) => {
        tlsSocket.destroy();
        socket.destroy();
        finish({ ok: false, error: `代理 HTTPS 请求失败 (${err.message})` });
      });
      req.end();
    });

    connectReq.on('timeout', () => {
      connectReq.destroy();
      finish({ ok: false, error: '代理隧道连接超时' });
    });
    connectReq.on('error', (err) => finish({ ok: false, error: `代理连接失败 (${err.message})` }));
    connectReq.end();
  });
}

module.exports = {
  normalizeProxyUrl,
  toPlaywrightProxy,
  isLoopbackHost,
  isHostBypassed,
  parseMacOsSystemProxy,
  detectMacOsSystemProxy,
  resolveProxyConfig,
  fetchTextViaProxy,
};
