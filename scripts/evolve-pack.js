#!/usr/bin/env node

/**
 * MDSS Evolve Pack — “越用越成熟”沉淀、版本回退与档案体检工具
 * ============================================================
 * 纯原生 Node.js（零第三方依赖）。
 * 核心子命令：
 *   - promote-template / promote-block / promote-component : 三层资产新增或 --update 更新
 *   - add-rule / add-block / add-term                      : 规矩、积木与术语沉淀
 *   - history / rollback                                   : 查看档案版本历史与一键回退（写前自动快照）
 *   - audit                                                : 一键档案体检与跨产品晋升建议
 * 支持 --propose 提案分支模式，配合 GitHub CODEOWNERS 与 PR 门禁做团队权限管控。
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { listProducts, compilePack } = require('./compile-pack.js');

const REPO_ROOT = path.resolve(__dirname, '..');
const PRODUCTS_DIR = path.join(REPO_ROOT, 'products');
const MAX_SNAPSHOTS = 20;

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function getOperator() {
  const gitUser = spawnSync('git', ['config', 'user.name'], { cwd: REPO_ROOT, encoding: 'utf8' });
  if (gitUser.status === 0 && gitUser.stdout.trim()) return gitUser.stdout.trim();
  try {
    return os.userInfo().username || 'evolve-pack';
  } catch {
    return 'evolve-pack';
  }
}

function bumpVersion(versionStr, level = 'patch') {
  const m = String(versionStr || '1.0.0').match(/^(\d+)\.(\d+)\.(\d+)/);
  let major = m ? parseInt(m[1], 10) : 1;
  let minor = m ? parseInt(m[2], 10) : 0;
  let patch = m ? parseInt(m[3], 10) : 0;
  if (level === 'major') {
    major += 1;
    minor = 0;
    patch = 0;
  } else if (level === 'minor') {
    minor += 1;
    patch = 0;
  } else {
    patch += 1;
  }
  return `${major}.${minor}.${patch}`;
}

function ensureProductExists(productId, productsDir = PRODUCTS_DIR) {
  if (!productId || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(productId)) {
    throw new Error(`非法的 --product 标识: "${productId}"`);
  }
  const packDir = path.join(productsDir, productId);
  const manifestPath = path.join(packDir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`产品档案 "${productId}" 不存在（目录未找到: ${packDir}）`);
  }
  return { packDir, manifestPath };
}

function makeSnapshotId(action) {
  const d = new Date();
  const pad = (n, len = 2) => String(n).padStart(len, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}-${pad(d.getMilliseconds(), 3)}`;
  const safeAction = String(action || 'change').replace(/[^a-z0-9-]+/gi, '-').toLowerCase();
  return `${stamp}_${safeAction}`;
}

/**
 * 写入前自动快照：仅备份本次可能变更的相对路径（始终包含 manifest.json），默认保留最近 20 份
 */
function createSnapshot(packDir, { action, summary, relFiles = [], prevVersion = '1.0.0', nextVersion = '1.0.0' }) {
  const historyRoot = path.join(packDir, '.history');
  fs.mkdirSync(historyRoot, { recursive: true });

  let snapshotId = makeSnapshotId(action);
  while (fs.existsSync(path.join(historyRoot, snapshotId))) {
    snapshotId = `${snapshotId}-1`;
  }
  const snapDir = path.join(historyRoot, snapshotId);
  const filesDir = path.join(snapDir, 'files');
  fs.mkdirSync(filesDir, { recursive: true });

  const uniqueFiles = Array.from(new Set(['manifest.json', ...relFiles.map((f) => f.split(path.sep).join('/'))]));
  const fileRecords = [];
  for (const relPath of uniqueFiles) {
    const absPath = path.join(packDir, relPath);
    const existed = fs.existsSync(absPath);
    fileRecords.push({ path: relPath, existed });
    if (existed) {
      const dest = path.join(filesDir, relPath);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(absPath, dest);
    }
  }

  const meta = {
    id: snapshotId,
    timestamp: new Date().toISOString(),
    action,
    summary,
    operator: getOperator(),
    prevVersion,
    nextVersion,
    files: fileRecords,
  };
  fs.writeFileSync(path.join(snapDir, 'meta.json'), JSON.stringify(meta, null, 2) + '\n', 'utf8');

  // 修剪超过上限的最旧快照
  const allDirs = fs
    .readdirSync(historyRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(historyRoot, d.name, 'meta.json')))
    .map((d) => d.name)
    .sort();
  if (allDirs.length > MAX_SNAPSHOTS) {
    const toRemove = allDirs.slice(0, allDirs.length - MAX_SNAPSHOTS);
    for (const oldName of toRemove) {
      fs.rmSync(path.join(historyRoot, oldName), { recursive: true, force: true });
    }
  }

  return snapshotId;
}

function readManifestVersion(manifestPath) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  return manifest.version || '1.0.0';
}

function appendChangelog(manifestPath, summary, { level = 'patch', snapshotId = null, author = getOperator() } = {}) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const nextVersion = bumpVersion(manifest.version || '1.0.0', level);
  manifest.version = nextVersion;
  manifest.updatedAt = todayStr();
  manifest.changelog = manifest.changelog || [];
  const item = { date: todayStr(), version: nextVersion, summary, author };
  if (snapshotId) item.snapshotId = snapshotId;
  manifest.changelog.push(item);
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  return nextVersion;
}

/**
 * 查看产品档案版本历史与本地可回退快照
 */
function listHistory({ productId, limit = 20, productsDir = PRODUCTS_DIR }) {
  const { packDir, manifestPath } = ensureProductExists(productId, productsDir);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const historyRoot = path.join(packDir, '.history');
  const snapshots = [];
  if (fs.existsSync(historyRoot)) {
    const names = fs
      .readdirSync(historyRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory() && fs.existsSync(path.join(historyRoot, d.name, 'meta.json')))
      .map((d) => d.name)
      .sort()
      .reverse()
      .slice(0, limit);
    for (const name of names) {
      snapshots.push(JSON.parse(fs.readFileSync(path.join(historyRoot, name, 'meta.json'), 'utf8')));
    }
  }
  return {
    productId,
    name: manifest.name || productId,
    currentVersion: manifest.version || '1.0.0',
    updatedAt: manifest.updatedAt || '',
    changelog: (manifest.changelog || []).slice(-limit).reverse(),
    snapshots,
  };
}

/**
 * 一键回退到最近一次或指定快照（回退前自动给当前状态打 pre-rollback 快照，回退本身也可反悔）
 */
function rollbackPack({ productId, to = null, productsDir = PRODUCTS_DIR }) {
  const { packDir, manifestPath } = ensureProductExists(productId, productsDir);
  const historyRoot = path.join(packDir, '.history');
  if (!fs.existsSync(historyRoot)) {
    throw new Error(`产品档案 "${productId}" 暂无本地回退快照。如需跨设备回退历史版本，请使用 Git 历史（git log / git revert）。`);
  }

  const allSnapIds = fs
    .readdirSync(historyRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(historyRoot, d.name, 'meta.json')))
    .map((d) => d.name)
    .sort()
    .reverse();

  if (allSnapIds.length === 0) {
    throw new Error(`产品档案 "${productId}" 暂无可用快照。`);
  }

  const targetId = to || allSnapIds[0];
  const targetDir = path.join(historyRoot, targetId);
  const metaPath = path.join(targetDir, 'meta.json');
  if (!fs.existsSync(metaPath)) {
    throw new Error(`找不到指定快照 "${targetId}"。请运行 history --product ${productId} 查看可用快照 ID。`);
  }

  const targetMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  const currentVersion = readManifestVersion(manifestPath);

  // 回退前先对当前状态留一份 pre-rollback 快照，确保回退本身也能反悔
  const relFiles = targetMeta.files.map((f) => f.path);
  const preRollbackSnapshotId = createSnapshot(packDir, {
    action: 'pre-rollback',
    summary: `回退前自动备份（目标快照 ${targetId}）`,
    relFiles,
    prevVersion: currentVersion,
    nextVersion: targetMeta.prevVersion || currentVersion,
  });

  const restored = [];
  const removed = [];
  let touchedTokens = false;

  for (const fileRec of targetMeta.files) {
    const absTarget = path.join(packDir, fileRec.path);
    if (fileRec.path === 'tokens.json') touchedTokens = true;
    if (fileRec.existed) {
      const srcBackup = path.join(targetDir, 'files', fileRec.path);
      if (fs.existsSync(srcBackup)) {
        fs.mkdirSync(path.dirname(absTarget), { recursive: true });
        fs.copyFileSync(srcBackup, absTarget);
        restored.push(fileRec.path);
      }
    } else if (fs.existsSync(absTarget)) {
      fs.unlinkSync(absTarget);
      removed.push(fileRec.path);
    }
  }

  if (touchedTokens && typeof compilePack === 'function') {
    compilePack(productId, { productsDir });
  }

  return {
    status: 'rolled_back',
    productId,
    rolledBackTo: targetId,
    targetSummary: targetMeta.summary,
    restoredVersion: readManifestVersion(manifestPath),
    preRollbackSnapshotId,
    restored,
    removed,
  };
}

/**
 * 提案分支模式：--propose 时自动切出 evolve/<product>/<action>-<slug> 独立分支
 */
function ensureProposeBranch(productId, action, name = '') {
  const safeSlug = String(name || todayStr())
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const branchName = `evolve/${productId}/${action}-${safeSlug || Date.now()}`;
  const cur = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: REPO_ROOT, encoding: 'utf8' });
  if (cur.status !== 0) {
    throw new Error('--propose 模式需要在 Git 仓库内执行。');
  }
  if (cur.stdout.trim() === branchName) return branchName;
  const checkout = spawnSync('git', ['checkout', '-b', branchName], { cwd: REPO_ROOT, encoding: 'utf8' });
  if (checkout.status !== 0) {
    throw new Error(`创建提案分支 ${branchName} 失败: ${checkout.stderr || checkout.stdout}`);
  }
  return branchName;
}

function normalizeForCompare(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[`*_~（）()[\]【】\s，。；：、,.!?:;'"-]+/g, '');
}

const CONFLICT_TOPICS = ['侧栏', '侧边栏', '顶栏', '主按钮', 'primary', '圆角', '金额', '弹窗按钮', '状态色', '骨架屏'];

/**
 * 1. 纠错沉淀：向 products/<id>/rules.md 写入规则 + 原因，带查重与同主题冲突检测
 */
function addRule({ productId, title, rule, reason, force = false, productsDir = PRODUCTS_DIR }) {
  if (!title || !rule) {
    throw new Error('add-rule 需要提供 --title 和 --rule');
  }
  const { packDir, manifestPath } = ensureProductExists(productId, productsDir);
  const rulesPath = path.join(packDir, 'rules.md');
  const existing = fs.existsSync(rulesPath) ? fs.readFileSync(rulesPath, 'utf8') : `# ${productId} — 产品专属规矩\n\n`;

  const existingBullets = existing
    .split('\n')
    .filter((line) => /^\s*[-*]\s+/.test(line));

  const normTitle = normalizeForCompare(title);
  const normRule = normalizeForCompare(rule);

  // 查重
  for (const line of existingBullets) {
    const normLine = normalizeForCompare(line);
    if ((normTitle.length >= 3 && normLine.includes(normTitle)) || (normRule.length >= 6 && normLine.includes(normRule))) {
      return {
        status: 'duplicate',
        message: `检测到重复规则，已跳过写入。已有条目: ${line.trim()}`,
        existingLine: line.trim(),
      };
    }
  }

  // 同主题潜在冲突检测
  const potentialConflicts = [];
  const combinedNew = `${title} ${rule}`.toLowerCase();
  for (const topic of CONFLICT_TOPICS) {
    if (combinedNew.includes(topic)) {
      const matched = existingBullets.filter((l) => l.toLowerCase().includes(topic));
      matched.forEach((m) => potentialConflicts.push({ topic, existingLine: m.trim() }));
    }
  }

  if (potentialConflicts.length > 0 && !force) {
    return {
      status: 'conflict_warning',
      message: `检测到同主题已有规矩（${potentialConflicts[0].topic}），请核对是否与旧规矩矛盾；确认不矛盾请加 --force 写入。`,
      conflicts: potentialConflicts,
    };
  }

  const prevVersion = readManifestVersion(manifestPath);
  const nextVersion = bumpVersion(prevVersion, 'patch');
  const snapshotId = createSnapshot(packDir, {
    action: 'add-rule',
    summary: `沉淀专属规矩：${title}`,
    relFiles: ['rules.md'],
    prevVersion,
    nextVersion,
  });

  const entry = `- **${title}**（${todayStr()} 沉淀）：${rule}${reason ? ` *原因：${reason}*` : ''}\n`;
  const updated = existing.endsWith('\n') ? `${existing}${entry}` : `${existing}\n${entry}`;
  fs.writeFileSync(rulesPath, updated, 'utf8');
  const version = appendChangelog(manifestPath, `沉淀专属规矩：${title}`, { level: 'patch', snapshotId });

  return { status: 'added', rulesPath, entry: entry.trim(), version, snapshotId };
}

/**
 * 2. 积木收藏：把满意的 TSX 业务区块收藏进 products/<id>/blocks/ 并登记索引
 */
function addBlock({ productId, name, source, summary, productsDir = PRODUCTS_DIR }) {
  if (!name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) {
    throw new Error(`积木名称 --name 必须为 kebab-case 小写英文，例如 approval-card，收到: "${name}"`);
  }
  if (!source || !fs.existsSync(source)) {
    throw new Error(`找不到源积木文件 --source: "${source}"`);
  }
  const { packDir, manifestPath } = ensureProductExists(productId, productsDir);
  const blocksDir = path.join(packDir, 'blocks');
  fs.mkdirSync(blocksDir, { recursive: true });

  const ext = path.extname(source) || '.tsx';
  const targetFile = path.join(blocksDir, `${name}${ext}`);
  const alreadyExists = fs.existsSync(targetFile);
  const level = alreadyExists ? 'patch' : 'minor';
  const prevVersion = readManifestVersion(manifestPath);
  const nextVersion = bumpVersion(prevVersion, level);
  const snapshotId = createSnapshot(packDir, {
    action: alreadyExists ? `update-block-${name}` : `add-block-${name}`,
    summary: `收藏专属积木：${name}`,
    relFiles: [`blocks/${name}${ext}`, 'blocks/README.md'],
    prevVersion,
    nextVersion,
  });

  fs.copyFileSync(source, targetFile);

  const readmePath = path.join(blocksDir, 'README.md');
  let readme = fs.existsSync(readmePath)
    ? fs.readFileSync(readmePath, 'utf8')
    : `# ${productId} — 专属业务积木箱 (blocks/)\n\n| 积木 ID | 源码文件 | 用途说明 | 收藏日期 |\n|---|---|---|---|\n`;

  const rowRegex = new RegExp(`^\\|\\s*\`?${name}\`?\\s*\\|.*$`, 'm');
  const newRow = `| \`${name}\` | \`${name}${ext}\` | ${summary || '业务复用模块'} | ${todayStr()} |`;
  if (rowRegex.test(readme)) {
    readme = readme.replace(rowRegex, newRow);
  } else {
    readme = readme.endsWith('\n') ? `${readme}${newRow}\n` : `${readme}\n${newRow}\n`;
  }
  fs.writeFileSync(readmePath, readme, 'utf8');
  const version = appendChangelog(manifestPath, `收藏专属积木：${name}`, { level, snapshotId });

  return { status: 'saved', targetFile, readmePath, version, snapshotId };
}

function toPascalCase(slug) {
  return String(slug || '')
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join('');
}

/**
 * 2.5 三层资产审核晋升（Template / Block / Component 均同时支持「新增」与「--update 更新现有」，强制过质检门禁）
 */
function promoteAsset({
  kind,
  productId,
  name,
  source,
  summary = '',
  update = false,
  skipVerify = false,
  productsDir = PRODUCTS_DIR,
}) {
  const kindMap = {
    template: { dir: 'templates', storyDir: 'templates', storyPrefix: 'Templates', label: '官方模板', layout: 'fullscreen' },
    block: { dir: 'blocks', storyDir: 'blocks', storyPrefix: 'Blocks', label: '官方业务区块', layout: 'fullscreen' },
    component: { dir: 'components', storyDir: 'components', storyPrefix: 'Components', label: '官方原子组件', layout: 'centered' },
  };
  const cfg = kindMap[kind];
  if (!cfg) throw new Error(`不支持的晋升类型: "${kind}"`);
  if (!name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) {
    throw new Error(`--name 必须为 kebab-case 小写英文，例如 reconciliation-approvals，收到: "${name}"`);
  }
  const absSource = path.resolve(process.cwd(), source || '');
  if (!source || !fs.existsSync(absSource)) {
    throw new Error(`找不到源文件 --file/--source: "${source}"`);
  }

  const rawExt = path.extname(absSource).toLowerCase();
  if (rawExt !== '.tsx' && rawExt !== '.jsx') {
    throw new Error(
      `真源守卫拦截：仅允许 React + Tailwind 参考栈文件（.tsx / .jsx）晋升入官方产品档案库，当前文件后缀为 "${rawExt || '(无)'}"。官方产品档案库保持 React+Tailwind 单一真源，请基于参考栈版本晋升。`
    );
  }

  const { packDir, manifestPath } = ensureProductExists(productId, productsDir);
  const targetDir = path.join(packDir, cfg.dir);
  fs.mkdirSync(targetDir, { recursive: true });
  const ext = path.extname(absSource) || '.tsx';
  const targetFile = path.join(targetDir, `${name}${ext}`);
  const alreadyExists = fs.existsSync(targetFile);

  if (alreadyExists && !update) {
    throw new Error(
      `${cfg.label} "${name}${ext}" 已存在于 products/${productId}/${cfg.dir}/！为防止误覆盖，如需更新现有资产请显式加上 --update 参数。`
    );
  }

  // 强制门禁：入库前运行 verify-page.js --strict（除非测试显式跳过）
  if (!skipVerify && kind === 'template') {
    const verifyScript = path.join(__dirname, 'verify-page.js');
    if (fs.existsSync(verifyScript)) {
      const check = spawnSync('node', [verifyScript, absSource, '--product', productId, '--strict'], {
        cwd: REPO_ROOT,
        encoding: 'utf8',
      });
      if (check.status !== 0) {
        throw new Error(`晋升拦截：目标页面未通过严格质检 (verify-page.js --strict)：\n${check.stdout || check.stderr}`);
      }
    }
  }

  // 自动重写从 output/<id>/<slug>/ 引用 products/<id>/ 的相对路径为产品包内部相对路径
  let code = fs.readFileSync(absSource, 'utf8');
  code = code.replace(
    new RegExp(`(["'])(?:\\.\\./)+products/${productId}/(components|blocks|templates)/`, 'g'),
    '$1../$2/'
  );
  code = code.replace(
    /(["'])(?:\.\.\/)+workbench\/src\//g,
    '$1../../../workbench/src/'
  );

  const pascalName = toPascalCase(name);
  const storiesDir = path.join(packDir, 'stories', cfg.storyDir);
  const storyFile = path.join(storiesDir, `${pascalName}.stories.tsx`);
  const actionLabel = alreadyExists ? '更新' : '晋升新增';
  const level = alreadyExists ? 'patch' : 'minor';
  const prevVersion = readManifestVersion(manifestPath);
  const nextVersion = bumpVersion(prevVersion, level);
  const snapshotId = createSnapshot(packDir, {
    action: `${alreadyExists ? 'update' : 'promote'}-${kind}-${name}`,
    summary: `${actionLabel}${cfg.label}：${name}`,
    relFiles: [
      `${cfg.dir}/${name}${ext}`,
      `stories/${cfg.storyDir}/${pascalName}.stories.tsx`,
      `${cfg.dir}/README.md`,
    ],
    prevVersion,
    nextVersion,
  });

  fs.writeFileSync(targetFile, code, 'utf8');

  // 自动生成或保持对应的 Storybook Story
  fs.mkdirSync(storiesDir, { recursive: true });
  if (!fs.existsSync(storyFile)) {
    const exportMatch = code.match(/export\s+(?:default\s+)?function\s+([A-Z][A-Za-z0-9_]*)/);
    const compName = exportMatch ? exportMatch[1] : `${pascalName}View`;
    const isDefaultOnly = !exportMatch && /export\s+default\s+/.test(code);
    const importLine = isDefaultOnly
      ? `import ${compName} from "../../${cfg.dir}/${name}";`
      : `import { ${compName} } from "../../${cfg.dir}/${name}";`;
    fs.writeFileSync(
      storyFile,
      `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
${importLine}

const meta: Meta<typeof ${compName}> = {
  title: "${cfg.storyPrefix}/${pascalName}",
  component: ${compName},
  parameters: { layout: "${cfg.layout}" },
};
export default meta;
export const Default: StoryObj<typeof ${compName}> = {};
`,
      'utf8'
    );
  }

  // 自动登记 README 索引
  const readmePath = path.join(targetDir, 'README.md');
  let readme = fs.existsSync(readmePath)
    ? fs.readFileSync(readmePath, 'utf8')
    : `# ${productId} — ${cfg.label} (${cfg.dir}/)\n\n| ID | 源码文件 | 用途说明 | 更新日期 |\n|---|---|---|---|\n`;
  const rowRegex = new RegExp(`^\\|\\s*\`?${name}\`?\\s*\\|.*$`, 'm');
  const newRow = `| \`${name}\` | \`${cfg.dir}/${name}${ext}\` | ${summary || cfg.label} | ${todayStr()} |`;
  if (rowRegex.test(readme)) {
    readme = readme.replace(rowRegex, newRow);
  } else {
    readme = readme.endsWith('\n') ? `${readme}${newRow}\n` : `${readme}\n${newRow}\n`;
  }
  fs.writeFileSync(readmePath, readme, 'utf8');

  const version = appendChangelog(manifestPath, `${actionLabel}${cfg.label}：${name}`, { level, snapshotId });

  return {
    status: alreadyExists ? 'updated' : 'promoted',
    kind,
    targetFile,
    storyFile,
    readmePath,
    version,
    snapshotId,
  };
}

/**
 * 3. 业务词典沉淀：向 domain.md 登记真实术语与状态流转
 */
function addTerm({ productId, term, meaning, productsDir = PRODUCTS_DIR }) {
  if (!term || !meaning) {
    throw new Error('add-term 需要提供 --term 和 --meaning');
  }
  const { packDir, manifestPath } = ensureProductExists(productId, productsDir);
  const domainPath = path.join(packDir, 'domain.md');
  let content = fs.existsSync(domainPath)
    ? fs.readFileSync(domainPath, 'utf8')
    : `# ${productId} — 业务词典 (domain.md)\n\n## 核心业务术语与字段\n| 术语 / 字段 | 业务含义与真实样例 |\n|---|---|\n`;

  const normTerm = normalizeForCompare(term);
  const lines = content.split('\n');
  const alreadyExists = lines.some((l) => /^\|\s*/.test(l) && normalizeForCompare(l.split('|')[1] || '') === normTerm);
  if (alreadyExists) {
    return { status: 'duplicate', message: `业务术语 "${term}" 已存在于 domain.md` };
  }

  const newRow = `| ${term} | ${meaning} |`;
  // 插入到第一个表格末尾
  const tableHeaderIdx = lines.findIndex((l) => l.includes('|---'));
  if (tableHeaderIdx !== -1) {
    let insertIdx = tableHeaderIdx + 1;
    while (insertIdx < lines.length && lines[insertIdx].trim().startsWith('|')) {
      insertIdx++;
    }
    lines.splice(insertIdx, 0, newRow);
    content = lines.join('\n');
  } else {
    content = `${content.trimEnd()}\n\n| 术语 / 字段 | 业务含义与真实样例 |\n|---|---|\n${newRow}\n`;
  }

  const prevVersion = readManifestVersion(manifestPath);
  const nextVersion = bumpVersion(prevVersion, 'patch');
  const snapshotId = createSnapshot(packDir, {
    action: 'add-term',
    summary: `沉淀业务术语：${term}`,
    relFiles: ['domain.md'],
    prevVersion,
    nextVersion,
  });

  fs.writeFileSync(domainPath, content, 'utf8');
  const version = appendChangelog(manifestPath, `沉淀业务术语：${term}`, { level: 'patch', snapshotId });
  return { status: 'added', domainPath, term, version, snapshotId };
}

/**
 * 4. 一键档案体检与跨产品私有槽位晋升扫描
 */
function auditPacks({ productId = null, productsDir = PRODUCTS_DIR } = {}) {
  const targets = productId ? [productId] : listProducts(productsDir);
  const packReports = [];
  const extensionUsage = new Map(); // tokenName -> Set<productId>

  for (const id of targets) {
    const { packDir, manifestPath } = ensureProductExists(id, productsDir);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const tokensPath = path.join(packDir, 'tokens.json');
    const tokens = fs.existsSync(tokensPath) ? JSON.parse(fs.readFileSync(tokensPath, 'utf8')) : {};
    const rulesPath = path.join(packDir, 'rules.md');
    const rulesText = fs.existsSync(rulesPath) ? fs.readFileSync(rulesPath, 'utf8') : '';
    const hasConflicts = fs.existsSync(path.join(packDir, 'CONFLICT-REVIEW.md'));
    const hasOpenQuestions = fs.existsSync(path.join(packDir, 'OPEN-QUESTIONS.md'));

    // 统计 inferred 比例
    const provValues = Object.values(manifest.provenance || {});
    const inferredCount = provValues.filter((v) => v === 'inferred').length;
    const ruleBullets = rulesText.split('\n').filter((l) => /^\s*[-*]\s+/.test(l));

    // 检查重复规则
    const seenRules = new Set();
    let duplicateRules = 0;
    for (const r of ruleBullets) {
      const key = normalizeForCompare(r).slice(0, 24);
      if (seenRules.has(key)) duplicateRules++;
      else seenRules.add(key);
    }

    // 收集私有 extensions 槽位使用情况
    for (const mode of ['light', 'dark']) {
      const extMap = tokens.extensions?.[mode] || {};
      for (const tokName of Object.keys(extMap)) {
        if (!extensionUsage.has(tokName)) extensionUsage.set(tokName, new Set());
        extensionUsage.get(tokName).add(id);
      }
    }

    const suggestions = [];
    if (hasConflicts) suggestions.push('存在未处理的 CONFLICT-REVIEW.md，请人工核对后清理');
    if (hasOpenQuestions) suggestions.push('存在待确认清单 OPEN-QUESTIONS.md，确认后可用 --update --trust human 锁定');
    if (inferredCount > 0) suggestions.push(`尚有 ${inferredCount} 项样式为临时推断(inferred)，建议用实测/设计稿补全`);
    if (duplicateRules > 0) suggestions.push(`rules.md 中检测到 ${duplicateRules} 条疑似重复规矩，建议精简合并`);

    packReports.push({
      id,
      name: manifest.name,
      status: manifest.status,
      ruleCount: ruleBullets.length,
      inferredCount,
      hasConflicts,
      hasOpenQuestions,
      duplicateRules,
      suggestions,
    });
  }

  // 跨产品晋升建议：被 >= 2 个产品共同使用的私有扩展槽位
  const promotionCandidates = [];
  for (const [tokenName, productsSet] of extensionUsage.entries()) {
    if (productsSet.size >= 2) {
      promotionCandidates.push({
        tokenName,
        products: Array.from(productsSet).sort(),
      });
    }
  }

  return { packReports, promotionCandidates };
}

function parseCliArgs(argv) {
  const cmd = argv[2];
  const opts = { cmd, force: false, all: false, update: false, skipVerify: false, propose: false, limit: 20, to: null };
  for (let i = 3; i < argv.length; i++) {
    const a = argv[i];
    const nextVal = (flagName) => {
      const v = argv[i + 1];
      if (!v || v.startsWith('--')) throw new Error(`参数 ${flagName} 缺少取值`);
      i++;
      return v;
    };
    if (a === '--product' || a === '-p') opts.productId = nextVal('--product');
    else if (a === '--title') opts.title = nextVal('--title');
    else if (a === '--rule') opts.rule = nextVal('--rule');
    else if (a === '--reason') opts.reason = nextVal('--reason');
    else if (a === '--name') opts.name = nextVal('--name');
    else if (a === '--source' || a === '--file') opts.source = nextVal(a);
    else if (a === '--summary' || a === '--desc') opts.summary = nextVal(a);
    else if (a === '--term') opts.term = nextVal('--term');
    else if (a === '--meaning') opts.meaning = nextVal('--meaning');
    else if (a === '--to') opts.to = nextVal('--to');
    else if (a === '--limit') opts.limit = parseInt(nextVal('--limit'), 10) || 20;
    else if (a === '--force') opts.force = true;
    else if (a === '--update') opts.update = true;
    else if (a === '--skip-verify') opts.skipVerify = true;
    else if (a === '--propose') opts.propose = true;
    else if (a === '--all') opts.all = true;
    else throw new Error(`未知参数: ${a}`);
  }
  return opts;
}

if (require.main === module) {
  try {
    const opts = parseCliArgs(process.argv);
    if (!opts.cmd || opts.cmd === '--help' || opts.cmd === '-h') {
      console.log(`
🌱 MDSS Evolve Pack — “越用越成熟”沉淀、版本回退与档案体检工具

子命令:
  promote-template   --product <id> --name <slug> --file <tsx> [--desc "<用途>"] [--update] [--propose]
  promote-block      --product <id> --name <slug> --file <tsx> [--desc "<用途>"] [--update] [--propose]
  promote-component  --product <id> --name <slug> --file <tsx> [--desc "<用途>"] [--update] [--propose]
  add-rule           --product <id> --title "<标题>" --rule "<规矩>" [--reason "<原因>"] [--force] [--propose]
  add-block          --product <id> --name <block-id> --source <tsx路径> [--summary "<用途>"] [--propose]
  add-term           --product <id> --term "<术语>" --meaning "<含义与样例>" [--propose]
  history            --product <id> [--limit 20]
  rollback           --product <id> [--to <snapshotId>]
  audit              [--product <id> | --all]
`);
      process.exit(0);
    }

    const MUTATING_CMDS = new Set(['add-rule', 'add-block', 'promote-template', 'promote-block', 'promote-component', 'add-term']);
    let proposedBranch = null;
    if (opts.propose && MUTATING_CMDS.has(opts.cmd)) {
      if (!opts.productId) throw new Error('--propose 需要同时指定 --product <id>');
      proposedBranch = ensureProposeBranch(opts.productId, opts.cmd, opts.name || opts.title || opts.term || '');
      console.log(`🌿 已切出提案分支: ${proposedBranch}`);
    }

    if (opts.cmd === 'add-rule') {
      const res = addRule(opts);
      if (res.status === 'added') console.log(`✅ 已沉淀规矩到 ${res.rulesPath} (v${res.version} | 快照: ${res.snapshotId})\n   ${res.entry}`);
      else console.log(`⚠️  ${res.message}`);
    } else if (opts.cmd === 'add-block') {
      const res = addBlock(opts);
      console.log(`✅ 已收藏积木到 ${res.targetFile} 并登记索引 ${res.readmePath} (v${res.version} | 快照: ${res.snapshotId})`);
    } else if (opts.cmd === 'promote-template' || opts.cmd === 'promote-block' || opts.cmd === 'promote-component') {
      const kind = opts.cmd.replace('promote-', '');
      const res = promoteAsset({ ...opts, kind });
      console.log(`✅ 已${res.status === 'updated' ? '更新' : '晋升新增'} ${kind}: ${res.targetFile}`);
      console.log(`   ├─ Storybook: ${res.storyFile}`);
      console.log(`   ├─ 索引登记: ${res.readmePath}`);
      console.log(`   └─ 版本号: v${res.version} | 本地回退快照: ${res.snapshotId}`);
    } else if (opts.cmd === 'add-term') {
      const res = addTerm(opts);
      if (res.status === 'added') console.log(`✅ 已将业务术语「${res.term}」沉淀至 ${res.domainPath} (v${res.version} | 快照: ${res.snapshotId})`);
      else console.log(`⚠️  ${res.message}`);
    } else if (opts.cmd === 'history') {
      const h = listHistory(opts);
      console.log(`\n📜 产品档案版本历史：${h.productId} (${h.name}) | 当前版本: v${h.currentVersion}`);
      console.log('====================================================');
      if (h.snapshots.length > 0) {
        console.log('⏪ 本地可一键回退的快照（最新在前）：');
        for (const s of h.snapshots) {
          console.log(`   - ${s.id} | v${s.prevVersion} → v${s.nextVersion} | ${s.summary} (by ${s.operator})`);
        }
      } else {
        console.log('（暂无本地快照；正式历史请查看下方 changelog 或 git log）');
      }
      if (h.changelog.length > 0) {
        console.log('\n📝 manifest.json 变更日志：');
        for (const c of h.changelog) {
          console.log(`   - [${c.date}] ${c.version ? `v${c.version} ` : ''}${c.summary} (by ${c.author || 'unknown'})`);
        }
      }
      console.log('');
    } else if (opts.cmd === 'rollback') {
      const r = rollbackPack(opts);
      console.log(`\n⏪ 已成功回退产品档案 "${r.productId}" 到快照 ${r.rolledBackTo}`);
      console.log(`   ├─ 回退后版本: v${r.restoredVersion}`);
      console.log(`   ├─ 恢复文件 (${r.restored.length}): ${r.restored.join(', ') || '无'}`);
      console.log(`   ├─ 清理新增文件 (${r.removed.length}): ${r.removed.join(', ') || '无'}`);
      console.log(`   └─ 反悔保险: 已保存回退前备份 ${r.preRollbackSnapshotId}（随时可再次 rollback --to ${r.preRollbackSnapshotId}）\n`);
    } else if (opts.cmd === 'audit') {
      const report = auditPacks({ productId: opts.all ? null : opts.productId });
      console.log('\n🩺 MDSS 产品档案体检报告');
      console.log('====================================================');
      for (const p of report.packReports) {
        console.log(`📦 ${p.id} (${p.name}) | 状态: ${p.status} | 专属规矩: ${p.ruleCount} 条 | 临时推断: ${p.inferredCount} 项`);
        if (p.suggestions.length === 0) {
          console.log('   ✅ 档案健康清爽，无需清理');
        } else {
          p.suggestions.forEach((s) => console.log(`   ⚠️  ${s}`));
        }
      }
      if (report.promotionCandidates.length > 0) {
        console.log('\n⬆️  跨产品经验晋升建议（已在 ≥2 个产品中出现，建议提拔进 core/defaults/）：');
        report.promotionCandidates.forEach((c) => {
          console.log(`   - ${c.tokenName} (使用产品: ${c.products.join(', ')})`);
        });
      }
      console.log('');
    } else {
      throw new Error(`未知子命令: "${opts.cmd}"`);
    }

    if (proposedBranch) {
      console.log(`\n🛡️  提案分支已就绪 (${proposedBranch})。请提交并推送该分支后发起 Pull Request，经产品档案 Owner 审批通过再合入 main。`);
    }
  } catch (err) {
    console.error(`❌ 执行失败: ${err.message}`);
    process.exit(1);
  }
}

module.exports = {
  addRule,
  addBlock,
  promoteAsset,
  addTerm,
  listHistory,
  rollbackPack,
  auditPacks,
};
