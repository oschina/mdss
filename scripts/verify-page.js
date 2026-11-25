#!/usr/bin/env node

/**
 * MDSS Verify Page — 页面级静态与“防 AI 廉价感”自动质检员
 * ============================================================
 * 纯原生 Node.js（零第三方依赖）。
 * 面向 Agent 产出的目标业务页面（TSX / JSX / HTML），动态加载通用底座
 * 与目标产品档案的 check-manifest.json，输出带精准行号与修复建议的报告：
 *   - P0（阻断级）：多 Primary 按钮、AI 廉价双色渐变、Emoji 充当图标、
 *                   假指标/Lorem 占位文案、幽灵 CSS 变量、错版/非法 Tailwind 类名
 *   - P1（建议级）：硬编码原始 Tailwind 色阶、内联裸 Hex 色值、
 *                   数据列表页缺失骨架屏/空状态提示
 */

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..');
const PRIMITIVES_CSS = path.join(REPO_ROOT, '01-primitives', 'primitives.css');
const SEMANTIC_CSS = path.join(REPO_ROOT, '02-semantic', 'semantic.css');

const SLOP_EMOJI_RE = /[✨🚀🎯⚡🔥💡📈🎨🛡️🌟💪🎉👋🙌✅⭐🏆]/u;
const FAKE_COPY_PATTERNS = [
  { re: /\blorem\s+ipsum\b/i, label: 'Lorem ipsum 占位文案' },
  { re: /\bplaceholder\s+text\b/i, label: 'Placeholder text 占位文案' },
  { re: /\bsample\s+content\b/i, label: 'Sample content 占位文案' },
  { re: /\bfeature\s+(one|two|three|1|2|3)\b/i, label: 'Feature one/two/three 模板占位词' },
  { re: /\b(?:10|100)[x×]\s+(?:faster|better|easier)\b/i, label: '编造夸大指标 (10x/100x faster)' },
  { re: /\b99\.9+%\s+uptime\b/i, label: '编造夸大指标 (99.9%+ uptime)' },
];

const SLOP_GRADIENT_RE =
  /bg-gradient-to-[a-z]+\s+[^"'`]*(?:from-(?:purple|violet|indigo)-\d+[^"'`]*to-(?:blue|pink|fuchsia|cyan)-\d+|from-(?:blue|sky)-\d+[^"'`]*to-(?:cyan|teal|indigo|purple)-\d+)|linear-gradient\([^)]*(?:purple|violet|#6366f1|#4f46e5|#8b5cf6|#a855f7)/i;

const INVALID_TW_RE = /\b(py-0\.2|px-0\.2|shadow-2xs|shadow-xs)\b/;

const HARDCODED_TW_COLOR_RE =
  /\b(?:bg|text|border|ring|from|to|via|divide|fill|stroke)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-[0-9]{2,3}\b/g;

function loadAllowedTokens(productId = 'moark', repoRoot = REPO_ROOT) {
  const pool = new Set();

  // 1. 加载基元 CSS 变量
  const primPath = path.join(repoRoot, '01-primitives', 'primitives.css');
  if (fs.existsSync(primPath)) {
    const raw = fs.readFileSync(primPath, 'utf8');
    for (const m of raw.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)) {
      pool.add(m[1]);
    }
  }

  // 2. 加载指定产品档案的 check-manifest.json（优先）或回退全局 semantic.css
  const checkManifestPath = path.join(repoRoot, 'products', productId, 'generated', 'check-manifest.json');
  if (fs.existsSync(checkManifestPath)) {
    const cm = JSON.parse(fs.readFileSync(checkManifestPath, 'utf8'));
    (cm.allowedSemanticTokens || cm.allowedTokens || []).forEach((t) => pool.add(t));
  } else {
    const semPath = path.join(repoRoot, '02-semantic', 'semantic.css');
    if (fs.existsSync(semPath)) {
      const raw = fs.readFileSync(semPath, 'utf8');
      for (const m of raw.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)) {
        pool.add(m[1]);
      }
    }
  }

  return pool;
}

function stripBlockComments(line, state) {
  let out = '';
  let i = 0;
  while (i < line.length) {
    if (state.inComment) {
      const end = line.indexOf('*/', i);
      if (end === -1) return out;
      state.inComment = false;
      i = end + 2;
    } else {
      const start = line.indexOf('/*', i);
      const sl = line.indexOf('//', i);
      if (sl !== -1 && (start === -1 || sl < start)) {
        // 避免误伤 https://
        if (sl > 0 && line[sl - 1] === ':') {
          out += line.slice(i, sl + 2);
          i = sl + 2;
          continue;
        }
        out += line.slice(i, sl);
        return out;
      }
      if (start === -1) {
        out += line.slice(i);
        return out;
      }
      out += line.slice(i, start);
      state.inComment = true;
      i = start + 2;
    }
  }
  return out;
}

/**
 * 校验单个页面文件内容
 */
function verifyPageContent(content, { filePath = '<inline>', productId = 'moark', allowedTokens = null } = {}) {
  const tokenPool = allowedTokens || loadAllowedTokens(productId);
  const findings = [];
  const lines = content.split(/\r?\n/);
  const commentState = { inComment: false };

  let inSvg = false;
  const primaryButtonLines = [];
  const hardcodedColorHits = [];
  const rawHexHits = [];

  lines.forEach((rawLine, idx) => {
    const lineNo = idx + 1;
    const line = stripBlockComments(rawLine, commentState);
    if (!line.trim()) return;

    if (/<svg\b/i.test(line)) inSvg = true;

    // P0-1: AI 廉价感双色渐变
    const gradMatch = line.match(SLOP_GRADIENT_RE);
    if (gradMatch) {
      findings.push({
        severity: 'P0',
        rule: 'ai-slop-gradient',
        file: filePath,
        line: lineNo,
        message: '检测到典型 AI 廉价感双色渐变（紫蓝/蓝青/靛蓝渐变）',
        fix: '请改用干净的语义底色（bg-background / bg-card / bg-surface-subtle）或单一品牌主色 bg-primary。',
        snippet: rawLine.trim().slice(0, 120),
      });
    }

    // P0-2: Emoji 充当 UI 图标
    if (/<(?:h[1-6]|button|Button|li|span|div)[^>]*>[^<]*[✨🚀🎯⚡🔥💡📈🎨🛡️🌟💪🎉👋🙌✅⭐🏆]/u.test(line) ||
        (SLOP_EMOJI_RE.test(line) && /<(?:h[1-6]|button|Button|li)\b/.test(line))) {
      findings.push({
        severity: 'P0',
        rule: 'ai-slop-emoji-icon',
        file: filePath,
        line: lineNo,
        message: '检测到使用 Emoji 充当界面/按钮/标题图标',
        fix: '请改用 lucide-react 统一线性矢量图标，并携带 shrink-0。',
        snippet: rawLine.trim().slice(0, 120),
      });
    }

    // P0-3: 假指标或 Lorem 占位文案
    for (const pat of FAKE_COPY_PATTERNS) {
      if (pat.re.test(line)) {
        findings.push({
          severity: 'P0',
          rule: 'ai-slop-fake-copy',
          file: filePath,
          line: lineNo,
          message: `检测到占位假文案或编造指标：${pat.label}`,
          fix: `请参考 products/${productId}/domain.md 替换为贴合业务的真实数据或清晰标明的空态说明。`,
          snippet: rawLine.trim().slice(0, 120),
        });
      }
    }

    // P0-4: 幽灵 CSS 变量（引用了 var(--xxx) 但未在基元+产品语义表中定义）
    for (const m of line.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)\s*(?:,|\))/g)) {
      const tok = m[1];
      if (!tokenPool.has(tok)) {
        findings.push({
          severity: 'P0',
          rule: 'ghost-css-var',
          file: filePath,
          line: lineNo,
          message: `引用了当前产品档案「${productId}」中不存在的幽灵变量: ${tok}`,
          fix: `请从 products/${productId}/generated/semantic.css 或 01-primitives/primitives.css 中选取已注册变量。`,
          snippet: rawLine.trim().slice(0, 120),
        });
      }
    }

    // P0-5: 错版/非法 Tailwind 类名
    const invMatch = line.match(INVALID_TW_RE);
    if (invMatch) {
      findings.push({
        severity: 'P0',
        rule: 'invalid-tailwind-class',
        file: filePath,
        line: lineNo,
        message: `使用了无效或错版 Tailwind 类名: "${invMatch[1]}"`,
        fix: 'Tailwind v3 请使用 py-0.5 / shadow-sm 等标准类名。',
        snippet: rawLine.trim().slice(0, 120),
      });
    }

    // P0-6 采集：显式 Primary 主按钮计数
    if (/<Button\b[^>]*variant=["']default["']/.test(line) || /<button\b[^>]*bg-primary\b/.test(line)) {
      primaryButtonLines.push({ line: lineNo, snippet: rawLine.trim().slice(0, 120) });
    }

    // P1-1 采集：硬编码原始 Tailwind 色阶
    const twColors = line.match(HARDCODED_TW_COLOR_RE);
    if (twColors) {
      hardcodedColorHits.push({ line: lineNo, tokens: twColors, snippet: rawLine.trim().slice(0, 120) });
    }

    // P1-2 采集：非 SVG 内的裸十六进制颜色
    if (!inSvg && /(?:className|style)\s*=/.test(line)) {
      const hexes = line.match(/#[0-9a-fA-F]{6}\b/g);
      if (hexes) {
        rawHexHits.push({ line: lineNo, hexes, snippet: rawLine.trim().slice(0, 120) });
      }
    }

    if (/<\/svg>/i.test(line)) inSvg = false;
  });

  // 汇总多 Primary 按钮检查（超过 1 个即报 P0）
  if (primaryButtonLines.length > 1) {
    findings.push({
      severity: 'P0',
      rule: 'multi-primary-button',
      file: filePath,
      line: primaryButtonLines[1].line,
      message: `同一页面检测到 ${primaryButtonLines.length} 个显式 Primary 主按钮（位于行 ${primaryButtonLines.map((p) => p.line).join(', ')}），违反「单页唯一 Primary」铁律`,
      fix: '仅保留页面唯一核心动作使用 variant="default"，其余次要/辅助动作降级为 variant="outline" 或 "ghost"。',
      snippet: primaryButtonLines[1].snippet,
    });
  }

  // 汇总硬编码 Tailwind 色阶（P1）
  if (hardcodedColorHits.length > 0) {
    findings.push({
      severity: 'P1',
      rule: 'hardcoded-tailwind-color',
      file: filePath,
      line: hardcodedColorHits[0].line,
      message: `共发现 ${hardcodedColorHits.length} 行硬编码 Tailwind 原始色阶（如 ${hardcodedColorHits[0].tokens.slice(0, 3).join(', ')}），会破坏多产品一键换肤`,
      fix: '请替换为语义类名：bg-background / bg-card / bg-surface-subtle / text-foreground / text-muted-foreground / bg-primary / text-status-*-fg。',
      snippet: hardcodedColorHits[0].snippet,
    });
  }

  // 汇总非 SVG 裸 Hex 色值（P1）
  if (rawHexHits.length > 0) {
    findings.push({
      severity: 'P1',
      rule: 'raw-hex-color',
      file: filePath,
      line: rawHexHits[0].line,
      message: `发现 ${rawHexHits.length} 处内联裸十六进制色值（如 ${rawHexHits[0].hexes[0]}）`,
      fix: '请改用当前产品档案的语义 CSS 变量或 Tailwind 语义类名。',
      snippet: rawHexHits[0].snippet,
    });
  }

  // P1-3：数据列表/表格页四态提醒（检查是否包含 Skeleton 或 Empty）
  const looksLikeDataPage = /<(?:Table|DataTableShell|ExpandableDataTable|GenericExpandableTable)\b/.test(content);
  if (looksLikeDataPage) {
    const hasEmpty = /(?:EmptyStateCard|Empty\b|暂无|无匹配|empty)/i.test(content);
    const hasLoading = /(?:Skeleton|isLoading|loading)/i.test(content);
    if (!hasEmpty || !hasLoading) {
      const missing = [!hasLoading && '加载骨架屏(Skeleton/isLoading)', !hasEmpty && '空状态(Empty)'].filter(Boolean).join('、');
      findings.push({
        severity: 'P1',
        rule: 'missing-async-states',
        file: filePath,
        line: 1,
        message: `检测到数据表格页面可能缺少：${missing}`,
        fix: '请参照 core/craft/async-states.md 补齐 1:1 骨架屏与带次要重置按钮的空状态分支。',
        snippet: '(全文件结构检查)',
      });
    }
  }

  const p0Count = findings.filter((f) => f.severity === 'P0').length;
  const p1Count = findings.filter((f) => f.severity === 'P1').length;

  return {
    file: filePath,
    productId,
    verdict: p0Count > 0 ? 'BLOCKED' : p1Count > 0 ? 'WARN' : 'PASS',
    p0Count,
    p1Count,
    findings,
  };
}

function collectTargetFiles(targetPath) {
  const abs = path.resolve(process.cwd(), targetPath);
  if (!fs.existsSync(abs)) {
    throw new Error(`找不到目标路径: ${targetPath}`);
  }
  const stat = fs.statSync(abs);
  if (stat.isFile()) return [abs];

  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', '.git', 'dist', 'storybook-static'].includes(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(tsx|jsx|html)$/i.test(entry.name)) files.push(full);
    }
  };
  walk(abs);
  return files.sort();
}

function verifyTarget(targetPath, { productId = 'moark', repoRoot = REPO_ROOT } = {}) {
  const files = collectTargetFiles(targetPath);
  const allowedTokens = loadAllowedTokens(productId, repoRoot);
  const results = files.map((f) => {
    const content = fs.readFileSync(f, 'utf8');
    return verifyPageContent(content, {
      filePath: path.relative(process.cwd(), f) || f,
      productId,
      allowedTokens,
    });
  });

  const totalP0 = results.reduce((s, r) => s + r.p0Count, 0);
  const totalP1 = results.reduce((s, r) => s + r.p1Count, 0);
  return {
    productId,
    filesChecked: results.length,
    verdict: totalP0 > 0 ? 'BLOCKED' : totalP1 > 0 ? 'WARN' : 'PASS',
    totalP0,
    totalP1,
    results,
  };
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
      console.log(`
🛡️ MDSS Verify Page — 页面级自动质检员

用法:
  node scripts/verify-page.js <文件或目录> [--product <id>] [--json] [--strict]

说明:
  - 发现 P0（红牌）阻断项以退出码 1 结束；
  - 加上 --strict 时，存在 P1（黄牌）建议项也以退出码 1 结束。
`);
      process.exit(0);
    }

    let productId = 'moark';
    let asJson = false;
    let strict = false;
    let target = null;

    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--product' || args[i] === '-p') {
        productId = args[++i];
      } else if (args[i] === '--json') {
        asJson = true;
      } else if (args[i] === '--strict') {
        strict = true;
      } else if (!args[i].startsWith('-')) {
        target = args[i];
      }
    }

    if (!target) {
      throw new Error('请指定待质检的页面文件或目录路径');
    }

    const report = verifyTarget(target, { productId });
    if (asJson) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(`\n🛡️ MDSS 页面质检报告 | 产品档案: ${report.productId} | 扫描文件: ${report.filesChecked}`);
      console.log('====================================================');
      for (const r of report.results) {
        const icon = r.verdict === 'PASS' ? '✅' : r.verdict === 'WARN' ? '⚠️' : '❌';
        console.log(`${icon} [${r.verdict}] ${r.file} (P0: ${r.p0Count}, P1: ${r.p1Count})`);
        for (const f of r.findings) {
          console.log(`   - [${f.severity}:${f.rule}] L${f.line}: ${f.message}`);
          console.log(`     片段: ${f.snippet}`);
          console.log(`     修复: ${f.fix}`);
        }
      }
      console.log('====================================================');
      console.log(`🏁 总评: ${report.verdict} (P0 红牌: ${report.totalP0}, P1 黄牌: ${report.totalP1})\n`);
    }

    if (report.totalP0 > 0 || (strict && report.totalP1 > 0)) {
      process.exit(1);
    }
  } catch (err) {
    console.error(`❌ 质检执行失败: ${err.message}`);
    process.exit(1);
  }
}

module.exports = {
  loadAllowedTokens,
  verifyPageContent,
  verifyTarget,
};
