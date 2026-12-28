#!/usr/bin/env node
/**
 * MDSS 受控回流导出工具（方向 B：MDSS -> 宿主业务前端仓库 PR 交接包）
 *
 * 原则：
 *   - 绝不静默直写宿主业务仓库；始终输出宿主规范 4 件套供发起人确认后提常规 PR
 *   - 自动检测官方 Storybook 同名组件冲突，避免重复造轮子
 *   - 自动梳理 MDSS 内部导入路径、human 锁定 Token 差异、宿主工程规范红线与 PR 合入后收口命令
 *
 * 用法：
 *   node scripts/export-to-host.js <source-tsx-file> --product <id> \
 *     [--name <ComponentName>] \
 *     [--tier atom|common|module|page] \
 *     [--out <output-dir>] \
 *     [--products-root <dir>] \
 *     [--json]
 */

const fs = require('fs');
const path = require('path');
const { sanitizeText } = require('./lib/sanitize-probe');

const ROOT = path.resolve(__dirname, '..');
const DEFAULT_PRODUCTS_ROOT = path.join(ROOT, 'products');

const TIER_CONFIG = {
  atom: {
    label: '原子基础组件 (Atoms)',
    storyPrefix: 'Atoms',
    suggestedDir: (name) => `common/components/atoms/${name}/`,
    reviewers: '设计系统 Owner + 设计师',
    ruleOfThreeNote: '原子层改动影响全站视觉一致性，必须与设计规范和官方 Token 严格对齐。',
  },
  common: {
    label: '跨模块通用业务组件 (Common)',
    storyPrefix: 'Common',
    suggestedDir: (name) => `common/components/${name}/`,
    reviewers: '前端公共组件 CODEOWNERS',
    ruleOfThreeNote: '须满足三次法则（已在 >= 2 个独立页面/场景验证可复用，且 API 抽象清晰无业务硬编码）。',
  },
  module: {
    label: '领域业务区块 (Modules)',
    storyPrefix: 'Modules',
    suggestedDir: (name) => `modules/<domain>/components/${name}/`,
    reviewers: '对应业务线前端负责人',
    ruleOfThreeNote: '先沉淀在业务领域 modules/ 下迭代验证；待跨 2~3 个模块复用时再晋升至 common/components/。',
  },
  page: {
    label: '业务页面 (Pages)',
    storyPrefix: 'Pages',
    suggestedDir: (name) => `pages/${toKebabCase(name)}/`,
    reviewers: '对应业务线前端负责人 + 产品/设计师',
    ruleOfThreeNote: '页面级交付物直接合入目标业务路由目录，不进入公共组件库。',
  },
};

function readJsonSafe(filePath, fallback = null) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function toKebabCase(str) {
  return String(str || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[_\s]+/g, '-')
    .replace(/[^a-zA-Z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase() || 'component';
}

function toPascalCase(str) {
  const parts = String(str || '')
    .replace(/\.[^.]+$/, '')
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean);
  if (parts.length === 0) return 'ExportedComponent';
  return parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('');
}

function normalizeForMatch(name) {
  return String(name || '')
    .replace(/^(Product|Repo|Official|Host|Custom)/i, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
}

function getNestedValue(obj, dotPath) {
  if (!obj || typeof obj !== 'object' || !dotPath) return undefined;
  const parts = String(dotPath).split('.');
  let cur = obj;
  for (const key of parts) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = cur[key];
  }
  return cur;
}

/**
 * 解析源 TSX/JSX 文件：主导出组件名、Props 定义、导入清单与基础合规扫描
 */
function analyzeSourceComponent(sourceCode, sourceFilePath, productId, explicitName) {
  const exportsFound = [];
  const fnRe = /export\s+(?:default\s+)?function\s+([A-Z][A-Za-z0-9_]*)\b/g;
  const constRe = /export\s+const\s+([A-Z][A-Za-z0-9_]*)\b(?:\s*:|\s*=)/g;
  const defaultIdentRe = /export\s+default\s+([A-Z][A-Za-z0-9_]*)\s*;/g;

  let m;
  while ((m = fnRe.exec(sourceCode)) !== null) exportsFound.push(m[1]);
  while ((m = constRe.exec(sourceCode)) !== null) exportsFound.push(m[1]);
  while ((m = defaultIdentRe.exec(sourceCode)) !== null) exportsFound.push(m[1]);

  const uniqueExports = Array.from(new Set(exportsFound));
  const componentName = explicitName || uniqueExports[0] || toPascalCase(path.basename(sourceFilePath));

  // 提取 Props 接口/类型名与字段
  const propsList = [];
  const propsBlockRe = /(?:export\s+)?(?:interface|type)\s+([A-Za-z0-9_]*Props)\s*(?:extends\s+[^{=]+)?(?:=\s*)?\{([\s\S]*?)\n\}/g;
  let propsTypeName = null;
  while ((m = propsBlockRe.exec(sourceCode)) !== null) {
    if (!propsTypeName || m[1].toLowerCase().includes(componentName.toLowerCase())) {
      propsTypeName = m[1];
    }
    const body = m[2];
    const fieldRe = /^\s*(?:readonly\s+)?([a-zA-Z_][a-zA-Z0-9_]*)(\?)?\s*:\s*([^;\n]+)/gm;
    let fm;
    while ((fm = fieldRe.exec(body)) !== null) {
      propsList.push({
        name: fm[1],
        optional: Boolean(fm[2]),
        type: fm[3].trim().replace(/,$/, ''),
      });
    }
  }

  // 解析全部 import 语句
  const imports = [];
  const mdssInternalImports = [];
  const crossProductImports = [];
  const importRe = /^import\s+[\s\S]*?\s+from\s+['"]([^'"]+)['"]\s*;?/gm;
  while ((m = importRe.exec(sourceCode)) !== null) {
    const spec = m[1];
    const line = m[0];
    imports.push({ specifier: spec, statement: line });

    // 检测跨产品导入
    const otherProdMatch = spec.match(/products\/([a-z0-9-]+)\//i);
    if (otherProdMatch && otherProdMatch[1] !== productId) {
      crossProductImports.push({ specifier: spec, otherProduct: otherProdMatch[1] });
    }

    // 检测 MDSS 内部路径（相对路径指向 workbench/、../components/、../blocks/、core/ 等）
    if (
      spec.includes('workbench/src/lib/utils') ||
      spec.includes('core/components-kit') ||
      /^\.\.\/(?:components|blocks|generated|templates)\//.test(spec) ||
      /^\.\.\/\.\.\/(?:products|core)\//.test(spec)
    ) {
      let suggestion = '替换为宿主项目对应模块路径（如 @/components/... 或 @/lib/utils）';
      if (spec.includes('workbench/src/lib/utils')) {
        suggestion = '替换为宿主项目的类名合并工具（如 @/utils/cn 或 clsx / classnames）';
      } else if (spec.includes('components/primitives') || spec.includes('components/forms')) {
        suggestion = '替换为宿主官方原子组件（如 @components/atoms/*，见官方 Storybook）';
      } else if (spec.includes('components/product-icons') || spec.includes('components/brand-logo')) {
        suggestion = '替换为宿主官方图标体系或 Brand Logo 组件';
      } else if (spec.includes('blocks/app-shell')) {
        suggestion = '移除 MDSS 壳层包裹，接入宿主路由 Layout';
      }
      mdssInternalImports.push({ specifier: spec, suggestion });
    }
  }

  // 简单检测裸写 Hex 色值（排除常见注释与纯黑白/透明）
  const hexMatches = sourceCode.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  const rawHexValues = Array.from(new Set(hexMatches));

  return {
    componentName,
    allExports: uniqueExports,
    propsTypeName,
    props: propsList.slice(0, 30),
    imports,
    mdssInternalImports,
    crossProductImports,
    rawHexValues,
  };
}

/**
 * 在官方 Storybook 目录中检测同名 / 近名组件，避免重复造轮子
 */
function findOfficialOverlap(componentName, storybookCatalog) {
  if (!storybookCatalog || !Array.isArray(storybookCatalog.components)) return [];
  const targetNorm = normalizeForMatch(componentName);
  const targetLower = String(componentName || '').toLowerCase();
  const hits = [];

  for (const comp of storybookCatalog.components) {
    const cName = String(comp.name || '');
    const cNorm = normalizeForMatch(cName);
    const cLower = cName.toLowerCase();
    if (
      (targetLower && cLower === targetLower) ||
      (targetNorm && targetNorm.length >= 3 && cNorm === targetNorm)
    ) {
      hits.push({
        title: comp.title,
        name: comp.name,
        zhName: comp.zhName || '',
        category: comp.category || '',
        importPath: comp.importPath || '',
        componentPath: comp.componentPath || '',
        iframeUrl: comp.defaultStoryUrl || comp.defaultIframeUrl || comp.iframeUrl || '',
        docsDescription: comp.docsDescription || '',
      });
    }
  }
  return hits;
}

/**
 * 收集 human 锁定 Token 与 driftWarnings，生成 token-diff.md 内容
 */
function buildTokenDiffMarkdown({ productId, manifest, tokens, repoProfile }) {
  const provenance = (manifest && manifest.provenance) || {};
  const humanKeys = Object.entries(provenance)
    .filter(([, level]) => level === 'human')
    .map(([key]) => key);

  const mappedDetails = (repoProfile && repoProfile.mappedTokenDetails) || [];
  const rawTokensObj = (repoProfile && repoProfile.rawTokens) || {};
  const rawTokenCount = Array.isArray(rawTokensObj)
    ? rawTokensObj.length
    : (rawTokensObj && typeof rawTokensObj === 'object' ? Object.keys(rawTokensObj).length : 0);
  const driftWarnings = (repoProfile && Array.isArray(repoProfile.driftWarnings) ? repoProfile.driftWarnings : []);
  const styleFiles = (repoProfile && repoProfile.styleFiles) || [];

  const findMappedDetail = (tokenKey) => {
    if (Array.isArray(mappedDetails)) {
      const leaf = tokenKey.split('.').pop();
      return mappedDetails.find(
        (d) => d && (d.tokenPath === tokenKey || d.slot === tokenKey || d.token === leaf || d.cssVar === leaf)
      );
    }
    if (mappedDetails && typeof mappedDetails === 'object') {
      return mappedDetails[tokenKey] || mappedDetails[tokenKey.split('.').pop()] || mappedDetails[tokenKey.replace(/^colors\./, '')];
    }
    return null;
  };

  const lines = [
    `# Token 差异与宿主样式回流补丁建议（\`${productId}\`）`,
    '',
    '> 本文件由 `scripts/export-to-host.js` 自动生成。若本次仅回流组件/区块且未改动设计 Token，可跳过样式文件修改。',
    '',
  ];

  lines.push('## 1. 人工锁定 Token（`provenance === "human"`）');
  lines.push('');
  if (humanKeys.length === 0) {
    lines.push('- 当前产品档案中无人工锁定（`human`）的 Token 覆盖项。');
  } else {
    lines.push('| MDSS Token 路径 | 当前值 | 宿主样式变量映射建议 |');
    lines.push('|---|---|---|');
    for (const key of humanKeys) {
      const currentVal = getNestedValue(tokens, key);
      const valStr = currentVal !== undefined
        ? (typeof currentVal === 'object' ? JSON.stringify(currentVal) : String(currentVal))
        : '(未在 tokens.json 找到具体值)';
      const mapped = findMappedDetail(key);
      const hostRef = mapped
        ? `\`${mapped.rawName || mapped.rawKey || mapped.sourceVar || mapped.varName || key}\` (${mapped.sourceFile || mapped.file || '宿主样式文件'})`
        : '请对照宿主 `styles/globals.scss` / `tailwind.config.*` 对应语义变量更新';
      lines.push(`| \`${key}\` | \`${valStr}\` | ${hostRef} |`);
    }
  }
  lines.push('');

  lines.push('## 2. 双源漂移告警（`repo-profile.json#driftWarnings`）');
  lines.push('');
  if (driftWarnings.length === 0) {
    lines.push('- 当前无仓库源码（`official`）与线上实测（`measured`）/ 人工锁定（`human`）的色差或 Token 漂移告警。');
  } else {
    for (const w of driftWarnings) {
      const msg = typeof w === 'string' ? w : `${w.tokenPath || w.token || w.key || 'token'}: ${w.message || JSON.stringify(w)}`;
      lines.push(`- ${msg}`);
    }
  }
  lines.push('');

  if (styleFiles.length > 0 || rawTokenCount > 0) {
    lines.push('## 3. 宿主样式真源文件参考');
    lines.push('');
    if (styleFiles.length > 0) {
      lines.push(`- 探测到的宿主样式文件：${styleFiles.slice(0, 8).map((f) => `\`${f}\``).join('、')}`);
    }
    if (rawTokenCount > 0) {
      lines.push(`- 已提取宿主原始样式变量数：${rawTokenCount} 个（完整映射见 \`products/${productId}/source/repo-profile.json\`）。`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * 生成带宿主交接注释的组件 TSX 源码
 */
function buildHostComponentTsx({ sourceCode, sourceFilePath, productId, tierInfo, analysis, officialOverlaps, repoProfile }) {
  const relSource = path.relative(ROOT, sourceFilePath).replace(/\\/g, '/');
  const headerLines = [
    '/**',
    ` * [MDSS Host Handoff] ${analysis.componentName}`,
    ` * - 来源产物: ${relSource}`,
    ` * - 所属产品档案: ${productId}`,
    ` * - 建议资产层级: ${tierInfo.label}`,
    ` * - 建议宿主落点: ${tierInfo.suggestedDir(analysis.componentName)}`,
  ];
  if (repoProfile && repoProfile.compositeStackLabel) {
    headerLines.push(` * - 宿主目标技术栈: ${repoProfile.compositeStackLabel}`);
  }
  if (officialOverlaps.length > 0) {
    headerLines.push(
      ` * - [注意] 官方 Storybook 已存在同名/近名组件: ${officialOverlaps.map((o) => `${o.title} (${o.componentPath || o.importPath})`).join('; ')}`
    );
    headerLines.push(' *   建议优先在官方现有组件上扩展变体/Props，避免重复新建！');
  }
  if (analysis.mdssInternalImports.length > 0) {
    headerLines.push(' * - 待替换为宿主路径的 MDSS 内部导入:');
    for (const item of analysis.mdssInternalImports) {
      headerLines.push(` *     * "${item.specifier}" -> ${item.suggestion}`);
    }
  }
  headerLines.push(' */');

  // 为 MDSS 内部导入行追加行尾 TODO 提醒（不破坏原有代码语义）
  let annotatedCode = sourceCode;
  for (const item of analysis.mdssInternalImports) {
    const escaped = item.specifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const lineRe = new RegExp(`(from\\s+['"]${escaped}['"]\\s*;?)`, 'g');
    annotatedCode = annotatedCode.replace(lineRe, `$1 // TODO(host-handoff): ${item.suggestion}`);
  }

  return `${headerLines.join('\n')}\n\n${annotatedCode.trimEnd()}\n`;
}

/**
 * 生成标准 CSF3 格式 Storybook 故事文件（含五态矩阵模板）
 */
function buildCsf3StoryTsx({ analysis, tierInfo, productId, manifest }) {
  const { componentName, props } = analysis;
  const storyTitle = `${tierInfo.storyPrefix}/${componentName}`;
  const productName = (manifest && manifest.name) || productId;
  const hasNamedExport = analysis.allExports.includes(componentName);
  const importLine = hasNamedExport
    ? `import { ${componentName} } from './${componentName}';`
    : `import ${componentName} from './${componentName}';`;

  // 为必填 Props 构造安全默认占位参数注释
  const requiredProps = props.filter((p) => !p.optional && p.name !== 'children' && p.name !== 'className');
  const defaultArgsComment = requiredProps.length > 0
    ? `    // 请按业务场景补充必填 Props: ${requiredProps.map((p) => `${p.name}: ${p.type}`).join(', ')}\n`
    : '';

  return `import type { Meta, StoryObj } from '@storybook/react';
${importLine}

const meta: Meta<typeof ${componentName}> = {
  title: '${storyTitle}',
  component: ${componentName},
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          '由 MDSS（${productName} / ${productId}）受控导出回流。请接入宿主真实数据模型并补全业务状态用例后再合入主分支。',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof ${componentName}>;

/** 默认正常态 */
export const Default: Story = {
  args: {
${defaultArgsComment}  } as any,
};

/** 异步加载中骨架屏 / Loading 态 */
export const Loading: Story = {
  args: {
    ...Default.args,
    // loading: true,
  } as any,
};

/** 无数据 / 筛选无结果空状态 */
export const Empty: Story = {
  args: {
    ...Default.args,
    // data: [],
  } as any,
};

/** 接口异常 / 校验失败错误态 */
export const Error: Story = {
  args: {
    ...Default.args,
    // error: '加载失败，请稍后重试',
  } as any,
};

/** 禁用 / 只读权限受限态 */
export const Disabled: Story = {
  args: {
    ...Default.args,
    // disabled: true,
  } as any,
};
`;
}

/**
 * 生成面向业务仓 CODEOWNERS 的 PR-HANDOFF.md
 */
function buildPrHandoffMarkdown({
  productId,
  manifest,
  repoProfile,
  storybookCatalog,
  tier,
  tierInfo,
  analysis,
  officialOverlaps,
  sourceFilePath,
  outputFiles,
}) {
  const productName = (manifest && manifest.name) || productId;
  const relSource = path.relative(ROOT, sourceFilePath).replace(/\\/g, '/');
  const targetDir = tierInfo.suggestedDir(analysis.componentName);
  const externalSbUrl = (manifest && manifest.externalStorybookUrl) || (storybookCatalog && storybookCatalog.storybookUrl) || '';

  const lines = [
    `# PR Handoff: 将 \`${analysis.componentName}\` 回流至宿主前端仓库`,
    '',
    '> 本交接包由 `scripts/export-to-host.js` 生成，遵循 MDSS **三层决策权回流治理流程**（AI 发现与提案 → 发起人确认 → 宿主仓 `CODEOWNERS` 常规 PR 裁决），MDSS 绝不静默直写宿主仓库。',
    '',
  ];

  if (officialOverlaps.length > 0) {
    lines.push('> [!WARNING]');
    lines.push(`> **官方 Storybook 同名/近名组件预警**：官方真源中已存在以下高度相关组件，请优先评估**扩展现有组件变体/Props**，切勿直接新建重复组件造成设计系统碎片化！`);
    for (const hit of officialOverlaps) {
      const zh = hit.zhName ? `（${hit.zhName}）` : '';
      const pathHint = hit.componentPath || hit.importPath || '';
      const link = hit.iframeUrl ? ` | [Storybook 预览](${hit.iframeUrl})` : '';
      lines.push(`> - **${hit.title}**${zh} — \`${pathHint}\`${link}`);
    }
    lines.push('');
  }

  lines.push('## 1. 交付资产概览');
  lines.push('');
  lines.push('| 项目 | 内容 |');
  lines.push('|---|---|');
  lines.push(`| 组件名称 | \`${analysis.componentName}\` |`);
  lines.push(`| 所属产品档案 | ${productName} (\`${productId}\`) |`);
  lines.push(`| 资产层级 (\`--tier\`) | \`${tier}\` — ${tierInfo.label} |`);
  lines.push(`| 建议宿主落点目录 | \`${targetDir}\` |`);
  lines.push(`| 建议审批角色 | **${tierInfo.reviewers}** |`);
  lines.push(`| 来源文件 | \`${relSource}\` |`);
  if (repoProfile && repoProfile.compositeStackLabel) {
    lines.push(`| 宿主目标技术栈 | ${repoProfile.compositeStackLabel} |`);
  }
  if (externalSbUrl) {
    lines.push(`| 官方 Storybook 真源 | ${externalSbUrl} |`);
  }
  lines.push('');

  lines.push('### 本次导出 4 件套清单');
  lines.push('');
  for (const f of outputFiles) {
    lines.push(`- \`${path.basename(f)}\``);
  }
  lines.push('');

  lines.push('## 2. 三层决策权与三次法则（Rule of Three）自检清单');
  lines.push('');
  lines.push(`> **层级晋升说明**：${tierInfo.ruleOfThreeNote}`);
  lines.push('');
  lines.push('- [ ] **第 1 层（AI 发现与提案）**：已确认该组件属于官方库缺件、跨页复用候选或经确认的视觉升级');
  lines.push('- [ ] **第 2 层（需求发起人确认）**：设计师 / PM / 研发已明确确认值得沉淀，而非一次性实验草稿');
  lines.push('- [ ] **三次法则核验**：若落点为 `common/components/` 或 `atoms/`，已确认在至少 2~3 个独立业务场景复用');
  lines.push('- [ ] **第 3 层（宿主仓 CODEOWNERS 评审）**：已替换为宿主真实依赖/API，通过宿主 ESLint / TypeScript / Storybook Build 检查');
  lines.push('');

  lines.push('## 3. 代码接入与合规自检提示');
  lines.push('');
  if (analysis.crossProductImports.length > 0) {
    lines.push('- **[阻断级警告]** 检测到疑似跨产品导入，合入前必须彻底清除：');
    for (const cp of analysis.crossProductImports) {
      lines.push(`  - \`${cp.specifier}\`（引用了其他产品 \`${cp.otherProduct}\`）`);
    }
  } else {
    lines.push('- [x] 跨产品隔离检查通过（未引用其他产品档案路径）。');
  }

  if (analysis.mdssInternalImports.length > 0) {
    lines.push(`- [ ] **待替换的 MDSS 内部导入（共 ${analysis.mdssInternalImports.length} 处）**：`);
    for (const item of analysis.mdssInternalImports) {
      lines.push(`  - \`${item.specifier}\` → ${item.suggestion}`);
    }
  } else {
    lines.push('- [x] 未发现 MDSS 内部相对路径导入。');
  }

  if (analysis.rawHexValues.length > 0) {
    lines.push(`- [ ] 源码中检测到 ${analysis.rawHexValues.length} 个字面 Hex 色值（${analysis.rawHexValues.slice(0, 6).join(', ')}），请确认是否应替换为宿主语义 Token / CSS 变量。`);
  } else {
    lines.push('- [x] 未检测到裸写 Hex 色值。');
  }
  lines.push('');

  const docsHints = repoProfile && repoProfile.docsHints;
  if (docsHints) {
    if (typeof docsHints === 'string' && docsHints.trim()) {
      lines.push('## 4. 宿主仓库工程规范红线摘录（来自 `repo-profile.json#docsHints`）');
      lines.push('');
      lines.push('```markdown');
      lines.push(docsHints.trim().slice(0, 1500));
      lines.push('```');
      lines.push('');
    } else if (typeof docsHints === 'object' && (docsHints.detected || (Array.isArray(docsHints.highlights) && docsHints.highlights.length > 0))) {
      lines.push('## 4. 宿主仓库工程规范红线摘录（来自 `repo-profile.json#docsHints`）');
      lines.push('');
      if (Array.isArray(docsHints.files) && docsHints.files.length > 0) {
        lines.push(`- 来源文档：${docsHints.files.map((f) => `\`${f}\``).join('、')}`);
      }
      if (Array.isArray(docsHints.highlights) && docsHints.highlights.length > 0) {
        for (const h of docsHints.highlights.slice(0, 12)) {
          const text = typeof h === 'string' ? h : (h.text || h.excerpt || JSON.stringify(h));
          lines.push(`- ${String(text).trim()}`);
        }
      }
      lines.push('');
    }
  }

  // 拼装 PR 合入后的反向收口命令
  const repoUrl = (repoProfile && (repoProfile.canonicalUrl || repoProfile.repoUrl || repoProfile.repo)) || '<host-repo-url-or-path>';
  const refArg = repoProfile && repoProfile.ref ? ` \\\n  --ref ${repoProfile.ref}` : '';
  const subpathArg = repoProfile && repoProfile.subpath ? ` \\\n  --subpath ${repoProfile.subpath}` : '';
  const sbArg = externalSbUrl ? ` \\\n  --storybook-url ${externalSbUrl}` : '';

  lines.push('## 5. PR 合入后反向收口命令（CI 刷新官方 Storybook 后执行）');
  lines.push('');
  lines.push('当本 PR 经 `CODEOWNERS` 评审合入宿主主分支、CI 自动构建发布最新官方 Storybook 后，在 MDSS 中执行以下命令完成闭环收口（MDSS 将自动识别新组件、标记 `promotedToOfficial` 并消除相关 `driftWarnings`）：');
  lines.push('');
  lines.push('```bash');
  lines.push(`node scripts/scan-repo.js \\`);
  lines.push(`  --repo ${repoUrl}${refArg}${subpathArg}${sbArg} \\`);
  lines.push(`  --deep --sync-product ${productId}`);
  lines.push('```');
  lines.push('');

  return lines.join('\n');
}

/**
 * 核心导出 API（可供 CLI 与单测直接调用）
 */
function exportToHost(opts = {}) {
  const sourceFile = opts.sourceFile ? path.resolve(opts.sourceFile) : '';
  const productId = String(opts.product || '').trim();
  const tier = String(opts.tier || 'module').toLowerCase();
  const productsRoot = opts.productsRoot ? path.resolve(opts.productsRoot) : DEFAULT_PRODUCTS_ROOT;

  if (!sourceFile || !fs.existsSync(sourceFile)) {
    throw new Error(`源组件文件不存在: ${opts.sourceFile || '(未提供)'}`);
  }
  if (!productId) {
    throw new Error('缺少必需参数 --product <id>');
  }
  if (!TIER_CONFIG[tier]) {
    throw new Error(`不支持的 --tier 值: ${tier}，可选值为 atom | common | module | page`);
  }

  const packDir = path.join(productsRoot, productId);
  if (!fs.existsSync(packDir)) {
    throw new Error(`产品档案目录不存在: ${packDir}`);
  }

  const manifest = readJsonSafe(path.join(packDir, 'manifest.json'), { id: productId, name: productId });
  const tokens = readJsonSafe(path.join(packDir, 'tokens.json'), {});
  const repoProfile = readJsonSafe(path.join(packDir, 'source', 'repo-profile.json'), null);
  const storybookCatalog = readJsonSafe(path.join(packDir, 'source', 'storybook-catalog.json'), null);

  const sourceCode = fs.readFileSync(sourceFile, 'utf8');
  const analysis = analyzeSourceComponent(sourceCode, sourceFile, productId, opts.name || '');
  const tierInfo = TIER_CONFIG[tier];
  const officialOverlaps = findOfficialOverlap(analysis.componentName, storybookCatalog);

  const kebab = toKebabCase(analysis.componentName);
  const outDir = opts.out
    ? path.resolve(opts.out)
    : path.join(ROOT, 'output', productId, 'handoff', kebab);

  fs.mkdirSync(outDir, { recursive: true });

  const componentOutPath = path.join(outDir, `${analysis.componentName}.tsx`);
  const storyOutPath = path.join(outDir, `${analysis.componentName}.stories.tsx`);
  const tokenDiffOutPath = path.join(outDir, 'token-diff.md');
  const prHandoffOutPath = path.join(outDir, 'PR-HANDOFF.md');
  const outputFiles = [componentOutPath, storyOutPath, tokenDiffOutPath, prHandoffOutPath];

  const componentTsx = buildHostComponentTsx({
    sourceCode,
    sourceFilePath: sourceFile,
    productId,
    tierInfo,
    analysis,
    officialOverlaps,
    repoProfile,
  });
  const storyTsx = buildCsf3StoryTsx({ analysis, tierInfo, productId, manifest });
  const tokenDiffMd = buildTokenDiffMarkdown({ productId, manifest, tokens, repoProfile });
  const prHandoffMd = buildPrHandoffMarkdown({
    productId,
    manifest,
    repoProfile,
    storybookCatalog,
    tier,
    tierInfo,
    analysis,
    officialOverlaps,
    sourceFilePath: sourceFile,
    outputFiles,
  });

  // 零凭据泄露兜底脱敏写入（对文档类 md 文件做敏感凭据脱敏）
  fs.writeFileSync(componentOutPath, componentTsx, 'utf8');
  fs.writeFileSync(storyOutPath, storyTsx, 'utf8');
  fs.writeFileSync(tokenDiffOutPath, sanitizeText(tokenDiffMd), 'utf8');
  fs.writeFileSync(prHandoffOutPath, sanitizeText(prHandoffMd), 'utf8');

  return {
    productId,
    componentName: analysis.componentName,
    tier,
    suggestedHostDir: tierInfo.suggestedDir(analysis.componentName),
    reviewers: tierInfo.reviewers,
    outDir,
    files: {
      component: componentOutPath,
      story: storyOutPath,
      tokenDiff: tokenDiffOutPath,
      prHandoff: prHandoffOutPath,
    },
    officialOverlaps,
    officialOverlapWarning: officialOverlaps.length > 0
      ? `官方 Storybook 已存在同名/近名组件 (${officialOverlaps.map((o) => o.title).join(', ')})，建议优先扩展现有变体而非重复新建。`
      : null,
    mdssInternalImportsCount: analysis.mdssInternalImports.length,
    crossProductImportsCount: analysis.crossProductImports.length,
    rawHexCount: analysis.rawHexValues.length,
  };
}

function parseCliArgs(argv) {
  const opts = {
    sourceFile: '',
    product: '',
    name: '',
    tier: 'module',
    out: '',
    productsRoot: '',
    json: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--product' && argv[i + 1]) {
      opts.product = argv[++i];
    } else if (arg === '--name' && argv[i + 1]) {
      opts.name = argv[++i];
    } else if (arg === '--tier' && argv[i + 1]) {
      opts.tier = argv[++i];
    } else if (arg === '--out' && argv[i + 1]) {
      opts.out = argv[++i];
    } else if (arg === '--products-root' && argv[i + 1]) {
      opts.productsRoot = argv[++i];
    } else if (arg === '--json') {
      opts.json = true;
    } else if (arg === '-h' || arg === '--help') {
      opts.help = true;
    } else if (!arg.startsWith('--') && !opts.sourceFile) {
      opts.sourceFile = arg;
    }
  }
  return opts;
}

function printUsage() {
  console.log(`用法:
  node scripts/export-to-host.js <source-tsx-file> --product <id> [选项]

选项:
  --product <id>           目标产品档案 ID（必填）
  --name <ComponentName>   显式指定导出的组件名（默认自动解析主导出名）
  --tier <level>           资产层级: atom | common | module | page（默认 module）
  --out <dir>              自定义导出目录（默认 output/<id>/handoff/<kebab-name>/）
  --products-root <dir>    自定义产品档案根目录（用于沙箱验证）
  --json                   输出机器可读 JSON 摘要`);
}

if (require.main === module) {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help || !opts.sourceFile) {
    printUsage();
    process.exit(opts.help ? 0 : 1);
  }
  try {
    const result = exportToHost(opts);
    if (opts.json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(`✅ 受控回流交接包已生成（${result.componentName} / tier=${result.tier}）`);
      console.log(`   输出目录: ${result.outDir}`);
      console.log(`   建议宿主落点: ${result.suggestedHostDir}（审批人: ${result.reviewers}）`);
      console.log(`   4 件套文件:`);
      console.log(`     - ${path.basename(result.files.component)}`);
      console.log(`     - ${path.basename(result.files.story)}`);
      console.log(`     - ${path.basename(result.files.tokenDiff)}`);
      console.log(`     - ${path.basename(result.files.prHandoff)}`);
      if (result.officialOverlapWarning) {
        console.log(`   ⚠️  ${result.officialOverlapWarning}`);
      }
      if (result.mdssInternalImportsCount > 0) {
        console.log(`   ℹ️  检测到 ${result.mdssInternalImportsCount} 处 MDSS 内部导入，已在组件与 PR-HANDOFF.md 中标注替换建议。`);
      }
      if (result.crossProductImportsCount > 0) {
        console.log(`   ❌ 检测到 ${result.crossProductImportsCount} 处跨产品导入，请在提 PR 前务必清除！`);
      }
    }
  } catch (err) {
    console.error(`❌ 导出失败: ${err.message}`);
    process.exit(1);
  }
}

module.exports = {
  exportToHost,
  analyzeSourceComponent,
  findOfficialOverlap,
  TIER_CONFIG,
};
