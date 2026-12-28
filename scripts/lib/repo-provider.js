#!/usr/bin/env node

/**
 * MDSS Repo Provider — 多级降级前端仓库只读访问抽象层
 * ============================================================
 * 纯原生 Node.js（零第三方依赖），定义标准 RepoProvider 接口：
 *   - getMeta()
 *   - listFiles()
 *   - readFile(relPath)
 *   - readJson(relPath)
 *
 * 当前实现两级降级通道：
 *   - L1: GiteeMcpProvider (Remote MCP get_file_content + v5 branches SHA + git/trees 索引，失败自动降级 MCP 目录遍历)
 *   - L3: LocalRepoProvider (本地文件系统万能保底，零网络 / 零鉴权)
 *
 * 安全红线：
 *   - GITEE_ACCESS_TOKEN 仅驻留内存，绝不写入任何产物、日志或报错堆栈。
 *   - parseRepoTarget 强制剥离 URL userinfo 凭据。
 */

const fs = require('fs');
const path = require('path');

const EXCLUDED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'vendor',
  '.next',
  '.nuxt',
  'coverage',
  'storybook-static',
  'backstop_data',
  'mocks',
  '__snapshots__',
  '.turbo',
  '.cache',
  'out',
]);

const DEFAULT_MAX_FILES = 60;
const DEFAULT_MAX_FILE_BYTES = 256 * 1024;
const DEFAULT_CONCURRENCY = 6;
const DEFAULT_GITEE_MCP_URL = 'https://api.gitee.com/mcp';
const DEFAULT_GITEE_API_BASE = 'https://gitee.com/api/v5';

function toPosix(p) {
  return String(p || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
}

function isExcludedPath(relPath) {
  const parts = toPosix(relPath).split('/').filter(Boolean);
  return parts.some((seg) => EXCLUDED_DIRS.has(seg));
}

function scrubSecret(text, secret) {
  let out = String(text || '');
  if (secret && secret.length >= 6) {
    out = out.split(secret).join('[REDACTED]');
    out = out.split(encodeURIComponent(secret)).join('[REDACTED]');
  }
  out = out.replace(/([?&]access_token=)[^&\s"']+/gi, '$1[REDACTED]');
  out = out.replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi, '$1[REDACTED]');
  return out;
}

/**
 * 静默解析 GITEE_ACCESS_TOKEN（仅驻留内存）：
 * 优先级：opts.token -> process.env.GITEE_ACCESS_TOKEN -> MDSS/.env.local
 */
function resolveGiteeToken(opts = {}) {
  if (opts && typeof opts.token === 'string' && opts.token.trim()) {
    return opts.token.trim();
  }
  if (process.env.GITEE_ACCESS_TOKEN && process.env.GITEE_ACCESS_TOKEN.trim()) {
    return process.env.GITEE_ACCESS_TOKEN.trim();
  }
  const envCandidates = [
    opts.envFile,
    path.resolve(__dirname, '..', '..', '.env.local'),
    path.resolve(process.cwd(), '.env.local'),
  ].filter(Boolean);

  for (const envPath of envCandidates) {
    if (!fs.existsSync(envPath)) continue;
    try {
      const raw = fs.readFileSync(envPath, 'utf8');
      for (const line of raw.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const m = trimmed.match(/^(?:export\s+)?GITEE_ACCESS_TOKEN\s*=\s*(.+)$/);
        if (m) {
          let val = m[1].trim();
          if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
          }
          if (val) return val;
        }
      }
    } catch {
      // 静默忽略无法读取的 .env.local
    }
  }
  return null;
}

/**
 * 解析目标仓库标识（本地路径或 Gitee URL），并剥离 URL 中的凭据信息。
 */
function parseRepoTarget(target, opts = {}) {
  const raw = String(target || '').trim();
  if (!raw) {
    throw new Error('目标仓库参数不能为空');
  }
  const subpath = toPosix(opts.subpath || '');
  const ref = opts.ref ? String(opts.ref).trim() : null;

  // 1. gitee:owner/repo 简写
  const shortMatch = raw.match(/^gitee:([^/\s]+)\/([^/\s#?]+?)(?:\.git)?$/i);
  if (shortMatch) {
    const owner = shortMatch[1];
    const repo = shortMatch[2].replace(/\.git$/i, '');
    return {
      providerType: 'gitee',
      owner,
      repo,
      canonicalUrl: `https://gitee.com/${owner}/${repo}`,
      localPath: null,
      ref,
      subpath,
    };
  }

  // 2. git@gitee.com:owner/repo(.git)
  const sshMatch = raw.match(/^git@gitee\.com:([^/\s]+)\/([^/\s#?]+?)(?:\.git)?$/i);
  if (sshMatch) {
    const owner = sshMatch[1];
    const repo = sshMatch[2].replace(/\.git$/i, '');
    return {
      providerType: 'gitee',
      owner,
      repo,
      canonicalUrl: `https://gitee.com/${owner}/${repo}`,
      localPath: null,
      ref,
      subpath,
    };
  }

  // 3. https?://(user:pass@)?gitee.com/owner/repo(.git)
  if (/^https?:\/\//i.test(raw)) {
    let parsed;
    try {
      parsed = new URL(raw);
    } catch {
      throw new Error('无法解析的仓库 URL');
    }
    const host = parsed.hostname.toLowerCase();
    if (host === 'gitee.com' || host.endsWith('.gitee.com')) {
      const segs = parsed.pathname.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
      if (segs.length < 2) {
        throw new Error('Gitee 仓库 URL 缺少 owner/repo 路径');
      }
      const owner = segs[0];
      const repo = segs[1].replace(/\.git$/i, '');
      return {
        providerType: 'gitee',
        owner,
        repo,
        canonicalUrl: `https://gitee.com/${owner}/${repo}`,
        localPath: null,
        ref,
        subpath,
      };
    }
    throw new Error(`暂不支持的远程仓库主机: ${host}（当前支持 Gitee 与本地目录）`);
  }

  // 4. 默认作为本地目录处理
  const absPath = path.resolve(process.cwd(), raw);
  return {
    providerType: 'local',
    owner: null,
    repo: path.basename(absPath),
    canonicalUrl: `local:${path.basename(absPath)}`,
    localPath: absPath,
    ref,
    subpath,
  };
}

/**
 * 简单并发池，避免远程 API 并发过高触发限流
 */
async function mapWithConcurrency(items, worker, concurrency = DEFAULT_CONCURRENCY) {
  const list = Array.isArray(items) ? items : [];
  if (list.length === 0) return [];
  const limit = Math.max(1, Math.min(concurrency, list.length));
  const results = new Array(list.length);
  let cursor = 0;

  async function runOne() {
    while (true) {
      const idx = cursor++;
      if (idx >= list.length) break;
      results[idx] = await worker(list[idx], idx);
    }
  }

  await Promise.all(Array.from({ length: limit }, () => runOne()));
  return results;
}

/**
 * L3 万能保底：本地目录只读 Provider
 */
class LocalRepoProvider {
  constructor(options = {}) {
    this.rootDir = path.resolve(options.localPath || options.rootDir || '.');
    if (!fs.existsSync(this.rootDir) || !fs.statSync(this.rootDir).isDirectory()) {
      throw new Error(`目标仓库目录不存在: ${this.rootDir}`);
    }
    this.subpath = toPosix(options.subpath || '');
    this.ref = options.ref || null;
    this.maxFiles = options.maxFiles || DEFAULT_MAX_FILES;
    this.maxFileBytes = options.maxFileBytes || DEFAULT_MAX_FILE_BYTES;
    this.canonicalUrl = options.canonicalUrl || `local:${path.basename(this.rootDir)}`;
    this.repoName = path.basename(this.rootDir);
    this._allFilesCache = null;
  }

  async getMeta() {
    return {
      provider: 'local',
      canonicalUrl: this.canonicalUrl,
      owner: null,
      repo: this.repoName,
      repoName: this.repoName,
      ref: this.ref,
      commitSha: null,
      subpath: this.subpath || null,
      rootDir: this.rootDir,
    };
  }

  async listFiles() {
    if (this._allFilesCache) return this._allFilesCache;

    const files = [];
    const rootMetaFiles = ['package.json', 'pnpm-workspace.yaml', 'AGENTS.md', 'CLAUDE.md'];
    const baseScanDir = this.subpath ? path.join(this.rootDir, this.subpath) : this.rootDir;

    if (this.subpath) {
      for (const metaRel of rootMetaFiles) {
        const full = path.join(this.rootDir, metaRel);
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
          files.push(metaRel);
        }
      }
    }

    if (fs.existsSync(baseScanDir) && fs.statSync(baseScanDir).isDirectory()) {
      const walk = (dir, depth = 0) => {
        if (depth > 10) return;
        let entries;
        try {
          entries = fs.readdirSync(dir, { withFileTypes: true });
        } catch {
          return;
        }
        for (const entry of entries) {
          if (EXCLUDED_DIRS.has(entry.name)) continue;
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            walk(full, depth + 1);
          } else if (entry.isFile()) {
            const rel = toPosix(path.relative(this.rootDir, full));
            if (!isExcludedPath(rel)) {
              files.push(rel);
            }
          }
        }
      };
      walk(baseScanDir);
    }

    this._allFilesCache = Array.from(new Set(files)).sort();
    return this._allFilesCache;
  }

  async readFile(relPath) {
    const clean = toPosix(relPath);
    if (!clean || clean.includes('..')) return null;
    const full = path.join(this.rootDir, clean);
    const resolved = path.resolve(full);
    if (!resolved.startsWith(this.rootDir + path.sep) && resolved !== this.rootDir) {
      return null;
    }
    if (!fs.existsSync(resolved)) return null;
    try {
      const st = fs.statSync(resolved);
      if (!st.isFile() || st.size > this.maxFileBytes) return null;
      return fs.readFileSync(resolved, 'utf8');
    } catch {
      return null;
    }
  }

  async readJson(relPath) {
    const raw = await this.readFile(relPath);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
}

/**
 * 解析 MCP tools/call 返回的 text/json 内容，兼容 base64 文件对象与目录数组
 */
function extractMcpToolPayload(rpcResponse) {
  if (!rpcResponse || rpcResponse.error) {
    const msg = rpcResponse?.error?.message || 'MCP 返回未知错误';
    throw new Error(msg);
  }
  const result = rpcResponse.result;
  if (!result) return null;
  if (result.isError) {
    const errText = Array.isArray(result.content)
      ? result.content.map((c) => c.text || '').join(' ')
      : 'MCP 工具调用失败';
    throw new Error(errText);
  }

  if (Array.isArray(result.content)) {
    const textPart = result.content.find((c) => c && c.type === 'text' && typeof c.text === 'string');
    if (textPart) {
      const txt = textPart.text.trim();
      if ((txt.startsWith('{') && txt.endsWith('}')) || (txt.startsWith('[') && txt.endsWith(']'))) {
        try {
          return JSON.parse(txt);
        } catch {
          return txt;
        }
      }
      return txt;
    }
  }
  return result;
}

function decodeContentPayload(payload, maxFileBytes) {
  if (payload === null || payload === undefined) return null;
  if (typeof payload === 'string') {
    if (Buffer.byteLength(payload, 'utf8') > maxFileBytes) return null;
    return payload;
  }
  if (Array.isArray(payload)) {
    // 目录列表不是单文件
    return null;
  }
  if (typeof payload === 'object') {
    if (typeof payload.size === 'number' && payload.size > maxFileBytes) return null;
    if (typeof payload.content === 'string') {
      if (payload.encoding === 'base64') {
        const cleaned = payload.content.replace(/\s+/g, '');
        const buf = Buffer.from(cleaned, 'base64');
        if (buf.length > maxFileBytes) return null;
        return buf.toString('utf8');
      }
      if (Buffer.byteLength(payload.content, 'utf8') > maxFileBytes) return null;
      return payload.content;
    }
  }
  return null;
}

/**
 * 解析 JSON 或 SSE (text/event-stream) 响应体
 */
function parseJsonOrSse(text, contentType = '') {
  const trimmed = String(text || '').trim();
  if (!trimmed) return null;
  if (contentType.includes('text/event-stream') || trimmed.startsWith('event:') || trimmed.startsWith('data:')) {
    const dataLines = [];
    for (const line of trimmed.split(/\r?\n/)) {
      if (line.startsWith('data:')) {
        const payload = line.slice(5).trim();
        if (payload && payload !== '[DONE]') {
          dataLines.push(payload);
        }
      }
    }
    // 取最后一个包含 result 或 error 的 JSON-RPC 消息
    for (let i = dataLines.length - 1; i >= 0; i--) {
      try {
        const parsed = JSON.parse(dataLines[i]);
        if (parsed && (parsed.result !== undefined || parsed.error !== undefined)) {
          return parsed;
        }
      } catch {
        // 忽略非 JSON 事件行
      }
    }
    return null;
  }
  return JSON.parse(trimmed);
}

/**
 * L1 远程零克隆首选：Gitee Remote MCP + v5 树索引 Provider
 */
class GiteeMcpProvider {
  constructor(options = {}) {
    this.owner = options.owner;
    this.repo = options.repo;
    if (!this.owner || !this.repo) {
      throw new Error('GiteeMcpProvider 缺少 owner 或 repo');
    }
    this.ref = options.ref || null;
    this.subpath = toPosix(options.subpath || '');
    this.canonicalUrl = options.canonicalUrl || `https://gitee.com/${this.owner}/${this.repo}`;
    this.mcpUrl = options.mcpUrl || process.env.GITEE_MCP_URL || DEFAULT_GITEE_MCP_URL;
    this.apiBaseUrl = (options.apiBaseUrl || process.env.GITEE_API_BASE_URL || DEFAULT_GITEE_API_BASE).replace(/\/+$/, '');
    this.maxFiles = options.maxFiles || DEFAULT_MAX_FILES;
    this.maxFileBytes = options.maxFileBytes || DEFAULT_MAX_FILE_BYTES;
    this.concurrency = options.concurrency || DEFAULT_CONCURRENCY;
    this.timeoutMs = options.timeoutMs || 20000;

    // 令牌仅驻留内存私有字段，绝不序列化输出
    this._token = resolveGiteeToken(options);
    this._rpcId = 0;
    this._metaCache = null;
    this._filesCache = null;
    this._fileCache = new Map();
    this._fallbackMode = null;
    this._treeTruncated = false;
  }

  async _fetchWithRetry(url, init = {}, retries = 1) {
    let lastErr = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const res = await fetch(url, { ...init, signal: controller.signal });
        clearTimeout(timer);
        if (res.status >= 500 && attempt < retries) {
          lastErr = new Error(`HTTP ${res.status}`);
          continue;
        }
        return res;
      } catch (err) {
        clearTimeout(timer);
        lastErr = err;
        if (attempt < retries) continue;
      }
    }
    throw new Error(scrubSecret(lastErr?.message || '网络请求失败', this._token));
  }

  async _fetchV5Json(endpointPath) {
    if (this._v5NetworkDown) {
      throw new Error('Gitee v5 API 网络超时不可达（已熔断，自动降级 MCP）');
    }
    const base = `${this.apiBaseUrl}${endpointPath}`;
    const headers = {
      Accept: 'application/json',
      'User-Agent': 'mdss-repo-enrich/1.0',
    };
    if (this._token) {
      headers.Authorization = `Bearer ${this._token}`;
    }

    let res;
    try {
      res = await this._fetchWithRetry(base, { method: 'GET', headers });
      // Gitee v5 部分接口仅接受 access_token query 参数，遇到 401/403 时仅在内存请求中回退一次
      if ((res.status === 401 || res.status === 403) && this._token) {
        const sep = base.includes('?') ? '&' : '?';
        const fallbackUrl = `${base}${sep}access_token=${encodeURIComponent(this._token)}`;
        res = await this._fetchWithRetry(fallbackUrl, {
          method: 'GET',
          headers: { Accept: 'application/json', 'User-Agent': 'mdss-repo-enrich/1.0' },
        });
      }
    } catch (err) {
      // 仅对网络级不可达/超时触发熔断（HTTP 4xx/5xx 不触发）
      this._v5NetworkDown = true;
      throw err;
    }

    if (!res.ok) {
      throw new Error(`Gitee API 请求失败 (HTTP ${res.status})`);
    }
    return res.json();
  }

  async _callMcpTool(toolName, args) {
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'User-Agent': 'mdss-repo-enrich/1.0',
    };
    if (this._token) {
      headers.Authorization = `Bearer ${this._token}`;
    }

    const body = JSON.stringify({
      jsonrpc: '2.0',
      id: ++this._rpcId,
      method: 'tools/call',
      params: {
        name: toolName,
        arguments: args,
      },
    });

    const res = await this._fetchWithRetry(this.mcpUrl, {
      method: 'POST',
      headers,
      body,
    });

    if (!res.ok) {
      throw new Error(`Gitee MCP 请求失败 (HTTP ${res.status})`);
    }

    const text = await res.text();
    const contentType = res.headers.get('content-type') || '';
    const rpc = parseJsonOrSse(text, contentType);
    return extractMcpToolPayload(rpc);
  }

  async getMeta() {
    if (this._metaCache) return this._metaCache;
    if (this._metaPromise) return this._metaPromise;
    this._metaPromise = this._loadMetaOnce();
    try {
      return await this._metaPromise;
    } finally {
      this._metaPromise = null;
    }
  }

  async _loadMetaOnce() {

    let effectiveRef = this.ref;
    let defaultBranch = null;
    let commitSha = null;

    // 1. 未传 --ref 时查仓库元数据获取 default_branch
    if (!effectiveRef) {
      try {
        const repoInfo = await this._fetchV5Json(`/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}`);
        if (repoInfo && typeof repoInfo.default_branch === 'string' && repoInfo.default_branch) {
          defaultBranch = repoInfo.default_branch;
          effectiveRef = defaultBranch;
        }
      } catch {
        // 降级使用 master
      }
      if (!effectiveRef) effectiveRef = 'master';
    }

    // 2. 通过 branches 接口将分支名（支持含斜杠如 refactor/repo-revamp）解析为 commit SHA
    try {
      const branchInfo = await this._fetchV5Json(
        `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}/branches/${encodeURIComponent(effectiveRef)}`
      );
      if (branchInfo && branchInfo.commit && branchInfo.commit.sha) {
        commitSha = String(branchInfo.commit.sha);
      }
    } catch {
      // 尝试 commits 接口兜底（兼容传入 tag 或直接 commit SHA）
      try {
        const commitInfo = await this._fetchV5Json(
          `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}/commits/${encodeURIComponent(effectiveRef)}`
        );
        if (commitInfo && commitInfo.sha) {
          commitSha = String(commitInfo.sha);
        }
      } catch {
        // 保持 commitSha 为 null，后续仍可按 ref 尝试 MCP 读取
      }
    }

    this._metaCache = {
      provider: 'gitee-mcp',
      canonicalUrl: this.canonicalUrl,
      owner: this.owner,
      repo: this.repo,
      repoName: this.repo,
      ref: effectiveRef,
      defaultBranch,
      commitSha,
      subpath: this.subpath || null,
      fallbackMode: this._fallbackMode,
    };
    return this._metaCache;
  }

  _filterTreePaths(allPaths) {
    const rootMetaSet = new Set(['package.json', 'pnpm-workspace.yaml', 'AGENTS.md', 'CLAUDE.md']);
    const prefix = this.subpath ? `${this.subpath}/` : '';
    const out = [];
    for (const rawPath of allPaths) {
      const rel = toPosix(rawPath);
      if (!rel || isExcludedPath(rel)) continue;
      if (this.subpath) {
        if (rel.startsWith(prefix) || rel === this.subpath || rootMetaSet.has(rel)) {
          out.push(rel);
        }
      } else {
        out.push(rel);
      }
    }
    return Array.from(new Set(out)).sort();
  }

  async _listFilesViaMcpFallback(meta) {
    this._fallbackMode = 'mcp-dir-walk';
    const rootSeeds = this.subpath
      ? ['', this.subpath]
      : ['', 'src', 'packages', 'apps', 'pages', 'common', 'styles', 'docs'];

    const queue = [];
    const visitedDirs = new Set();
    const collectedFiles = [];

    for (const seed of rootSeeds) {
      const cleanSeed = toPosix(seed);
      if (!visitedDirs.has(cleanSeed)) {
        visitedDirs.add(cleanSeed);
        queue.push({ dir: cleanSeed, depth: 0 });
      }
    }

    const maxDirsToScan = 25;
    let scannedDirs = 0;

    while (queue.length > 0 && scannedDirs < maxDirsToScan) {
      const batch = queue.splice(0, this.concurrency);
      scannedDirs += batch.length;
      const results = await mapWithConcurrency(
        batch,
        async (item) => {
          try {
            const payload = await this._callMcpTool('get_file_content', {
              owner: this.owner,
              repo: this.repo,
              path: item.dir || '.',
              ref: meta.ref,
            });
            return { item, payload };
          } catch {
            return { item, payload: null };
          }
        },
        this.concurrency
      );

      for (const { item, payload } of results) {
        if (!Array.isArray(payload)) continue;
        for (const entry of payload) {
          if (!entry || !entry.path) continue;
          const entryPath = toPosix(entry.path);
          if (isExcludedPath(entryPath)) continue;
          if (entry.type === 'file' || entry.type === 'blob') {
            collectedFiles.push(entryPath);
          } else if ((entry.type === 'dir' || entry.type === 'tree') && item.depth < 3) {
            if (!visitedDirs.has(entryPath)) {
              // 若指定 subpath，仅深入 subpath 内部目录
              if (!this.subpath || entryPath === this.subpath || entryPath.startsWith(`${this.subpath}/`)) {
                visitedDirs.add(entryPath);
                queue.push({ dir: entryPath, depth: item.depth + 1 });
              }
            }
          }
        }
      }
    }

    if (this._metaCache) {
      this._metaCache.fallbackMode = this._fallbackMode;
    }
    return this._filterTreePaths(collectedFiles);
  }

  async listFiles() {
    if (this._filesCache) return this._filesCache;
    const meta = await this.getMeta();
    const treeTarget = meta.commitSha || encodeURIComponent(meta.ref);

    try {
      const treeData = await this._fetchV5Json(
        `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}/git/trees/${treeTarget}?recursive=1`
      );
      if (treeData && Array.isArray(treeData.tree)) {
        this._treeTruncated = Boolean(treeData.truncated);
        const blobPaths = treeData.tree
          .filter((item) => item && item.type === 'blob' && typeof item.path === 'string')
          .map((item) => item.path);
        const filtered = this._filterTreePaths(blobPaths);
        const hasSubpathFiles = this.subpath
          ? filtered.some((rel) => rel === this.subpath || rel.startsWith(`${this.subpath}/`))
          : filtered.length > 0;
        if (!this._treeTruncated || hasSubpathFiles) {
          this._filesCache = filtered;
          return this._filesCache;
        }
        // 超大仓被截断且目标 subpath 未出现在截断树中时，降级 MCP 目录遍历并保留根元文件
        const fallbackFiles = await this._listFilesViaMcpFallback(meta);
        this._filesCache = Array.from(new Set([...filtered, ...fallbackFiles])).sort();
        return this._filesCache;
      }
    } catch {
      // v5 树索引不可用时自动降级为 MCP 目录遍历
    }

    this._filesCache = await this._listFilesViaMcpFallback(meta);
    return this._filesCache;
  }

  async readFile(relPath) {
    const clean = toPosix(relPath);
    if (!clean) return null;
    if (this._fileCache.has(clean)) {
      return this._fileCache.get(clean);
    }

    const meta = await this.getMeta();
    let content = null;

    // 1. 优先通过 Remote MCP get_file_content 读取
    try {
      const payload = await this._callMcpTool('get_file_content', {
        owner: this.owner,
        repo: this.repo,
        path: clean,
        ref: meta.ref,
      });
      content = decodeContentPayload(payload, this.maxFileBytes);
    } catch {
      content = null;
    }

    // 2. MCP 单文件读取失败时降级到 v5 contents API
    if (content === null) {
      try {
        const encodedPath = clean.split('/').map((s) => encodeURIComponent(s)).join('/');
        const data = await this._fetchV5Json(
          `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}/contents/${encodedPath}?ref=${encodeURIComponent(meta.ref)}`
        );
        content = decodeContentPayload(data, this.maxFileBytes);
      } catch {
        content = null;
      }
    }

    this._fileCache.set(clean, content);
    return content;
  }

  async readJson(relPath) {
    const raw = await this.readFile(relPath);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
}

/**
 * 统一工厂：根据目标类型返回对应 Provider
 */
function createRepoProvider(target, opts = {}) {
  const parsed = parseRepoTarget(target, opts);
  if (parsed.providerType === 'local') {
    return new LocalRepoProvider({
      ...opts,
      localPath: parsed.localPath,
      canonicalUrl: parsed.canonicalUrl,
      ref: parsed.ref,
      subpath: parsed.subpath,
    });
  }
  if (parsed.providerType === 'gitee') {
    return new GiteeMcpProvider({
      ...opts,
      owner: parsed.owner,
      repo: parsed.repo,
      canonicalUrl: parsed.canonicalUrl,
      ref: parsed.ref,
      subpath: parsed.subpath,
    });
  }
  throw new Error(`不支持的 Provider 类型: ${parsed.providerType}`);
}

module.exports = {
  EXCLUDED_DIRS,
  DEFAULT_MAX_FILES,
  DEFAULT_MAX_FILE_BYTES,
  DEFAULT_CONCURRENCY,
  toPosix,
  isExcludedPath,
  scrubSecret,
  resolveGiteeToken,
  parseRepoTarget,
  mapWithConcurrency,
  LocalRepoProvider,
  GiteeMcpProvider,
  createRepoProvider,
};
