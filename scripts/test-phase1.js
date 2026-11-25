#!/usr/bin/env node

/**
 * MDSS 阶段 1 自动化集成测试套件
 * ============================================================
 * 覆盖：
 *   1. 四层 Token 唯一源头编译器 (compile-pack.js) 的正常、极简回退与负向拦截
 *   2. mdss-build.js 的 --product 切换、英文分词修复与无关需求诚实动态骨架兜底
 *   3. init-agent.js 的去绝对路径硬编码、--product 支持与现代规则文件 (AGENTS.md / .mdc / SKILL.md)
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');
const { compileProductPack, listProducts } = require('./compile-pack.js');
const { generateRulesContent, initAgent } = require('./init-agent.js');

const REPO_ROOT = path.resolve(__dirname, '..');
const COMPILE_SCRIPT = path.join(__dirname, 'compile-pack.js');
const BUILD_SCRIPT = path.join(__dirname, 'mdss-build.js');
const INIT_SCRIPT = path.join(__dirname, 'init-agent.js');

let passCount = 0;
let failCount = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passCount++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failCount++;
  }
}

console.log('====================================================');
console.log('🚀 开始执行 MDSS 阶段 1 核心能力与边界回归测试');
console.log('====================================================\n');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-phase1-test-'));

try {
  // ----------------------------------------------------
  // 1. 测试 compile-pack.js（四层合并、极简回退与负向拦截）
  // ----------------------------------------------------
  console.log('[1/3] 测试 compile-pack.js 四层样式编译器...');

  const products = listProducts();
  assert(products.includes('moark'), 'products/ 目录包含 0 号样板档案 moark');

  const moarkCheck = compileProductPack('moark', { checkOnly: true });
  assert(moarkCheck.tokenCount === 80, `moark 编译产出 80 个语义 Token (实际: ${moarkCheck.tokenCount})`);
  assert(moarkCheck.hasDarkTheme === true, 'moark 支持浅/深双主题');
  assert(
    moarkCheck.checkManifest.trustSummary.inferred === 0,
    `moark 生产档案 0 个误判为 inferred 的 Token (实际: ${moarkCheck.checkManifest.trustSummary.inferred})`
  );

  // 极简新产品测试：只填 4 个必填招牌色 + 1 个主字体，省略 defaults/optional/extensions/dark
  const mockProductsDir = path.join(tmpDir, 'products');
  const minimalDir = path.join(mockProductsDir, 'acme-crm');
  fs.mkdirSync(minimalDir, { recursive: true });
  fs.writeFileSync(
    path.join(minimalDir, 'manifest.json'),
    JSON.stringify({
      schemaVersion: '1.0.0',
      id: 'acme-crm',
      name: 'Acme CRM',
      category: 'saas',
      status: 'draft',
      updatedAt: '2026-11-25',
      sources: [{ type: 'url', trustLevel: 'measured', label: '官网实测', url: 'https://acme.example' }],
      provenance: { 'required.light.--primary': 'measured' }
    }, null, 2),
    'utf8'
  );
  fs.writeFileSync(
    path.join(minimalDir, 'tokens.json'),
    JSON.stringify({
      schemaVersion: '1.0.0',
      productId: 'acme-crm',
      required: {
        light: {
          '--background': '0 0% 100%',
          '--foreground': '220 20% 14%',
          '--primary': '160 84% 39%',
          '--primary-foreground': '0 0% 100%'
        },
        fonts: {
          '--font-sans': '"Inter", sans-serif'
        }
      }
    }, null, 2),
    'utf8'
  );

  const minimalRes = compileProductPack('acme-crm', { productsDir: mockProductsDir });
  assert(minimalRes.hasDarkTheme === false, '极简产品省略 dark 时不强行生成暗色块');
  assert(minimalRes.tokenCount >= 40, `极简产品自动继承通用默认层与可选回退层（共 ${minimalRes.tokenCount} 个 Token）`);
  const minimalCss = fs.readFileSync(minimalRes.outputs.semanticCss, 'utf8');
  assert(minimalCss.includes('--primary: 160 84% 39%;'), '极简产品 CSS 准确写入自定义品牌主色');
  assert(minimalCss.includes('--status-success-fg: var(--green-600);'), '极简产品自动继承通用默认成功状态色');
  assert(minimalCss.includes('--card: var(--background);'), '极简产品可选细分层自动回退到 --background');
  assert(!minimalCss.includes('.dark {'), '无 dark 配置时不输出 .dark 选择器');
  assert(
    minimalRes.tokensIndex.tokens['--status-success-fg'].trustLevel === 'official',
    '通用底座继承的默认 Token 可信度为 official 而非 inferred'
  );

  // 产物漂移检测测试：篡改已生成的 semantic.css 后 --check 必须拦截
  fs.appendFileSync(minimalRes.outputs.semanticCss, '\n/* manual drift */\n', 'utf8');
  let driftCaught = false;
  try {
    compileProductPack('acme-crm', { productsDir: mockProductsDir, checkOnly: true });
  } catch (err) {
    driftCaught = err.message.includes('产物漂移');
  }
  assert(driftCaught, '--check 检测到 generated/semantic.css 漂移时精准报错拦截');

  // CLI 缺参测试：--product 缺值必须非零退出
  let missingArgFailed = false;
  try {
    execSync(`node "${COMPILE_SCRIPT}" --product`, { encoding: 'utf8', stdio: 'pipe' });
  } catch (err) {
    missingArgFailed = err.status !== 0;
  }
  assert(missingArgFailed, 'compile-pack.js --product 缺值时非零报错拦截');

  // 负向测试 A：缺少必填招牌色 --primary 必须拦截
  const badMissingDir = path.join(mockProductsDir, 'bad-missing');
  fs.mkdirSync(badMissingDir, { recursive: true });
  fs.writeFileSync(
    path.join(badMissingDir, 'manifest.json'),
    JSON.stringify({
      schemaVersion: '1.0.0',
      id: 'bad-missing',
      name: 'Bad Missing',
      category: 'saas',
      status: 'draft',
      updatedAt: '2026-11-25',
      sources: [{ type: 'doc', trustLevel: 'inferred', label: '草稿' }],
      provenance: {}
    }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(badMissingDir, 'tokens.json'),
    JSON.stringify({
      schemaVersion: '1.0.0',
      productId: 'bad-missing',
      required: {
        light: { '--background': '0 0% 100%', '--foreground': '0 0% 0%', '--primary-foreground': '0 0% 100%' },
        fonts: { '--font-sans': 'sans-serif' }
      }
    }),
    'utf8'
  );
  let missingCaught = false;
  try {
    compileProductPack('bad-missing', { productsDir: mockProductsDir, checkOnly: true });
  } catch (err) {
    missingCaught = err.message.includes('--primary');
  }
  assert(missingCaught, '缺少必填招牌色 --primary 时编译器精准报错拦截');

  // 负向测试 B：非法 trustLevel 必须拦截
  const badTrustDir = path.join(mockProductsDir, 'bad-trust');
  fs.mkdirSync(badTrustDir, { recursive: true });
  fs.writeFileSync(
    path.join(badTrustDir, 'manifest.json'),
    JSON.stringify({
      schemaVersion: '1.0.0',
      id: 'bad-trust',
      name: 'Bad Trust',
      category: 'saas',
      status: 'draft',
      updatedAt: '2026-11-25',
      sources: [{ type: 'doc', trustLevel: 'random-guess', label: '草稿' }],
      provenance: {}
    }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(badTrustDir, 'tokens.json'),
    JSON.stringify({
      schemaVersion: '1.0.0',
      productId: 'bad-trust',
      required: {
        light: { '--background': '0 0% 100%', '--foreground': '0 0% 0%', '--primary': '220 90% 50%', '--primary-foreground': '0 0% 100%' },
        fonts: { '--font-sans': 'sans-serif' }
      }
    }),
    'utf8'
  );
  let trustCaught = false;
  try {
    compileProductPack('bad-trust', { productsDir: mockProductsDir, checkOnly: true });
  } catch (err) {
    trustCaught = err.message.includes('trustLevel');
  }
  assert(trustCaught, '非法可信度标签 trustLevel 时编译器精准报错拦截');

  // ----------------------------------------------------
  // 2. 测试 mdss-build.js（--product、分词修复与诚实兜底）
  // ----------------------------------------------------
  console.log('\n[2/3] 测试 mdss-build.js 多产品切换与无关需求诚实兜底...');

  const listOut = execSync(`node "${BUILD_SCRIPT}" --list-products`, { encoding: 'utf8' });
  assert(listOut.includes('moark') && listOut.includes('products/moark/'), '--list-products 正确列出 moark 档案包');

  const moarkRes = JSON.parse(
    execSync(`node "${BUILD_SCRIPT}" "模型广场" --product moark --json`, { encoding: 'utf8' })
  );
  assert(moarkRes.product.id === 'moark', '--product moark 正确绑定产品档案 ID');
  assert(moarkRes.matchMode === 'template' && moarkRes.page.id === 'available-models', '--product moark 正常命中 available-models');

  // 无关需求 1：SaaS 协作文档编辑器（曾以 96% 乱推荐 MoArk 统计页）
  const docRes = JSON.parse(
    execSync(`node "${BUILD_SCRIPT}" "SaaS 协作文档编辑器" --json`, { encoding: 'utf8' })
  );
  assert(docRes.matchMode === 'dynamic-skeleton', '"SaaS 协作文档编辑器" 切换为 dynamic-skeleton 模式');
  assert(docRes.matched === false && docRes.page === null, '"SaaS 协作文档编辑器" 不再强塞 MoArk 页面');
  assert(docRes.confidence === '0%', '"SaaS 协作文档编辑器" 诚实给出 0% 现成切片置信度');
  assert(docRes.dynamicSkeleton.id === 'workspace-split', '"SaaS 协作文档编辑器" 准确推荐多栏协作工作台骨架');
  assert(Array.isArray(docRes.craftCards) && docRes.craftCards.includes('core/craft/anti-ai-slop.md'), '动态骨架附带按需 core/craft 诀窍卡');

  // 无关需求 2：AI 对话助手工作台
  const chatRes = JSON.parse(
    execSync(`node "${BUILD_SCRIPT}" "AI 对话助手工作台" --json`, { encoding: 'utf8' })
  );
  assert(chatRes.matchMode === 'dynamic-skeleton' && chatRes.dynamicSkeleton.id === 'ai-chat-workbench', '"AI 对话助手工作台" 准确推荐 AI 对话流式骨架');

  // 无关需求 3：企业入驻审批多步向导
  const wizardRes = JSON.parse(
    execSync(`node "${BUILD_SCRIPT}" "企业入驻审批多步表单向导" --json`, { encoding: 'utf8' })
  );
  assert(wizardRes.matchMode === 'dynamic-skeleton' && wizardRes.dynamicSkeleton.id === 'multi-step-form', '"企业入驻审批多步表单向导" 准确推荐多步表单向导骨架');

  // --dense 在动态骨架模式下依然严格 <= 35 行
  const docDense = execSync(`node "${BUILD_SCRIPT}" "SaaS 协作文档编辑器" --dense`, { encoding: 'utf8' });
  const docDenseLines = docDense.trim().split('\n').length;
  assert(docDenseLines <= 35, `动态骨架 --dense 输出行数 ${docDenseLines} <= 35 行`);

  // 无关需求 4~7：防止超短词与泛词（AI / 项目管理看板 / SaaS 用户权限管理后台 / 安全设置页）误撞 MoArk 切片
  const extraEdgeCases = [
    { q: 'AI', expectedSkeleton: 'list-detail' },
    { q: '项目管理看板', expectedSkeleton: 'list-detail' },
    { q: 'SaaS 用户权限管理后台', expectedSkeleton: 'list-detail' },
    { q: '安全设置页', expectedSkeleton: 'multi-step-form' }
  ];
  for (const ec of extraEdgeCases) {
    const r = JSON.parse(execSync(`node "${BUILD_SCRIPT}" "${ec.q}" --json`, { encoding: 'utf8' }));
    assert(
      r.matchMode === 'dynamic-skeleton' && r.page === null && r.dynamicSkeleton.id === ec.expectedSkeleton,
      `边缘查询 "${ec.q}" 诚实切换 dynamic-skeleton (${ec.expectedSkeleton})`
    );
  }

  // 非法产品 ID 与路径穿越必须非零退出
  let invalidProductFailed = false;
  try {
    execSync(`node "${BUILD_SCRIPT}" "测试" --product not-exist-product`, { encoding: 'utf8', stdio: 'pipe' });
  } catch (err) {
    invalidProductFailed = err.status !== 0;
  }
  assert(invalidProductFailed, '不存在的 --product ID 非零退出拦截');

  let traversalFailed = false;
  try {
    execSync(`node "${BUILD_SCRIPT}" "测试" --product ../core`, { encoding: 'utf8', stdio: 'pipe' });
  } catch (err) {
    traversalFailed = err.status !== 0;
  }
  assert(traversalFailed, '路径穿越 --product ../core 非零退出拦截');

  // ----------------------------------------------------
  // 3. 测试 init-agent.js（去绝对路径硬编码 + 现代规则文件 + --product）
  // ----------------------------------------------------
  console.log('\n[3/3] 测试 init-agent.js 可移植路径与现代规则文件生成...');

  const extDir = path.join(tmpDir, 'external-app');
  fs.mkdirSync(extDir, { recursive: true });

  const extRules = generateRulesContent(extDir, 'acme-crm');
  assert(!extRules.includes(REPO_ROOT), '外部工程规则绝不包含本机绝对路径硬编码');
  assert(extRules.includes('$MDSS_ROOT'), '外部工程规则包含可移植 $MDSS_ROOT 提示');
  assert(extRules.includes('products/acme-crm/'), '支持 --product 参数指向指定产品档案包');
  assert(extRules.includes('core/craft/'), '规则正文包含通用底座 core/craft/ 诀窍卡指引');
  assert(!extRules.includes('lSA7p2jnDxwymLKJC2AKX4'), '非 MoArk 产品规则不泄露 MoArk Figma FileKey');
  assert(!extRules.includes('全局顶栏 60px'), '非 MoArk 产品规则不强加 MoArk 专属 60px 顶栏铁律');

  // 测试 modern 模式（AGENTS.md + .cursor/rules/mdss.mdc + .agents/skills/mdss/SKILL.md）
  const modernRes = initAgent({ agent: 'modern', targetDir: extDir, product: 'moark' });
  assert(modernRes.length === 3, 'modern 模式精准生成 3 个现代标准规则文件');

  const mdcPath = path.join(extDir, '.cursor', 'rules', 'mdss.mdc');
  const skillPath = path.join(extDir, '.agents', 'skills', 'mdss', 'SKILL.md');
  const agentsPath = path.join(extDir, 'AGENTS.md');
  assert(fs.existsSync(mdcPath), '.cursor/rules/mdss.mdc 生成成功');
  assert(fs.existsSync(skillPath), '.agents/skills/mdss/SKILL.md 生成成功');
  assert(fs.existsSync(agentsPath), 'AGENTS.md 生成成功');

  const mdcContent = fs.readFileSync(mdcPath, 'utf8');
  assert(mdcContent.startsWith('---\n') && mdcContent.includes('alwaysApply: true'), '.cursor/rules/mdss.mdc 包含合法 YAML frontmatter');

  const skillContent = fs.readFileSync(skillPath, 'utf8');
  assert(skillContent.startsWith('---\n') && skillContent.includes('name: mdss-design-system'), 'SKILL.md 包含合法 Skill YAML frontmatter');

  // 二次执行 modern 模式必须 100% 幂等
  const modernRepeat = initAgent({ agent: 'modern', targetDir: extDir, product: 'moark' });
  assert(modernRepeat.every((r) => r.result.status === 'unchanged'), 'modern 模式重复执行严格幂等 (unchanged)');

  // 切换产品档案时，.mdc 与 SKILL.md 的 YAML frontmatter 必须同步更新
  const switchRes = initAgent({ agent: 'modern', targetDir: extDir, product: 'acme-crm' });
  assert(switchRes.every((r) => r.result.status === 'updated'), '切换产品档案后 modern 规则文件全部更新');
  const switchedMdc = fs.readFileSync(mdcPath, 'utf8');
  assert(switchedMdc.includes('产品档案 (acme-crm)'), '切换产品后 .cursor/rules/mdss.mdc frontmatter 同步更新');
  const switchRepeat = initAgent({ agent: 'modern', targetDir: extDir, product: 'acme-crm' });
  assert(switchRepeat.every((r) => r.result.status === 'unchanged'), '切换产品后再次执行仍保持严格幂等');

  // CLI 测试 --agent full（经典 4 + 现代 3 = 7）
  const fullDir = path.join(tmpDir, 'full-app');
  const fullOut = execSync(`node "${INIT_SCRIPT}" --agent full --product moark --target "${fullDir}"`, { encoding: 'utf8' });
  assert(fullOut.includes('新建: 7, 更新: 0, 保持不变: 0'), 'CLI --agent full 一次性新建 7 个经典+现代规则文件');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log('\n====================================================');
console.log(`🏁 阶段 1 测试结果: ${passCount} 通过, ${failCount} 失败`);
console.log('====================================================');

if (failCount > 0) {
  process.exit(1);
}
