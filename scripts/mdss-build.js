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
const { resolveStack, getDefaultStack } = require('./lib/adapters');
const { scanRepository } = require('./scan-repo');
const { checkForUpdate, formatUpdateNotice } = require('./lib/update-checker');
const { checkShellSnapshotGate } = require('./lib/verify-receipts');

// 1. 加载 catalog.json 元数据与产品档案工具
const REPO_ROOT = path.resolve(__dirname, '..');
const PRODUCTS_DIR = path.join(REPO_ROOT, 'products');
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

function listAvailableProducts(productsDir = PRODUCTS_DIR) {
  if (!fs.existsSync(productsDir)) return [];
  return fs
    .readdirSync(productsDir, { withFileTypes: true })
    .filter(e => e.isDirectory() && !e.name.startsWith('.'))
    .map(e => e.name)
    .filter(id => fs.existsSync(path.join(productsDir, id, 'manifest.json')))
    .sort();
}

function loadProductPack(productId, productsDir = PRODUCTS_DIR) {
  const id = (productId || 'moark').trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    console.error(`❌ 非法产品 ID: "${id}"（仅允许小写字母、数字和连字符 kebab-case）`);
    process.exit(1);
  }
  const packDir = path.join(productsDir, id);
  const manifestPath = path.join(packDir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    const available = listAvailableProducts(productsDir);
    console.error(`❌ 未找到产品档案包: "${id}"`);
    console.error(`可用产品档案: ${available.length > 0 ? available.join(', ') : '(无)'}`);
    process.exit(1);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const skelDir = path.join(packDir, 'source', 'dom-skeletons');
  const domSkeletons = fs.existsSync(skelDir)
    ? fs.readdirSync(skelDir).filter((f) => f.endsWith('.txt')).slice(0, 4).map((f) => `products/${manifest.id}/source/dom-skeletons/${f}`)
    : [];
  const brandLogoRel = (manifest.files && manifest.files.brandLogo) || (fs.existsSync(path.join(packDir, 'components', 'brand-logo.tsx')) ? 'components/brand-logo.tsx' : null);
  const appShellRel = fs.existsSync(path.join(packDir, 'blocks', 'app-shell.tsx')) ? 'blocks/app-shell.tsx' : null;

  // 可选加载前端仓库直连补料三件套摘要
  const repoProfilePath = path.join(packDir, 'source', 'repo-profile.json');
  const repoComponentsPath = path.join(packDir, 'source', 'repo-components.json');
  const repoRoutesPath = path.join(packDir, 'source', 'repo-routes.json');
  let repoEnrichment = null;
  if (fs.existsSync(repoProfilePath) || fs.existsSync(repoComponentsPath) || fs.existsSync(repoRoutesPath)) {
    const safeJson = (p) => {
      if (!fs.existsSync(p)) return null;
      try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
    };
    const rProfile = safeJson(repoProfilePath);
    const rComps = safeJson(repoComponentsPath);
    const rRoutes = safeJson(repoRoutesPath);
    const compsList = (rComps && Array.isArray(rComps.components)) ? rComps.components : [];
    const routesList = (rRoutes && Array.isArray(rRoutes.routes)) ? rRoutes.routes : [];
    repoEnrichment = {
      canonicalUrl: (rProfile && rProfile.canonicalUrl) || (rComps && rComps.canonicalUrl) || null,
      ref: (rProfile && rProfile.ref) || null,
      subpath: (rProfile && rProfile.subpath) || null,
      compositeStackLabel: (rProfile && rProfile.compositeStackLabel) || null,
      storybook: (rProfile && rProfile.storybook) || (rComps && rComps.storybook) || null,
      totalComponents: compsList.length,
      topComponents: compsList.slice(0, 8),
      totalRoutes: routesList.length,
      topRoutes: routesList.slice(0, 8).map((r) => r.path),
      docsHints: (rProfile && rProfile.docsHints) || null,
      darkTokensCount: rProfile && rProfile.darkTokens ? Object.keys(rProfile.darkTokens).length : 0,
    };
  }

  const storybookCatalogPath = path.join(packDir, 'source', 'storybook-catalog.json');
  let storybookCatalog = null;
  if (fs.existsSync(storybookCatalogPath)) {
    try {
      storybookCatalog = JSON.parse(fs.readFileSync(storybookCatalogPath, 'utf8'));
    } catch {
      storybookCatalog = null;
    }
  }

  return {
    id: manifest.id,
    name: manifest.name,
    englishName: manifest.englishName || manifest.name,
    category: manifest.category,
    status: manifest.status,
    defaultTheme: manifest.defaultTheme || 'light',
    defaultLocale: manifest.defaultLocale || 'zh-CN',
    defaultStack: manifest.defaultStack || null,
    externalStorybookUrl: manifest.externalStorybookUrl || (storybookCatalog && storybookCatalog.storybookUrl) || null,
    storybookCatalog,
    layout: manifest.layout || null,
    packDir: `products/${manifest.id}`,
    manifestPath: `products/${manifest.id}/manifest.json`,
    tokensPath: `products/${manifest.id}/${(manifest.files && manifest.files.tokens) || 'tokens.json'}`,
    compiledCssPath: `products/${manifest.id}/generated/semantic.css`,
    domainPath: `products/${manifest.id}/${(manifest.files && manifest.files.domain) || 'domain.md'}`,
    rulesPath: `products/${manifest.id}/${(manifest.files && manifest.files.rules) || 'rules.md'}`,
    brandLogoPath: brandLogoRel ? `products/${manifest.id}/${brandLogoRel}` : null,
    appShellPath: appShellRel ? `products/${manifest.id}/${appShellRel}` : null,
    domSkeletons,
    repoEnrichment,
    shellSnapshotGate: checkShellSnapshotGate({
      productId: id,
      productsDir,
      repoRoot: REPO_ROOT,
    }),
    sources: manifest.sources || []
  };
}

// 通用底座高频 B 端页面骨架池（未命中特定产品现成页面时，老实承认并动态组装）
const GENERIC_SKELETONS = [
  {
    id: 'workspace-split',
    name: '多栏协作工作台骨架',
    englishName: 'Collaborative Split Workspace',
    keywords: ['文档', '编辑器', '协作', '知识库', '笔记', '画布', '白板', '工作台', 'doc', 'editor', 'workspace', 'notion', 'wiki', 'collab', 'markdown'],
    regions: ['左侧目录/文档树（可折叠）', '顶部标题与协作者状态栏', '中间主内容编辑画布', '右侧评论/属性/历史抽屉'],
    craftCards: ['core/craft/b2b-density.md', 'core/craft/async-states.md', 'core/craft/anti-ai-slop.md'],
    recommendedBlocks: ['nav-shell', 'page-header', 'toolbar-row', 'empty-state-card'],
    recommendedComponents: ['button', 'input', 'tabs', 'scroll-area', 'avatar', 'tooltip', 'dropdown-menu']
  },
  {
    id: 'ai-chat-workbench',
    name: 'AI 对话与流式工作台骨架',
    englishName: 'AI Chat & Stream Workbench',
    keywords: ['对话', '聊天', '助手', '智能体', 'agent', 'chat', 'copilot', 'prompt', '问答', '流式', 'bot'],
    regions: ['左侧会话历史列表', '顶部模型/参数切换栏', '中间流式对话消息区（含代码块与引用）', '底部多行输入与附件发送栏'],
    craftCards: ['core/craft/b2b-density.md', 'core/craft/async-states.md', 'core/craft/anti-ai-slop.md'],
    recommendedBlocks: ['nav-shell', 'code-snippet-box', 'empty-state-card'],
    recommendedComponents: ['button', 'input', 'scroll-area', 'badge', 'tooltip', 'skeleton', 'select']
  },
  {
    id: 'multi-step-form',
    name: '多步配置与向导表单骨架',
    englishName: 'Multi-Step Configuration Wizard',
    keywords: ['审批', '申请', '入驻', '表单', '配置', '设置', '向导', '步骤', '流程', 'wizard', 'form', 'onboarding', 'settings', 'workflow'],
    regions: ['顶部通栏标题与步骤条（Stepper）', '单列受限宽度（<=640px）分组表单区', '右侧/底部实时摘要与校验提示', '吸底操作栏（上一步 / 唯一 Primary 提交）'],
    craftCards: ['core/craft/forms-and-validation.md', 'core/craft/b2b-density.md', 'core/craft/anti-ai-slop.md'],
    recommendedBlocks: ['nav-shell', 'page-header', 'empty-state-card'],
    recommendedComponents: ['stepper', 'input', 'select', 'checkbox', 'radio-group', 'button', 'alert']
  },
  {
    id: 'list-detail',
    name: '数据列表与主从详情骨架',
    englishName: 'B2B List & Master-Detail',
    keywords: ['列表', '台账', '工单', '客户', 'crm', 'erp', '商品', '任务', '项目管理', '看板', '权限', '日志', 'list', 'crud', 'ticket', 'admin'],
    regions: ['左侧导航 + 顶部通栏页头（含唯一新建 Primary 按钮）', '36px 齐平筛选工具栏', '开放式主数据表格（含主从展开或右侧详情抽屉）', '加载骨架屏 / 空状态 / 分页条'],
    craftCards: ['core/craft/data-tables.md', 'core/craft/b2b-density.md', 'core/craft/async-states.md', 'core/craft/anti-ai-slop.md'],
    recommendedBlocks: ['nav-shell', 'page-header', 'toolbar-row', 'data-table-shell', 'empty-state-card'],
    recommendedComponents: ['table', 'button', 'input', 'select', 'badge', 'pagination', 'skeleton']
  }
];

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

function isPureAsciiWord(str) {
  return /^[a-z0-9\s]+$/.test(str);
}

function extractTokens(text) {
  if (!text) return [];
  const norm = normalizeText(text);
  const rawTokens = norm.split(' ').filter(Boolean);
  const stems = new Set();

  for (const t of rawTokens) {
    // 拆分中英混排词（如 "Token明细表格" -> "token", "明细表格"）
    const segments = t.match(/[a-z0-9]+|[\u4e00-\u9fff]+/g) || [t];
    for (const seg of segments) {
      if (seg.length >= 2) {
        stems.add(seg);
        stems.add(stemWord(seg));
      }
      // 仅对连续中文字符串提取 2-gram，绝不切碎英文单词
      if (/^[\u4e00-\u9fff]+$/.test(seg) && seg.length >= 2) {
        for (let i = 0; i < seg.length - 1; i++) {
          stems.add(seg.slice(i, i + 2));
        }
      }
    }
  }

  return Array.from(stems);
}

// 计算文本重合度与包含打分 (支持正向、逆向与 Token 重合，杜绝英文碎片误撞)
function matchTermScore(query, target) {
  if (!query || !target) return 0;
  const normQ = normalizeText(query);
  const normT = normalizeText(target);
  if (!normQ || !normT) return 0;

  // 1. 完全一致
  if (normQ === normT) {
    return 60 + normT.length * 4;
  }

  // 2. 紧凑包含（纯英文目标走整词边界匹配，避免 "saas" 误撞 "as" 或短词子串误撞）
  const compactQ = normQ.replace(/\s+/g, '');
  const compactT = normT.replace(/\s+/g, '');
  if (isPureAsciiWord(normT)) {
    const escapedT = normT.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wordBoundaryRegex = new RegExp(`(^|[^a-z0-9])${escapedT}($|[^a-z0-9])`);
    if (wordBoundaryRegex.test(normQ)) {
      return 30 + compactT.length * 4;
    }
    if (isPureAsciiWord(normQ) && compactQ.length >= 3) {
      const escapedQ = normQ.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const revRegex = new RegExp(`(^|[^a-z0-9])${escapedQ}($|[^a-z0-9])`);
      if (revRegex.test(normT)) {
        return 25 + compactQ.length * 3;
      }
    }
  } else {
    if (compactQ.includes(compactT)) {
      return 30 + compactT.length * 4;
    }
    if (compactT.includes(compactQ) && compactQ.length >= 2 && !(isPureAsciiWord(compactQ) && compactQ.length < 3)) {
      return 25 + compactQ.length * 3;
    }
  }

  // 3. Token 词干交集（要求覆盖率 >= 0.5，防止长词因 1~2 个中文 2-gram 碎片误撞）
  const qTokens = extractTokens(query);
  const tTokens = extractTokens(target);
  const tSet = new Set(tTokens);
  let shared = 0;
  for (const qt of qTokens) {
    if (qt.length >= 2 && tSet.has(qt)) {
      shared++;
    }
  }

  if (shared > 0) {
    const coverage = tSet.size > 0 ? shared / tSet.size : 0;
    if (coverage >= 0.5) {
      return Math.round(shared * 14 * coverage);
    }
    return 0;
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
      '调用趋势', '统计日志', '费用中心', '仪表盘', '图表看板', '监控',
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
      '密钥管理', '安全提示', 'api-keys', 'api keys', 'api key', 'api-key',
      'api-token', 'access-token', 'access token', 'credentials', 'credential',
      'dialog', 'secret', 'permission', 'modal', 'apikey', 'apikeys'
    ],
    page: 'api-keys',
    blocks: ['api-key-dialog-modal', 'data-table-shell', 'dialog-modal', 'code-snippet-box'],
    components: ['dialog', 'alert-dialog', 'alert', 'radio-group', 'checkbox', 'input', 'button', 'table', 'badge']
  },

  // 核心区块专项映射
  { terms: ['组织成员', '成员列表', '用户列表', '人员名单', '账号列表', '团队成员'], page: 'serverless', blocks: ['data-table-shell', 'toolbar-row'], components: ['table', 'avatar', 'badge', 'button', 'pagination', 'input'] },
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
    help: false,
    listProducts: false,
    noUpdateCheck: false,
    product: 'moark',
    productsRoot: null,
    stack: null,
    repo: null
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
    } else if (arg === '--list-products') {
      flags.listProducts = true;
    } else if (arg === '--no-update-check') {
      flags.noUpdateCheck = true;
    } else if (arg === '--stack' || arg === '-s') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        console.error('❌ 参数 --stack 缺少技术栈 ID（例如: --stack vue-element-plus）');
        process.exit(1);
      }
      flags.stack = argv[++i];
    } else if (arg.startsWith('--stack=')) {
      const val = arg.split('=')[1];
      if (!val) {
        console.error('❌ 参数 --stack 缺少技术栈 ID（例如: --stack vue-element-plus）');
        process.exit(1);
      }
      flags.stack = val;
    } else if (arg === '--repo' || arg === '-r') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        console.error('❌ 参数 --repo 缺少宿主工程目录路径');
        process.exit(1);
      }
      flags.repo = argv[++i];
    } else if (arg.startsWith('--repo=')) {
      const val = arg.split('=')[1];
      if (!val) {
        console.error('❌ 参数 --repo 缺少宿主工程目录路径');
        process.exit(1);
      }
      flags.repo = val;
    } else if (arg === '--products-root') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        console.error('❌ 参数 --products-root 缺少目录路径');
        process.exit(1);
      }
      flags.productsRoot = path.resolve(process.cwd(), argv[++i]);
    } else if (arg.startsWith('--products-root=')) {
      flags.productsRoot = path.resolve(process.cwd(), arg.slice('--products-root='.length));
    } else if (arg === '--product' || arg === '-p') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        console.error('❌ 参数 --product 缺少产品 ID（例如: --product moark）');
        process.exit(1);
      }
      flags.product = argv[++i];
    } else if (arg.startsWith('--product=')) {
      const val = arg.split('=')[1];
      if (!val) {
        console.error('❌ 参数 --product 缺少产品 ID（例如: --product moark）');
        process.exit(1);
      }
      flags.product = val;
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
  -p, --product <id>  指定目标产品档案包（默认: moark）
  -s, --stack <id>    指定目标输出技术栈（react-tailwind / nextjs / html / vue-tailwind / vue-element-plus / vue-antd / react-antd）
  -r, --repo <dir>    指定宿主业务仓库目录，自动扫描并推断目标技术栈
  --list-products     列出 products/ 下所有可用的产品档案包
  -d, --dense         输出极致紧凑文本 (严格控制在 35 行以内，专为 Agent Prompt 节省 Token)
  --json              以纯 JSON 格式输出匹配与推荐结果
  -h, --help          显示本帮助信息并退出

Template 模板子命令:
  template --list                              列出所有 5 大生产级全页面模板
  template <id> --skeleton                     输出该模板带空间注释的纯布局骨架 (专供 Agent 填充)
  template <id> --scaffold <target-dir>        一键脚手架复制模板源码至业务工程

示例:
  node scripts/mdss-build.js "工作台总览与监控" --product moark
  node scripts/mdss-build.js "访问凭证与安全弹窗" --dense
  node scripts/mdss-build.js "SaaS 协作文档编辑器"
  node scripts/mdss-build.js --list-products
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

/**
 * 递归解析 TSX/TS 文件的本地 @/ 与相对依赖，以及外部 npm 包依赖（用于 --scaffold --bundle 一键打包带走）
 */
function resolveLocalImportPath(fromFile, spec, workbenchSrcDir) {
  let candidateBase = null;
  if (spec.startsWith('@/')) {
    candidateBase = path.join(workbenchSrcDir, spec.slice(2));
  } else if (spec.startsWith('./') || spec.startsWith('../')) {
    candidateBase = path.resolve(path.dirname(fromFile), spec);
  } else {
    return null;
  }

  const candidates = [
    candidateBase,
    `${candidateBase}.tsx`,
    `${candidateBase}.ts`,
    path.join(candidateBase, 'index.tsx'),
    path.join(candidateBase, 'index.ts'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) {
      return c;
    }
  }
  return null;
}

function collectBundleDependencies(entryFile, workbenchSrcDir) {
  const visited = new Set();
  const localFiles = [];
  const externalPackages = new Set();
  const queue = [entryFile];
  const importRe = /(?:import|export)\s+(?:[\s\S]*?from\s+)?["']([^"']+)["']/g;

  while (queue.length > 0) {
    const cur = queue.shift();
    if (visited.has(cur)) continue;
    visited.add(cur);

    const content = fs.readFileSync(cur, 'utf8');
    let m;
    while ((m = importRe.exec(content)) !== null) {
      const spec = m[1];
      if (spec.startsWith('@/') || spec.startsWith('./') || spec.startsWith('../')) {
        const resolved = resolveLocalImportPath(cur, spec, workbenchSrcDir);
        if (resolved && !visited.has(resolved)) {
          localFiles.push(resolved);
          queue.push(resolved);
        }
      } else if (!spec.startsWith('node:')) {
        // 提取 npm 包名（兼容 @scope/pkg）
        const pkgName = spec.startsWith('@')
          ? spec.split('/').slice(0, 2).join('/')
          : spec.split('/')[0];
        if (pkgName && pkgName !== 'react' && pkgName !== 'react-dom') {
          externalPackages.add(pkgName);
        }
      }
    }
  }

  return {
    localFiles,
    externalPackages: Array.from(externalPackages).sort(),
  };
}

function bundleTemplateScaffold({ template, srcFile, absTargetDir, productId = 'moark' }) {
  const repoRoot = path.resolve(__dirname, '..');
  const workbenchSrcDir = path.join(repoRoot, 'workbench', 'src');
  const { localFiles, externalPackages } = collectBundleDependencies(srcFile, workbenchSrcDir);

  fs.mkdirSync(absTargetDir, { recursive: true });
  const targetEntry = path.join(absTargetDir, `${template.id}.tsx`);
  fs.copyFileSync(srcFile, targetEntry);

  const copiedFiles = [`${template.id}.tsx`];
  for (const absDep of localFiles) {
    const relFromSrc = path.relative(workbenchSrcDir, absDep);
    if (relFromSrc.startsWith('..')) continue;
    const dest = path.join(absTargetDir, relFromSrc);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(absDep, dest);
    copiedFiles.push(relFromSrc.replace(/\\/g, '/'));
  }

  // 同步打包基元 CSS 与当前产品档案编译出的语义 CSS
  const stylesDir = path.join(absTargetDir, 'styles');
  fs.mkdirSync(stylesDir, { recursive: true });
  const primitivesSrc = path.join(repoRoot, '01-primitives', 'primitives.css');
  const packSemanticSrc = path.join(repoRoot, 'products', productId, 'generated', 'semantic.css');
  const fallbackSemanticSrc = path.join(repoRoot, '02-semantic', 'semantic.css');
  const semanticSrc = fs.existsSync(packSemanticSrc) ? packSemanticSrc : fallbackSemanticSrc;

  if (fs.existsSync(primitivesSrc)) {
    fs.copyFileSync(primitivesSrc, path.join(stylesDir, 'primitives.css'));
    copiedFiles.push('styles/primitives.css');
  }
  if (fs.existsSync(semanticSrc)) {
    fs.copyFileSync(semanticSrc, path.join(stylesDir, 'semantic.css'));
    copiedFiles.push('styles/semantic.css');
  }
  fs.writeFileSync(
    path.join(stylesDir, 'mdss-theme.css'),
    `@import "./primitives.css";\n@import "./semantic.css";\n`,
    'utf8'
  );
  copiedFiles.push('styles/mdss-theme.css');

  const manifest = {
    templateId: template.id,
    productId,
    generatedAt: new Date().toISOString().slice(0, 10),
    entryFile: `${template.id}.tsx`,
    filesCount: copiedFiles.length,
    files: copiedFiles.sort(),
    npmDependencies: externalPackages,
  };
  fs.writeFileSync(
    path.join(absTargetDir, 'bundle-manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n',
    'utf8'
  );

  return manifest;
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
    const isBundle = args.includes('--bundle');
    const productIdx = args.indexOf('--product');
    const productId = productIdx !== -1 && args[productIdx + 1] ? args[productIdx + 1] : 'moark';
    const stackIdx = args.indexOf('--stack');
    const rawStack = stackIdx !== -1 && args[stackIdx + 1] ? args[stackIdx + 1] : null;
    if (isBundle && rawStack) {
      const stackMeta = resolveStack(rawStack);
      if (!stackMeta.requiresReactShellImport) {
        console.error(
          `❌ template --scaffold --bundle 仅支持 React + Tailwind 参考栈（react-tailwind / nextjs），不支持直接打包 "${stackMeta.id}"。\n` +
          `   请先运行: node scripts/compile-pack.js --product ${productId} --stack ${stackMeta.id}\n` +
          `   再通过:   node scripts/mdss-build.js "<需求>" --product ${productId} --stack ${stackMeta.id} --dense 按目标栈生成源码。`
        );
        process.exit(1);
      }
    }

    if (isBundle) {
      const bundle = bundleTemplateScaffold({ template, srcFile, absTargetDir, productId });
      console.log(`\n🎉 模板 + 全量依赖一键打包带走成功！`);
      console.log(`- 模板: ${template.name} (${template.id}) | 绑定产品档案: ${bundle.productId}`);
      console.log(`- 输出目录: ${absTargetDir}`);
      console.log(`- 共打包文件: ${bundle.filesCount} 个（含页面、递归依赖 Blocks/UI 组件与产品语义 CSS）`);
      console.log(`- 依赖清单: ${path.join(absTargetDir, 'bundle-manifest.json')}`);
      if (bundle.npmDependencies.length > 0) {
        console.log(`- 如目标工程未安装依赖，请执行:\n  npm install ${bundle.npmDependencies.join(' ')}`);
      }
      return;
    }

    fs.mkdirSync(absTargetDir, { recursive: true });
    const targetFile = path.join(absTargetDir, `${template.id}.tsx`);
    fs.copyFileSync(srcFile, targetFile);

    console.log(`\n🎉 模板脚手架一键落地成功！`);
    console.log(`- 模板: ${template.name} (${template.id})`);
    console.log(`- 目标源码: ${targetFile}`);
    console.log(`- 包含依赖区块: ${template.blocks.join(', ')}`);
    console.log(`- 提示: 如需连同依赖组件与产品配色一起打包带走，请追加 --bundle --product <id>`);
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
const PAGE_MATCH_THRESHOLD = 35;

const GENERIC_IRON_LAWS = [
  {
    title: '单页唯一 Primary 主按钮',
    summary: '整个页面视口中只允许存在一个实心主按钮（Primary），搜索栏与空状态严禁放置 Primary。',
    reason: '所有按钮都高亮等于没有重点，破坏用户的第一眼操作路径。'
  },
  {
    title: '金融与数值列等宽右对齐',
    summary: '表格中的金额、配额、计数等数值列必须使用等宽字体靠右对齐（text-right font-mono），单行防折行。',
    reason: '保证千分位与小数点纵向严格对齐，方便 B 端用户快速扫视比对。'
  },
  {
    title: '严禁硬写色值与 AI 廉价感',
    summary: '一律使用当前产品档案编译出的语义 Token，禁止硬写十六进制/Tailwind 原始色阶、紫蓝渐变与 Emoji 图标。',
    reason: '保证换产品档案即可一键换肤，维持专业企业级软件视觉质感。'
  }
];

function pickGenericSkeletonWithScore(cleanQuery) {
  let best = null;
  let bestScore = -1;

  for (const sk of GENERIC_SKELETONS) {
    let score = 0;
    for (const kw of sk.keywords) {
      const s = matchTermScore(cleanQuery, kw);
      if (s > 0) score += s;
    }
    if (score > bestScore) {
      bestScore = score;
      best = sk;
    }
  }

  // 若所有骨架关键词均未命中，兜底 B 端最通用的数据列表与主从详情骨架
  return {
    skeleton: bestScore > 0 ? best : GENERIC_SKELETONS[GENERIC_SKELETONS.length - 1],
    score: Math.max(0, bestScore)
  };
}

function selectCraftCards(matchMode, matchedPage, dynamicSkeleton) {
  if (matchMode === 'dynamic-skeleton' && dynamicSkeleton) {
    return dynamicSkeleton.craftCards;
  }
  const cards = ['core/craft/b2b-density.md', 'core/craft/anti-ai-slop.md'];
  if (matchedPage && (matchedPage.id === 'serverless' || matchedPage.id === 'api-keys')) {
    cards.push('core/craft/data-tables.md');
  }
  if (matchedPage && matchedPage.id === 'api-keys') {
    cards.push('core/craft/forms-and-validation.md');
  }
  cards.push('core/craft/async-states.md');
  return cards;
}

function analyzeQuery(query, productPack) {
  const cleanQuery = (query || '').trim();
  const product = productPack || loadProductPack('moark');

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

  // (2) 对核心页面切片打分（非 MoArk 产品暂不强套 MoArk 业务切片）
  const isMoArkCatalog = product.id === 'moark';
  const pageScores = isMoArkCatalog
    ? catalog.pages.map(page => {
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
      })
    : [];

  pageScores.sort((a, b) => b.score - a.score);
  const bestPageEntry = pageScores[0];
  const secondPageEntry = pageScores[1];
  const skeletonPick = pickGenericSkeletonWithScore(cleanQuery);
  const skeletonOutranksWeakPage =
    Boolean(bestPageEntry) && bestPageEntry.score < 80 && skeletonPick.score > bestPageEntry.score;
  const hasStrongMatch = Boolean(
    bestPageEntry && bestPageEntry.score >= PAGE_MATCH_THRESHOLD && !skeletonOutranksWeakPage
  );

  const matchMode = hasStrongMatch ? 'template' : 'dynamic-skeleton';
  const matchedPage = hasStrongMatch ? bestPageEntry.page : null;
  const dynamicSkeleton = hasStrongMatch ? null : skeletonPick.skeleton;

  let confidence = 0;
  if (hasStrongMatch) {
    const runnerScore = secondPageEntry ? secondPageEntry.score : 0;
    const margin = bestPageEntry.score - runnerScore;
    if (margin > 40 || bestPageEntry.score >= 80) {
      confidence = Math.min(98, 88 + Math.round((margin / (bestPageEntry.score + 20)) * 10));
    } else {
      confidence = Math.min(85, Math.max(60, Math.round((bestPageEntry.score / (bestPageEntry.score + 30)) * 100)));
    }
  }

  // (3) 对区块打分与推荐
  const blockScores = catalog.blocks.map(block => {
    let score = matchedBlocks.get(block.id) || 0;

    for (const kw of block.keywords) {
      const s = matchTermScore(cleanQuery, kw);
      if (s > 0) {
        score += s;
      }
    }

    const nameScore = matchTermScore(cleanQuery, block.name);
    if (nameScore > 0) {
      score += nameScore;
    }

    if (matchedPage && matchedPage.blocks.includes(block.id)) {
      score += 25;
    } else if (dynamicSkeleton && dynamicSkeleton.recommendedBlocks.includes(block.id)) {
      score += 20;
    }

    return {
      block,
      score: Math.round(score)
    };
  });

  blockScores.sort((a, b) => b.score - a.score);

  const recommendedBlocks = [];
  const addedBlockIds = new Set();

  // (a) 显式高分命中的业务区块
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

  // (4) 智能补齐原子组件清单
  const compScores = catalog.components.map(comp => {
    let score = 0;

    if (matchedComponents.has(comp.id)) {
      score += matchedComponents.get(comp.id) * 3;
    }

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

    if (dynamicSkeleton && dynamicSkeleton.recommendedComponents.includes(comp.id)) {
      score += 35;
    }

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

  compScores.sort((a, b) => b.score - a.score);

  const recommendedComponents = compScores
    .filter(item => item.score > 0)
    .slice(0, 8)
    .map(item => item.component);

  if (recommendedComponents.length === 0) {
    recommendedComponents.push(catalog.components[0]);
  }

  const craftCards = selectCraftCards(matchMode, matchedPage, dynamicSkeleton);
  const shellGate = product.shellSnapshotGate || null;
  const baseFirstAction = matchedPage
    ? matchedPage.firstActionAdvice
    : `未在产品档案「${product.name}」中找到高匹配的现成页面切片。请先按 core/schemas/blueprint.schema.json 输出页面小蓝图，确认后再基于「${dynamicSkeleton.name}」与 ${product.packDir}/ 档案动态组装页面。`;
  const firstAction =
    shellGate && !shellGate.passed && Array.isArray(shellGate.failures) && shellGate.failures.length > 0
      ? `⛔ [P0 壳层未验阻断] 必验壳层/业务Block快照 (${shellGate.failures.map((f) => f.snapshotId).join(', ')}) 未通过三联对比验收！先运行 ${shellGate.commands[0]} 并用 read_file 审阅 side-by-side.png 修复至 0 P0 与 PASS 后再生成业务页。`
      : baseFirstAction;

  const ironLaws = isMoArkCatalog ? catalog.ironLaws : GENERIC_IRON_LAWS;
  const figmaSources = isMoArkCatalog ? catalog.figmaSources : null;

  const matchedStorybookComponents = product.storybookCatalog
    ? require('./lib/storybook-provider.js').matchStorybookComponentsForQuery(product.storybookCatalog, cleanQuery, 8)
    : [];

  return {
    query: cleanQuery,
    stack: null,
    product: {
      id: product.id,
      name: product.name,
      defaultTheme: product.defaultTheme,
      defaultLocale: product.defaultLocale,
      layout: product.layout,
      packDir: product.packDir,
      compiledCssPath: product.compiledCssPath,
      domainPath: product.domainPath,
      rulesPath: product.rulesPath,
      brandLogoPath: product.brandLogoPath,
      appShellPath: product.appShellPath,
      domSkeletons: product.domSkeletons,
      repoEnrichment: product.repoEnrichment || null,
      externalStorybookUrl: product.externalStorybookUrl || null,
      storybookSummary: product.storybookCatalog
        ? {
            storybookUrl: product.storybookCatalog.storybookUrl || product.externalStorybookUrl || null,
            totalComponents: product.storybookCatalog.totalComponents || 0,
            totalStories: product.storybookCatalog.totalStories || 0,
            matchedComponents: matchedStorybookComponents,
          }
        : null,
      shellSnapshotGate: product.shellSnapshotGate || null,
      sources: product.sources
    },
    matchMode,
    matched: hasStrongMatch,
    confidence: `${confidence}%`,
    page: matchedPage,
    dynamicSkeleton,
    craftCards,
    blocks: recommendedBlocks,
    components: recommendedComponents,
    firstAction,
    ironLaws,
    figmaSources
  };
}

function adaptRegionsForLayout(regions = [], layout = null) {
  if (!Array.isArray(regions)) return [];
  if (!layout || layout.archetype !== 'top-only') return regions;
  return regions.map((r) =>
    String(r)
      .replace(/左侧导航\s*\+\s*/g, '沿用源站纯顶栏主导航 + ')
      .replace(/^左侧导航$/g, '沿用源站纯顶栏主导航与内置 Footer')
  );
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

  const craftLines = res.craftCards.map(c => `- \`${c}\``).join('\n');

  const matchHeader = res.page
    ? `🎯 匹配切片: ${res.page.name} (${res.page.englishName}) | 推荐置信度: ${res.confidence}`
    : `🧭 匹配模式: 未命中现成切片（置信度 ${res.confidence}），已切换为「通用底座动态骨架组合」\n📐 推荐骨架: ${res.dynamicSkeleton.name} (${res.dynamicSkeleton.englishName})`;

  const scaffoldSection = res.page
    ? `- 脚手架源码: \`${res.page.tsxPath}\`
- 结构规范解构: \`${res.page.docPath}\`
- 本地交互原型: \`${res.page.previewHtml}\``
    : `- 页面蓝图标准: \`core/schemas/blueprint.schema.json\`
- 推荐区域布局: ${adaptRegionsForLayout(res.dynamicSkeleton.regions, res.product.layout).join(' → ')}
- 产品档案目录: \`${res.product.packDir}/\`（样式: \`${res.product.compiledCssPath}\`）`;

  const sourceSection = res.figmaSources
    ? `${subDivider}
🎨 [Figma 双知识源溯源 (Figma References)]
${subDivider}
- 设计系统基元原稿: ${res.figmaSources.designSystem.title} (Key: \`${res.figmaSources.designSystem.fileKey}\`)
  URL: ${res.figmaSources.designSystem.url}
- 生产级业务原稿: ${res.figmaSources.productionDesign.title} (Key: \`${res.figmaSources.productionDesign.fileKey}\`)
  URL: ${res.figmaSources.productionDesign.url}`
    : `${subDivider}
🎨 [产品档案资料溯源 (Product Sources)]
${subDivider}
${(res.product.sources || []).map(s => `- [${s.trustLevel}] ${s.label}${s.url ? ` (${s.url})` : ''}`).join('\n') || '- 详见 ' + res.product.packDir + '/manifest.json'}`;

  const stackMeta = res.stack || getDefaultStack();
  const bridgePaths = (stackMeta.bridgeFiles || []).map(
    (f) => `${res.product.packDir}/generated/adapters/${f}`
  );
  const stackLine = `🛠️ 输出技术栈: ${stackMeta.displayName} (\`${stackMeta.id}\`) | 规范卡: \`${stackMeta.guidePath}\` | 入口: \`${stackMeta.entryFile}\`` +
    (bridgePaths.length > 0 ? `\n🌉 主题桥接: ${bridgePaths.map((p) => `\`${p}\``).join(', ')}（先执行 \`node scripts/compile-pack.js --product ${res.product.id} --stack ${stackMeta.id}\`）` : '');

  const repoEnrich = res.product.repoEnrichment;
  const repoSection = repoEnrich
    ? `\n${subDivider}\n🧬 [宿主前端仓库真实资产补料 (Repo Enrichment)]\n${subDivider}\n` +
      `- 复合技术栈: ${repoEnrich.compositeStackLabel || stackMeta.id} | 暗色 Token: ${repoEnrich.darkTokensCount} 项\n` +
      `- 真实封装组件 (${repoEnrich.totalComponents} 个): ${
        repoEnrich.topComponents.length > 0
          ? repoEnrich.topComponents
              .map((c) => `\`${c.name}\`${c.hasStory ? '(Story)' : ''}${c.props && c.props.length > 0 ? `[${c.props.slice(0, 3).map((p) => p.name).join(',')}]` : ''}`)
              .join(', ')
          : '（无）'
      }\n` +
      `- 路由样本 (${repoEnrich.totalRoutes} 条): ${repoEnrich.topRoutes.length > 0 ? repoEnrich.topRoutes.join(', ') : '（无）'}\n` +
      (repoEnrich.docsHints && repoEnrich.docsHints.files && repoEnrich.docsHints.files.length > 0
        ? `- 宿主规范指针: ${repoEnrich.docsHints.files.join(', ')}\n`
        : '')
    : '';

  const sbSummary = res.product.storybookSummary;
  const storybookSection = sbSummary
    ? `\n${subDivider}\n📖 [官方 Storybook 组件真源 (${sbSummary.totalComponents} 组件 / ${sbSummary.totalStories} Stories · ${sbSummary.storybookUrl})]\n${subDivider}\n` +
      (sbSummary.matchedComponents || [])
        .map((c) => {
          const desc = c.docsDescription ? ` — ${c.docsDescription.split('\n')[0].slice(0, 90)}` : '';
          const propsPreview = Array.isArray(c.props) && c.props.length > 0
            ? ` | Props: ${c.props.slice(0, 5).map((p) => p.name).join(', ')}`
            : '';
          const pathHint = c.componentPath || c.importPath ? ` (${c.componentPath || c.importPath})` : '';
          return `- \`${c.name}\`${c.zhName ? ` ${c.zhName}` : ''} [${c.category}]${pathHint}${propsPreview}${desc}`;
        })
        .join('\n') +
      '\n'
    : '';

  return `
${divider}
💎 MDSS 架构推荐构建建议书 (Meta Astryx Protocol)
${divider}
🏷️ 产品档案: ${res.product.name} (\`${res.product.id}\`) | 规则: \`${res.product.rulesPath}\`
${stackLine}
🔍 需求输入: "${res.query}"
${matchHeader}

${subDivider}
🚀 [第 1 步首动建议 (First Action)]
${subDivider}
👉 ${res.firstAction}

${scaffoldSection}${repoSection}${storybookSection}

${subDivider}
📚 [按需加载通用做页诀窍 (Core Craft Cards)]
${subDivider}
${craftLines}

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

${sourceSection}
${divider}
`;
}

// Dense 极致紧凑模式输出 (严格 <= 35 行，专为 Agent Context Token 节省设计)
function formatDense(res) {
  const lines = [];
  const stackMeta = res.stack || getDefaultStack();
  const bridgeFiles = stackMeta.bridgeFiles || [];
  const primaryBridge = bridgeFiles.find((f) => f !== 'shell-config.json');
  const bridgeNote = primaryBridge
    ? ` | Bridge: ${res.product.packDir}/generated/adapters/${primaryBridge}`
    : '';

  if (res.page) {
    lines.push(`[MDSS Build] Product: ${res.product.id} | Query: "${res.query}" | Match: ${res.page.id} (${res.page.name}) ${res.confidence}`);
    lines.push(`Scaffold: ${res.page.tsxPath} | Preview: ${res.page.previewHtml}`);
  } else {
    lines.push(`[MDSS Build] Product: ${res.product.id} | Query: "${res.query}" | Mode: dynamic-skeleton (${res.dynamicSkeleton.id}) ${res.confidence}`);
    lines.push(`Blueprint: core/schemas/blueprint.schema.json | Regions: ${adaptRegionsForLayout(res.dynamicSkeleton.regions, res.product.layout).join(' / ')}`);
  }
  lines.push(`Stack: ${stackMeta.id} | Adapter: ${stackMeta.guidePath} | Output: output/${res.product.id}/<page-slug>/${stackMeta.entryFile}${bridgeNote}`);
  const layoutMeta = res.product.layout
    ? `${res.product.layout.archetype} | navAlignment: ${res.product.layout.navAlignment || 'left'} | headerHeight: ${res.product.layout.headerHeight || '56px'}`
    : 'standard';
  lines.push(`Pack: ${res.product.packDir}/ (Theme: ${res.product.defaultTheme || 'light'} | Locale: ${res.product.defaultLocale || 'zh-CN'} [默认界面语言,除非用户指定] | Layout: ${layoutMeta})`);
  if (stackMeta.requiresReactShellImport) {
    if (res.product.appShellPath || res.product.brandLogoPath) {
      const archetype = res.product.layout && res.product.layout.archetype;
      const shellHint = archetype === 'top-only'
        ? ' [零覆写沿用源站顶栏与内置Footer，禁传navGroups/headerActions/showFooter={false}]'
        : archetype
          ? ' [保留源站侧栏，新增入口用extraNavGroups/extraNavItems增量挂载，禁传navGroups/navItems全量覆写或手写侧栏]'
          : '';
      lines.push(`Must Reuse: ${[res.product.appShellPath && `ProductAppShell (${res.product.appShellPath})${shellHint}`, res.product.brandLogoPath && `ProductBrandLogo (${res.product.brandLogoPath})`].filter(Boolean).join(' + ')}`);
    }
  } else {
    const shellRef = res.product.appShellPath ? ` (Ref: ${res.product.appShellPath})` : '';
    lines.push(`Shell Config: ${res.product.packDir}/generated/adapters/shell-config.json${shellRef}`);
  }
  if (res.product.domSkeletons && res.product.domSkeletons.length > 0) {
    lines.push(`Source DOM Reference: ${res.product.domSkeletons.join(', ')}`);
  }
  if (res.product.repoEnrichment) {
    const re = res.product.repoEnrichment;
    const compNames = (re.topComponents || []).slice(0, 5).map((c) => `${c.name}${c.hasStory ? '*' : ''}`).join(', ');
    lines.push(`Host Repo: ${re.compositeStackLabel || stackMeta.id} | Comps(${re.totalComponents}): ${compNames || 'none'} | Routes(${re.totalRoutes}): ${(re.topRoutes || []).slice(0, 3).join(', ') || 'none'}`);
  }
  if (res.product.storybookSummary) {
    const sb = res.product.storybookSummary;
    const matchedNames = (sb.matchedComponents || [])
      .slice(0, 6)
      .map((c) => `${c.name}${c.zhName ? `(${c.zhName})` : ''}`)
      .join(', ');
    lines.push(`Storybook(${sb.totalComponents}): ${matchedNames || 'none'} | ${sb.storybookUrl || ''}`);
  }
  const stylePath = primaryBridge
    ? `${res.product.packDir}/generated/adapters/${primaryBridge}`
    : res.product.compiledCssPath;
  lines.push(`CSS: ${stylePath} | Rules: ${res.product.rulesPath}`);
  lines.push(`Craft Cards: ${res.craftCards.join(', ')}`);
  lines.push(`First Action: ${res.firstAction}`);
  lines.push(`Recommended Blocks (${res.blocks.length}):`);
  for (const b of res.blocks) {
    lines.push(`  - ${b.id} (${b.path}) - ${b.name}`);
  }
  lines.push(`Core Components: ${res.components.map(c => c.id).join(', ')}`);
  lines.push(`3 Iron Laws:`);
  if (res.figmaSources) {
    lines.push(`  1. [唯一Primary] 单页唯一 Primary 按钮，即时搜索栏与 Empty 严禁配置 Primary。`);
    lines.push(`  2. [等宽右对齐] 表格金额/配额必须等宽且靠右对齐 (text-right font-mono)，单行防折行。`);
    lines.push(`  3. [侧栏锁定] 侧栏单项高度严格锁定 40px (h-10)，激活态采用中性灰底深色字。`);
    lines.push(`Figma Sources:`);
    lines.push(`  - DS: ${res.figmaSources.designSystem.fileKey} | Prod: ${res.figmaSources.productionDesign.fileKey}`);
  } else {
    res.ironLaws.slice(0, 3).forEach((law, idx) => {
      lines.push(`  ${idx + 1}. [${law.title}] ${law.summary}`);
    });
    const allSources = res.product.sources || [];
    const trustOrder = { human: 0, official: 1, measured: 2, inferred: 3 };
    const sortedSources = [...allSources].sort(
      (a, b) => (trustOrder[a.trustLevel] ?? 9) - (trustOrder[b.trustLevel] ?? 9)
    );
    const sourceLine = sortedSources.length > 0
      ? sortedSources.slice(0, 2).map((s) => `[${s.trustLevel}] ${s.label}`).join(' | ')
      : `${res.product.packDir}/manifest.json`;
    lines.push(`Product Sources: ${sourceLine}`);
  }

  // 严格保证 dense 输出 <= 35 行
  if (lines.length > 35) {
    return lines.slice(0, 35).join('\n');
  }
  return lines.join('\n');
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

  const activeProductsDir = flags.productsRoot || PRODUCTS_DIR;

  if (flags.listProducts) {
    const products = listAvailableProducts(activeProductsDir);
    console.log(`\n📦 可用产品档案包 (${products.length}):`);
    for (const pid of products) {
      const p = loadProductPack(pid, activeProductsDir);
      console.log(`  - ${p.id} (${p.name}) [${p.status}] -> ${p.packDir}/`);
    }
    const updateNotice = formatUpdateNotice(checkForUpdate({ argv }));
    if (updateNotice) {
      console.log(`\n${updateNotice}`);
    }
    console.log('');
    process.exit(0);
  }

  const productPack = loadProductPack(flags.product, activeProductsDir);

  let resolvedStack = null;
  try {
    if (flags.stack) {
      resolvedStack = resolveStack(flags.stack);
    } else if (flags.repo) {
      const { profile } = scanRepository(flags.repo, { emitPack: false });
      resolvedStack = resolveStack(profile.mdssStack || 'react-tailwind');
    } else if (productPack.defaultStack) {
      resolvedStack = resolveStack(productPack.defaultStack);
    } else {
      resolvedStack = getDefaultStack();
    }
  } catch (err) {
    console.error(`❌ 技术栈解析失败: ${err.message}`);
    process.exit(1);
  }

  if (!query) {
    console.log(`⚠️  请提供自然语言需求描述。例如:`);
    console.log(`   node scripts/mdss-build.js "模型广场" --product ${productPack.id}`);
    console.log(`   node scripts/mdss-build.js "访问凭证与安全弹窗" --stack vue-element-plus --dense\n`);
    printHelp();
    process.exit(0);
  }

  const result = analyzeQuery(query, productPack);
  result.stack = resolvedStack;
  const updateInfo = checkForUpdate({ argv });
  const updateNotice = formatUpdateNotice(updateInfo);

  if (flags.json) {
    result.updateCheck = updateInfo;
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (flags.dense) {
    const denseOutput = formatDense(result);
    const lineCount = denseOutput.split('\n').length;
    if (lineCount > 35) {
      console.warn(`[WARN] Dense output exceeded 35 lines (${lineCount} lines).`);
    }
    console.log(updateNotice ? `${denseOutput}\n${updateNotice}` : denseOutput);
  } else {
    const stdOutput = formatStandard(result);
    console.log(updateNotice ? `${stdOutput}\n${updateNotice}` : stdOutput);
  }
}

main();
