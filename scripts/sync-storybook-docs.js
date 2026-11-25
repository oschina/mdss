#!/usr/bin/env node

/**
 * MDSS Sync Storybook Docs — 文档唯一源头同步器
 * ============================================================
 * 纯原生 Node.js（零第三方依赖）。
 * 将唯一源文件 MDSS/docs/01~12.md 自动同步生成到
 * MDSS/workbench/src/stories/docs/*.mdx，避免双份手工维护导致漂移。
 *
 * 用法：
 *   node scripts/sync-storybook-docs.js         # 同步生成全部 MDX
 *   node scripts/sync-storybook-docs.js --check # 仅校验是否已同步（未同步则非零退出）
 */

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..');
const DOCS_DIR = path.join(REPO_ROOT, 'docs');
const STORYBOOK_DOCS_DIR = path.join(REPO_ROOT, 'workbench', 'src', 'stories', 'docs');

const DOC_MAP = [
  { src: '01-introduction.md', dest: '01-Introduction.mdx', title: 'Docs/01. 欢迎来到 MDSS (Introduction)' },
  { src: '02-playbooks.md', dest: '02-Playbooks.mdx', title: 'Docs/02. 多角色上手实操秘籍 (Role-Based Playbooks)' },
  { src: '03-tokens.md', dest: '03-Tokens.mdx', title: 'Docs/03. 四层视觉语言与通用样式 (Tokens & Visual System)' },
  { src: '04-iron-laws.md', dest: '04-Universal-Laws.mdx', title: 'Docs/04. 跨产品通用 B 端铁律 (Universal Laws)' },
  { src: '05-archetypes-and-scaffolding.md', dest: '05-Archetypes-And-Scaffolding.mdx', title: 'Docs/05. 通用 B 端页面骨架与打包 (Archetypes & Bundle)' },
  { src: '06-faq.md', dest: '06-FAQ.mdx', title: 'Docs/06. 常见问题与避坑 (FAQ & Troubleshooting)' },
  { src: '07-core-and-product-packs.md', dest: '07-Core-And-Product-Packs.mdx', title: 'Docs/07. 通用底座与产品档案包 (Core & Product Packs)' },
  { src: '08-onboard-new-product.md', dest: '08-Onboard-New-Product.mdx', title: 'Docs/08. 5 分钟给任意新产品建档 (Onboard Product)' },
  { src: '09-update-and-evolve.md', dest: '09-Update-And-Evolve.mdx', title: 'Docs/09. 增量更新与越用越成熟 (Update & Evolve)' },
  { src: '10-auto-verify-and-mcp.md', dest: '10-Auto-Verify-And-MCP.mdx', title: 'Docs/10. 页面自动质检与 MCP 接入 (Verify & MCP)' },
  { src: '11-connect-existing-repo.md', dest: '11-Connect-Existing-Repo.mdx', title: 'Docs/11. 存量老项目接入指南 (Connect Existing Repo)' },
];

const ALLOWED_HTML_TAGS = new Set([
  'div', 'span', 'p', 'a', 'br', 'hr', 'img', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'table', 'thead', 'tbody', 'tr', 'th', 'td', 'ul', 'ol', 'li', 'strong', 'em', 'code', 'pre', 'sub', 'sup', 'details', 'summary',
]);

/**
 * 仅在非代码块、非行内反引号区域内，转义会导致 MDX 解析报错的裸尖括号占位符（如 <产品名> / <id> / < lg）
 */
function sanitizeLineForMdx(line) {
  // 按行内反引号拆分，奇数索引为行内代码，原样保留
  const parts = line.split(/(`[^`]*`)/g);
  return parts
    .map((part, idx) => {
      if (idx % 2 === 1) return part;
      // 1) MDX 要求空标签自闭合 (<br> -> <br />, <hr> -> <hr />)
      let cleaned = part.replace(/<br\s*>/gi, '<br />').replace(/<hr\s*>/gi, '<hr />');
      // 2) 处理类似 <产品名>、<id> 或 < lg 等非标准 HTML 标签
      cleaned = cleaned.replace(/<(\/?)([a-zA-Z0-9_\u4e00-\u9fa5-]+|\s+[^>]*)>/g, (full, slash, tagName) => {
        const lower = tagName.trim().toLowerCase();
        if (ALLOWED_HTML_TAGS.has(lower)) return full;
        return `&lt;${slash}${tagName}&gt;`;
      });
      return cleaned;
    })
    .join('');
}

function convertMarkdownToMdx(mdContent, title) {
  const lines = mdContent.split(/\r?\n/);
  let inFence = false;
  const processed = lines.map((line) => {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      return line;
    }
    if (inFence) return line;
    return sanitizeLineForMdx(line);
  });

  const header = `import { Meta } from "@storybook/blocks";\n\n<Meta title="${title}" />\n\n`;
  return header + processed.join('\n').trimEnd() + '\n';
}

function syncStorybookDocs({ checkOnly = false } = {}) {
  fs.mkdirSync(STORYBOOK_DOCS_DIR, { recursive: true });
  const drifted = [];
  const updated = [];

  for (const item of DOC_MAP) {
    const srcPath = path.join(DOCS_DIR, item.src);
    const destPath = path.join(STORYBOOK_DOCS_DIR, item.dest);
    if (!fs.existsSync(srcPath)) {
      throw new Error(`找不到源文档: ${srcPath}`);
    }
    const mdRaw = fs.readFileSync(srcPath, 'utf8');
    const expectedMdx = convertMarkdownToMdx(mdRaw, item.title);
    const currentMdx = fs.existsSync(destPath) ? fs.readFileSync(destPath, 'utf8') : null;

    if (currentMdx !== expectedMdx) {
      if (checkOnly) {
        drifted.push(item.dest);
      } else {
        fs.writeFileSync(destPath, expectedMdx, 'utf8');
        updated.push(item.dest);
      }
    }
  }

  const expectedDests = new Set(DOC_MAP.map((item) => item.dest));
  for (const existingFile of fs.readdirSync(STORYBOOK_DOCS_DIR)) {
    if (existingFile.endsWith('.mdx') && !expectedDests.has(existingFile)) {
      if (checkOnly) {
        drifted.push(`多余旧文件: ${existingFile}`);
      } else {
        fs.unlinkSync(path.join(STORYBOOK_DOCS_DIR, existingFile));
        updated.push(`已清理旧文件: ${existingFile}`);
      }
    }
  }

  return { total: DOC_MAP.length, updated, drifted };
}

if (require.main === module) {
  try {
    const checkOnly = process.argv.includes('--check');
    const res = syncStorybookDocs({ checkOnly });
    if (checkOnly) {
      if (res.drifted.length > 0) {
        console.error(`❌ Storybook Docs 与 docs/*.md 不同步，请运行 node scripts/sync-storybook-docs.js:\n   - ${res.drifted.join('\n   - ')}`);
        process.exit(1);
      }
      console.log(`✅ Storybook Docs 全量 ${res.total} 篇 MDX 与 docs/*.md 100% 同步！`);
    } else {
      console.log(`✅ 已同步 ${res.total} 篇文档至 workbench/src/stories/docs/（本次更新 ${res.updated.length} 篇）。`);
    }
  } catch (err) {
    console.error(`❌ 同步失败: ${err.message}`);
    process.exit(1);
  }
}

module.exports = { DOC_MAP, syncStorybookDocs };
