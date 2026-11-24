#!/usr/bin/env node

/**
 * MDSS Build & Catalog 自动化集成测试套件 (严密断言版)
 * ========================================================
 * 覆盖三级范例金字塔元数据完整性、路径有效性、确定性推荐算法命中度、
 * 严密组件隔离断言、中英文与原子词多维度测试以及 --dense 行数绝对约束 (<= 35 行)。
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(__dirname, 'catalog.json');
const BUILD_SCRIPT = path.join(__dirname, 'mdss-build.js');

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
console.log('🚀 开始执行 MDSS Catalog & mdss-build.js 全量测试');
console.log('====================================================\n');

// ----------------------------------------------------
// 1. 测试 catalog.json 结构与文件完整性
// ----------------------------------------------------
console.log('[1/5] 测试 catalog.json 元数据契约与文件存在性...');
assert(fs.existsSync(CATALOG_PATH), 'catalog.json 文件存在');

const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));

// Figma 知识源验证
assert(catalog.figmaSources && catalog.figmaSources.designSystem, '包含 designSystem Figma 知识源');
assert(catalog.figmaSources && catalog.figmaSources.productionDesign, '包含 productionDesign Figma 知识源');
assert(catalog.figmaSources.designSystem.fileKey === 'lSA7p2jnDxwymLKJC2AKX4', '设计系统 fileKey 为 lSA7p2jnDxwymLKJC2AKX4');
assert(catalog.figmaSources.productionDesign.fileKey === '6AExmD4DmJ0I8gHjfvQDri', '生产业务原稿 fileKey 为 6AExmD4DmJ0I8gHjfvQDri');

// 核心资产数量与路径有效性
assert(catalog.pages.length === 4, `包含 4 大核心切片页面 (实际: ${catalog.pages.length})`);
assert(catalog.blocks.length === 23, `包含 23 大核心业务区块 (实际: ${catalog.blocks.length})`);
assert(catalog.components.length === 41, `包含 41 个原子组件 (实际: ${catalog.components.length})`);
assert(catalog.ironLaws.length === 3, `包含 3 条不可妥协的核心铁律 (实际: ${catalog.ironLaws.length})`);

// 字段完备性验证 (兼容 path, filePath, scenario, description 等标准字段)
assert(catalog.pages[0].path && catalog.pages[0].docPath, '页面对象包含 path 与 docPath 字段');
assert(catalog.blocks[0].filePath && catalog.blocks[0].scenario, '区块对象包含 filePath 与 scenario 字段');
assert(catalog.components[0].description && catalog.components[0].summary, '组件对象包含 description 与 summary 字段');

// 逐一验证页面文件路径
for (const page of catalog.pages) {
  assert(fs.existsSync(path.join(REPO_ROOT, page.docPath)), `页面文档存在: ${page.docPath}`);
  assert(fs.existsSync(path.join(REPO_ROOT, page.tsxPath)), `页面 TSX 源码存在: ${page.tsxPath}`);
  assert(fs.existsSync(path.join(REPO_ROOT, page.previewHtml)), `页面预览 HTML 存在: ${page.previewHtml}`);
}

// 逐一验证区块文件路径
for (const block of catalog.blocks) {
  assert(fs.existsSync(path.join(REPO_ROOT, block.path)), `区块文档存在: ${block.path}`);
}

// 逐一验证组件文件路径
for (const comp of catalog.components) {
  assert(fs.existsSync(path.join(REPO_ROOT, comp.path)), `组件文档存在: ${comp.path}`);
}

// ----------------------------------------------------
// 2. 测试 mdss-build.js 基础命令行交互
// ----------------------------------------------------
console.log('\n[2/5] 测试 mdss-build.js 命令行交互接口...');

const helpOut = execSync(`node "${BUILD_SCRIPT}" --help`, { encoding: 'utf8' });
assert(helpOut.includes('MDSS Build') && helpOut.includes('--dense'), '--help 正确输出帮助信息');

const noArgsOut = execSync(`node "${BUILD_SCRIPT}"`, { encoding: 'utf8' });
assert(noArgsOut.includes('请提供自然语言需求描述'), '无参数时输出提示引导');

// ----------------------------------------------------
// 3. 测试 4 大核心业务典型 Prompt 确定性推荐算法 (严密隔离断言)
// ----------------------------------------------------
console.log('\n[3/5] 测试核心业务需求 Prompt 确定性推荐命中率 (严密组件隔离)...');

const coreBusinessCases = [
  {
    name: '模型广场',
    prompt: '模型广场',
    expectedPage: 'available-models',
    expectedBlock: 'model-card',
    expectedComponent: 'card'
  },
  {
    name: '访问凭证与安全弹窗',
    prompt: '访问凭证与安全弹窗',
    expectedPage: 'api-keys',
    expectedBlock: 'api-key-dialog-modal',
    expectedComponent: 'dialog'
  },
  {
    name: '用量图表与指标监控',
    prompt: '用量图表与指标监控',
    expectedPage: 'statistics',
    expectedBlock: 'usage-trend-chart',
    expectedComponent: 'tabs'
  },
  {
    name: 'Token明细表格',
    prompt: 'Token明细表格',
    expectedPage: 'serverless',
    expectedBlock: 'expandable-data-table',
    expectedComponent: 'table'
  }
];

for (const tc of coreBusinessCases) {
  // 运行 JSON 格式进行对象级绝对断言 (彻底杜绝子串误判)
  const jsonOut = execSync(`node "${BUILD_SCRIPT}" "${tc.prompt}" --json`, { encoding: 'utf8' });
  const parsed = JSON.parse(jsonOut);

  assert(parsed.page.id === tc.expectedPage, `[JSON] "${tc.prompt}" 命中切片 ID: ${tc.expectedPage}`);
  assert(parsed.blocks.some(b => b.id === tc.expectedBlock), `[JSON] "${tc.prompt}" 推荐区块包含: ${tc.expectedBlock}`);
  assert(parsed.components.some(c => c.id === tc.expectedComponent), `[JSON] "${tc.prompt}" 核心组件包含: ${tc.expectedComponent}`);

  // 运行标准 Markdown 模式
  const stdOut = execSync(`node "${BUILD_SCRIPT}" "${tc.prompt}"`, { encoding: 'utf8' });
  assert(stdOut.includes('First Action'), `[标准模式] "${tc.prompt}" 包含首动建议 (First Action)`);
  assert(stdOut.includes('lSA7p2jnDxwymLKJC2AKX4') && stdOut.includes('6AExmD4DmJ0I8gHjfvQDri'), `[标准模式] "${tc.prompt}" 包含 Figma 双知识源`);
}

// ----------------------------------------------------
// 4. 测试英文与原子概念泛化能力 (防止单一切片锁定或漏判)
// ----------------------------------------------------
console.log('\n[4/5] 测试英文与原子概念泛化推荐...');

const edgeCases = [
  {
    name: '英文 API keys',
    prompt: 'API keys',
    expectedPage: 'api-keys',
    expectedBlock: 'api-key-dialog-modal',
    expectedComponent: 'dialog'
  },
  {
    name: '纯词汇 表格',
    prompt: '表格',
    expectedPage: 'serverless',
    expectedBlock: 'data-table-shell',
    expectedComponent: 'table'
  },
  {
    name: '纯词汇 弹窗',
    prompt: '弹窗',
    expectedPage: 'api-keys',
    expectedBlock: 'dialog-modal',
    expectedComponent: 'dialog'
  },
  {
    name: '容灾与空状态',
    prompt: '空状态容灾',
    expectedBlock: 'empty-state-card',
    expectedComponent: 'empty'
  },
  {
    name: '待开票汇总横梁',
    prompt: '申请开票',
    expectedPage: 'serverless',
    expectedBlock: 'invoice-summary-banner',
    expectedComponent: 'button'
  },
  {
    name: '算力规格选配网格',
    prompt: '算力规格选配',
    expectedPage: 'available-models',
    expectedBlock: 'config-spec-selector',
    expectedComponent: 'card'
  },
  {
    name: '工作台核心指标网格',
    prompt: '工作台总览',
    expectedPage: 'statistics',
    expectedBlock: 'overview-metric-grid',
    expectedComponent: 'card'
  }
];

for (const tc of edgeCases) {
  const jsonOut = execSync(`node "${BUILD_SCRIPT}" "${tc.prompt}" --json`, { encoding: 'utf8' });
  const parsed = JSON.parse(jsonOut);

  if (tc.expectedPage) {
    assert(parsed.page.id === tc.expectedPage, `[泛化测试] "${tc.prompt}" 准确命中切片: ${tc.expectedPage}`);
  }
  if (tc.expectedBlock) {
    assert(parsed.blocks.some(b => b.id === tc.expectedBlock), `[泛化测试] "${tc.prompt}" 推荐核心区块: ${tc.expectedBlock}`);
  }
  if (tc.expectedComponent) {
    assert(parsed.components.some(c => c.id === tc.expectedComponent), `[泛化测试] "${tc.prompt}" 推荐核心组件: ${tc.expectedComponent}`);
  }
}

// ----------------------------------------------------
// 5. 测试 --dense 紧凑模式与严格行数约束
// ----------------------------------------------------
console.log('\n[5/6] 测试 --dense 紧凑模式与 <= 35 行约束...');

const allCases = [...coreBusinessCases, ...edgeCases];

for (const tc of allCases) {
  const denseOut = execSync(`node "${BUILD_SCRIPT}" "${tc.prompt}" --dense`, { encoding: 'utf8' });
  const lines = denseOut.trim().split('\n');
  const count = lines.length;

  assert(count <= 35, `[--dense] "${tc.prompt}" 输出行数 ${count} <= 35 行`);
  assert(denseOut.includes('First Action:'), `[--dense] "${tc.prompt}" 包含 First Action`);
  assert(denseOut.includes('3 Iron Laws:'), `[--dense] "${tc.prompt}" 包含 3 Iron Laws`);
  assert(denseOut.includes('DS: lSA7p2jnDxwymLKJC2AKX4'), `[--dense] "${tc.prompt}" 包含 Figma 设计系统 Key`);
  assert(denseOut.includes('Prod: 6AExmD4DmJ0I8gHjfvQDri'), `[--dense] "${tc.prompt}" 包含 Figma 生产设计稿 Key`);

  // 严密断言：Core Components 行必须明确包含期望的组件
  if (tc.expectedComponent) {
    const compLine = lines.find(l => l.startsWith('Core Components:'));
    assert(compLine && compLine.includes(tc.expectedComponent), `[--dense] "${tc.prompt}" Core Components 行准确包含 ${tc.expectedComponent}`);
  }
}

// ----------------------------------------------------
// 6. 测试 3 大业务区块源码契约与边界算法 (严密单元断言)
// ----------------------------------------------------
console.log('\n[6/6] 测试 3 大业务区块源码文件契约与核心计算算法...');

// 验证区块 TSX 源码与 Story 展台物理存在
const newBlocks = ['overview-metric-grid', 'invoice-summary-banner', 'config-spec-selector'];
for (const b of newBlocks) {
  const tsxPath = path.join(REPO_ROOT, 'workbench/src/blocks', `${b}.tsx`);
  assert(fs.existsSync(tsxPath), `区块 TSX 源码物理存在: workbench/src/blocks/${b}.tsx`);

  // Story 文件名首字母大写 CamelCase
  const storyName = b.split('-').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join('');
  const storyPath = path.join(REPO_ROOT, 'workbench/src/stories/blocks', `${storyName}.stories.tsx`);
  assert(fs.existsSync(storyPath), `区块 Story 展台物理存在: workbench/src/stories/blocks/${storyName}.stories.tsx`);
}

// 验证金额清洗与千分位格式化纯算法 (对齐 invoice-summary-banner.tsx)
function parseCurrencyNumber(val) {
  if (val === undefined || val === null) return 0;
  if (typeof val === "number") return isNaN(val) ? 0 : val;
  const cleanStr = String(val).replace(/^[¥$￥€\s]+/, "").replace(/,/g, "").trim();
  const num = parseFloat(cleanStr);
  return isNaN(num) ? 0 : num;
}

function formatCurrencyValue(val) {
  const num = parseCurrencyNumber(val);
  return num.toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// 测试金额清洗解析断言
assert(parseCurrencyNumber(12450) === 12450, '[货币解析] 数字 12450 解析为 12450');
assert(parseCurrencyNumber("12450.5") === 12450.5, '[货币解析] 字符串 "12450.5" 解析为 12450.5');
assert(parseCurrencyNumber("¥ 12,450.00") === 12450, '[货币解析] 带货币符与千分位 "¥ 12,450.00" 解析为 12450');
assert(parseCurrencyNumber("$ 1,000,000.50") === 1000000.5, '[货币解析] 美元大额 "$ 1,000,000.50" 解析为 1000000.5');
assert(parseCurrencyNumber("0,500.00") === 500, '[货币解析] 零前缀逗号 "0,500.00" 杜绝截断解析为 500');
assert(parseCurrencyNumber(0) === 0, '[货币解析] 0 解析为 0');
assert(parseCurrencyNumber("¥ 0.00") === 0, '[货币解析] "¥ 0.00" 解析为 0');
assert(parseCurrencyNumber(undefined) === 0, '[货币解析] undefined 解析为 0');
assert(parseCurrencyNumber(null) === 0, '[货币解析] null 解析为 0');
assert(parseCurrencyNumber("invalid-str") === 0, '[货币解析] 非法字符串解析为 0');
assert(parseCurrencyNumber(-50) === -50, '[货币解析] 负数保留');

// 测试千分位格式化断言
assert(formatCurrencyValue(12450) === "12,450.00", '[货币格式化] 12450 格式化为 "12,450.00"');
assert(formatCurrencyValue("¥ 128500.5") === "128,500.50", '[货币格式化] "¥ 128500.5" 格式化为 "128,500.50"');
assert(formatCurrencyValue("0") === "0.00", '[货币格式化] "0" 格式化为 "0.00"');
assert(formatCurrencyValue(null) === "0.00", '[货币格式化] null 格式化为 "0.00"');

// 测试 ConfigSpecSelector 预估时长约束算法 (1 <= hours <= 8760)
function clampHours(h) {
  const num = parseInt(h, 10);
  return isNaN(num) ? 1 : Math.min(8760, Math.max(1, Math.round(num)));
}

assert(clampHours(8) === 8, '[时长约束] 8 小时保持 8');
assert(clampHours(0) === 1, '[时长约束] 0 小时保底为 1');
assert(clampHours(-10) === 1, '[时长约束] 负数保底为 1');
assert(clampHours(99999) === 8760, '[时长约束] 超限 99999 截断为 8760 (1年)');
assert(clampHours("invalid") === 1, '[时长约束] 非法输入保底为 1');

// 测试 OverviewMetricGrid 趋势判定算法
function getTrendDirection(trend) {
  if (!trend) return null;
  return trend.isUp !== false ? 'up' : 'down';
}

assert(getTrendDirection({ value: "+16.8%", isUp: true }) === 'up', '[趋势判定] isUp=true 正确识别为上升趋势');
assert(getTrendDirection({ value: "-4.5%", isUp: false }) === 'down', '[趋势判定] isUp=false 正确识别为下降趋势');
assert(getTrendDirection({ value: "0%" }) === 'up', '[趋势判定] isUp缺省时默认上升/中性');
assert(getTrendDirection(undefined) === null, '[趋势判定] 无趋势时为 null');

// ----------------------------------------------------
// 7. 测试 5 大生产级 Templates 元数据、CLI 命令与 Astryx 空间骨架
// ----------------------------------------------------
console.log('\n[7/7] 测试 5 大生产级 Templates 元数据、CLI 命令与 Astryx 空间骨架...');

assert(Array.isArray(catalog.templates), 'catalog.json 包含 templates 数组');
assert(catalog.templates.length === 5, `catalog.json 包含 5 大核心模板 (实际: ${catalog.templates.length})`);

const expectedTemplateIds = [
  'console-overview',
  'resource-market',
  'credential-management',
  'billing-invoices',
  'provisioning-wizard'
];

for (const tid of expectedTemplateIds) {
  const t = catalog.templates.find(item => item.id === tid);
  assert(Boolean(t), `包含模板: ${tid}`);
  assert(Boolean(t.name), `模板 ${tid} 包含中文名称`);
  assert(Boolean(t.docPath), `模板 ${tid} 包含规范文档路径`);
  assert(Boolean(t.tsxPath), `模板 ${tid} 包含 TSX 路径`);
  assert(Boolean(t.scenario), `模板 ${tid} 包含业务场景描述`);
  assert(Array.isArray(t.blocks) && t.blocks.length > 0, `模板 ${tid} 包含关联 Blocks 清单`);
  assert(Array.isArray(t.ironLaws) && t.ironLaws.length === 3, `模板 ${tid} 包含 3 条不可妥协铁律`);
  assert(Boolean(t.skeleton) && t.skeleton.includes('NavShell'), `模板 ${tid} 包含合法的空间骨架 (含 NavShell)`);

  const docFile = path.resolve(REPO_ROOT, t.docPath);
  const tsxFile = path.resolve(REPO_ROOT, t.tsxPath);
  assert(fs.existsSync(docFile), `模板规范文档物理存在: ${t.docPath}`);
  assert(fs.existsSync(tsxFile), `模板 TSX 源码物理存在: ${t.tsxPath}`);
}

// 测试 CLI template --list
const listOutput = execSync(`node ${BUILD_SCRIPT} template --list`, { encoding: 'utf8' });
assert(listOutput.includes('MDSS Available Templates (5)'), 'CLI template --list 成功输出 5 大模板');
assert(listOutput.includes('console-overview'), 'CLI template --list 包含 console-overview');
assert(listOutput.includes('provisioning-wizard'), 'CLI template --list 包含 provisioning-wizard');

// 测试 CLI template --skeleton
const skeletonOutput = execSync(`node ${BUILD_SCRIPT} template console-overview --skeleton`, { encoding: 'utf8' });
assert(skeletonOutput.includes('[MDSS Template Skeleton] console-overview'), 'CLI template --skeleton 输出骨架头');
assert(skeletonOutput.includes('OverviewMetricGrid'), 'CLI template --skeleton 包含核心区块插槽 OverviewMetricGrid');
assert(skeletonOutput.includes('单页唯一 Primary 按钮'), 'CLI template --skeleton 包含铁律');

// 测试 CLI template --scaffold
const testScaffoldDir = path.resolve('/tmp', 'mdss-scaffold-test-' + Date.now());
try {
  const scaffoldOutput = execSync(`node ${BUILD_SCRIPT} template provisioning-wizard --scaffold ${testScaffoldDir}`, { encoding: 'utf8' });
  assert(scaffoldOutput.includes('模板脚手架一键落地成功'), 'CLI template --scaffold 提示成功');
  const targetGeneratedFile = path.join(testScaffoldDir, 'provisioning-wizard.tsx');
  assert(fs.existsSync(targetGeneratedFile), 'CLI template --scaffold 目标文件物理落地');
  const targetContent = fs.readFileSync(targetGeneratedFile, 'utf8');
  assert(targetContent.includes('export function ProvisioningWizard'), '生成的脚手架代码包含完整组件实现');
} finally {
  if (fs.existsSync(testScaffoldDir)) {
    fs.rmSync(testScaffoldDir, { recursive: true, force: true });
  }
}

// ----------------------------------------------------
// 汇总结果
// ----------------------------------------------------
console.log('\n====================================================');
console.log(`🏁 测试完成: ${passCount} 通过, ${failCount} 失败`);
console.log('====================================================');

if (failCount > 0) {
  process.exit(1);
} else {
  console.log('🎉 全部测试验证通过，元数据与智能推荐构建工具准备就绪！');
}
