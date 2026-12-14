#!/usr/bin/env node

/**
 * MDSS Safe Updater — 一键安全升级工具
 * ============================================================
 * 用法:
 *   node scripts/update.js            # 检查并安全快进升级（不破坏用户自建 products/ 与 output/）
 *   node scripts/update.js --check    # 仅实时检查远端是否有新版本
 *   node scripts/update.js --stash    # 已跟踪核心文件有本地改动时，先自动 git stash 备份再升级
 *   node scripts/update.js --json     # 输出结构化 JSON 供 Agent 消费
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const {
  REPO_ROOT,
  getLocalVersion,
  checkForUpdate,
  refreshCacheSync,
  formatUpdateNotice,
} = require('./lib/update-checker.js');

function git(args, repoRoot, { timeout = 15000 } = {}) {
  return execFileSync('git', args, {
    cwd: repoRoot,
    encoding: 'utf8',
    timeout,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  }).trim();
}

function hashFile(filePath) {
  try {
    const buf = fs.readFileSync(filePath);
    return crypto.createHash('sha256').update(buf).digest('hex');
  } catch {
    return null;
  }
}

function inspectWorkingTree(repoRoot) {
  const statusOut = git(['status', '--porcelain'], repoRoot);
  const trackedChanges = [];
  const untrackedFiles = [];
  if (statusOut) {
    for (const line of statusOut.split(/\r?\n/)) {
      if (!line) continue;
      if (line.startsWith('?? ')) {
        untrackedFiles.push(line.slice(3).trim());
      } else {
        trackedChanges.push(line.trim());
      }
    }
  }
  return { trackedChanges, untrackedFiles };
}

function parseArgs(argv) {
  const args = argv.slice(2);
  const opts = {
    check: false,
    stash: false,
    json: false,
    help: false,
    skipDeps: false,
    repoRoot: REPO_ROOT,
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--check') opts.check = true;
    else if (a === '--stash') opts.stash = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--skip-deps') opts.skipDeps = true;
    else if (a === '--repo' && args[i + 1]) {
      opts.repoRoot = path.resolve(args[++i]);
    }
  }
  return opts;
}

function runUpdate(options = {}) {
  const {
    repoRoot = REPO_ROOT,
    check = false,
    stash = false,
    skipDeps = false,
  } = options;

  const beforeVersion = getLocalVersion(repoRoot);
  const checkInfo = checkForUpdate({ repoRoot, forceSync: true, timeoutMs: 8000, argv: [] });

  if (check) {
    return {
      ok: true,
      mode: 'check',
      localVersion: checkInfo.localVersion,
      latestVersion: checkInfo.latestVersion,
      latestTag: checkInfo.latestTag,
      updateAvailable: checkInfo.updateAvailable,
      notice: formatUpdateNotice(checkInfo),
    };
  }

  // 确认当前分支
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD'], repoRoot);
  if (!branch || branch === 'HEAD') {
    return {
      ok: false,
      reason: 'detached-head',
      message: '当前处于游离 HEAD 状态，无法自动拉取更新。请先切回主分支（如 git checkout main）后再试。',
    };
  }

  // 检查工作区：未跟踪文件（用户自建 products/ 与 output/）天然放行；已跟踪改动需保护
  const { trackedChanges } = inspectWorkingTree(repoRoot);
  let stashedRef = null;
  if (trackedChanges.length > 0) {
    if (!stash) {
      return {
        ok: false,
        reason: 'dirty-tracked-files',
        trackedChanges,
        message: `检测到 ${trackedChanges.length} 处已跟踪核心文件的本地未提交改动，已安全中止以避免覆盖。`,
        fixHint: '请运行 node scripts/update.js --stash 自动备份这些改动后再升级，或先手动提交/还原。',
      };
    }
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const stashMsg = `mdss-update-backup-${stamp}`;
    git(['stash', 'push', '-m', stashMsg], repoRoot);
    stashedRef = stashMsg;
  }

  const beforeHead = git(['rev-parse', 'HEAD'], repoRoot);
  const pkgPath = path.join(repoRoot, 'workbench', 'package.json');
  const lockPath = path.join(repoRoot, 'workbench', 'package-lock.json');
  const beforePkgHash = hashFile(pkgPath);
  const beforeLockHash = hashFile(lockPath);

  // 拉取最新代码与 Tag（严格 --ff-only，绝不破坏本地历史）
  try {
    git(['fetch', '--tags', 'origin'], repoRoot, { timeout: 30000 });
    git(['pull', '--ff-only', 'origin', branch], repoRoot, { timeout: 30000 });
  } catch (err) {
    return {
      ok: false,
      reason: 'pull-failed',
      stashedRef,
      message: `快进拉取失败（可能网络异常或本地分支与远端存在分叉）：${err.stderr ? err.stderr.trim() : err.message}`,
      fixHint: '请检查网络连接，或手动执行 git status / git pull --rebase 处理分叉后再试。',
    };
  }

  const afterHead = git(['rev-parse', 'HEAD'], repoRoot);
  const afterVersion = getLocalVersion(repoRoot);
  const updated = beforeHead !== afterHead;

  let commits = [];
  if (updated) {
    try {
      const logOut = git(['log', '--oneline', '-n', '15', `${beforeHead}..${afterHead}`], repoRoot);
      commits = logOut ? logOut.split(/\r?\n/).filter(Boolean) : [];
    } catch {
      commits = [];
    }
  }

  // 检测 workbench 依赖变更并自动调用 doctor.js --fix
  let depsSynced = false;
  const afterPkgHash = hashFile(pkgPath);
  const afterLockHash = hashFile(lockPath);
  const depsChanged = beforePkgHash !== afterPkgHash || beforeLockHash !== afterLockHash;
  const doctorScript = path.join(repoRoot, 'scripts', 'doctor.js');

  if (!skipDeps && depsChanged && fs.existsSync(doctorScript)) {
    execFileSync(process.execPath, [doctorScript, '--fix'], {
      cwd: repoRoot,
      stdio: 'inherit',
    });
    depsSynced = true;
  }

  // 刷新本地缓存
  refreshCacheSync(repoRoot, { timeoutMs: 8000 });

  return {
    ok: true,
    mode: 'update',
    branch,
    updated,
    beforeVersion,
    afterVersion,
    beforeHead: beforeHead.slice(0, 7),
    afterHead: afterHead.slice(0, 7),
    stashedRef,
    depsSynced,
    commits,
  };
}

function printHumanReport(res) {
  if (res.mode === 'check') {
    console.log('\n🔎 MDSS 版本检查');
    console.log('====================================================');
    console.log(`当前版本: v${res.localVersion}`);
    console.log(`远端最新: ${res.latestVersion ? `v${res.latestVersion} (${res.latestTag})` : '(未检测到远端发版 Tag 或离线)'}`);
    if (res.updateAvailable) {
      console.log(`状态:     🆕 有可用更新`);
      console.log(`👉 执行:  node scripts/update.js`);
    } else {
      console.log('状态:     ✅ 已是最新版本');
    }
    console.log('====================================================\n');
    return;
  }

  if (!res.ok) {
    console.error(`\n❌ 升级中止: ${res.message}`);
    if (res.trackedChanges && res.trackedChanges.length > 0) {
      console.error('改动文件:');
      for (const item of res.trackedChanges.slice(0, 10)) {
        console.error(`  - ${item}`);
      }
    }
    if (res.fixHint) {
      console.error(`👉 建议: ${res.fixHint}`);
    }
    console.error('');
    return;
  }

  console.log('\n🚀 MDSS 安全升级报告');
  console.log('====================================================');
  if (!res.updated) {
    console.log(`✅ 已是最新代码（v${res.afterVersion} @ ${res.afterHead}，分支 ${res.branch}），无需更新。`);
  } else {
    console.log(`✅ 升级成功: v${res.beforeVersion} (${res.beforeHead}) → v${res.afterVersion} (${res.afterHead})`);
    if (res.stashedRef) {
      console.log(`📦 本地已跟踪改动已自动备份至 stash: ${res.stashedRef}（可用 git stash pop 恢复）`);
    }
    if (res.depsSynced) {
      console.log('🩺 检测到 workbench 依赖变化，已自动同步完成。');
    }
    if (res.commits.length > 0) {
      console.log('\n本次更新摘要:');
      for (const c of res.commits) {
        console.log(`  - ${c}`);
      }
    }
  }
  console.log('====================================================\n');
}

if (require.main === module) {
  const opts = parseArgs(process.argv);
  if (opts.help) {
    console.log(`
🚀 MDSS Safe Updater — 一键安全升级工具

用法:
  node scripts/update.js [--check] [--stash] [--json] [--skip-deps]

选项:
  --check      仅实时检查远端是否有新版本，不修改本地仓库
  --stash      核心文件有未提交改动时，自动 git stash 备份后再升级（不触碰自建 products/ 与 output/）
  --json       输出结构化 JSON
  --skip-deps  跳过 workbench 依赖变更自动同步
`);
    process.exit(0);
  }

  try {
    const res = runUpdate(opts);
    if (opts.json) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      printHumanReport(res);
    }
    process.exit(res.ok ? 0 : 1);
  } catch (err) {
    console.error(`❌ 升级执行异常: ${err.message}`);
    process.exit(1);
  }
}

module.exports = { runUpdate, inspectWorkingTree };
