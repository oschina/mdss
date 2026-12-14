#!/usr/bin/env node

/**
 * MDSS Update Checker — 零依赖、零阻塞版本检测模块
 * ============================================================
 * 基于根目录 VERSION 与 git ls-remote --tags origin 检测远端最新发版 Tag：
 *   - 默认模式：仅同步读 ~/.cache/mdss/update-check.json（< 1ms），超过 24h 时后台静默刷新；
 *   - 同步模式（forceSync: true）：实时查询远端 Tag（4s 超时），供 doctor.js / update.js 使用；
 *   - 支持 MDSS_NO_UPDATE_CHECK=1 或 --no-update-check 关闭；
 *   - 离线、无远端或未打 Tag 时静默降级，绝不报错打断主流程。
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawn } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 4000;

function normalizeVersion(raw) {
  return String(raw || '').trim().replace(/^v/i, '');
}

function getLocalVersion(repoRoot = REPO_ROOT) {
  const versionFile = path.join(repoRoot, 'VERSION');
  try {
    const raw = fs.readFileSync(versionFile, 'utf8');
    const ver = normalizeVersion(raw.split(/\r?\n/)[0]);
    return ver || '0.0.0';
  } catch {
    return '0.0.0';
  }
}

function parseSemver(raw) {
  const cleaned = normalizeVersion(raw);
  const match = cleaned.match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/);
  if (!match) return null;
  return {
    major: parseInt(match[1], 10),
    minor: parseInt(match[2], 10),
    patch: parseInt(match[3], 10),
    prerelease: match[4] ? match[4].split('.') : null,
    raw: cleaned,
  };
}

function compareSemver(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa && !pb) return 0;
  if (!pa) return -1;
  if (!pb) return 1;

  if (pa.major !== pb.major) return pa.major > pb.major ? 1 : -1;
  if (pa.minor !== pb.minor) return pa.minor > pb.minor ? 1 : -1;
  if (pa.patch !== pb.patch) return pa.patch > pb.patch ? 1 : -1;

  if (!pa.prerelease && !pb.prerelease) return 0;
  if (!pa.prerelease) return 1; // 正式版 > 预发布版
  if (!pb.prerelease) return -1;

  const len = Math.max(pa.prerelease.length, pb.prerelease.length);
  for (let i = 0; i < len; i++) {
    const ia = pa.prerelease[i];
    const ib = pb.prerelease[i];
    if (ia === undefined) return -1;
    if (ib === undefined) return 1;
    const na = /^\d+$/.test(ia) ? parseInt(ia, 10) : null;
    const nb = /^\d+$/.test(ib) ? parseInt(ib, 10) : null;
    if (na !== null && nb !== null) {
      if (na !== nb) return na > nb ? 1 : -1;
    } else if (na !== null) {
      return -1;
    } else if (nb !== null) {
      return 1;
    } else if (ia !== ib) {
      return ia > ib ? 1 : -1;
    }
  }
  return 0;
}

function parseLatestTagFromLsRemote(stdout) {
  if (!stdout) return null;
  let best = null;
  const lines = String(stdout).split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split(/\s+/);
    if (parts.length < 2) continue;
    const [commit, ref] = parts;
    if (!ref.startsWith('refs/tags/') || ref.endsWith('^{}')) continue;
    const tagName = ref.slice('refs/tags/'.length);
    const parsed = parseSemver(tagName);
    if (!parsed) continue;
    if (!best || compareSemver(parsed.raw, best.version) > 0) {
      best = {
        tag: tagName,
        version: parsed.raw,
        commit,
      };
    }
  }
  return best;
}

function getCacheDir() {
  if (process.env.MDSS_UPDATE_CACHE_DIR) {
    return path.resolve(process.env.MDSS_UPDATE_CACHE_DIR);
  }
  return path.join(os.homedir(), '.cache', 'mdss');
}

function getCacheFilePath() {
  return path.join(getCacheDir(), 'update-check.json');
}

function readCacheStore() {
  try {
    const raw = fs.readFileSync(getCacheFilePath(), 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.byRepo && typeof parsed.byRepo === 'object') {
      return parsed;
    }
    return { byRepo: {} };
  } catch {
    return { byRepo: {} };
  }
}

function writeCacheEntry(repoRoot, entry) {
  try {
    const cacheDir = getCacheDir();
    fs.mkdirSync(cacheDir, { recursive: true });
    const store = readCacheStore();
    store.byRepo[path.resolve(repoRoot)] = entry;
    fs.writeFileSync(getCacheFilePath(), JSON.stringify(store, null, 2) + '\n', 'utf8');
  } catch {
    // 缓存写入失败不影响主流程
  }
}

function readCacheEntry(repoRoot) {
  const store = readCacheStore();
  return store.byRepo[path.resolve(repoRoot)] || null;
}

function isUpdateCheckDisabled(argv = process.argv) {
  const envVal = String(process.env.MDSS_NO_UPDATE_CHECK || '').trim().toLowerCase();
  if (envVal === '1' || envVal === 'true' || envVal === 'yes') {
    return true;
  }
  if (Array.isArray(argv) && argv.includes('--no-update-check')) {
    return true;
  }
  return false;
}

function fetchRemoteLatestTag(repoRoot = REPO_ROOT, { timeoutMs = DEFAULT_TIMEOUT_MS, remote = 'origin' } = {}) {
  try {
    const stdout = execFileSync('git', ['ls-remote', '--tags', remote], {
      cwd: repoRoot,
      encoding: 'utf8',
      timeout: timeoutMs,
      stdio: ['ignore', 'pipe', 'ignore'],
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    });
    return parseLatestTagFromLsRemote(stdout);
  } catch {
    return null;
  }
}

function refreshCacheSync(repoRoot = REPO_ROOT, { timeoutMs = DEFAULT_TIMEOUT_MS, remote = 'origin' } = {}) {
  const latest = fetchRemoteLatestTag(repoRoot, { timeoutMs, remote });
  const entry = {
    checkedAt: new Date().toISOString(),
    checkedAtMs: Date.now(),
    latestVersion: latest ? latest.version : null,
    latestTag: latest ? latest.tag : null,
    latestCommit: latest ? latest.commit : null,
  };
  writeCacheEntry(repoRoot, entry);
  return entry;
}

function spawnBackgroundRefresh(repoRoot = REPO_ROOT) {
  try {
    const child = spawn(process.execPath, [__filename, '--refresh', path.resolve(repoRoot)], {
      detached: true,
      stdio: 'ignore',
      env: process.env,
    });
    child.unref();
  } catch {
    // 后台刷新启动失败时静默忽略
  }
}

function checkForUpdate(options = {}) {
  const {
    repoRoot = REPO_ROOT,
    forceSync = false,
    ttlMs = DEFAULT_TTL_MS,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    remote = 'origin',
    argv = process.argv,
  } = options;

  const localVersion = getLocalVersion(repoRoot);

  if (isUpdateCheckDisabled(argv)) {
    return {
      disabled: true,
      localVersion,
      latestVersion: null,
      latestTag: null,
      updateAvailable: false,
      checkedAt: null,
      source: 'disabled',
    };
  }

  let entry = null;
  let source = 'none';

  if (forceSync) {
    entry = refreshCacheSync(repoRoot, { timeoutMs, remote });
    source = 'sync';
  } else {
    entry = readCacheEntry(repoRoot);
    const now = Date.now();
    const isFresh = entry && typeof entry.checkedAtMs === 'number' && now - entry.checkedAtMs < ttlMs;
    if (entry) {
      source = 'cache';
    }
    if (!isFresh) {
      spawnBackgroundRefresh(repoRoot);
    }
  }

  const latestVersion = entry && entry.latestVersion ? entry.latestVersion : null;
  const latestTag = entry && entry.latestTag ? entry.latestTag : null;
  const updateAvailable = Boolean(latestVersion && compareSemver(latestVersion, localVersion) > 0);

  return {
    disabled: false,
    localVersion,
    latestVersion,
    latestTag,
    updateAvailable,
    checkedAt: entry ? entry.checkedAt : null,
    source,
  };
}

function formatUpdateNotice(info) {
  if (!info || !info.updateAvailable || !info.latestVersion) return '';
  return `[MDSS_UPDATE_AVAILABLE] 当前 v${info.localVersion} → 最新 v${info.latestVersion}（运行 node scripts/update.js 或对 Agent 说“帮我更新 MDSS”即可安全升级）`;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args[0] === '--refresh') {
    const targetRoot = args[1] ? path.resolve(args[1]) : REPO_ROOT;
    refreshCacheSync(targetRoot);
    process.exit(0);
  }
  const forceSync = args.includes('--sync') || args.includes('--check');
  const info = checkForUpdate({ forceSync, argv: args });
  if (args.includes('--json')) {
    console.log(JSON.stringify(info, null, 2));
  } else {
    const notice = formatUpdateNotice(info);
    console.log(notice || `MDSS 当前版本 v${info.localVersion}（已是最新或暂无更新记录）`);
  }
}

module.exports = {
  REPO_ROOT,
  DEFAULT_TTL_MS,
  getLocalVersion,
  parseSemver,
  compareSemver,
  parseLatestTagFromLsRemote,
  getCacheFilePath,
  readCacheEntry,
  writeCacheEntry,
  isUpdateCheckDisabled,
  fetchRemoteLatestTag,
  refreshCacheSync,
  checkForUpdate,
  formatUpdateNotice,
};
