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

/**
 * 生成通用的 MDSS 核心规则 Markdown 文本
 * @param {string} targetDir - 目标工程物理路径
 * @returns {string} 格式化后的规范规则正文
 */
function generateRulesContent(targetDir) {
  const isSelf = !targetDir || path.resolve(targetDir) === MDSS_ROOT_DIR;
  let buildCommand;
  let assetRootNote = '';

  if (isSelf) {
    buildCommand = 'node scripts/mdss-build.js "<需求描述>"';
  } else {
    const absTarget = path.resolve(targetDir);
    const relToBuild = path.relative(absTarget, path.join(MDSS_ROOT_DIR, 'scripts', 'mdss-build.js'));
    const normalizedRelBuild = relToBuild.startsWith('.') ? relToBuild : `./${relToBuild}`;
    buildCommand = `node ${normalizedRelBuild} "<需求描述>"`;

    const relToRoot = path.relative(absTarget, MDSS_ROOT_DIR);
    const normalizedRelRoot = relToRoot.startsWith('.') ? relToRoot : `./${relToRoot}`;
    assetRootNote = `\n> **MDSS 规范资产库路径**: \`${normalizedRelRoot}\` (绝对路径: \`${MDSS_ROOT_DIR}\`)\n> 在外部工程中构建时，Page 模板、Blocks 区块与样式 Token 均自该源库检索与克隆。\n`;
  }

  return `# MDSS (MoArk Design System for Agents) 核心规则与三级范例金字塔规范

> MDSS 是面向 AI Agent 的设计系统。在进行任何前端界面构建或修改时，必须严格遵守以下准则。${assetRootNote}

## 1. 单入口构建优先原则 (Build Tool First)
遇到新页面或模块开发需求时，**第一动作必须优先执行推荐命令**：
\`\`\`bash
${buildCommand}
# 或使用紧凑模式（推荐 Agent 上下文受限时使用）：
${buildCommand.replace('"<需求描述>"', '"<需求描述>" --dense')}
\`\`\`
- 该工具基于确定性加权算法，精准输出最匹配的：
  - **Page 模板** (\`reference/screens/*.tsx\`)：作为脚手架直接克隆；
  - **Blocks 业务区块** (\`04-blocks/*.md\`)：拼接标准化业务块；
  - **Components 底层组件** (\`03-components/*.md\`)：复用通过 160 项强验证的底层组件；
  - **首动建议 (First Action)** 与 3 条关键铁律。

## 2. MDSS 核心铁律 (Core Golden Rules)
1. **取值规范（严禁私造数字）**：
   - 一切值必须从 \`01-primitives/primitives.css\` 取基元值，或从 \`02-semantic/semantic.css\` 取语义 Token；
   - 严禁臆造如 \`13.5px\` 字号或 \`10px\` 间距等不在规范内的魔数；
   - 组件内优先使用语义 Token（如 \`--text-muted\`）而非原始色（如 \`--gray-500\`）。
2. **全页唯一 Primary 主按钮**：
   - 整个页面视口中只允许存在一个实心主按钮（Primary）；
   - 列表即时搜索栏、空状态（Empty）等严禁配置 Primary 按钮，次要操作统一使用 outline 或 subtle 变体。
3. **控制台侧边栏严格 40px 高度**：
   - 侧边栏导航单项高度严格锁定为 40px (\`h-10\`)，内边距 \`px-3 py-2\`；
   - 默认文字采用正文黑（\`text-slate-900 dark:text-slate-100\`），激活项采用中性灰底（\`bg-slate-100 text-slate-900 font-semibold dark:bg-slate-800 dark:text-white\`）；
   - 菜单项强制单行防折行（\`flex-nowrap whitespace-nowrap\`，图标与微标 \`shrink-0\`）。
4. **全局顶栏 60px 且居中正圆按钮**：
   - 顶栏高度严格 60px；
   - 主航道导航序列在视口中必须绝对水平居中（\`absolute left-1/2 -translate-x-1/2\`）；
   - 顶栏右侧快捷工具按钮（搜索、通知、主题等）统一采用 40×40px 正圆形（\`rounded-full\`）。
5. **表格与金融金额等宽右对齐**：
   - 金融、金额与配额类表格列必须严格靠右对齐并使用等宽字体（\`text-right font-mono\`）；
   - 页面级主数据表格优先采用开放式边框（\`variant="open"\`），严禁外层强加厚边框与大圆角；
   - 关键数据列与操作列强制单行防折行（\`whitespace-nowrap\`）。

## 3. 反模式自检警示 (Anti-Patterns)
- ❌ **严禁裸写基础标签**：不许手写裸 \`<div>\`, \`<button>\`, \`<input>\`, \`<select>\` 拼凑业务卡片或控件，必须从 MDSS 规范库组件与区块复用。
- ❌ **严禁遗漏 Skeleton 骨架屏**：数据驱动的列表或卡片网格在异步初次加载时，必须配套同等尺寸外框的 Skeleton 骨架屏，杜绝白屏跳动。
- ❌ **严禁微交互状态常驻**：复制成功、临时保存等轻量反馈借用的状态色/图标，必须在 1.5~2.0 秒内自动复位，避免用户误读为常驻运行状态。
- ❌ **严禁状态色滥作装饰**：绿色/黄色/红色仅用于系统运行或业务状态（Success/Warning/Destructive），严禁用于普通装饰；营销角标与系统生命周期角标属于两套独立体系，严禁混淆。

## 4. Figma 双知识源溯源 (Dual Figma Sources)
在处理样式细节或不确定边界时，参考官方权威 Figma 知识源：
1. **基准设计系统 (Design System)**：
   - URL: \`https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System\`
   - FileKey: \`lSA7p2jnDxwymLKJC2AKX4\`
   - 职责：Tailwind 标准色阶、Typography 字体字号、双主题语义色、核心原子组件与运行状态角标。
2. **生产业务原稿 (Production Design)**：
   - URL: \`https://www.figma.com/design/6AExmD4DmJ0I8gHjfvQDri/MoArk\`
   - FileKey: \`6AExmD4DmJ0I8gHjfvQDri\`
   - 职责：控制台四大核心切片（模型广场、Token 表格、监控图表、API 密钥）、20 大复合区块架构与生产级交互拓扑。`;
}

/**
 * 核心标记隔离注入逻辑 (Marker Isolation)
 * @param {string} filePath - 目标配置文件路径
 * @param {string} rulesBody - 规则主体文本
 * @param {boolean} dryRun - 是否仅演练不写盘
 * @returns {{ status: 'created'|'updated'|'unchanged', filePath: string, message: string }}
 */
function injectRulesToFile(filePath, rulesBody, dryRun = false) {
  let status = 'unchanged';
  let message = '';
  let newContent = '';

  const fileExists = fs.existsSync(filePath);

  if (fileExists) {
    const existingContent = fs.readFileSync(filePath, 'utf8');
    const le = detectLineEnding(existingContent);
    const wrappedRules = normalizeLineEndings(`${START_MARKER}\n${rulesBody.trim()}\n${END_MARKER}`, le);

    const startIndex = existingContent.indexOf(START_MARKER);

    if (startIndex !== -1) {
      // 必须从 startIndex 之后查找第一个匹配的 END_MARKER，避免前置注释中的残留干扰
      const searchFrom = startIndex + START_MARKER.length;
      const endIndex = existingContent.indexOf(END_MARKER, searchFrom);

      if (endIndex !== -1) {
        // 发现成对标记：仅替换该区间（包括标记本身）
        const before = existingContent.slice(0, startIndex);
        const after = existingContent.slice(endIndex + END_MARKER.length);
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
        // 绝对不能盲目在末尾追加新 START_MARKER，否则会形成双重 START 并在下次抹杀中间的人类私有规则！
        // 策略：将当前未闭合的 START 标记之后的内容安全替换为带闭合标记的规则区
        const before = existingContent.slice(0, startIndex);
        newContent = before + wrappedRules + le;
        status = 'updated';
        message = '检测到单边未闭合标记，已安全修复并替换规则区间，防止破坏人类私有规则';
      }
    } else {
      // 文件存在且完全没有 START_MARKER：在已有文件尾部安全追加
      // 清除可能残留的孤立 END_MARKER 噪声，防止日后构成虚假配对
      const cleanedExisting = existingContent.replace(new RegExp(END_MARKER, 'g'), '').trimEnd();
      newContent = (cleanedExisting ? `${cleanedExisting}${le}${le}` : '') + wrappedRules + le;
      status = 'updated';
      message = '已在已有文件尾部安全追加 MDSS 隔离规则，保留人类私有规则';
    }
  } else {
    // 文件不存在：新建文件 (默认采用 LF)
    const le = '\n';
    const wrappedRules = `${START_MARKER}\n${rulesBody.trim()}\n${END_MARKER}`;
    newContent = wrappedRules + le;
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

// 支持的 Agent 配置文件映射
const AGENT_FILE_MAP = {
  cursor: ['.cursorrules'],
  claude: ['CLAUDE.md'],
  copilot: ['.github/copilot-instructions.md'],
  windsurf: ['.windsurfrules']
};

/**
 * 执行多 Agent 规则接入
 * @param {Object} options
 * @param {string} options.agent - 'cursor' | 'claude' | 'copilot' | 'windsurf' | 'all'
 * @param {string} options.targetDir - 目标工程物理路径
 * @param {boolean} options.dryRun - 是否演练模式
 * @returns {Array<{ agent: string, relativePath: string, fullPath: string, result: Object }>}
 */
function initAgent(options = {}) {
  const agentChoice = (options.agent || 'all').toLowerCase();
  const targetDir = path.resolve(options.targetDir || MDSS_ROOT_DIR);
  const dryRun = Boolean(options.dryRun);

  let targetAgents = [];
  if (agentChoice === 'all') {
    // 全量接入：处理 AGENT_FILE_MAP 中定义的全部标准支持 Agent
    targetAgents = Object.keys(AGENT_FILE_MAP);
  } else if (AGENT_FILE_MAP[agentChoice]) {
    targetAgents = [agentChoice];
  } else {
    throw new Error(`不支持的 agent 类型: "${options.agent}"。可选值: ${Object.keys(AGENT_FILE_MAP).join(', ')}, all`);
  }

  const rulesBody = generateRulesContent(targetDir);
  const executionResults = [];

  for (const ag of targetAgents) {
    const relFiles = AGENT_FILE_MAP[ag];
    for (const relFile of relFiles) {
      const fullPath = path.join(targetDir, relFile);
      const res = injectRulesToFile(fullPath, rulesBody, dryRun);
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
        options.errorMessage = `参数 ${arg} 缺少取值 (可选: ${Object.keys(AGENT_FILE_MAP).join('|')}|all)`;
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
  node scripts/init-agent.js [--agent cursor|claude|copilot|windsurf|all] [--target <dir>] [--help] [--dry-run]

参数说明:
  --agent, -a    指定接入的目标 Agent 类型 (默认: all)
                 可选值:
                   - cursor   : 注入 .cursorrules
                   - claude   : 注入 CLAUDE.md
                   - copilot  : 注入 .github/copilot-instructions.md
                   - windsurf : 注入 .windsurfrules
                   - all      : 同时注入全部支持的标准 Agent
  --target, -t   指定目标工程根目录 (默认: MDSS 根目录)
  --dry-run      演练模式，仅预览变更，不实际写盘
  --help, -h     查看帮助信息

特性:
  1. 标记隔离 (Marker Isolation): 自动识别 <!-- MDSS-RULES-START --> 与 <!-- MDSS-RULES-END -->，
     绝不覆盖或破坏开发者已有的私人规则。
  2. 严格幂等: 多次重复运行不会产生重复内容或多余换行。
  3. 换行自适应: 智能适配 Windows (CRLF) 与 Unix (LF) 换行格式。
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
