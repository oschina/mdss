#!/usr/bin/env node

/**
 * MDSS 更新提醒与安全升级机制 — 离线自动化测试套件
 * ============================================================
 * 使用本地临时 bare Git 仓库模拟远端 Tag 与提交，零外网依赖。
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const {
  compareSemver,
  parseLatestTagFromLsRemote,
  checkForUpdate,
  formatUpdateNotice,
  getLocalVersion,
} = require('./lib/update-checker.js');
const { runUpdate } = require('./update.js');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✅ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`❌ FAIL: ${name}`);
    console.error(`   ${err.message}`);
    failed++;
  }
}

function git(args, cwd) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'MDSS Test',
      GIT_AUTHOR_EMAIL: 'test@mdss.local',
      GIT_COMMITTER_NAME: 'MDSS Test',
      GIT_COMMITTER_EMAIL: 'test@mdss.local',
    },
  }).trim();
}

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-update-test-'));
const cacheDir = path.join(tmpRoot, 'cache');
const bareDir = path.join(tmpRoot, 'remote.git');
const upstreamWorkDir = path.join(tmpRoot, 'upstream');
const userWorkDir = path.join(tmpRoot, 'user-repo');

process.env.MDSS_UPDATE_CACHE_DIR = cacheDir;
delete process.env.MDSS_NO_UPDATE_CHECK;

try {
  // 初始化本地 bare 远端 + 上游工作副本 + 用户本地副本
  fs.mkdirSync(bareDir, { recursive: true });
  git(['init', '--bare', '-b', 'main'], bareDir);

  git(['clone', bareDir, upstreamWorkDir], tmpRoot);
  fs.writeFileSync(path.join(upstreamWorkDir, 'VERSION'), '0.5.0\n', 'utf8');
  fs.writeFileSync(path.join(upstreamWorkDir, 'AGENTS.md'), '# initial rules\n', 'utf8');
  git(['add', '.'], upstreamWorkDir);
  git(['commit', '-m', 'chore: initial v0.5.0'], upstreamWorkDir);
  git(['push', '-u', 'origin', 'main'], upstreamWorkDir);

  git(['clone', bareDir, userWorkDir], tmpRoot);

  // 1. Semver 比较
  test('compareSemver 正确处理主次补丁、v 前缀与预发布版', () => {
    assert.strictEqual(compareSemver('0.5.0', '0.5.0'), 0);
    assert.strictEqual(compareSemver('v0.6.0', '0.5.9'), 1);
    assert.strictEqual(compareSemver('0.5.0', '0.5.1'), -1);
    assert.strictEqual(compareSemver('0.6.0', '0.6.0-beta.1'), 1);
    assert.strictEqual(compareSemver('0.6.0-beta.2', '0.6.0-beta.1'), 1);
  });

  // 2. ls-remote 解析
  test('parseLatestTagFromLsRemote 正确筛选最大语义化版本并忽略 ^{} 与非版本 Tag', () => {
    const sample = [
      'aaa111\trefs/tags/nightly',
      'bbb222\trefs/tags/v0.4.0',
      'ccc333\trefs/tags/v0.6.0-beta.1',
      'ddd444\trefs/tags/v0.6.0',
      'eee555\trefs/tags/v0.6.0^{}',
      'fff666\trefs/tags/v0.5.9',
    ].join('\n');
    const latest = parseLatestTagFromLsRemote(sample);
    assert.strictEqual(latest.tag, 'v0.6.0');
    assert.strictEqual(latest.version, '0.6.0');
  });

  // 3. 远端未打 Tag 时不误报
  test('远端尚无 Tag 时静默不误报更新', () => {
    const info = checkForUpdate({ repoRoot: userWorkDir, forceSync: true, argv: [] });
    assert.strictEqual(info.localVersion, '0.5.0');
    assert.strictEqual(info.latestVersion, null);
    assert.strictEqual(info.updateAvailable, false);
    assert.strictEqual(formatUpdateNotice(info), '');
  });

  // 4. 远端发版 v0.6.0 后可检测并命中缓存
  fs.writeFileSync(path.join(upstreamWorkDir, 'VERSION'), '0.6.0\n', 'utf8');
  fs.writeFileSync(path.join(upstreamWorkDir, 'AGENTS.md'), '# updated rules v0.6.0\n', 'utf8');
  git(['add', '.'], upstreamWorkDir);
  git(['commit', '-m', 'feat: release v0.6.0'], upstreamWorkDir);
  git(['tag', 'v0.6.0'], upstreamWorkDir);
  git(['push', 'origin', 'main', '--tags'], upstreamWorkDir);

  test('远端发布 v0.6.0 后，同步检查准确识别并写入缓存', () => {
    const info = checkForUpdate({ repoRoot: userWorkDir, forceSync: true, argv: [] });
    assert.strictEqual(info.updateAvailable, true);
    assert.strictEqual(info.localVersion, '0.5.0');
    assert.strictEqual(info.latestVersion, '0.6.0');
    const notice = formatUpdateNotice(info);
    assert.ok(notice.includes('[MDSS_UPDATE_AVAILABLE]'));
    assert.ok(notice.includes('v0.5.0'));
    assert.ok(notice.includes('v0.6.0'));
  });

  test('非同步模式零阻塞命中本地 24h 缓存', () => {
    const info = checkForUpdate({ repoRoot: userWorkDir, forceSync: false, argv: [] });
    assert.strictEqual(info.source, 'cache');
    assert.strictEqual(info.updateAvailable, true);
    assert.strictEqual(info.latestVersion, '0.6.0');
  });

  test('支持 --no-update-check 与 MDSS_NO_UPDATE_CHECK=1 禁用检查', () => {
    const byFlag = checkForUpdate({ repoRoot: userWorkDir, argv: ['node', 'x.js', '--no-update-check'] });
    assert.strictEqual(byFlag.disabled, true);
    assert.strictEqual(byFlag.updateAvailable, false);

    process.env.MDSS_NO_UPDATE_CHECK = '1';
    const byEnv = checkForUpdate({ repoRoot: userWorkDir, argv: [] });
    delete process.env.MDSS_NO_UPDATE_CHECK;
    assert.strictEqual(byEnv.disabled, true);
    assert.strictEqual(byEnv.updateAvailable, false);
  });

  // 5. update.js --check
  test('runUpdate --check 仅检查不改写本地仓库', () => {
    const res = runUpdate({ repoRoot: userWorkDir, check: true, skipDeps: true });
    assert.strictEqual(res.ok, true);
    assert.strictEqual(res.updateAvailable, true);
    assert.strictEqual(getLocalVersion(userWorkDir), '0.5.0');
  });

  // 6. 模拟用户自建未跟踪资产 + 脏已跟踪文件保护
  const customPackFile = path.join(userWorkDir, 'products', 'my-app', 'manifest.json');
  const customOutputFile = path.join(userWorkDir, 'output', 'my-app', 'page.tsx');
  fs.mkdirSync(path.dirname(customPackFile), { recursive: true });
  fs.mkdirSync(path.dirname(customOutputFile), { recursive: true });
  fs.writeFileSync(customPackFile, '{"id":"my-app"}\n', 'utf8');
  fs.writeFileSync(customOutputFile, 'export default function Page() { return null; }\n', 'utf8');

  // 修改已跟踪文件 AGENTS.md 触发保护
  fs.writeFileSync(path.join(userWorkDir, 'AGENTS.md'), '# local custom edit\n', 'utf8');

  test('已跟踪文件有未提交改动时，默认安全中止并提示 --stash', () => {
    const res = runUpdate({ repoRoot: userWorkDir, stash: false, skipDeps: true });
    assert.strictEqual(res.ok, false);
    assert.strictEqual(res.reason, 'dirty-tracked-files');
    assert.strictEqual(getLocalVersion(userWorkDir), '0.5.0');
    assert.ok(fs.existsSync(customPackFile));
  });

  test('传 --stash 时自动备份已跟踪改动、安全快进至 v0.6.0，且完整保留用户自建 products/ 与 output/', () => {
    const res = runUpdate({ repoRoot: userWorkDir, stash: true, skipDeps: true });
    assert.strictEqual(res.ok, true);
    assert.strictEqual(res.updated, true);
    assert.strictEqual(res.beforeVersion, '0.5.0');
    assert.strictEqual(res.afterVersion, '0.6.0');
    assert.ok(res.stashedRef && res.stashedRef.startsWith('mdss-update-backup-'));
    assert.strictEqual(getLocalVersion(userWorkDir), '0.6.0');
    // 用户未跟踪资产 100% 完好
    assert.strictEqual(fs.readFileSync(customPackFile, 'utf8'), '{"id":"my-app"}\n');
    assert.ok(fs.existsSync(customOutputFile));
    // 升级后再次检查应为无更新
    const afterInfo = checkForUpdate({ repoRoot: userWorkDir, forceSync: false, argv: [] });
    assert.strictEqual(afterInfo.updateAvailable, false);
  });
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}

console.log(`\n==================================================`);
console.log(`🧪 MDSS 更新机制测试完成: ${passed} 通过, ${failed} 失败`);
console.log(`==================================================\n`);
process.exit(failed > 0 ? 1 : 0);
