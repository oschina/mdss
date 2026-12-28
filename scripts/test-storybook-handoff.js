#!/usr/bin/env node

/**
 * MDSS Test Storybook & Handoff — 官方 Storybook 直连与双向回流闭环离线专项测试
 * =========================================================================
 * 纯原生 Node.js（零外网依赖），覆盖：
 *   1. L1 标准协议采集：/index.json、/stories.json 降级、凭据剥离、中英分类拆分、中文 Story ID 编码、catalogHash
 *   2. L2 仓库联动：分类均衡配额（不被字母序截断）、parameters.docs.description.component、同目录 types.ts Props 补齐、缺失文件静默降级
 *   3. 双指纹增量跳过（commitSha + catalogHash）与 catalogHash 变化重同步
 *   4. promotedToOfficial 自动转正收口检测
 *   5. compileProductPack() storybookEnrichment 与 mdss-build.js 关键词召回及 --dense <= 35 行硬门禁
 *   6. mcp-server.js 严格保持 5 个工具并暴露 storybookUrl / storybookProbe 参数
 *   7. export-to-host.js 受控回流 4 件套生成、MDSS 内部导入标注、human Token 差异与官方同名组件预警
 *   8. scaffold-product-layers.js ProductFooter 脱敏占位美化（[REDACTED_EMAIL]/[REDACTED_PHONE] -> 自然占位）
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const {
  normalizeStorybookUrl,
  parseStoryTitle,
  parseStoryDocsDescription,
  parsePropsFromTypeFile,
  selectBalancedComponentsForEnrichment,
  fetchStorybookIndex,
  enrichCatalogFromRepo,
  detectPromotedToOfficial,
  matchStorybookComponentsForQuery,
} = require('./lib/storybook-provider.js');
const { createRepoProvider } = require('./lib/repo-provider.js');
const { scanRepositoryAsync } = require('./scan-repo.js');
const { exportToHost } = require('./export-to-host.js');
const { generateAppShellTsx } = require('./scaffold-product-layers.js');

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

function createMockStorybookServer(mode = 'v5') {
  const state = {
    extraEntries: {},
    indexHits: 0,
    storiesHits: 0,
  };

  const baseEntries = {
    'design-system-颜色规范--docs': {
      id: 'design-system-颜色规范--docs',
      title: 'Design System/颜色规范',
      name: 'Docs',
      importPath: './docs/Colors.mdx',
      type: 'docs',
      tags: ['dev', 'autodocs'],
    },
    'atoms-button-按钮--primary': {
      id: 'atoms-button-按钮--primary',
      title: 'Atoms/Button 按钮',
      name: 'Primary',
      importPath: './common/components/atoms/Button/Button.stories.tsx',
      componentPath: './common/components/atoms/Button/index.tsx',
      type: 'story',
      tags: ['dev', 'test'],
    },
    'atoms-button-按钮--loading': {
      id: 'atoms-button-按钮--loading',
      title: 'Atoms/Button 按钮',
      name: 'Loading',
      importPath: './common/components/atoms/Button/Button.stories.tsx',
      componentPath: './common/components/atoms/Button/index.tsx',
      type: 'story',
      tags: ['dev', 'test'],
    },
    'common-listfilterbar-列表筛选条--default': {
      id: 'common-listfilterbar-列表筛选条--default',
      title: 'Common/ListFilterBar 列表筛选条',
      name: 'Default',
      importPath: './common/components/ListFilterBar/ListFilterBar.stories.tsx',
      componentPath: './common/components/ListFilterBar/index.tsx',
      type: 'story',
      tags: ['dev', 'test'],
    },
    'project-settings-sidebar-仓库设置侧边栏--default': {
      id: 'project-settings-sidebar-仓库设置侧边栏--default',
      title: 'Project/Settings/SideBar 仓库设置侧边栏',
      name: 'Default',
      importPath: './modules/project/settings/SideBar.stories.tsx',
      componentPath: './modules/project/settings/SideBar.tsx',
      type: 'story',
      tags: ['dev', 'test'],
    },
  };

  // 增加 15 个按字母排在前面的模拟 Atoms，测试分类均衡配额是否突破字母序截断
  for (let i = 1; i <= 15; i++) {
    const idName = `AaDummyAtom${String(i).padStart(2, '0')}`;
    const storyId = `atoms-${idName.toLowerCase()}--default`;
    baseEntries[storyId] = {
      id: storyId,
      title: `Atoms/${idName}`,
      name: 'Default',
      importPath: `./common/components/atoms/${idName}/${idName}.stories.tsx`,
      componentPath: `./common/components/atoms/${idName}/index.tsx`,
      type: 'story',
      tags: ['dev'],
    };
  }

  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlObj = new URL(req.url, 'http://127.0.0.1');
      if (urlObj.pathname === '/index.json') {
        state.indexHits++;
        if (mode === 'legacy-stories-only') {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('Not Found');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ v: 5, entries: { ...baseEntries, ...state.extraEntries } }));
        return;
      }
      if (urlObj.pathname === '/stories.json') {
        state.storiesHits++;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ v: 3, stories: { ...baseEntries, ...state.extraEntries } }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<html><body><div id="storybook-root"><button>Demo</button></div></body></html>');
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        server,
        url: `http://127.0.0.1:${port}`,
        state,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

function createMockRepoDir(baseDir) {
  const repoDir = path.join(baseDir, 'mock-host-repo');
  writeFileEnsure(
    path.join(repoDir, 'package.json'),
    JSON.stringify(
      {
        name: 'mock-host-web',
        dependencies: {
          react: '^18.2.0',
          'react-dom': '^18.2.0',
          antd: '^5.12.0',
          tailwindcss: '^3.4.0',
        },
      },
      null,
      2
    )
  );
  writeFileEnsure(
    path.join(repoDir, 'AGENTS.md'),
    '# Host Engineering Rules\n\n- 优先复用 `@components/atoms/*` 与 `ListFilterBar`。\n- 禁止手写裸十六进制色值。\n'
  );
  writeFileEnsure(
    path.join(repoDir, 'styles/globals.scss'),
    ':root {\n  --color-primary: #2563eb;\n  --radius-md: 6px;\n}\n'
  );
  writeFileEnsure(
    path.join(repoDir, 'common/components/atoms/Button/types.ts'),
    `export interface ButtonProps {
  /** 按钮视觉变体 */
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}
`
  );
  writeFileEnsure(
    path.join(repoDir, 'common/components/atoms/Button/index.tsx'),
    `import React from 'react';
import type { ButtonProps } from './types';

export const Button: React.FC<ButtonProps> = (props) => <button>{props.variant}</button>;
export default Button;
`
  );
  writeFileEnsure(
    path.join(repoDir, 'common/components/atoms/Button/Button.stories.tsx'),
    `import type { Meta, StoryObj } from '@storybook/react';
import { Button } from './index';

const meta: Meta<typeof Button> = {
  title: 'Atoms/Button 按钮',
  component: Button,
  parameters: {
    docs: {
      description: {
        component:
          '官方基础按钮原子组件，统一承载主/次/幽灵/危险四类视觉变体，' +
          '严禁业务侧绕过 Button 直接手写原生 button 样式。',
      },
    },
  },
};

export default meta;
export const Primary: StoryObj<typeof Button> = {
  args: {
    variant: 'primary',
    size: 'md',
    loading: false,
  },
};
`
  );
  writeFileEnsure(
    path.join(repoDir, 'common/components/ListFilterBar/index.tsx'),
    `import React from 'react';

export interface ListFilterBarProps {
  keyword?: string;
  onSearch?: (value: string) => void;
  total?: number;
}

export function ListFilterBar(props: ListFilterBarProps) {
  return <div>{props.keyword}</div>;
}
`
  );
  writeFileEnsure(
    path.join(repoDir, 'common/components/ListFilterBar/ListFilterBar.stories.tsx'),
    `import type { Meta, StoryObj } from '@storybook/react';
import { ListFilterBar } from './index';

const meta: Meta<typeof ListFilterBar> = {
  title: 'Common/ListFilterBar 列表筛选条',
  component: ListFilterBar,
  parameters: {
    docs: {
      description: {
        component: '列表页统一筛选与排序工具条，内置搜索防抖、状态下拉与视图切换插槽。',
      },
    },
  },
};
export default meta;
export const Default: StoryObj<typeof ListFilterBar> = {
  args: { keyword: '', total: 42 },
};
`
  );
  // 注意：故意不创建 modules/project/settings/SideBar.stories.tsx，用于验证跨分支缺文件静默降级！
  return repoDir;
}

function createSeedProductPack(productsRoot, productId) {
  const packDir = path.join(productsRoot, productId);
  writeFileEnsure(
    path.join(packDir, 'manifest.json'),
    JSON.stringify(
      {
        schemaVersion: '1.0.0',
        id: productId,
        name: 'Storybook 联调样板产品',
        category: 'dev-platform',
        status: 'draft',
        defaultLocale: 'zh-CN',
        defaultStack: 'react-tailwind',
        themes: ['light'],
        defaultTheme: 'light',
        updatedAt: '2026-12-28',
        sources: [{ type: 'preset', trustLevel: 'inferred', label: 'initial preset' }],
        provenance: {
          'required.light.--primary': 'human',
        },
        files: {
          tokens: 'tokens.json',
          domain: 'domain.md',
          rules: 'rules.md',
        },
      },
      null,
      2
    )
  );
  writeFileEnsure(
    path.join(packDir, 'tokens.json'),
    JSON.stringify(
      {
        schemaVersion: '1.0.0',
        productId,
        required: {
          light: {
            '--primary': '221 83% 53%',
            '--primary-foreground': '0 0% 100%',
            '--background': '0 0% 100%',
            '--foreground': '222 47% 11%',
            '--border': '214 32% 91%',
          },
          fonts: {
            '--font-sans': 'Inter, system-ui, sans-serif',
            '--font-mono': 'JetBrains Mono, monospace',
          },
          radius: { '--radius': '6px' },
        },
        optional: { light: {}, dark: {} },
      },
      null,
      2
    )
  );
  writeFileEnsure(path.join(packDir, 'domain.md'), '# 业务词典\n\n- 仓库：代码托管单元。\n');
  writeFileEnsure(path.join(packDir, 'rules.md'), '# 产品规范\n\n- 优先复用官方 Storybook 组件。\n');
  // 模拟一个已在本地 blocks/ 孵化的组件，用于测试 promotedToOfficial 收口检出
  writeFileEnsure(
    path.join(packDir, 'blocks/list-filter-bar.tsx'),
    `import * as React from 'react';
export function ProductListFilterBar() {
  return <div />;
}
`
  );
  return packDir;
}

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-sb-test-'));
  let sbV5 = null;
  let sbLegacy = null;

  try {
    console.log('\n[1/8] L1 Storybook 协议采集与 /stories.json 降级');
    assert(
      normalizeStorybookUrl('https://user:secret@storybook.runjs.cn/index.json/') === 'https://storybook.runjs.cn',
      'normalizeStorybookUrl 剥离 URL 凭据、/index.json 与末尾斜杠'
    );
    const parsedTitle = parseStoryTitle('Common/ListFilterBar 列表筛选条');
    assert(
      parsedTitle.category === 'Common' && parsedTitle.name === 'ListFilterBar' && parsedTitle.zhName === '列表筛选条',
      'parseStoryTitle 准确拆分分类、英文组件名与中文名称'
    );

    sbV5 = await createMockStorybookServer('v5');
    sbLegacy = await createMockStorybookServer('legacy-stories-only');

    const catalogV5 = await fetchStorybookIndex(sbV5.url, { proxy: false });
    assert(catalogV5.indexUrl.endsWith('/index.json') && catalogV5.totalComponents >= 18, 'L1 成功拉取 /index.json 并聚合组件目录');
    assert(Boolean(catalogV5.catalogHash) && catalogV5.catalogHash.length >= 16, 'L1 生成稳定 catalogHash');
    const sbBtn = catalogV5.components.find((c) => c.name === 'Button');
    assert(
      sbBtn && sbBtn.defaultIframeUrl.includes('%E6%8C%89%E9%92%AE') && sbBtn.storyCount === 2,
      '中文 Story ID 正确 URL 编码并聚合多 Story 变体'
    );

    const catalogLegacy = await fetchStorybookIndex(sbLegacy.url, { proxy: false });
    assert(
      catalogLegacy.indexUrl.endsWith('/stories.json') && catalogLegacy.totalComponents >= 18,
      '/index.json 404 时自动降级至 /stories.json'
    );

    console.log('\n[2/8] L2 仓库源码联动（均衡配额 + docs.description + types.ts Props + 缺文件降级）');
    const repoDir = createMockRepoDir(tmpDir);
    const provider = createRepoProvider(repoDir);
    const balanced = selectBalancedComponentsForEnrichment(catalogV5.components, 5);
    assert(
      balanced.some((c) => c.name === 'ListFilterBar') && balanced.some((c) => c.name === 'SideBar') && balanced.some((c) => c.name === 'Button'),
      '分类均衡采样配额优先覆盖 Common/、Project/ 与核心 Atoms（不被字母序截断）'
    );

    const enrichStats = await enrichCatalogFromRepo(catalogV5, provider, { maxStoryFiles: 10 });
    const enrichedBtn = catalogV5.components.find((c) => c.name === 'Button');
    const enrichedFilter = catalogV5.components.find((c) => c.name === 'ListFilterBar');
    const missingSideBar = catalogV5.components.find((c) => c.name === 'SideBar');
    assert(enrichStats.enrichedCount >= 2 && enrichStats.missingFiles >= 1, 'enrichCatalogFromRepo 返回准确丰富与缺失计数');
    assert(
      enrichedBtn && enrichedBtn.docsDescription && enrichedBtn.docsDescription.includes('严禁业务侧绕过 Button'),
      'parseStoryDocsDescription 正确拼接多行 + 号描述文本'
    );
    assert(
      enrichedBtn && Array.isArray(enrichedBtn.props) && enrichedBtn.props.length >= 4 && enrichedBtn.props.some((p) => p.name === 'variant'),
      '从同目录 ./types.ts 补齐原子组件 Props（解决 propsCount: 0）'
    );
    assert(
      enrichedFilter && enrichedFilter.docsDescription && enrichedFilter.docsDescription.includes('列表页统一筛选'),
      'Common 业务组件 docsDescription 与 args 完整提取'
    );
    assert(
      missingSideBar && !missingSideBar.sourceEnriched && Boolean(missingSideBar.defaultIframeUrl),
      '跨分支缺失的 Story 文件静默降级不报错且保留目录与 iframeUrl'
    );

    console.log('\n[3/8] 双指纹增量快检（commitSha + catalogHash）与变化重同步');
    const productsRoot = path.join(tmpDir, 'products');
    const productId = 'sb-demo';
    const packDir = createSeedProductPack(productsRoot, productId);

    const run1 = await scanRepositoryAsync(repoDir, {
      storybookUrl: sbV5.url,
      deep: true,
      syncProduct: productId,
      productsRoot,
    });
    assert(run1.syncResult && !run1.syncResult.skipped, '首次联合同步成功落盘');
    const manifestAfter1 = JSON.parse(fs.readFileSync(path.join(packDir, 'manifest.json'), 'utf8'));
    const sbCatalogDisk = JSON.parse(fs.readFileSync(path.join(packDir, 'source', 'storybook-catalog.json'), 'utf8'));
    const repoCompsDisk = JSON.parse(fs.readFileSync(path.join(packDir, 'source', 'repo-components.json'), 'utf8'));
    assert(
      manifestAfter1.externalStorybookUrl === sbV5.url &&
        manifestAfter1.files.storybookCatalog === 'source/storybook-catalog.json' &&
        manifestAfter1.sources.some((s) => s.type === 'storybook' && s.trustLevel === 'official'),
      'manifest.json 正确登记 externalStorybookUrl、storybookCatalog 与 official storybook source'
    );
    assert(
      sbCatalogDisk.totalComponents >= 18 &&
        repoCompsDisk.components.some((c) => c.name === 'Button' && c.props && c.props.length >= 4 && c.docsDescription),
      'storybook-catalog.json 落盘且 Button 的 types.ts Props 与 docsDescription 融合写入 repo-components.json'
    );

    // 二次运行：commitSha + catalogHash 均不变 -> 短路跳过
    const run2 = await scanRepositoryAsync(repoDir, {
      storybookUrl: sbV5.url,
      deep: true,
      syncProduct: productId,
      productsRoot,
    });
    assert(run2.syncResult && run2.syncResult.skipped === true, 'commitSha + catalogHash 均未变时增量快速跳过');

    // Mock Storybook 新增组件改变 catalogHash -> 触发重同步
    sbV5.state.extraEntries['common-viewswitch-视图切换--default'] = {
      id: 'common-viewswitch-视图切换--default',
      title: 'Common/ViewSwitch 视图切换',
      name: 'Default',
      importPath: './common/components/ViewSwitch/ViewSwitch.stories.tsx',
      componentPath: './common/components/ViewSwitch/index.tsx',
      type: 'story',
      tags: ['dev'],
    };
    const run3 = await scanRepositoryAsync(repoDir, {
      storybookUrl: sbV5.url,
      deep: true,
      syncProduct: productId,
      productsRoot,
    });
    assert(
      run3.syncResult && !run3.syncResult.skipped && run3.storybookCatalog.catalogHash !== sbCatalogDisk.catalogHash,
      'catalogHash 变化时自动打破跳过缓存触发增量刷新'
    );

    console.log('\n[4/8] promotedToOfficial 自动转正收口检测');
    const repoProfileDisk = JSON.parse(fs.readFileSync(path.join(packDir, 'source', 'repo-profile.json'), 'utf8'));
    assert(
      Array.isArray(repoProfileDisk.promotedToOfficial) &&
        repoProfileDisk.promotedToOfficial.some(
          (p) => p.localComponent === 'ProductListFilterBar' && p.officialName === 'ListFilterBar'
        ),
      '准确检出 blocks/list-filter-bar.tsx 中的 ProductListFilterBar 已转正至官方 Storybook'
    );

    console.log('\n[5/8] 编译摘要与 mdss-build.js 关键词召回及 --dense <= 35 行硬约束');
    const tokensIndex = JSON.parse(fs.readFileSync(path.join(packDir, 'generated', 'tokens-index.json'), 'utf8'));
    assert(
      tokensIndex.storybookEnrichment &&
        tokensIndex.storybookEnrichment.storybookUrl === sbV5.url &&
        tokensIndex.storybookEnrichment.totalComponents >= 19,
      'compileProductPack() 将 storybookEnrichment 摘要写入 generated/tokens-index.json'
    );
    const buildRes = spawnSync(
      process.execPath,
      [
        path.join(REPO_ROOT, 'scripts', 'mdss-build.js'),
        '仓库列表筛选与设置侧边栏',
        '--product',
        productId,
        '--products-root',
        productsRoot,
        '--dense',
      ],
      { cwd: REPO_ROOT, encoding: 'utf8' }
    );
    const denseLines = (buildRes.stdout || '').trim().split('\n').filter(Boolean);
    assert(buildRes.status === 0, 'mdss-build.js --dense 执行退出码为 0');
    assert(
      denseLines.length <= 35,
      `mdss-build.js --dense 严守 <= 35 行硬约束（实测 ${denseLines.length} 行）`
    );
    assert(
      buildRes.stdout.includes('Storybook(') &&
        (buildRes.stdout.includes('ListFilterBar') || buildRes.stdout.includes('SideBar')),
      'mdss-build.js --dense 输出官方 Storybook 召回行并命中业务组件'
    );

    console.log('\n[6/8] MCP 5 工具强门禁与 storybookUrl 入参暴露');
    const mcpReq = [
      JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } } }),
      JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
    ].join('\n') + '\n';
    const mcpRun = spawnSync(process.execPath, [path.join(REPO_ROOT, 'scripts', 'mcp-server.js')], {
      cwd: REPO_ROOT,
      input: mcpReq,
      encoding: 'utf8',
      timeout: 8000,
    });
    const mcpResponses = (mcpRun.stdout || '')
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((l) => {
        try {
          return JSON.parse(l);
        } catch {
          return null;
        }
      })
      .filter(Boolean);
    const listResp = mcpResponses.find((r) => r.id === 2);
    const tools = (listResp && listResp.result && listResp.result.tools) || [];
    const scanTool = tools.find((t) => t.name === 'mdss_scan_repo');
    assert(tools.length === 5, `mcp-server.js 严格保持 5 个标准工具（实测 ${tools.length} 个）`);
    assert(
      scanTool &&
        scanTool.inputSchema &&
        scanTool.inputSchema.properties &&
        scanTool.inputSchema.properties.storybookUrl &&
        scanTool.inputSchema.properties.storybookProbe,
      'mdss_scan_repo 暴露 storybookUrl 与 storybookProbe 参数'
    );

    console.log('\n[7/8] export-to-host.js 受控回流 4 件套与官方同名冲突预警');
    const newCompFile = path.join(tmpDir, 'AiTeammatePanel.tsx');
    writeFileEnsure(
      newCompFile,
      `import * as React from 'react';
import { cn } from '../../../workbench/src/lib/utils';
import { ProductButton } from '../components/primitives';

export interface AiTeammatePanelProps {
  title: string;
  loading?: boolean;
}

export function AiTeammatePanel({ title }: AiTeammatePanelProps) {
  return <section className={cn('p-4')}><ProductButton>{title}</ProductButton></section>;
}
`
    );
    const handoffOut1 = path.join(tmpDir, 'handoff-ai-panel');
    const exp1 = exportToHost({
      sourceFile: newCompFile,
      product: productId,
      tier: 'common',
      out: handoffOut1,
      productsRoot,
    });
    assert(
      fs.existsSync(exp1.files.component) &&
        fs.existsSync(exp1.files.story) &&
        fs.existsSync(exp1.files.tokenDiff) &&
        fs.existsSync(exp1.files.prHandoff),
      'export-to-host.js 完整生成 4 件套（TSX + CSF3 Story + token-diff.md + PR-HANDOFF.md）'
    );
    const expCompCode = fs.readFileSync(exp1.files.component, 'utf8');
    const expStoryCode = fs.readFileSync(exp1.files.story, 'utf8');
    const expTokenDiff = fs.readFileSync(exp1.files.tokenDiff, 'utf8');
    const expPrHandoff = fs.readFileSync(exp1.files.prHandoff, 'utf8');
    assert(expCompCode.includes('TODO(host-handoff)') && exp1.mdssInternalImportsCount === 2, '自动识别并标注 MDSS 内部导入替换提示');
    assert(
      expStoryCode.includes("tags: ['autodocs']") &&
        expStoryCode.includes('export const Loading') &&
        expStoryCode.includes('export const Empty') &&
        expStoryCode.includes('export const Error') &&
        expStoryCode.includes('export const Disabled'),
      '生成的 CSF3 Story 包含 autodocs 与五态矩阵模板'
    );
    assert(expTokenDiff.includes('required.light.--primary') && expTokenDiff.includes('221 83% 53%'), 'token-diff.md 列出 human 锁定 Token 差异');
    assert(
      expPrHandoff.includes('三次法则') &&
        expPrHandoff.includes('AGENTS.md') &&
        expPrHandoff.includes(`--storybook-url ${sbV5.url}`),
      'PR-HANDOFF.md 包含三次法则清单一览、宿主 docsHints 与 PR 合入后反向收口命令'
    );

    // 同名冲突预警验证
    const overlapOut = path.join(tmpDir, 'handoff-overlap');
    const exp2 = exportToHost({
      sourceFile: path.join(packDir, 'blocks', 'list-filter-bar.tsx'),
      product: productId,
      tier: 'common',
      out: overlapOut,
      productsRoot,
    });
    const overlapPrMd = fs.readFileSync(exp2.files.prHandoff, 'utf8');
    assert(
      Boolean(exp2.officialOverlapWarning) &&
        exp2.officialOverlaps.some((o) => o.name === 'ListFilterBar') &&
        overlapPrMd.includes('官方 Storybook 同名/近名组件预警'),
      'export-to-host.js 准确触发官方 Storybook 同名组件冲突预警'
    );

    console.log('\n[8/8] scaffold-product-layers.js ProductFooter 脱敏占位美化');
    const appShellCode = generateAppShellTsx(
      {
        id: 'footer-demo',
        name: 'Footer Demo',
        layout: { archetype: 'top-only', navAlignment: 'left' },
      },
      [{ label: '首页', href: '/' }],
      [],
      {
        footer: {
          groups: [
            {
              title: '联系我们',
              links: [
                { label: '邮箱：[REDACTED_EMAIL]', href: 'mailto:[REDACTED_EMAIL]' },
                { label: '热线：[REDACTED_PHONE]', href: 'tel:[REDACTED_PHONE]' },
              ],
            },
          ],
          flatLinks: [{ label: '[REDACTED_EMAIL]', href: 'mailto:[REDACTED_EMAIL]' }],
          legalLinks: [{ label: '隐私政策', href: '/privacy' }],
          copyright: '© 2026 Demo | [REDACTED_PHONE]',
          filingBar: {
            items: [{ label: '客服电话 [REDACTED_PHONE]', href: null }],
          },
        },
      }
    );
    assert(
      !appShellCode.includes('[REDACTED_EMAIL]') &&
        !appShellCode.includes('[REDACTED_PHONE]') &&
        appShellCode.includes('contact@example.com') &&
        appShellCode.includes('400-000-0000'),
      'ProductFooter 将 [REDACTED_EMAIL] / [REDACTED_PHONE] 美化为 contact@example.com / 400-000-0000'
    );

    console.log(`\n=== 测试汇总：${passCount} 通过，${failCount} 失败 ===`);
    if (failCount > 0) process.exit(1);
  } finally {
    if (sbV5) await sbV5.close();
    if (sbLegacy) await sbLegacy.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('❌ 测试执行异常:', err);
  process.exit(1);
});
