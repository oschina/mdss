#!/usr/bin/env node

/**
 * MDSS Test Repo Enrich — 前端仓库直连补料增强专项离线测试套件
 * ============================================================
 * 纯原生 Node.js（零外网依赖），覆盖：
 *   1. RepoProvider 通道与降级（parseRepoTarget 凭据剥离、Mock Gitee MCP + 斜杠分支 SHA + v5 Trees、v5 失败降级 MCP 遍历、本地 L3）
 *   2. 缺项免疫（空/极简仓库不报错，输出透明 coverage）
 *   3. 满配 5 维提取（CSS/SCSS/Less/Stylus/Tailwind/themeConfig + var(--*) 解引用 + RGB 通道 + darkTokens；.d.ts/TSX/Vue + Storybook 白名单；Next/JS 路由 + 算法文件过滤；AGENTS.md <= 2KB）
 *   4. 4 级可信度、双源互校、driftWarnings、commitSha 增量缓存与 --force、独立落盘不破坏既有 site-map.json / components/README.md
 *   5. 下游编译（自动连带编译 manifest.defaultStack）、mdss-build --dense (<= 35 行)、verify-page/preview-page 自动定栈、MCP 5 工具与异步串行队列
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const { parseRepoTarget, createRepoProvider } = require('./lib/repo-provider.js');
const { runAllExtractors } = require('./lib/repo-extractors.js');
const { syncRepoToProduct } = require('./lib/sync-repo-to-product.js');
const { scanRepositoryAsync } = require('./scan-repo.js');
const { verifyTarget } = require('./verify-page.js');
const { resolvePreviewStack } = require('./preview-page.js');
const { onboardProduct } = require('./onboard-product.js');

let passCount = 0;
let failCount = 0;

function assert(cond, msg) {
  if (cond) {
    passCount++;
    console.log(`  ✅ ${msg}`);
  } else {
    failCount++;
    console.error(`  ❌ ${msg}`);
  }
}

function writeFileEnsure(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

function startMockGiteeServer({ failTrees = false, truncateTrees = false, commitSha = 'abcdef1234567890abcdef1234567890abcdef12', virtualFiles = {} }) {
  return new Promise((resolve) => {
    const stats = { treesCalls: 0, mcpCalls: 0 };
    const server = http.createServer((req, res) => {
      const urlObj = new URL(req.url, 'http://127.0.0.1');
      const pathname = urlObj.pathname;

      // 1. Remote MCP JSON-RPC 2.0 endpoint
      if (pathname === '/mcp' && req.method === 'POST') {
        stats.mcpCalls++;
        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', () => {
          const rpc = JSON.parse(body);
          const { name, arguments: args } = rpc.params || {};
          if (name === 'get_file_content') {
            const reqPath = (args.path || '').replace(/^\.\/?/, '').replace(/^\/+|\/+$/g, '');
            // 命中单文件
            if (Object.prototype.hasOwnProperty.call(virtualFiles, reqPath)) {
              const b64 = Buffer.from(virtualFiles[reqPath], 'utf8').toString('base64');
              const payload = {
                type: 'file',
                path: reqPath,
                encoding: 'base64',
                content: b64,
              };
              // 模拟 SSE 响应（测试 SSE 解析路径）
              if (reqPath.endsWith('.scss')) {
                res.writeHead(200, { 'Content-Type': 'text/event-stream' });
                res.end(
                  `event: message\ndata: ${JSON.stringify({
                    jsonrpc: '2.0',
                    id: rpc.id,
                    result: { content: [{ type: 'text', text: JSON.stringify(payload) }] },
                  })}\n\n`
                );
                return;
              }
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  jsonrpc: '2.0',
                  id: rpc.id,
                  result: { content: [{ type: 'text', text: JSON.stringify(payload) }] },
                })
              );
              return;
            }

            // 命中目录遍历
            const prefix = reqPath ? `${reqPath}/` : '';
            const entriesMap = new Map();
            for (const fpath of Object.keys(virtualFiles)) {
              if (!fpath.startsWith(prefix)) continue;
              const rest = fpath.slice(prefix.length);
              const seg = rest.split('/')[0];
              if (!seg) continue;
              const fullEntry = prefix ? `${prefix}${seg}` : seg;
              const isFile = !rest.includes('/');
              if (!entriesMap.has(fullEntry)) {
                entriesMap.set(fullEntry, { path: fullEntry, type: isFile ? 'file' : 'dir' });
              }
            }
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                jsonrpc: '2.0',
                id: rpc.id,
                result: {
                  content: [{ type: 'text', text: JSON.stringify(Array.from(entriesMap.values())) }],
                },
              })
            );
            return;
          }
          res.writeHead(404);
          res.end();
        });
        return;
      }

      // 2. v5 Repo meta
      if (pathname === '/api/v5/repos/oschina/demo-web') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ default_branch: 'master' }));
        return;
      }

      // 3. v5 Branch SHA（校验斜杠分支名 URL 编码）
      if (pathname === '/api/v5/repos/oschina/demo-web/branches/refactor%2Frepo-revamp') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ name: 'refactor/repo-revamp', commit: { sha: commitSha } }));
        return;
      }

      // 4. v5 Git Trees
      if (pathname.startsWith('/api/v5/repos/oschina/demo-web/git/trees/')) {
        stats.treesCalls++;
        if (failTrees) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ message: 'Internal Server Error' }));
          return;
        }
        if (truncateTrees) {
          // 模拟超大 Monorepo 被截断，仅返回根 package.json 而丢失目标 subpath
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ sha: commitSha, truncated: true, tree: [{ path: 'package.json', type: 'blob' }] }));
          return;
        }
        const tree = Object.keys(virtualFiles).map((p) => ({ path: p, type: 'blob' }));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ sha: commitSha, truncated: false, tree }));
        return;
      }

      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message: 'Not Found' }));
    });

    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        server,
        stats,
        mcpUrl: `http://127.0.0.1:${port}/mcp`,
        apiBaseUrl: `http://127.0.0.1:${port}/api/v5`,
      });
    });
  });
}

(async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-repo-enrich-test-'));
  console.log('\n🧪 MDSS 前端仓库直连补料增强专项离线测试');
  console.log('====================================================');

  try {
    // ----------------------------------------------------
    // 1. 通道与降级测试
    // ----------------------------------------------------
    console.log('\n[1/5] 测试 parseRepoTarget 凭据剥离、Mock Gitee MCP 与 v5 降级...');

    const p1 = parseRepoTarget('https://alice:super_secret_pat_123456@gitee.com/oschina/gitee-ent-web.git', {
      ref: 'refactor/repo-revamp',
      subpath: 'packages/gitee-community-web/',
    });
    assert(p1.providerType === 'gitee' && p1.owner === 'oschina' && p1.repo === 'gitee-ent-web', '准确解析带凭据的 Gitee HTTPS URL');
    assert(p1.canonicalUrl === 'https://gitee.com/oschina/gitee-ent-web' && !p1.canonicalUrl.includes('super_secret'), 'canonicalUrl 强制剥离 URL 凭据');
    assert(p1.subpath === 'packages/gitee-community-web', 'subpath 规范化去除末尾斜杠');

    const p2 = parseRepoTarget('git@gitee.com:oschina/gitee-ent-web.git');
    assert(p2.providerType === 'gitee' && p2.canonicalUrl === 'https://gitee.com/oschina/gitee-ent-web', '准确解析 SSH 格式 Gitee URL');

    const p3 = parseRepoTarget('gitee:oschina/demo-web');
    assert(p3.providerType === 'gitee' && p3.canonicalUrl === 'https://gitee.com/oschina/demo-web', '准确解析 gitee:owner/repo 简写');

    const virtualFiles = {
      'package.json': JSON.stringify({
        name: 'demo-monorepo',
        workspaces: ['packages/*'],
        dependencies: { react: '^18.2.0', tailwindcss: '^3.4.0' },
      }),
      'packages/community/package.json': JSON.stringify({
        name: '@demo/community',
        dependencies: { next: '^14.2.0', antd: '^5.20.0' },
      }),
      'packages/community/styles/variables.scss': `
        :root {
          --gitee-primary: #2f54eb;
          --gitee-muted-color: 140, 146, 164;
          --gitee-bg-base: #ffffff;
          --gitee-text-primary: #1f2329;
          --gitee-border: #e5e7eb;
        }
      `,
      'packages/community/styles/dark.scss': `
        .dark {
          --gitee-primary: #597ef7;
          --gitee-bg-base: #141414;
        }
      `,
      'packages/community/tailwind.config.js': `
        module.exports = {
          theme: {
            extend: {
              colors: {
                primary: 'var(--gitee-primary)',
                muted: 'rgb(var(--gitee-muted-color), <alpha-value>)',
              },
              borderRadius: { DEFAULT: '6px' }
            }
          }
        };
      `,
      'packages/community/common/components/atoms/ActionButton.tsx': `
        export interface ActionButtonProps {
          label: string;
          variant?: 'primary' | 'default';
          loading?: boolean;
        }
        export function ActionButton({ label }: ActionButtonProps) { return null; }
      `,
      'packages/community/common/components/atoms/ActionButton.stories.tsx': `
        export default { title: 'Atoms/ActionButton' };
      `,
      'packages/community/pages/index.tsx': 'export default function Home() { return null; }',
      'packages/community/pages/[namespace]/[repo]/index.tsx': 'export default function RepoPage() { return null; }',
      'packages/community/pages/_app.tsx': 'export default function App() { return null; }',
      'packages/community/pages/api/health.ts': 'export default function handler() {}',
      'packages/community/AGENTS.md': '# Guide\n- 禁止在业务代码里直接 import antd，必须优先使用 common/components/atoms 封装组件。\n',
      'node_modules/ignored/index.js': 'ignored',
    };

    const mockToken = 'MOCK_SECRET_GITEE_TOKEN_9876543210';
    const mock1 = await startMockGiteeServer({ failTrees: false, virtualFiles });
    try {
      const scan1 = await scanRepositoryAsync('https://gitee.com/oschina/demo-web.git', {
        ref: 'refactor/repo-revamp',
        subpath: 'packages/community',
        deep: true,
        token: mockToken,
        mcpUrl: mock1.mcpUrl,
        apiBaseUrl: mock1.apiBaseUrl,
      });
      assert(scan1.deepResult.meta.commitSha === 'abcdef1234567890abcdef1234567890abcdef12', '斜杠分支 refactor/repo-revamp 正确解析出 commitSha');
      assert(scan1.profile.mdssStack === 'nextjs', 'Monorepo 子包依赖合并正确识别出 nextjs 技术栈');
      assert(scan1.deepResult.tokens.mdssTokenUpdates['required.light.--primary'] === '228 82% 55%', 'CSS 变量与 Tailwind var(--gitee-primary) 正确解引用并归一化为 HSL');
      assert(Boolean(scan1.deepResult.tokens.darkTokens['--gitee-bg-base']), 'SSE 通道读取 dark.scss 并捕获 darkTokens');
      assert(!JSON.stringify(scan1).includes(mockToken), '扫描输出绝对不含明文 GITEE_ACCESS_TOKEN');
    } finally {
      mock1.server.close();
    }

    // 测试 v5 Trees 500 失败自动降级 MCP 目录遍历
    const mock2 = await startMockGiteeServer({ failTrees: true, virtualFiles });
    try {
      const providerFallback = createRepoProvider('https://gitee.com/oschina/demo-web.git', {
        ref: 'refactor/repo-revamp',
        subpath: 'packages/community',
        token: mockToken,
        mcpUrl: mock2.mcpUrl,
        apiBaseUrl: mock2.apiBaseUrl,
      });
      const filesFallback = await providerFallback.listFiles();
      const metaFallback = await providerFallback.getMeta();
      assert(metaFallback.fallbackMode === 'mcp-dir-walk', 'v5 Trees 500 时自动降级为 MCP 目录遍历');
      assert(filesFallback.some((f) => f.includes('packages/community/package.json')), '降级遍历后仍能准确获取目标子包文件');
    } finally {
      mock2.server.close();
    }

    // 测试超大仓 git/trees truncated=true 且丢失目标 subpath 时自动降级 MCP 遍历
    const mockTrunc = await startMockGiteeServer({ truncateTrees: true, virtualFiles });
    try {
      const truncProvider = createRepoProvider('https://gitee.com/oschina/demo-web.git', {
        ref: 'refactor/repo-revamp',
        subpath: 'packages/community',
        token: mockToken,
        mcpUrl: mockTrunc.mcpUrl,
        apiBaseUrl: mockTrunc.apiBaseUrl,
      });
      const truncFiles = await truncProvider.listFiles();
      assert(truncProvider._fallbackMode === 'mcp-dir-walk', 'git/trees truncated=true 且 subpath 缺失时自动降级 MCP 遍历');
      assert(
        truncFiles.includes('package.json') && truncFiles.includes('packages/community/package.json'),
        '截断降级后同时保留根 package.json 与目标子包文件'
      );
    } finally {
      mockTrunc.server.close();
    }

    // 测试 scanRepositoryAsync 增量快速短路（不拉取 git/trees 与任何远程文件）
    const fastSandboxDir = path.join(tmpDir, 'fast-skip-products');
    const mockFast = await startMockGiteeServer({ failTrees: false, virtualFiles });
    try {
      const firstSync = await scanRepositoryAsync('https://gitee.com/oschina/demo-web.git', {
        ref: 'refactor/repo-revamp',
        subpath: 'packages/community',
        deep: true,
        syncProduct: 'fast-demo',
        productsRoot: fastSandboxDir,
        token: mockToken,
        mcpUrl: mockFast.mcpUrl,
        apiBaseUrl: mockFast.apiBaseUrl,
      });
      assert(firstSync.syncResult && firstSync.syncResult.skipped === false, '首次远程同步正常落盘');
      mockFast.stats.treesCalls = 0;
      mockFast.stats.mcpCalls = 0;
      const secondSync = await scanRepositoryAsync('https://gitee.com/oschina/demo-web.git', {
        ref: 'refactor/repo-revamp',
        subpath: 'packages/community',
        deep: true,
        syncProduct: 'fast-demo',
        productsRoot: fastSandboxDir,
        token: mockToken,
        mcpUrl: mockFast.mcpUrl,
        apiBaseUrl: mockFast.apiBaseUrl,
      });
      assert(
        secondSync.syncResult && secondSync.syncResult.skipped === true && secondSync.syncResult.fastPath === true,
        '二次同步 commitSha 一致时在拉取文件前快速短路跳过'
      );
      assert(
        mockFast.stats.treesCalls === 0 && mockFast.stats.mcpCalls === 0,
        '快速短路期间零 git/trees 与零 MCP 文件读取请求'
      );
    } finally {
      mockFast.server.close();
    }

    // ----------------------------------------------------
    // 2. 缺项免疫测试（极简空仓）
    // ----------------------------------------------------
    console.log('\n[2/5] 测试缺项免疫（空/极简无 TS 无 Tailwind 无路由仓库）...');
    const emptyRepoDir = path.join(tmpDir, 'empty-repo');
    writeFileEnsure(path.join(emptyRepoDir, 'README.md'), '# Minimal Repo\n');
    const emptyProvider = createRepoProvider(emptyRepoDir);
    const emptyExtract = await runAllExtractors(emptyProvider);
    assert(emptyExtract.coverage.tokens.status === 'empty', '空仓库 tokens coverage 诚实标记为 empty');
    assert(emptyExtract.coverage.components.status === 'empty', '空仓库 components coverage 诚实标记为 empty');
    assert(emptyExtract.coverage.routes.status === 'empty', '空仓库 routes coverage 诚实标记为 empty');
    assert(Object.keys(emptyExtract.tokens.mdssTokenUpdates).length === 0, '空仓库绝不瞎猜生成伪造 Token 更新');

    // ----------------------------------------------------
    // 3. 本地满配 5 维提取测试
    // ----------------------------------------------------
    console.log('\n[3/5] 测试本地满配 5 维提取（多样式语法/.d.ts/TSX/Vue/Storybook/嵌套路由/规范指针）...');
    const fullRepoDir = path.join(tmpDir, 'full-repo');
    writeFileEnsure(
      path.join(fullRepoDir, 'package.json'),
      JSON.stringify({
        name: 'full-enterprise-web',
        dependencies: { next: '^14.2.0', react: '^18.2.0', tailwindcss: '^3.4.0', antd: '^5.16.0' },
      })
    );
    writeFileEnsure(
      path.join(fullRepoDir, 'styles', 'vars.less'),
      '@primary-color: #2f54eb;\n@danger-color: #ff4d4f;\n'
    );
    writeFileEnsure(
      path.join(fullRepoDir, 'styles', 'theme.styl'),
      '$border-color = #d9d9d9\n'
    );
    writeFileEnsure(
      path.join(fullRepoDir, 'styles', 'tokens.css'),
      `:root {
        --brand-primary: #2f54eb;
        --muted-color: 140, 146, 164;
        --bg-base: #ffffff;
        --text-primary: #1d2129;
        --border-color: #e5e6eb;
      }
      [data-theme="dark"] {
        --brand-primary: #4c70ff;
        --bg-base: #111214;
      }`
    );
    writeFileEnsure(
      path.join(fullRepoDir, 'tailwind.config.ts'),
      `export default {
        theme: {
          extend: {
            colors: {
              primary: 'var(--brand-primary)',
              muted: 'rgb(var(--muted-color), <alpha-value>)',
            },
            borderRadius: { DEFAULT: '8px' }
          }
        }
      }`
    );
    writeFileEnsure(
      path.join(fullRepoDir, 'src', 'components', 'ui', 'types.d.ts'),
      `export interface DataBadgeProps {
        status: 'success' | 'error';
        label?: string;
      }`
    );
    writeFileEnsure(
      path.join(fullRepoDir, 'src', 'components', 'ui', 'PrimaryCard.tsx'),
      `export interface PrimaryCardProps { title: string; bordered?: boolean; }
       export function PrimaryCard({ title }: PrimaryCardProps) { return null; }`
    );
    writeFileEnsure(
      path.join(fullRepoDir, 'src', 'components', 'ui', 'PrimaryCard.stories.tsx'),
      'export default { title: "UI/PrimaryCard" };'
    );
    writeFileEnsure(
      path.join(fullRepoDir, 'src', 'components', 'VueFilter.vue'),
      `<script setup lang="ts">
       defineProps<{ keyword: string; active?: boolean }>();
       defineEmits(['change', 'reset']);
       </script>`
    );
    writeFileEnsure(path.join(fullRepoDir, 'pages', 'dashboard', 'index.tsx'), 'export default function D() { return null; }');
    writeFileEnsure(path.join(fullRepoDir, 'pages', '_document.tsx'), 'export default function Doc() { return null; }');
    writeFileEnsure(
      path.join(fullRepoDir, 'src', 'routes', 'index.ts'),
      `export const routes = [
        { path: '/settings', component: SettingsLayout, children: [
          { path: 'members', component: MembersPage },
          { path: 'billing', component: BillingPage }
        ]}
      ];`
    );
    // 算法类同名 router 文件（不应被误提取为业务路由）
    writeFileEnsure(
      path.join(fullRepoDir, 'src', 'manhattan', 'router.ts'),
      'export function manhattanRouter(points: number[]) { return points.map(x => x + 1); }'
    );
    // 噪音目录应被过滤
    writeFileEnsure(path.join(fullRepoDir, 'backstop_data', 'components', 'Fake.tsx'), 'export const Fake = () => null;');
    writeFileEnsure(
      path.join(fullRepoDir, 'AGENTS.md'),
      '# 规范\n- 必须优先复用 src/components/ui 中的封装组件，禁止在页面里手写重复卡片。\n- 样式优先使用 tailwind 与 --brand-primary Token。\n'
    );

    const fullProvider = createRepoProvider(fullRepoDir);
    const fullExtract = await runAllExtractors(fullProvider);

    assert(fullExtract.tokens.rawTokens['tw:colors.muted'].resolved === 'rgb(140, 146, 164)', 'RGB 通道 var(--muted-color) 跨文件解引用准确');
    assert(fullExtract.tokens.mdssTokenUpdates['required.radius.--radius'] === '8px', 'tailwind borderRadius 正确映射到 required.radius.--radius');
    assert(Object.keys(fullExtract.tokens.darkTokens).length >= 2, '成功捕获 [data-theme="dark"] 块暗色变量');

    const compNames = fullExtract.components.components.map((c) => c.name);
    assert(compNames.includes('DataBadge') && compNames.includes('PrimaryCard') && compNames.includes('VueFilter'), '同时提取 .d.ts / React TSX / Vue SFC 三类组件接口');
    assert(!compNames.some((n) => n.toLowerCase().includes('stories')) && !compNames.includes('Fake'), '过滤 Story 文件与 backstop_data 噪音目录');
    assert(fullExtract.components.components[0].name === 'PrimaryCard' && fullExtract.components.components[0].hasStory === true, '带 Storybook 的组件标记 hasStory=true 并置前排序');
    assert(fullExtract.components.storybook.detected && fullExtract.components.storybook.coveredComponents.includes('PrimaryCard'), 'Storybook 覆盖度统计准确');

    const routePaths = fullExtract.routes.routes.map((r) => r.path);
    assert(routePaths.includes('/dashboard') && !routePaths.includes('/_document'), 'Next.js Pages Router 准确提取并排除 _document');
    assert(routePaths.includes('/settings/members') && routePaths.includes('/settings/billing'), 'JS 路由对象数组嵌套 children 路径正确拼接');
    assert(fullExtract.docsHints.detected && fullExtract.docsHints.bytes <= 2048 && fullExtract.docsHints.highlights.length > 0, 'AGENTS.md 规范指针成功摘录且体积 <= 2KB');

    // ----------------------------------------------------
    // 4. 4 级可信度、漂移检测、commitSha 增量跳过与独立落盘
    // ----------------------------------------------------
    console.log('\n[4/5] 测试 4 级可信度守卫、driftWarnings、commitSha 增量缓存与独立落盘...');
    const sandboxProductsDir = path.join(tmpDir, 'sandbox-products');
    const prodDir = path.join(sandboxProductsDir, 'demo-prod');
    writeFileEnsure(
      path.join(prodDir, 'manifest.json'),
      JSON.stringify({
        schemaVersion: '1.0.0',
        id: 'demo-prod',
        name: 'Demo Product',
        category: 'dev-platform',
        status: 'draft',
        defaultTheme: 'light',
        defaultLocale: 'zh-CN',
        updatedAt: '2026-01-01',
        files: { tokens: 'tokens.json', domain: 'domain.md', rules: 'rules.md' },
        sources: [{ type: 'url', label: '线上实测', trustLevel: 'measured', capturedAt: '2026-01-01' }],
        provenance: {
          'required.light.--primary': 'measured',
          'required.light.--background': 'human',
          'required.light.--foreground': 'inferred',
          'required.light.--border': 'inferred',
          'required.radius.--radius': 'inferred',
        },
      }, null, 2)
    );
    writeFileEnsure(
      path.join(prodDir, 'tokens.json'),
      JSON.stringify({
        schemaVersion: '1.0.0',
        productId: 'demo-prod',
        required: {
          light: {
            '--background': '210 20% 98%',
            '--foreground': '222 47% 11%',
            '--primary': '142 76% 36%', // 故意与源码蓝色 #2f54eb 拉开明显色差，触发 driftWarnings
            '--primary-foreground': '0 0% 100%',
            '--border': '214 32% 91%',
          },
          fonts: {
            '--font-sans': 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
          },
          radius: { '--radius': '4px' },
        },
        optional: { light: {}, dark: {} },
      }, null, 2)
    );
    writeFileEnsure(path.join(prodDir, 'rules.md'), '# Rules\n');
    writeFileEnsure(path.join(prodDir, 'domain.md'), '# Domain\n');
    // 既有 site-map.json 和手写 components/README.md 绝不能被破坏
    writeFileEnsure(path.join(prodDir, 'source', 'site-map.json'), JSON.stringify({ sentinel: 'keep-me' }));
    writeFileEnsure(path.join(prodDir, 'components', 'README.md'), '# Hand-written Components README\n');

    fullExtract.meta.commitSha = 'sha-commit-0001';
    const sync1 = syncRepoToProduct({
      productId: 'demo-prod',
      scanResult: fullExtract,
      productsDir: sandboxProductsDir,
      force: false,
      compile: true,
    });

    const syncedTokens = JSON.parse(fs.readFileSync(path.join(prodDir, 'tokens.json'), 'utf8'));
    const syncedManifest = JSON.parse(fs.readFileSync(path.join(prodDir, 'manifest.json'), 'utf8'));
    assert(syncedTokens.required.light['--primary'] === '228 82% 55%' && syncedManifest.provenance['required.light.--primary'] === 'official', 'official 可信度成功升级覆盖 measured 主色');
    assert(syncedTokens.required.light['--background'] === '210 20% 98%' && syncedManifest.provenance['required.light.--background'] === 'human', '严格保护 human 锁定背景色不被 official 覆盖');
    assert(sync1.mergeReport.conflicts.some((c) => c.tokenPath === 'required.light.--background'), 'human 冲突准确记录至 conflicts');
    assert(sync1.driftWarnings.some((w) => w.tokenPath === 'required.light.--primary'), '检测到 measured vs official 明显色差并产出 driftWarnings');
    assert(JSON.parse(fs.readFileSync(path.join(prodDir, 'source', 'site-map.json'), 'utf8')).sentinel === 'keep-me', '既有 source/site-map.json 完好无损');
    assert(fs.readFileSync(path.join(prodDir, 'components', 'README.md'), 'utf8').includes('Hand-written'), '既有手写 components/README.md 完好无损');
    assert(syncedManifest.defaultStack === 'nextjs', '自动定栈将 manifest.defaultStack 对齐为 nextjs');

    // commitSha 未变化时二次同步快速跳过
    const sync2 = syncRepoToProduct({
      productId: 'demo-prod',
      scanResult: fullExtract,
      productsDir: sandboxProductsDir,
      force: false,
      compile: true,
    });
    assert(sync2.skipped === true && sync2.reason === 'unchanged_commit', '相同 commitSha 且未传 --force 快速跳过同步');

    // 传 force=true 强制重同步
    const sync3 = syncRepoToProduct({
      productId: 'demo-prod',
      scanResult: fullExtract,
      productsDir: sandboxProductsDir,
      force: true,
      compile: true,
    });
    assert(sync3.skipped === false, '传 --force 时绕过 commitSha 缓存强制重同步');

    // ----------------------------------------------------
    // 5. 下游编译、mdss-build --dense、自动定栈与 MCP 队列
    // ----------------------------------------------------
    console.log('\n[5/5] 测试下游编译、mdss-build --dense (<=35行)、verify/preview 自动定栈与 MCP 串行队列...');

    const compiledIndex = JSON.parse(fs.readFileSync(path.join(prodDir, 'generated', 'tokens-index.json'), 'utf8'));
    assert(Boolean(compiledIndex.repoEnrichment) && compiledIndex.repoEnrichment.totalComponents >= 3, 'compileProductPack 正确将 repoEnrichment 摘要写入 tokens-index.json');

    // 验证当 manifest.defaultStack 为需桥接栈（如 react-antd）时，compileProductPack 自动连带编译适配器产物
    const antdScan = JSON.parse(JSON.stringify(fullExtract));
    antdScan.workspace.mdssStack = 'react-antd';
    antdScan.meta.commitSha = 'sha-antd-0001';
    syncRepoToProduct({
      productId: 'demo-antd',
      scanResult: antdScan,
      productsDir: sandboxProductsDir,
      force: true,
      compile: true,
    });
    assert(
      fs.existsSync(path.join(sandboxProductsDir, 'demo-antd', 'generated', 'adapters', 'antd-theme.json')) &&
        fs.existsSync(path.join(sandboxProductsDir, 'demo-antd', 'generated', 'adapters', 'shell-config.json')),
      'compileProductPack 自动连带编译 manifest.defaultStack (react-antd) 适配器产物'
    );

    const buildProc = spawnSync(
      process.execPath,
      [
        path.join(__dirname, 'mdss-build.js'),
        '成员权限管理列表页',
        '--product',
        'demo-prod',
        '--products-root',
        sandboxProductsDir,
        '--dense',
        '--no-update-check',
      ],
      { cwd: REPO_ROOT, encoding: 'utf8' }
    );
    assert(buildProc.status === 0, 'mdss-build.js --products-root --dense 正常执行');
    const denseLines = buildProc.stdout.trim().split('\n');
    assert(denseLines.length <= 35, `mdss-build --dense 严格满足 <= 35 行硬约束（实际: ${denseLines.length} 行）`);
    assert(buildProc.stdout.includes('Stack: nextjs'), 'mdss-build 自动继承 manifest.defaultStack (nextjs)');
    assert(buildProc.stdout.includes('Host Repo:'), 'mdss-build --dense 包含宿主仓库补料紧凑摘要');

    // verify-page.js 与 preview-page.js 自动继承 manifest.defaultStack（并尊重 .vue 扩展名）
    const fakeRepoRoot = path.join(tmpDir, 'fake-mdss-root');
    fs.mkdirSync(path.join(fakeRepoRoot, 'products'), { recursive: true });
    fs.cpSync(prodDir, path.join(fakeRepoRoot, 'products', 'demo-prod'), { recursive: true });
    const tsxPage = path.join(tmpDir, 'SamplePage.tsx');
    writeFileEnsure(tsxPage, 'export default function SamplePage() { return <main className="p-4">Hello</main>; }\n');
    const vuePage = path.join(tmpDir, 'SampleVue.vue');
    writeFileEnsure(vuePage, '<template><div class="p-4">Hello Vue</div></template>\n');

    const vTsx = verifyTarget(tsxPage, { productId: 'demo-prod', repoRoot: fakeRepoRoot });
    assert(vTsx.stack === 'nextjs' && vTsx.stackSource === 'manifest-default', 'verify-page.js 对 .tsx 自动继承 manifest.defaultStack=nextjs');
    const vVue = verifyTarget(vuePage, { productId: 'demo-prod', repoRoot: fakeRepoRoot });
    assert(vVue.stack === 'vue-tailwind', 'verify-page.js 对 .vue 尊重文件扩展名不强套 nextjs');

    const pTsx = resolvePreviewStack({ file: tsxPage, product: 'demo-prod', productsDir: sandboxProductsDir });
    assert(pTsx.id === 'nextjs', 'preview-page.js 对 .tsx 自动继承 manifest.defaultStack=nextjs');
    const pVue = resolvePreviewStack({ file: vuePage, product: 'demo-prod', productsDir: sandboxProductsDir });
    assert(pVue.id === 'vue-tailwind', 'preview-page.js 对 .vue 尊重文件扩展名');

    // MCP Server 5 工具断言 + 异步串行 Promise 队列
    const mcpInput = [
      JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
      JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'mdss_scan_repo',
          arguments: { repo: fullRepoDir, deep: true },
        },
      }),
      JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'ping', params: {} }),
    ].join('\n') + '\n';

    const mcpProc = spawnSync(process.execPath, [path.join(__dirname, 'mcp-server.js')], {
      cwd: REPO_ROOT,
      input: mcpInput,
      encoding: 'utf8',
    });
    assert(mcpProc.status === 0, 'MCP Server 异步串行队列处理完毕并正常退出 (exit 0)');
    const mcpResponses = mcpProc.stdout.trim().split('\n').map((l) => JSON.parse(l));
    assert(mcpResponses.length === 3 && mcpResponses[0].id === 1 && mcpResponses[1].id === 2 && mcpResponses[2].id === 3, 'MCP 异步串行队列严格按请求顺序返回 3 条响应');
    assert(mcpResponses[0].result.tools.length === 5, 'MCP Server 严格保持 5 个标准工具');
    const mcpScanRes = JSON.parse(mcpResponses[1].result.content[0].text);
    assert(mcpScanRes.profile.mdssStack === 'nextjs' && mcpScanRes.profile.routesCount >= 3, 'mdss_scan_repo 支持 deep 模式提取路由与组件');

    // onboardProduct --repo 联合建档端到端验证（离线本地仓库）
    const onboardRes = await onboardProduct({
      id: 'onboard-repo-demo',
      name: 'Onboard Repo Demo',
      preset: 'enterprise-neutral',
      repo: fullRepoDir,
      productsDir: sandboxProductsDir,
    });
    assert(
      Boolean(onboardRes.repoSyncResult) && onboardRes.repoSyncResult.defaultStack === 'nextjs',
      'onboardProduct 传入 --repo 时自动完成仓库补料并定栈 nextjs'
    );
    assert(
      fs.existsSync(path.join(sandboxProductsDir, 'onboard-repo-demo', 'source', 'repo-profile.json')) &&
        fs.existsSync(path.join(sandboxProductsDir, 'onboard-repo-demo', 'source', 'repo-components.json')) &&
        fs.existsSync(path.join(sandboxProductsDir, 'onboard-repo-demo', 'source', 'repo-routes.json')),
      'onboardProduct --repo 正确落盘 source/repo-*.json 三件套'
    );

    // 实测回归守卫：Storybook 别名、rgba Alpha 混合、subpath 规范隔离、Product Sources、CLI 入口无循环依赖
    const sbMain = fs.readFileSync(path.join(sandboxProductsDir, 'onboard-repo-demo', '.storybook', 'main.ts'), 'utf8');
    assert(
      sbMain.includes('"@radix-ui/react-select": wbMod("@radix-ui/react-select")') && sbMain.includes('echarts: wbMod("echarts")'),
      'onboardProduct 生成的 .storybook/main.ts 包含 @radix-ui 与 echarts 别名防 Vite 解析失败'
    );
    assert(buildProc.stdout.includes('[official]'), 'mdss-build --dense Product Sources 优先展示 [official] 仓库来源');

    const { colorToMdssHsl, extractDocsHints } = require('./lib/repo-extractors.js');
    assert(colorToMdssHsl('rgba(0, 0, 0, 0.04)') === '0 0% 96%', 'rgba(0, 0, 0, 0.04) 浅色 Alpha 混合转 HSL 为 0 0% 96%（不再误变纯黑）');
    const darkRgbaHsl = colorToMdssHsl('rgba(255, 255, 255, 0.08)', { dark: true });
    assert(Boolean(darkRgbaHsl) && darkRgbaHsl !== '0 0% 100%', `rgba 暗色 Alpha 混合不丢弃透明度（实际: ${darkRgbaHsl}）`);

    const subRepoDir = path.join(tmpDir, 'subpath-docs-repo');
    writeFileEnsure(path.join(subRepoDir, 'AGENTS.md'), '根老包规则：新增 API 调用必须使用 pont 生成客户端，不要手写 axios。\n');
    writeFileEnsure(path.join(subRepoDir, 'packages/new-web/AGENTS.md'), '新子包规则：页面必须通过 common/components 消费，禁止直连 antd。\n');
    const subProvider = createRepoProvider(subRepoDir, { subpath: 'packages/new-web' });
    const subFiles = await subProvider.listFiles();
    const subHints = await extractDocsHints(subProvider, subFiles, { subpath: 'packages/new-web' });
    assert(
      subHints.files.length === 1 && subHints.files[0] === 'packages/new-web/AGENTS.md',
      '--subpath 子包存在规范文档时仅提取子包规范，不混入根目录旧包 AGENTS.md'
    );

    const cliEntryProc = spawnSync(
      process.execPath,
      [
        '-e',
        `const { onboardProduct } = require('./scripts/onboard-product.js');
         onboardProduct({ id: 'cli-cycle-check', name: 'CLI Cycle Check', preset: 'enterprise-neutral', repo: ${JSON.stringify(fullRepoDir)}, productsDir: ${JSON.stringify(sandboxProductsDir)} })
           .then((r) => { console.log('OK:' + r.repoSyncResult.defaultStack); })
           .catch((e) => { console.error(e); process.exit(1); });`,
      ],
      { cwd: REPO_ROOT, encoding: 'utf8' }
    );
    assert(
      cliEntryProc.status === 0 && cliEntryProc.stdout.includes('OK:nextjs') && !cliEntryProc.stderr.includes('circular dependency'),
      '以 onboard-product.js 为主入口启动 --repo 零循环依赖警告且正常完成'
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log('\n====================================================');
  console.log(`🏁 仓库直连补料专项测试结果: ${passCount} 通过, ${failCount} 失败`);
  console.log('====================================================');
  if (failCount > 0) process.exit(1);
})();
