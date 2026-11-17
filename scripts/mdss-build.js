#!/usr/bin/env node

/**
 * MDSS Build - 单入口三级范例金字塔智能推荐构建工具
 * =======================================================
 * 灵感源自 Meta Astryx (astryx build) 机制，基于确定性算法将自然语言需求
 * 精准映射到 MDSS 页面切片 (Screens) -> 业务区块 (Blocks) -> 原子组件 (Components)，
 * 并输出单步首动建议 (First Action)、不可妥协的 3 条核心铁律与 Figma 溯源。
 * 
 * 约束：纯原生 Node.js 实现（零第三方依赖、零外部网络请求）。
 */

const fs = require('fs');
const path = require('path');

// 1. 加载 catalog.json 元数据
const CATALOG_PATH = path.join(__dirname, 'catalog.json');
let catalog;
try {
  const raw = fs.readFileSync(CATALOG_PATH, 'utf8');
  catalog = JSON.parse(raw);
} catch (err) {
  console.error(`❌ 无法读取 MDSS 资产元数据: ${CATALOG_PATH}`);
  console.error(err.message);
  process.exit(1);
}

// 2. 文本分词与词干化规范化工具
function normalizeText(text) {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/[-_/·,\.，。？！?!:：/\|\\(\)\[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// 英文常见复数/变体词干还原
const STEM_MAP = {
  keys: 'key',
  tokens: 'token',
  models: 'model',
  charts: 'chart',
  metrics: 'metric',
  dashboards: 'dashboard',
  tables: 'table',
  packs: 'pack',
  analytics: 'analytic',
  statistics: 'statistic',
  apis: 'api',
  credentials: 'credential',
  cards: 'card',
  dialogs: 'dialog',
  modals: 'modal',
  buttons: 'button',
  chips: 'chip',
  tags: 'tag',
  uploads: 'upload',
  steppers: 'stepper',
  comboboxes: 'combobox',
  invoices: 'invoice',
  specs: 'spec',
  grids: 'grid'
};

function stemWord(word) {
  const w = word.toLowerCase();
  return STEM_MAP[w] || w;
}

function extractTokens(text) {
  if (!text) return [];
  const norm = normalizeText(text);
  const rawTokens = norm.split(' ').filter(Boolean);
  const stems = new Set();

  for (const t of rawTokens) {
    stems.add(t);
    stems.add(stemWord(t));
  }

  // 针对紧凑中文字符串提取 2-gram
  const rawCompact = (text || '').toLowerCase().replace(/\s+/g, '');
  for (let i = 0; i < rawCompact.length - 1; i++) {
    const bigram = rawCompact.slice(i, i + 2);
    stems.add(bigram);
  }

  return Array.from(stems);
}

// 计算文本重合度与包含打分 (支持正向、逆向与 Token 重合)
function matchTermScore(query, target) {
  if (!query || !target) return 0;
  const normQ = normalizeText(query);
  const normT = normalizeText(target);
  if (!normQ || !normT) return 0;

  // 1. 完全一致
  if (normQ === normT) {
    return 60 + normT.length * 4;
  }

  // 2. 紧凑无空格包含
  const compactQ = normQ.replace(/\s+/g, '');
  const compactT = normT.replace(/\s+/g, '');
  if (compactQ.includes(compactT)) {
    return 30 + compactT.length * 4;
  }
  if (compactT.includes(compactQ) && compactQ.length >= 2) {
    return 25 + compactQ.length * 3;
  }

  // 3. Token 词干交集
  const qTokens = extractTokens(query);
  const tTokens = extractTokens(target);
  let shared = 0;
  for (const qt of qTokens) {
    if (qt.length >= 2 && tTokens.includes(qt)) {
      shared++;
    }
  }

  if (shared > 0) {
    return shared * 16;
  }

  return 0;
}

// 3. 同义词词典与概念映射表 (中英文双向对齐)
const SYNONYMS = [
  // 切片 1: available-models
  {
    terms: [
      '模型广场', '模型列表', '可用模型', '模型发现', '模型检索', '卡片流',
      '模型卡片', '模型网格', '模型', '广场', '大模型', 'ai模型', 'models',
      'model', 'available models', 'available-models', 'available model',
      'model square', 'model-square', 'model card', 'model-card',
      'deepseek', 'qwen', 'llm', 'cards', 'card'
    ],
    page: 'available-models',
    blocks: ['model-card', 'filter-chip-group', 'toolbar-row'],
    components: ['card', 'badge', 'skeleton', 'button', 'input', 'select', 'toggle-group']
  },
  // 切片 2: serverless
  {
    terms: [
      'token流水', 'token明细', 'token明细表格', '资源包', 'serverless', '调用流水',
      '主从展开', '嵌套表格', '明细表格', '折叠表格', '算力包', '充值', '订单', '财务',
      '金额', '流水', '明细', '余额', 'token', 'tokens', 'token-pack', 'token pack',
      'token packs', 'order', 'billing', 'expandable', 'expandable-table', 'expandable table',
      'finance', '账单', '流水表格'
    ],
    page: 'serverless',
    blocks: ['expandable-data-table', 'data-table-shell', 'code-snippet-box'],
    components: ['table', 'badge', 'avatar', 'button', 'skeleton', 'tabs', 'scroll-area', 'pagination']
  },
  // 切片 3: statistics
  {
    terms: [
      '用量图表', '指标监控', '统计分析', '监控看板', '时序图表', 'token用量',
      '调用趋势', '统计日志', '费用中心', '看板', '仪表盘', '图表看板', '监控',
      '指标', '趋势图', '折线图', '图表', '用量', '日期区间', 'daterangepicker',
      'date range', 'statistics', 'statistic', 'analytics', 'analytic',
      'metrics', 'metric', 'chart', 'charts', 'trend', 'trends', 'dashboard', 'dashboards', 'usage'
    ],
    page: 'statistics',
    blocks: ['usage-trend-chart', 'stats-metric-card', 'quota-usage-card', 'toolbar-row'],
    components: ['card', 'tabs', 'progress', 'badge', 'tooltip', 'skeleton', 'select', 'button']
  },
  // 切片 4: api-keys
  {
    terms: [
      '访问令牌', 'api密钥', '访问凭证', '安全弹窗', '令牌管理', '创建密钥',
      '密钥', '凭据', '凭证', '令牌', 'secret警告', '权限配置', '撤销确认', '敏感信息',
      '密钥管理', '安全提示', '安全', 'api-keys', 'api keys', 'api key', 'api-key',
      'api-token', 'access-token', 'access token', 'credentials', 'credential',
      'dialog', 'secret', 'permission', 'modal', 'apikey', 'apikeys'
    ],
    page: 'api-keys',
    blocks: ['api-key-dialog-modal', 'data-table-shell', 'dialog-modal', 'code-snippet-box'],
    components: ['dialog', 'alert-dialog', 'alert', 'radio-group', 'checkbox', 'input', 'button', 'table', 'badge']
  },

  // 核心区块专项映射
  { terms: ['组织成员', '成员列表', '用户列表', '人员名单', '账号列表', '团队成员', '成员', '用户', '人员', 'members', 'member', 'users', 'user', 'team'], page: 'serverless', blocks: ['data-table-shell', 'toolbar-row'], components: ['table', 'avatar', 'badge', 'button', 'pagination', 'input'] },
  { terms: ['筛选胶囊', '分类筛选', '标签组', '胶囊', 'chips', 'filter chips', 'filter-chip', 'tags', 'filter'], blocks: ['filter-chip-group'], components: ['button', 'badge'] },
  { terms: ['工具条', '工具栏', '搜索框', '排序', '视图切换', 'toolbar', 'search-bar', 'search'], blocks: ['toolbar-row'], components: ['input', 'select', 'toggle-group'] },
  { terms: ['指标卡', '指标概览', 'kpi', '指标', 'metric card', 'metric', 'kpi card'], blocks: ['stats-metric-card'], components: ['card', 'badge', 'skeleton'] },
  { terms: ['用量图表', '趋势图', '折线图', 'svg图表', '图表', 'chart', 'trend chart', 'line chart'], blocks: ['usage-trend-chart'], components: ['card', 'tabs', 'tooltip', 'skeleton'] },
  { terms: ['配额', '用量监控', '配额进度', 'quota', 'progress bar', '进度条'], blocks: ['quota-usage-card'], components: ['card', 'progress'] },
  { terms: ['表格', '数据表', '主表', 'table', 'data table', 'grid'], blocks: ['data-table-shell'], components: ['table', 'pagination'] },
  { terms: ['主从表格', '折叠表格', '嵌套表格', '流水表格', '展开表格', 'expandable table'], blocks: ['expandable-data-table'], components: ['table', 'badge', 'avatar'] },
  { terms: ['弹窗', '模态框', '表单弹窗', 'modal', 'dialog'], blocks: ['dialog-modal'], components: ['dialog', 'label', 'input'] },
  { terms: ['凭证弹窗', '密钥弹窗', '安全弹窗', '撤销确认', 'api key dialog'], blocks: ['api-key-dialog-modal'], components: ['dialog', 'alert-dialog', 'alert', 'input', 'button'] },
  { terms: ['代码', '代码片段', '示例', 'sdk', 'curl', 'code', 'snippet'], blocks: ['code-snippet-box'], components: ['tabs', 'scroll-area', 'kbd'] },
  { terms: ['空状态', '缺省', '容灾', 'empty', 'no data', 'empty state'], blocks: ['empty-state-card'], components: ['empty', 'card', 'button'] },
  { terms: ['侧边栏', '侧栏', '左侧菜单', 'sidebar', 'menu'], blocks: ['sidebar'], components: ['scroll-area', 'button'] },
  { terms: ['顶栏', '顶部导航', 'header', 'nav', 'navbar', 'global nav'], blocks: ['global-nav'], components: ['avatar', 'dropdown-menu', 'button'] },
  { terms: ['页脚', '底部', 'footer'], blocks: ['global-footer'], components: ['separator'] },
  { terms: ['横幅', '首屏营销', 'hero', 'banner'], blocks: ['hero-banner'], components: ['badge', 'button'] },
  { terms: ['工作台总览', '资产概览', '指标卡片群', '总览指标', '指标网格', '概览卡片', 'overview-metric-grid', 'overview metric grid', 'overview grid', 'assets overview', 'asset grid', '我的资产', '核心资产'], page: 'statistics', blocks: ['overview-metric-grid', 'usage-trend-chart', 'stats-metric-card'], components: ['card', 'button', 'badge', 'skeleton', 'tooltip'] },
  { terms: ['发票', '开票', '待开票', '申请开票', '发票汇总', '开票横梁', '发票管理', '开票管理', 'invoice', 'invoices', 'invoice-summary-banner', 'invoice banner', 'billing banner', 'invoice summary'], page: 'serverless', blocks: ['invoice-summary-banner', 'expandable-data-table', 'data-table-shell'], components: ['button', 'badge', 'skeleton', 'tooltip'] },
  { terms: ['算力规格', '实例选配', '规格选配', 'GPU选配', '算力选配', '机型选择', '实例规格', '微调规格', 'config-spec-selector', 'config spec selector', 'spec selector', 'gpu spec', 'config spec', 'instance spec', '算力实例'], page: 'available-models', blocks: ['config-spec-selector', 'model-card', 'quota-usage-card'], components: ['card', 'badge', 'button', 'skeleton'] },

  // 原子组件概念与同义词映射
  { terms: ['combobox', 'combo-box', '组合框', '下拉检索', '模糊搜索选择', '人员切换', '租户切换', '带搜索下拉'], components: ['combobox', 'popover', 'command'] },
  { terms: ['date-range-picker', 'daterangepicker', 'date range picker', '日期区间', '时间范围', '日期范围', '双月日历', '日期选择器', '时间筛选', '近7天', '近30天'], components: ['date-range-picker', 'popover', 'button'] },
  { terms: ['stepper', 'step', 'steps', '步骤条', '流程向导', '任务向导', '向导', '新建向导', '创建流程', '流程步骤'], components: ['stepper'] },
  { terms: ['upload', 'uploader', '文件上传', '拖拽上传', '数据集上传', '资质认证', '实名认证', '上传区域', '附件上传'], components: ['upload', 'progress'] }
];

// 4. 命令行参数解析
function parseArgs(argv) {
  const flags = {
    dense: false,
    json: false,
    help: false
  };
  const words = [];

  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dense' || arg === '-d') {
      flags.dense = true;
    } else if (arg === '--json') {
      flags.json = true;
    } else if (arg === '--help' || arg === '-h') {
      flags.help = true;
    } else {
      words.push(arg);
    }
  }

  return {
    flags,
    query: words.join(' ').trim()
  };
}

// 打印帮助文档
function printHelp() {
  console.log(`
💎 MDSS Build - 单入口三级范例金字塔智能推荐构建工具 (Astryx Protocol)

用法:
  node scripts/mdss-build.js "<自然语言需求描述>" [选项]
  node scripts/mdss-build.js template [子命令/参数]

选项:
  -d, --dense    输出极致紧凑文本 (严格控制在 35 行以内，专为 Agent Prompt 节省 Token)
  --json         以纯 JSON 格式输出匹配与推荐结果
  -h, --help     显示本帮助信息并退出

Template 模板子命令:
  template --list                              列出所有 5 大生产级全页面模板
  template <id> --skeleton                     输出该模板带空间注释的纯布局骨架 (专供 Agent 填充)
  template <id> --scaffold <target-dir>        一键脚手架复制模板源码至业务工程

示例:
  node scripts/mdss-build.js "工作台总览与监控"
  node scripts/mdss-build.js "访问凭证与安全弹窗" --dense
  node scripts/mdss-build.js template --list
  node scripts/mdss-build.js template console-overview --skeleton
  node scripts/mdss-build.js template provisioning-wizard --scaffold src/pages/wizard
`);
}

// 模板子命令处理 (Astryx Template Pattern)
function handleTemplateCommand(args) {
  const templates = catalog.templates || [];

  if (args.includes('--list') || args.includes('-l') || args.length === 0) {
    console.log(`\n📦 MDSS Available Templates (${templates.length}):`);
    console.log('='.repeat(70));
    templates.forEach((t, idx) => {
      console.log(`  ${idx + 1}. \x1b[36m${t.id}\x1b[0m (${t.name}) - ${t.englishName}`);
      console.log(`     说明: ${t.description}`);
      console.log(`     适用: ${t.scenario}`);
      console.log(`     核心区块: ${t.blocks.join(', ')}`);
      console.log('');
    });
    console.log('💡 使用指南:');
    console.log('   - 提取空间骨架: node scripts/mdss-build.js template <id> --skeleton');
    console.log('   - 复制到业务工程: node scripts/mdss-build.js template <id> --scaffold <target-dir>\n');
    return;
  }

  const templateId = args.find(a => !a.startsWith('-'));
  const template = templates.find(t => t.id === templateId || t.name === templateId || t.englishName.toLowerCase() === templateId?.toLowerCase());

  if (!template) {
    console.error(`❌ 未找到匹配的模板: "${templateId}"`);
    console.log(`运行 \`node scripts/mdss-build.js template --list\` 查看所有可用模板。`);
    process.exit(1);
  }

  if (args.includes('--skeleton') || args.includes('-s')) {
    console.log(`\n// ===============================================================`);
    console.log(`// [MDSS Template Skeleton] ${template.id} (${template.name})`);
    console.log(`// 核心定位: ${template.description}`);
    console.log(`// 3 条必须遵守的铁律:`);
    template.ironLaws.forEach((law, i) => {
      console.log(`//   ${i + 1}. ${law}`);
    });
    console.log(`// ===============================================================\n`);
    console.log(template.skeleton);
    console.log('');
    return;
  }

  const scaffoldIdx = args.indexOf('--scaffold');
  if (scaffoldIdx !== -1) {
    const targetDir = args[scaffoldIdx + 1];
    if (!targetDir) {
      console.error(`❌ 请指定目标目录: node scripts/mdss-build.js template ${template.id} --scaffold <target-dir>`);
      process.exit(1);
    }

    const srcFile = path.resolve(__dirname, '..', template.tsxPath);
    if (!fs.existsSync(srcFile)) {
      console.error(`❌ 模板源码文件未找到: ${srcFile}`);
      process.exit(1);
    }

    const absTargetDir = path.resolve(process.cwd(), targetDir);
    fs.mkdirSync(absTargetDir, { recursive: true });
    const targetFile = path.join(absTargetDir, `${template.id}.tsx`);
    fs.copyFileSync(srcFile, targetFile);

    console.log(`\n🎉 模板脚手架一键落地成功！`);
    console.log(`- 模板: ${template.name} (${template.id})`);
    console.log(`- 目标源码: ${targetFile}`);
    console.log(`- 包含依赖区块: ${template.blocks.join(', ')}`);
    console.log(`- 首动建议: 推荐以生成的文件为基准，根据具体业务 API 替换 Mock 数据流，严格维持唯一 Primary 原则与 40px 侧栏锁定。`);
    return;
  }

  // 默认输出该模板的详情
  console.log(`\n📋 模板详情: ${template.name} (${template.id})`);
  console.log(`- 源码: ${template.tsxPath}`);
  console.log(`- 规范: ${template.docPath}`);
  console.log(`- 包含区块: ${template.blocks.join(', ')}`);
  console.log(`\n运行 \`node scripts/mdss-build.js template ${template.id} --skeleton\` 输出纯净空间骨架。`);
  console.log(`运行 \`node scripts/mdss-build.js template ${template.id} --scaffold <path>\` 复制到工程。\n`);
}

// 5. 确定性匹配与打分算法
function analyzeQuery(query) {
  const cleanQuery = (query || '').trim();

  // (1) 收集触发的同义词概念
  const matchedPages = new Map();
  const matchedBlocks = new Map();
  const matchedComponents = new Map();

  for (const item of SYNONYMS) {
    let bestTermScore = 0;
    for (const term of item.terms) {
      const s = matchTermScore(cleanQuery, term);
      if (s > bestTermScore) {
        bestTermScore = s;
      }
    }
    if (bestTermScore > 0) {
      if (item.page) {
        matchedPages.set(item.page, (matchedPages.get(item.page) || 0) + bestTermScore);
      }
      if (item.blocks) {
        for (const b of item.blocks) {
          matchedBlocks.set(b, (matchedBlocks.get(b) || 0) + bestTermScore);
        }
      }
      if (item.components) {
        for (const c of item.components) {
          matchedComponents.set(c, (matchedComponents.get(c) || 0) + bestTermScore);
        }
      }
    }
  }

  // (2) 对 4 大核心页面打分
  const pageScores = catalog.pages.map(page => {
    let score = matchedPages.get(page.id) || 0;

    // 关键词加权匹配
    for (const kw of page.keywords) {
      const s = matchTermScore(cleanQuery, kw);
      if (s > 0) {
        score += s;
      }
    }

    // 页面名称与英文名称直接匹配
    const nameScore = matchTermScore(cleanQuery, page.name);
    const engNameScore = matchTermScore(cleanQuery, page.englishName);
    score += Math.max(nameScore, engNameScore) * 1.5;

    // 包含的 blocks 命中累加
    for (const b of page.blocks) {
      if (matchedBlocks.has(b)) {
        score += 8;
      }
    }

    return {
      page,
      score: Math.round(score)
    };
  });

  pageScores.sort((a, b) => b.score - a.score);
  const bestPageEntry = pageScores[0];
  const secondPageEntry = pageScores[1];
  const hasStrongMatch = bestPageEntry && bestPageEntry.score > 0;
  const matchedPage = hasStrongMatch ? bestPageEntry.page : catalog.pages[0];

  let confidence = 50;
  if (hasStrongMatch) {
    const runnerScore = secondPageEntry ? secondPageEntry.score : 0;
    const margin = bestPageEntry.score - runnerScore;
    if (margin > 40 || bestPageEntry.score >= 80) {
      confidence = Math.min(98, 88 + Math.round((margin / (bestPageEntry.score + 20)) * 10));
    } else {
      confidence = Math.min(85, Math.max(70, Math.round((bestPageEntry.score / (bestPageEntry.score + 30)) * 100)));
    }
  }

  // (3) 对 23 大区块打分与推荐
  const blockScores = catalog.blocks.map(block => {
    let score = matchedBlocks.get(block.id) || 0;

    // 关键词匹配
    for (const kw of block.keywords) {
      const s = matchTermScore(cleanQuery, kw);
      if (s > 0) {
        score += s;
      }
    }

    // 名称匹配
    const nameScore = matchTermScore(cleanQuery, block.name);
    if (nameScore > 0) {
      score += nameScore;
    }

    // 最佳匹配页面归属加成
    if (matchedPage.blocks.includes(block.id)) {
      score += 25;
    }

    return {
      block,
      score: Math.round(score)
    };
  });

  blockScores.sort((a, b) => b.score - a.score);

  // 推荐区块组装逻辑：
  // 1. 优先加入用户查询显式高分命中的区块 (Explicit Target Blocks)
  // 2. 融入支撑页面结构的顶级外壳与标头 (Scaffold Blocks: nav-shell, page-header)
  // 3. 补充其余高分相关区块，并保障空状态容灾卡
  const recommendedBlocks = [];
  const addedBlockIds = new Set();

  // (a) 显式高分命中的业务区块 (得分高于基础页面归属分 25)
  for (const item of blockScores) {
    if (item.score > 30) {
      recommendedBlocks.push(item.block);
      addedBlockIds.add(item.block.id);
      if (recommendedBlocks.length >= 3) break;
    }
  }

  // (b) 融入顶层控制台脚手架外壳 (nav-shell) 与标头 (page-header)
  const navShellBlock = catalog.blocks.find(b => b.id === 'nav-shell');
  if (navShellBlock && !addedBlockIds.has('nav-shell')) {
    recommendedBlocks.push(navShellBlock);
    addedBlockIds.add('nav-shell');
  }

  const pageHeaderBlock = catalog.blocks.find(b => b.id === 'page-header');
  if (pageHeaderBlock && !addedBlockIds.has('page-header')) {
    recommendedBlocks.push(pageHeaderBlock);
    addedBlockIds.add('page-header');
  }

  // (c) 若仍有余位，按得分补充其余区块
  for (const item of blockScores) {
    if (!addedBlockIds.has(item.block.id) && recommendedBlocks.length < 5) {
      recommendedBlocks.push(item.block);
      addedBlockIds.add(item.block.id);
    }
  }

  // (d) 补充空状态容灾卡 (若未存在)
  const emptyBlock = catalog.blocks.find(b => b.id === 'empty-state-card');
  if (emptyBlock && !addedBlockIds.has('empty-state-card') && recommendedBlocks.length < 6) {
    recommendedBlocks.push(emptyBlock);
    addedBlockIds.add('empty-state-card');
  }

  // (4) 智能补齐原子组件清单 (基于意图精准度与区块引用频率综合加权)
  const compScores = catalog.components.map(comp => {
    let score = 0;

    // a. 用户自然语言/同义词直接命中 (意图最高优先级)
    if (matchedComponents.has(comp.id)) {
      score += matchedComponents.get(comp.id) * 3;
    }

    // b. 组件关键词与名称匹配
    for (const kw of comp.keywords) {
      const s = matchTermScore(cleanQuery, kw);
      if (s > 0) {
        score += s * 2;
      }
    }
    const nameScore = matchTermScore(cleanQuery, comp.name);
    if (nameScore > 0) {
      score += nameScore * 2;
    }

    // c. 推荐区块层级继承权重：区块越核心、排名越高，其依赖组件得分越高
    recommendedBlocks.forEach((block, idx) => {
      if (block.components.includes(comp.id)) {
        const blockImportance = (recommendedBlocks.length - idx) * 12;
        score += blockImportance + 15;
      }
    });

    return {
      component: comp,
      score: Math.round(score)
    };
  });

  // 按相关性打分从高到低严格排序
  compScores.sort((a, b) => b.score - a.score);

  // 截取得分 > 0 且最相关的 6~8 个核心原子组件
  const recommendedComponents = compScores
    .filter(item => item.score > 0)
    .slice(0, 8)
    .map(item => item.component);

  // 兜底保障至少有基础动作组件
  if (recommendedComponents.length === 0) {
    recommendedComponents.push(catalog.components[0]); // button
  }

  return {
    query: cleanQuery,
    confidence: `${confidence}%`,
    page: matchedPage,
    blocks: recommendedBlocks,
    components: recommendedComponents,
    firstAction: matchedPage.firstActionAdvice,
    ironLaws: catalog.ironLaws,
    figmaSources: catalog.figmaSources
  };
}

// 6. 格式化输出函数

// 标准 Markdown 输出 (人类可读与细致审查)
function formatStandard(res) {
  const divider = '='.repeat(80);
  const subDivider = '-'.repeat(80);

  const blockLines = res.blocks.map((b, idx) => {
    return `${idx + 1}. **\`${b.id}\`** (${b.name})  \n   - 路径: \`${b.path}\`  \n   - 场景: ${b.description}  \n   - 依赖组件: ${b.components.map(c => `\`${c}\``).join(', ')}`;
  }).join('\n');

  const compLines = res.components.map(c => `\`${c.id}\` (${c.category}: ${c.summary})`).join('\n- ');

  const ironLawLines = res.ironLaws.map((law, idx) => {
    return `**[铁律 ${idx + 1} · ${law.title}]**: ${law.summary}  \n*理由*: ${law.reason}`;
  }).join('\n\n');

  return `
${divider}
💎 MDSS 架构推荐构建建议书 (Meta Astryx Protocol)
${divider}
🔍 需求输入: "${res.query}"
🎯 匹配切片: ${res.page.name} (${res.page.englishName}) | 推荐置信度: ${res.confidence}

${subDivider}
🚀 [第 1 步首动建议 (First Action)]
${subDivider}
👉 ${res.firstAction}

- 脚手架源码: \`${res.page.tsxPath}\`
- 结构规范解构: \`${res.page.docPath}\`
- 本地交互原型: \`${res.page.previewHtml}\`

${subDivider}
📦 [推荐复用区块层级 (Recommended Blocks · Top ${res.blocks.length})]
${subDivider}
${blockLines}

${subDivider}
🧩 [配套原子组件清单 (Atomic Components)]
${subDivider}
- ${compLines}

${subDivider}
⚖️ [不可妥协的 3 条核心设计铁律 (Immutable Iron Laws)]
${subDivider}
${ironLawLines}

${subDivider}
🎨 [Figma 双知识源溯源 (Figma References)]
${subDivider}
- 设计系统基元原稿: ${res.figmaSources.designSystem.title} (Key: \`${res.figmaSources.designSystem.fileKey}\`)
  URL: ${res.figmaSources.designSystem.url}
- 生产级业务原稿: ${res.figmaSources.productionDesign.title} (Key: \`${res.figmaSources.productionDesign.fileKey}\`)
  URL: ${res.figmaSources.productionDesign.url}
${divider}
`;
}

// Dense 极致紧凑模式输出 (严格 <= 35 行，专为 Agent Context Token 节省设计)
function formatDense(res) {
  const lines = [];

  lines.push(`[MDSS Build] Query: "${res.query}" | Match: ${res.page.id} (${res.page.name}) ${res.confidence}`);
  lines.push(`Scaffold: ${res.page.tsxPath} | Preview: ${res.page.previewHtml}`);
  lines.push(`First Action: ${res.firstAction}`);
  lines.push(`Recommended Blocks (${res.blocks.length}):`);
  for (const b of res.blocks) {
    lines.push(`  - ${b.id} (${b.path}) - ${b.name}`);
  }
  lines.push(`Core Components: ${res.components.map(c => c.id).join(', ')}`);
  lines.push(`3 Iron Laws:`);
  lines.push(`  1. [唯一Primary] 单页唯一 Primary 按钮，即时搜索栏与 Empty 严禁配置 Primary。`);
  lines.push(`  2. [等宽右对齐] 表格金额/配额必须等宽且靠右对齐 (text-right font-mono)，单行防折行。`);
  lines.push(`  3. [侧栏锁定] 侧栏单项高度严格锁定 40px (h-10)，激活态采用中性灰底深色字。`);
  lines.push(`Figma Sources:`);
  lines.push(`  - DS: ${res.figmaSources.designSystem.fileKey} | Prod: ${res.figmaSources.productionDesign.fileKey}`);

  const output = lines.join('\n');
  return output;
}

// 7. 主执行流程
function main() {
  const argv = process.argv;
  if (argv.length >= 3 && argv[2] === 'template') {
    handleTemplateCommand(argv.slice(3));
    return;
  }

  const { flags, query } = parseArgs(argv);

  if (flags.help) {
    printHelp();
    process.exit(0);
  }

  if (!query) {
    console.log(`⚠️  请提供自然语言需求描述。例如:`);
    console.log(`   node scripts/mdss-build.js "模型广场"`);
    console.log(`   node scripts/mdss-build.js "访问凭证与安全弹窗" --dense\n`);
    printHelp();
    process.exit(0);
  }

  const result = analyzeQuery(query);

  if (flags.json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (flags.dense) {
    const denseOutput = formatDense(result);
    // 强制验证行数约束：必须 <= 35 行
    const lineCount = denseOutput.split('\n').length;
    if (lineCount > 35) {
      console.warn(`[WARN] Dense output exceeded 35 lines (${lineCount} lines).`);
    }
    console.log(denseOutput);
  } else {
    console.log(formatStandard(result));
  }
}

main();
