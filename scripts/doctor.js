#!/usr/bin/env node

/**
 * MDSS Environment Doctor — 零依赖一键环境体检与自愈工具
 * ============================================================
 * 用法:
 *   node scripts/doctor.js           # 体检 Node / Chrome / workbench 依赖
 *   node scripts/doctor.js --fix     # 缺 workbench 依赖时自动运行 npm install
 *   node scripts/doctor.js --json    # 输出结构化 JSON 供 Agent 消费
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { findChromeExecutable } = require('./browser-probe.js');
const { checkForUpdate } = require('./lib/update-checker.js');

const REPO_ROOT = path.resolve(__dirname, '..');
const WORKBENCH_DIR = path.join(REPO_ROOT, 'workbench');
const REQUIRED_PACKAGES = [
  'playwright-core',
  'vite',
  'pngjs',
  'pixelmatch',
  '@radix-ui/react-select',
  'tailwindcss',
];

function checkNodeVersion() {
  const version = process.versions.node || '0.0.0';
  const major = parseInt(version.split('.')[0], 10) || 0;
  return {
    id: 'node-version',
    ok: major >= 18,
    actual: `v${version}`,
    expected: '>= v18.0.0',
    message: major >= 18 ? `Node.js v${version} 满足要求` : `Node.js v${version} 过低，需升级至 v18+`,
    fixHint: '请安装或切换至 Node.js 18 LTS 及以上版本（https://nodejs.org/）。',
  };
}

function checkChrome() {
  const exe = findChromeExecutable();
  return {
    id: 'chrome-executable',
    ok: Boolean(exe),
    actual: exe || 'not-found',
    expected: 'Chrome / Chromium / Edge executable',
    message: exe ? `已检测到本机浏览器: ${exe}` : '未检测到本机 Chrome / Chromium / Edge，无头实测与渲染校验将降级',
    fixHint: '请安装 Google Chrome，或设置环境变量 MDSS_CHROME_PATH 指向浏览器可执行文件。',
  };
}

function checkWorkbenchDeps() {
  const missing = [];
  for (const pkg of REQUIRED_PACKAGES) {
    try {
      require.resolve(pkg, { paths: [WORKBENCH_DIR] });
    } catch {
      missing.push(pkg);
    }
  }
  return {
    id: 'workbench-deps',
    ok: missing.length === 0,
    actual: missing.length === 0 ? `all ${REQUIRED_PACKAGES.length} packages installed` : `missing: ${missing.join(', ')}`,
    expected: `workbench/node_modules 包含 ${REQUIRED_PACKAGES.join(', ')}`,
    missing,
    message:
      missing.length === 0
        ? `workbench 核心依赖已就绪 (${REQUIRED_PACKAGES.length}/${REQUIRED_PACKAGES.length})`
        : `workbench 缺少依赖: ${missing.join(', ')}`,
    fixHint: '运行 node scripts/doctor.js --fix（或在 MDSS/workbench 目录执行 npm install）。',
  };
}

function checkVersion({ argv = process.argv } = {}) {
  const info = checkForUpdate({ forceSync: true, timeoutMs: 3000, argv });
  const hasUpdate = Boolean(info.updateAvailable && info.latestVersion);
  return {
    id: 'mdss-version',
    ok: true,
    updateAvailable: hasUpdate,
    actual: `v${info.localVersion}`,
    expected: hasUpdate ? `v${info.latestVersion}` : `v${info.localVersion}`,
    message: hasUpdate
      ? `当前 MDSS v${info.localVersion}，发现新版本 v${info.latestVersion}`
      : `当前 MDSS v${info.localVersion}${info.latestVersion ? '（已是最新）' : '（未检测到远端发版 Tag 或已跳过联网检查）'}`,
    fixHint: hasUpdate ? '运行 node scripts/update.js（或对 Agent 说“帮我更新 MDSS”）即可安全升级。' : undefined,
  };
}

function runDoctor({ fix = false, argv = process.argv } = {}) {
  const checks = [];
  checks.push(checkNodeVersion());
  checks.push(checkChrome());
  let depsCheck = checkWorkbenchDeps();
  let autoFixed = false;

  if (!depsCheck.ok && fix) {
    const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    execFileSync(npmCmd, ['install'], {
      cwd: WORKBENCH_DIR,
      stdio: 'inherit',
    });
    depsCheck = checkWorkbenchDeps();
    autoFixed = depsCheck.ok;
  }
  checks.push(depsCheck);
  checks.push(checkVersion({ argv }));

  const ok = checks.every((c) => c.ok);
  return {
    ok,
    autoFixed,
    repoRoot: REPO_ROOT,
    checks,
  };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
🩺 MDSS Doctor — 环境一键体检与自愈工具

用法:
  node scripts/doctor.js [--fix] [--json]
`);
    process.exit(0);
  }

  const fix = args.includes('--fix');
  const asJson = args.includes('--json');

  try {
    const report = runDoctor({ fix });
    if (asJson) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log('\n🩺 MDSS 环境体检报告');
      console.log('====================================================');
      for (const c of report.checks) {
        const icon = !c.ok ? '❌' : c.updateAvailable ? '🆕' : '✅';
        console.log(`${icon} [${c.id}] ${c.message}`);
        if ((!c.ok || c.updateAvailable) && c.fixHint) {
          console.log(`   👉 ${c.updateAvailable ? '升级建议' : '修复建议'}: ${c.fixHint}`);
        }
      }
      console.log('====================================================');
      console.log(report.ok ? '🏁 环境已就绪，可直接开始建档与生成页面！\n' : '⚠️  环境未完全就绪，请先处理上述未通过项。\n');
    }
    process.exit(report.ok ? 0 : 1);
  } catch (err) {
    console.error(`❌ 环境体检/自愈失败: ${err.message}`);
    process.exit(1);
  }
}

module.exports = { runDoctor, checkNodeVersion, checkChrome, checkWorkbenchDeps, checkVersion };
