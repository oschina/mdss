#!/usr/bin/env node

/**
 * MDSS Evolve Pack — “越用越成熟”沉淀与档案体检工具
 * ============================================================
 * 纯原生 Node.js（零第三方依赖）。
 * 4 大核心子命令：
 *   1. add-rule  : 验收纠错沉淀进 rules.md（写入前自动查重与冲突提醒）
 *   2. add-block : 满意业务模块收藏进 products/<id>/blocks/ 并自动登记索引
 *   3. add-term  : 真实业务术语/状态流转沉淀进 domain.md（自动去重）
 *   4. audit     : 一键档案体检（待确认项、冲突单、重复规则、跨产品私有槽位晋升建议）
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { listProducts } = require('./compile-pack.js');

const REPO_ROOT = path.resolve(__dirname, '..');
const PRODUCTS_DIR = path.join(REPO_ROOT, 'products');

function todayStr() {
  return new Date().toISOString().slice(0, 10);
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

function appendChangelog(manifestPath, summary, author = 'evolve-pack') {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.updatedAt = todayStr();
  manifest.changelog = manifest.changelog || [];
  manifest.changelog.push({ date: todayStr(), summary, author });
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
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

  const entry = `- **${title}**（${todayStr()} 沉淀）：${rule}${reason ? ` *原因：${reason}*` : ''}\n`;
  const updated = existing.endsWith('\n') ? `${existing}${entry}` : `${existing}\n${entry}`;
  fs.writeFileSync(rulesPath, updated, 'utf8');
  appendChangelog(manifestPath, `沉淀专属规矩：${title}`);

  return { status: 'added', rulesPath, entry: entry.trim() };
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
  appendChangelog(manifestPath, `收藏专属积木：${name}`);

  return { status: 'saved', targetFile, readmePath };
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
  fs.writeFileSync(targetFile, code, 'utf8');

  // 自动生成或保持对应的 Storybook Story
  const pascalName = toPascalCase(name);
  const storiesDir = path.join(packDir, 'stories', cfg.storyDir);
  fs.mkdirSync(storiesDir, { recursive: true });
  const storyFile = path.join(storiesDir, `${pascalName}.stories.tsx`);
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

  const actionLabel = alreadyExists ? '更新' : '晋升新增';
  appendChangelog(manifestPath, `${actionLabel}${cfg.label}：${name}`);

  return {
    status: alreadyExists ? 'updated' : 'promoted',
    kind,
    targetFile,
    storyFile,
    readmePath,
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

  fs.writeFileSync(domainPath, content, 'utf8');
  appendChangelog(manifestPath, `沉淀业务术语：${term}`);
  return { status: 'added', domainPath, term };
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
  const opts = { cmd, force: false, all: false, update: false, skipVerify: false };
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
    else if (a === '--force') opts.force = true;
    else if (a === '--update') opts.update = true;
    else if (a === '--skip-verify') opts.skipVerify = true;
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
🌱 MDSS Evolve Pack — “越用越成熟”沉淀与档案体检工具

子命令:
  promote-template   --product <id> --name <slug> --file <tsx> [--desc "<用途>"] [--update]
  promote-block      --product <id> --name <slug> --file <tsx> [--desc "<用途>"] [--update]
  promote-component  --product <id> --name <slug> --file <tsx> [--desc "<用途>"] [--update]
  add-rule           --product <id> --title "<标题>" --rule "<规矩>" [--reason "<原因>"] [--force]
  add-block          --product <id> --name <block-id> --source <tsx路径> [--summary "<用途>"]
  add-term           --product <id> --term "<术语>" --meaning "<含义与样例>"
  audit              [--product <id> | --all]
`);
      process.exit(0);
    }

    if (opts.cmd === 'add-rule') {
      const res = addRule(opts);
      if (res.status === 'added') console.log(`✅ 已沉淀规矩到 ${res.rulesPath}\n   ${res.entry}`);
      else console.log(`⚠️  ${res.message}`);
    } else if (opts.cmd === 'add-block') {
      const res = addBlock(opts);
      console.log(`✅ 已收藏积木到 ${res.targetFile} 并登记索引 ${res.readmePath}`);
    } else if (opts.cmd === 'promote-template' || opts.cmd === 'promote-block' || opts.cmd === 'promote-component') {
      const kind = opts.cmd.replace('promote-', '');
      const res = promoteAsset({ ...opts, kind });
      console.log(`✅ 已${res.status === 'updated' ? '更新' : '晋升新增'} ${kind}: ${res.targetFile}`);
      console.log(`   ├─ Storybook: ${res.storyFile}`);
      console.log(`   └─ 索引登记: ${res.readmePath}`);
    } else if (opts.cmd === 'add-term') {
      const res = addTerm(opts);
      if (res.status === 'added') console.log(`✅ 已将业务术语「${res.term}」沉淀至 ${res.domainPath}`);
      else console.log(`⚠️  ${res.message}`);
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
  auditPacks,
};
