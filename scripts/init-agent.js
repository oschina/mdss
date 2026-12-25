#!/usr/bin/env node

/**
 * MDSS Init Agent - 多 Agent 接入标准化与标记隔离挂载工具
 * ==========================================================
 * 纯原生 Node.js 实现（零第三方依赖）。
 * 通过标记隔离技术 (Marker Isolation) 将 MDSS 核心规则注入到各大 AI Agent
 * 配置文件中（Cursor, Claude Code, GitHub Copilot, Windsurf 等），
 * 绝不破坏工程中已有的人类私有指令，且具备严格的幂等性（重复执行不污染）。
 */

const fs = require('fs');
const path = require('path');
const { resolveStack } = require('./lib/adapters');
const { scanRepository } = require('./scan-repo');

// 标记常量
const START_MARKER = '<!-- MDSS-RULES-START -->';
const END_MARKER = '<!-- MDSS-RULES-END -->';

// MDSS 仓库根目录定位（基于脚本自身所在位置的父级）
const MDSS_ROOT_DIR = path.resolve(__dirname, '..');

/**
 * 探测文本中的换行符类型 (\r\n 或 \n)
 * @param {string} content
 * @returns {'\r\n' | '\n'}
 */
function detectLineEnding(content) {
  if (typeof content === 'string' && content.includes('\r\n')) {
    return '\r\n';
  }
  return '\n';
}

/**
 * 规范化文本内的换行符
 * @param {string} text
 * @param {'\r\n' | '\n'} le
 * @returns {string}
 */
function normalizeLineEndings(text, le) {
  return text.replace(/\r\n/g, '\n').replace(/\n/g, le);
}

function resolveInitStack(targetDir, explicitStack) {
  if (explicitStack) {
    return resolveStack(explicitStack);
  }
  const isSelf = !targetDir || path.resolve(targetDir) === MDSS_ROOT_DIR;
  if (!isSelf && targetDir) {
    const pkgPath = path.join(path.resolve(targetDir), 'package.json');
    if (fs.existsSync(pkgPath)) {
      try {
        const { profile } = scanRepository(targetDir, { emitPack: false });
        if (profile && profile.mdssStack) {
          return resolveStack(profile.mdssStack);
        }
      } catch (_) {
        // ignore scan failure
      }
    }
  }
  return null;
}

/**
 * 生成通用的 MDSS 核心规则 Markdown 文本（不含任何本机绝对路径）
 * @param {string} targetDir - 目标工程物理路径
 * @param {string} productId - 目标产品档案 ID（默认 moark）
 * @param {string|null} stackId - 可选目标技术栈 ID
 * @returns {string} 格式化后的规范规则正文
 */
function generateRulesContent(targetDir, productId = 'moark', stackId = null) {
  const product = (productId || 'moark').trim().toLowerCase();
  const stackMeta = resolveInitStack(targetDir, stackId);
  const stackFlag = stackMeta ? ` --stack ${stackMeta.id}` : '';
  const isSelf = !targetDir || path.resolve(targetDir) === MDSS_ROOT_DIR;
  let buildCommand;
  let assetRootNote = '';

  if (isSelf) {
    buildCommand = `node scripts/mdss-build.js "<需求描述>" --product ${product}${stackFlag}`;
  } else {
    const absTarget = path.resolve(targetDir);
    const relToRootRaw = path.relative(absTarget, MDSS_ROOT_DIR).replace(/\\/g, '/');
    const upDepth = (relToRootRaw.match(/(?:^|\/)\.\.(?=\/|$)/g) || []).length;
    const leaksUserPath = /(^|\/)(Users|home|var|tmp|private)\//i.test(relToRootRaw) || /^[a-zA-Z]:/.test(relToRootRaw);

    if (upDepth > 3 || leaksUserPath) {
      // 跨超深目录或逃逸至系统/用户目录时，使用可移植环境变量占位，绝不泄露本机绝对路径
      buildCommand = `node $MDSS_ROOT/scripts/mdss-build.js "<需求描述>" --product ${product}${stackFlag}`;
      assetRootNote = `\n> **MDSS 规范资产库路径**: \`$MDSS_ROOT\`（请在本地环境变量中指向 MDSS 仓库目录，绝不硬编码个人本机路径）\n> 在外部工程中构建时，通用做页诀窍（\`core/craft/\`）、产品档案包（\`products/${product}/\`）与样式 Token 均自该源库检索。\n`;
    } else {
      const normalizedRelRoot = relToRootRaw.startsWith('.') ? relToRootRaw : `./${relToRootRaw}`;
      const normalizedRelBuild = `${normalizedRelRoot}/scripts/mdss-build.js`;
      buildCommand = `node ${normalizedRelBuild} "<需求描述>" --product ${product}${stackFlag}`;
      assetRootNote = `\n> **MDSS 规范资产库路径**: \`${normalizedRelRoot}\`（团队成员若目录层级不同，可通过环境变量 \`$MDSS_ROOT\` 指定）\n> 在外部工程中构建时，通用做页诀窍（\`core/craft/\`）、产品档案包（\`products/${product}/\`）与样式 Token 均自该源库检索。\n`;
    }
  }

  const isMoArk = product === 'moark';
  const productSpecificRules = isMoArk
    ? `3. **控制台侧边栏严格 40px 高度**：
   - 侧边栏导航单项高度严格锁定为 40px (\`h-10\`)，内边距 \`px-3 py-2\`；
   - 默认文字采用高对比正文色（\`text-foreground\`），激活项采用中性浅底（\`bg-muted text-foreground font-semibold\`）；
   - 菜单项强制单行防折行（\`flex-nowrap whitespace-nowrap\`，图标与微标 \`shrink-0\`）。
4. **全局顶栏 60px 且居中正圆按钮**：
   - 顶栏高度严格 60px；
   - 主航道导航序列在视口中必须绝对水平居中（\`absolute left-1/2 -translate-x-1/2\`）；
   - 顶栏右侧快捷工具按钮（搜索、通知、主题等）统一采用 40×40px 正圆形（\`rounded-full\`）。
5. **表格与金融金额等宽右对齐**：
   - 金融、金额与配额类表格列必须严格靠右对齐并使用等宽字体（\`text-right font-mono\`）；
   - 页面级主数据表格优先采用开放式边框（\`variant="open"\`），严禁外层强加厚边框与大圆角；
   - 关键数据列与操作列强制单行防折行（\`whitespace-nowrap\`）。`
    : `3. **表格与金融金额等宽右对齐**：
   - 金融、金额与配额类表格列必须严格靠右对齐并使用等宽字体（\`text-right font-mono\`）；
   - 页面级主数据表格优先采用开放式边框（\`variant="open"\`），关键数据列与操作列强制单行防折行（\`whitespace-nowrap\`）。
4. **产品专属视觉与交互规矩**：
   - 导航尺寸、品牌 Logo、专属状态与业务词典严格以 \`products/${product}/rules.md\` 与 \`products/${product}/domain.md\` 为准，绝不混用其他产品的视觉习惯。`;

  const sourceSection = isMoArk
    ? `## 4. Figma 双知识源溯源 (Dual Figma Sources)
在处理样式细节或不确定边界时，参考官方权威 Figma 知识源：
1. **基准设计系统 (Design System)**：
   - URL: \`https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System\`
   - FileKey: \`lSA7p2jnDxwymLKJC2AKX4\`
   - 职责：Tailwind 标准色阶、Typography 字体字号、双主题语义色、核心原子组件与运行状态角标。
2. **生产业务原稿 (Production Design)**：
   - URL: \`https://www.figma.com/design/6AExmD4DmJ0I8gHjfvQDri/MoArk\`
   - FileKey: \`6AExmD4DmJ0I8gHjfvQDri\`
   - 职责：控制台四大核心切片（模型广场、Token 表格、监控图表、API 密钥）、20 大复合区块架构与生产级交互拓扑。`
    : `## 4. 产品档案资料溯源 (Product Pack Sources)
在处理品牌样式、文案术语或不确定边界时，优先读取当前产品档案包的权威溯源：
- 档案身份证与资料来源：\`products/${product}/manifest.json\`
- 四层样式唯一源头：\`products/${product}/tokens.json\`（编译产物：\`products/${product}/generated/semantic.css\`）
- 业务词典与专属规矩：\`products/${product}/domain.md\`、\`products/${product}/rules.md\``;

  const stackInfoLine = stackMeta
    ? `\n- **默认输出技术栈**：\`${stackMeta.id}\`（${stackMeta.displayName}，规范卡：\`${stackMeta.guidePath}\`）`
    : '';

  return `# MDSS (Multi-Product Design System for Agents) 核心规则与三级范例金字塔规范

> MDSS 采用「**通用底座 (\`core/\`) + 产品档案包 (\`products/${product}/\`)**」双层架构。在进行任何前端界面构建或修改时，必须严格遵守以下准则。${assetRootNote}

## 0. 通用底座与当前产品档案 (Core + Product Pack)
- **当前产品档案**：\`products/${product}/\`${stackInfoLine}
  - 档案身份证：\`products/${product}/manifest.json\`
  - 四层样式源头：\`products/${product}/tokens.json\`（编译产物：\`products/${product}/generated/semantic.css\`）
  - 业务词典与专属规矩：\`products/${product}/domain.md\`、\`products/${product}/rules.md\`
- **通用底座按需诀窍卡**：\`core/craft/\`（\`b2b-density.md\` / \`data-tables.md\` / \`forms-and-validation.md\` / \`async-states.md\` / \`anti-ai-slop.md\` / \`accessibility-basics.md\`）
- **跨产品绝对隔离红线（P0）**：为 \`${product}\` 建档或生页时，**严禁读取、模仿或 import 任何其他产品目录 \`products/<other-id>/\` 或 \`output/<other-id>/\`**；查询结构规范仅允许读取 \`core/\` 与 \`docs/\`。
- **无现成模板时**：严禁硬套无关页面，先按 \`core/schemas/blueprint.schema.json\` 输出页面小蓝图，再基于通用骨架动态组装。

## 1. 单入口构建优先原则 (Build Tool First)
遇到新页面或模块开发需求时，**第一动作必须优先执行推荐命令**：
\`\`\`bash
# 仓库内标准命令：
node scripts/mdss-build.js "<需求描述>"
# 当前工程 / 指定产品命令：
${buildCommand}
# 紧凑模式（推荐 Agent 上下文受限时使用，严格 <= 35 行）：
${buildCommand} --dense
\`\`\`
- 该工具基于确定性加权算法，精准输出最匹配的：
  - **Page 模板** (\`reference/screens/*.tsx\`) 或 **通用动态骨架**（无高匹配切片时）；
  - **Blocks 业务区块** (\`04-blocks/*.md\`)：拼接标准化业务块；
  - **Components 底层组件** (\`03-components/*.md\`)：复用通过 160 项强验证的底层组件；
  - **首动建议 (First Action)**、按需 \`core/craft/\` 诀窍卡与 3 条关键铁律。

## 2. MDSS 核心铁律 (Core Golden Rules)
1. **取值规范（严禁私造数字）**：
   - 一切值必须从 \`01-primitives/primitives.css\` 取基元值，或从 \`products/${product}/generated/semantic.css\`（及 \`02-semantic/semantic.css\`）取语义 Token；
   - 严禁臆造如 \`13.5px\` 字号或 \`10px\` 间距等不在规范内的魔数；
   - 组件内优先使用语义 Token（如 \`--muted-foreground\`、\`--background\`、\`--card\`）而非原始色（如 \`--slate-500\`）。
2. **全页唯一 Primary 主按钮**：
   - 整个页面视口中只允许存在一个实心主按钮（Primary）；
   - 列表即时搜索栏、空状态（Empty）等严禁配置 Primary 按钮，次要操作统一使用 outline 或 subtle 变体。
${productSpecificRules}

## 3. 反模式自检警示 (Anti-Patterns)
- ❌ **严禁裸写基础标签**：不许手写裸 \`<div>\`, \`<button>\`, \`<input>\`, \`<select>\` 拼凑业务卡片或控件，必须从 MDSS 规范库组件与区块复用。
- ❌ **严禁遗漏 Skeleton 骨架屏**：数据驱动的列表或卡片网格在异步初次加载时，必须配套同等尺寸外框的 Skeleton 骨架屏，杜绝白屏跳动。
- ❌ **严禁微交互状态常驻**：复制成功、临时保存等轻量反馈借用的状态色/图标，必须在 1.5~2.0 秒内自动复位，避免用户误读为常驻运行状态。
- ❌ **严禁状态色滥作装饰**：绿色/黄色/红色仅用于系统运行或业务状态（Success/Warning/Destructive），严禁用于普通装饰；营销角标与系统生命周期角标属于两套独立体系，严禁混淆。

${sourceSection}`;
}

/**
 * 核心标记隔离注入逻辑 (Marker Isolation)
 * @param {string} filePath - 目标配置文件路径
 * @param {string} rulesBody - 规则主体文本
 * @param {boolean} dryRun - 是否仅演练不写盘
 * @param {string} [frontmatter] - 仅在新建文件时写入的 YAML Frontmatter（如 .mdc / SKILL.md）
 * @returns {{ status: 'created'|'updated'|'unchanged', filePath: string, message: string }}
 */
function injectRulesToFile(filePath, rulesBody, dryRun = false, frontmatter = '') {
  let status = 'unchanged';
  let message = '';
  let newContent = '';

  const fileExists = fs.existsSync(filePath);

  if (fileExists) {
    const existingContent = fs.readFileSync(filePath, 'utf8');
    const le = detectLineEnding(existingContent);
    const wrappedRules = normalizeLineEndings(`${START_MARKER}\n${rulesBody.trim()}\n${END_MARKER}`, le);

    let workingContent = existingContent;
    if (frontmatter) {
      const normalizedFm = normalizeLineEndings(frontmatter.trim(), le);
      const fmRegex = /^---\r?\n[\s\S]*?\r?\n---/;
      if (fmRegex.test(workingContent)) {
        workingContent = workingContent.replace(fmRegex, normalizedFm);
      }
    }

    const startIndex = workingContent.indexOf(START_MARKER);

    if (startIndex !== -1) {
      // 必须从 startIndex 之后查找第一个匹配的 END_MARKER，避免前置注释中的残留干扰
      const searchFrom = startIndex + START_MARKER.length;
      const endIndex = workingContent.indexOf(END_MARKER, searchFrom);

      if (endIndex !== -1) {
        // 发现成对标记：仅替换该区间（包括标记本身）
        const before = workingContent.slice(0, startIndex);
        const after = workingContent.slice(endIndex + END_MARKER.length);
        newContent = before + wrappedRules + after;

        if (existingContent === newContent) {
          status = 'unchanged';
          message = '内容已是最新，无需修改 (幂等)';
        } else {
          status = 'updated';
          message = '已更新现有标记区间内的 MDSS 规则，保留人类私有规则';
        }
      } else {
        // 防御性安全处理：存在 START_MARKER 但未找到闭合的 END_MARKER（单边标记损坏）
        const before = workingContent.slice(0, startIndex);
        newContent = before + wrappedRules + le;
        status = 'updated';
        message = '检测到单边未闭合标记，已安全修复并替换规则区间，防止破坏人类私有规则';
      }
    } else {
      // 文件存在且完全没有 START_MARKER：在已有文件尾部安全追加
      const cleanedExisting = workingContent.replace(new RegExp(END_MARKER, 'g'), '').trimEnd();
      newContent = (cleanedExisting ? `${cleanedExisting}${le}${le}` : '') + wrappedRules + le;
      status = 'updated';
      message = '已在已有文件尾部安全追加 MDSS 隔离规则，保留人类私有规则';
    }
  } else {
    // 文件不存在：新建文件 (默认采用 LF)
    const le = '\n';
    const wrappedRules = `${START_MARKER}\n${rulesBody.trim()}\n${END_MARKER}`;
    const prefix = frontmatter ? `${frontmatter.trim()}\n\n` : '';
    newContent = prefix + wrappedRules + le;
    status = 'created';
    message = '目标文件不存在，已初始化并写入 MDSS 隔离规则';
  }

  if (!dryRun && status !== 'unchanged') {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, newContent, 'utf8');
  }

  return {
    status,
    filePath,
    message
  };
}

// 经典 Agent 配置文件映射（--agent all 保持 4 个向后兼容）
const CLASSIC_AGENTS = ['cursor', 'claude', 'copilot', 'windsurf'];
// 现代通用 AI 规则标准映射（--agent modern）
const MODERN_AGENTS = ['agents', 'cursor-mdc', 'skill'];

// 支持的 Agent 配置文件映射
const AGENT_FILE_MAP = {
  cursor: ['.cursorrules'],
  claude: ['CLAUDE.md'],
  copilot: ['.github/copilot-instructions.md'],
  windsurf: ['.windsurfrules'],
  agents: ['AGENTS.md'],
  'cursor-mdc': ['.cursor/rules/mdss.mdc'],
  skill: ['.agents/skills/mdss/SKILL.md']
};

function getFrontmatterForAgent(agentKey, productId) {
  if (agentKey === 'cursor-mdc') {
    return [
      '---',
      `description: MDSS 通用底座与产品档案 (${productId}) 设计系统与 B 端界面规范`,
      'globs: ["**/*.tsx", "**/*.ts", "**/*.jsx", "**/*.css"]',
      'alwaysApply: true',
      '---'
    ].join('\n');
  }
  if (agentKey === 'skill') {
    return [
      '---',
      'name: mdss-design-system',
      `description: 使用 MDSS 通用底座与产品档案 (${productId}) 规划页面蓝图、组装 B 端界面并执行设计铁律自检。`,
      '---'
    ].join('\n');
  }
  return '';
}

/**
 * 执行多 Agent 规则接入
 * @param {Object} options
 * @param {string} options.agent - 'cursor'|'claude'|'copilot'|'windsurf'|'agents'|'cursor-mdc'|'skill'|'all'|'modern'|'full'
 * @param {string} options.targetDir - 目标工程物理路径
 * @param {string} options.product - 目标产品档案 ID（默认 moark）
 * @param {boolean} options.dryRun - 是否演练模式
 * @returns {Array<{ agent: string, relativePath: string, fullPath: string, result: Object }>}
 */
function initAgent(options = {}) {
  const agentChoice = (options.agent || 'all').toLowerCase();
  const targetDir = path.resolve(options.targetDir || MDSS_ROOT_DIR);
  const productId = (options.product || 'moark').trim().toLowerCase();
  const stackId = options.stack || null;
  const dryRun = Boolean(options.dryRun);

  let targetAgents = [];
  if (agentChoice === 'all') {
    // 经典 4 个标准 Agent（保持与已有集成契约完全一致）
    targetAgents = [...CLASSIC_AGENTS];
  } else if (agentChoice === 'modern') {
    targetAgents = [...MODERN_AGENTS];
  } else if (agentChoice === 'full') {
    targetAgents = [...CLASSIC_AGENTS, ...MODERN_AGENTS];
  } else if (AGENT_FILE_MAP[agentChoice]) {
    targetAgents = [agentChoice];
  } else {
    throw new Error(
      `不支持的 agent 类型: "${options.agent}"。可选值: ${Object.keys(AGENT_FILE_MAP).join(', ')}, all, modern, full`
    );
  }

  const rulesBody = generateRulesContent(targetDir, productId, stackId);
  const executionResults = [];

  for (const ag of targetAgents) {
    const relFiles = AGENT_FILE_MAP[ag];
    const frontmatter = getFrontmatterForAgent(ag, productId);
    for (const relFile of relFiles) {
      const fullPath = path.join(targetDir, relFile);
      const res = injectRulesToFile(fullPath, rulesBody, dryRun, frontmatter);
      executionResults.push({
        agent: ag,
        relativePath: relFile,
        fullPath,
        result: res
      });
    }
  }

  return executionResults;
}

// CLI 参数解析与执行入口
function parseArgs(argv) {
  const args = argv.slice(2);
  const options = {
    agent: 'all',
    targetDir: MDSS_ROOT_DIR,
    product: 'moark',
    stack: null,
    dryRun: false,
    help: false,
    errorMessage: null
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--agent' || arg === '-a') {
      const next = args[i + 1];
      if (!next || next.startsWith('-')) {
        options.errorMessage = `参数 ${arg} 缺少取值 (可选: ${Object.keys(AGENT_FILE_MAP).join('|')}|all|modern|full)`;
        break;
      }
      options.agent = args[++i];
    } else if (arg.startsWith('--agent=')) {
      const val = arg.split('=')[1];
      if (!val) {
        options.errorMessage = `参数 --agent 缺少取值`;
        break;
      }
      options.agent = val;
    } else if (arg === '--target' || arg === '-t') {
      const next = args[i + 1];
      if (!next || next.startsWith('-')) {
        options.errorMessage = `参数 ${arg} 缺少目录路径`;
        break;
      }
      options.targetDir = args[++i];
    } else if (arg.startsWith('--target=')) {
      const val = arg.split('=')[1];
      if (!val) {
        options.errorMessage = `参数 --target 缺少目录路径`;
        break;
      }
      options.targetDir = val;
    } else if (arg === '--stack' || arg === '-s') {
      const next = args[i + 1];
      if (!next || next.startsWith('-')) {
        options.errorMessage = `参数 ${arg} 缺少技术栈 ID（例如: --stack vue-element-plus）`;
        break;
      }
      options.stack = args[++i];
    } else if (arg.startsWith('--stack=')) {
      const val = arg.split('=')[1];
      if (!val) {
        options.errorMessage = `参数 --stack 缺少技术栈 ID（例如: --stack vue-element-plus）`;
        break;
      }
      options.stack = val;
    } else if (arg === '--product' || arg === '-p') {
      const next = args[i + 1];
      if (!next || next.startsWith('-')) {
        options.errorMessage = `参数 ${arg} 缺少产品 ID（例如: --product moark）`;
        break;
      }
      options.product = args[++i];
    } else if (arg.startsWith('--product=')) {
      const val = arg.split('=')[1];
      if (!val) {
        options.errorMessage = `参数 --product 缺少产品 ID（例如: --product moark）`;
        break;
      }
      options.product = val;
    } else {
      options.errorMessage = `未知参数: ${arg}`;
      break;
    }
  }

  return options;
}

function showHelp() {
  console.log(`
MDSS 多 Agent 接入标准化与标记隔离工具 (scripts/init-agent.js)
==============================================================
用法:
  node scripts/init-agent.js [--agent <type>] [--product <id>] [--stack <id>] [--target <dir>] [--help] [--dry-run]

参数说明:
  --agent, -a    指定接入的目标 Agent 类型 (默认: all)
                 经典目标:
                   - cursor     : 注入 .cursorrules
                   - claude     : 注入 CLAUDE.md
                   - copilot    : 注入 .github/copilot-instructions.md
                   - windsurf   : 注入 .windsurfrules
                   - all        : 注入以上 4 个经典标准 Agent 文件
                 现代通用标准目标:
                   - agents     : 注入 AGENTS.md
                   - cursor-mdc : 注入 .cursor/rules/mdss.mdc (带 YAML frontmatter)
                   - skill      : 注入 .agents/skills/mdss/SKILL.md (带 YAML frontmatter)
                   - modern     : 同时注入 agents + cursor-mdc + skill
                   - full       : 同时注入全部 7 个经典 + 现代规则文件
  --product, -p  指定目标产品档案 ID (默认: moark)
  --stack, -s    指定默认输出技术栈 (可选，外部业务仓库未指定时自动扫描推断)
  --target, -t   指定目标工程根目录 (默认: MDSS 根目录)
  --dry-run      演练模式，仅预览变更，不实际写盘
  --help, -h     查看帮助信息

特性:
  1. 标记隔离 (Marker Isolation): 自动识别 <!-- MDSS-RULES-START --> 与 <!-- MDSS-RULES-END -->，
     绝不覆盖或破坏开发者已有的私人规则。
  2. 可移植路径: 绝不硬编码本机绝对路径，团队成员拉取代码直接生效。
  3. 严格幂等: 多次重复运行不会产生重复内容或多余换行。
  4. 零外部依赖: 纯原生 Node.js 实现，开箱即用。
`);
}

function main() {
  const options = parseArgs(process.argv);

  if (options.errorMessage) {
    console.error(`\n❌ 命令行错误: ${options.errorMessage}`);
    showHelp();
    process.exit(1);
  }

  if (options.help) {
    showHelp();
    process.exit(0);
  }

  console.log('====================================================');
  console.log('🛠️  MDSS 多 Agent 接入标准化与标记隔离工具');
  console.log('====================================================');
  console.log(`目标工程目录: ${path.resolve(options.targetDir)}`);
  console.log(`目标产品档案: ${options.product}`);
  console.log(`接入 Agent:   ${options.agent}`);
  if (options.dryRun) {
    console.log(`运行模式:     [DRY-RUN 演练模式] (不实际写入文件)`);
  }
  console.log('');

  try {
    const results = initAgent(options);

    let createdCount = 0;
    let updatedCount = 0;
    let unchangedCount = 0;

    for (const item of results) {
      const { agent, relativePath, result } = item;
      const statusIcon = result.status === 'created' ? '✨ [新建]' :
                         result.status === 'updated' ? '🔄 [更新]' : '⚡ [幂等]';
      console.log(`  ${statusIcon} [${agent.padEnd(7)}] ${relativePath} -> ${result.message}`);

      if (result.status === 'created') createdCount++;
      else if (result.status === 'updated') updatedCount++;
      else unchangedCount++;
    }

    console.log('\n----------------------------------------------------');
    console.log(`🎉 处理完成！新建: ${createdCount}, 更新: ${updatedCount}, 保持不变: ${unchangedCount}`);
    console.log('====================================================');
  } catch (err) {
    console.error(`\n❌ 执行失败: ${err.message}`);
    process.exit(1);
  }
}

// 导出核心函数供集成测试套件调用
module.exports = {
  START_MARKER,
  END_MARKER,
  AGENT_FILE_MAP,
  detectLineEnding,
  normalizeLineEndings,
  generateRulesContent,
  injectRulesToFile,
  initAgent,
  parseArgs,
  showHelp
};

if (require.main === module) {
  main();
}
