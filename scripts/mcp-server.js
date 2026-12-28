#!/usr/bin/env node

/**
 * MDSS MCP Server — 零依赖标准 Model Context Protocol (stdio JSON-RPC 2.0)
 * ============================================================
 * 纯原生 Node.js（零第三方依赖），供 Cursor / Claude Code / Antigravity / Windsurf 等
 * 支持 MCP 的客户端直接挂载使用。
 *
 * 暴露 5 个核心工具：
 *   1. mdss_list_products : 列出全部已建档产品及状态
 *   2. mdss_plan_page     : 按产品档案与需求输出推荐骨架/模板、做页诀窍卡与铁律
 *   3. mdss_verify_page   : 对指定页面文件执行 P0/P1 自动质检并返回行号与修复建议
 *   4. mdss_evolve_rule   : 沉淀验收纠错为产品专属规矩（带查重与冲突预警）
 *   5. mdss_scan_repo     : 扫描存量前端仓库技术栈、UI 库与既有组件
 */

const path = require('path');
const readline = require('readline');
const { execFileSync } = require('child_process');

const { listProducts } = require('./compile-pack.js');
const { verifyTarget } = require('./verify-page.js');
const { addRule } = require('./evolve-pack.js');
const { scanRepository, scanRepositoryAsync } = require('./scan-repo.js');
const { getValidStackIds } = require('./lib/adapters.js');
const { getLocalVersion, checkForUpdate, formatUpdateNotice } = require('./lib/update-checker.js');

const REPO_ROOT = path.resolve(__dirname, '..');
const VALID_STACK_IDS = getValidStackIds();

const TOOLS = [
  {
    name: 'mdss_list_products',
    description: '列出 MDSS 仓库中所有已建档的产品档案包 ID 与概况。',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'mdss_plan_page',
    description: '根据产品档案 ID 与中文/英文页面需求，返回匹配的页面模板或通用 B 端动态骨架、按需做页诀窍卡与核心铁律。',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '页面需求描述，例如“财务对账审批列表页”' },
        product: { type: 'string', description: '产品档案 ID，例如 moark / finledger / linear-ops', default: 'moark' },
        stack: {
          type: 'string',
          enum: VALID_STACK_IDS,
          description: '可选目标输出技术栈（如 react-tailwind / nextjs / html / vue-tailwind / vue-element-plus / react-antd）',
        },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'mdss_verify_page',
    description: '对指定业务页面文件或目录执行 P0/P1 自动质检（防 AI 廉价感、多 Primary 按钮、幽灵变量、硬编码色阶）。',
    inputSchema: {
      type: 'object',
      properties: {
        targetPath: { type: 'string', description: '待检查的 TSX/JSX/Vue/HTML 文件或目录路径' },
        product: { type: 'string', description: '用于校验变量合法性的产品档案 ID', default: 'moark' },
        stack: {
          type: 'string',
          enum: VALID_STACK_IDS,
          description: '可选目标技术栈（不传时按文件后缀与内容自动推断）',
        },
      },
      required: ['targetPath'],
      additionalProperties: false,
    },
  },
  {
    name: 'mdss_evolve_rule',
    description: '将页面验收中总结的产品专属规矩沉淀进 products/<product>/rules.md（自动查重与同主题冲突预警）。',
    inputSchema: {
      type: 'object',
      properties: {
        product: { type: 'string', description: '产品档案 ID' },
        title: { type: 'string', description: '规矩简短标题' },
        rule: { type: 'string', description: '一句话具体规矩' },
        reason: { type: 'string', description: '为什么要遵守这条规矩' },
        force: { type: 'boolean', description: '遇到同主题预警时是否强制写入', default: false },
      },
      required: ['product', 'title', 'rule'],
      additionalProperties: false,
    },
  },
  {
    name: 'mdss_scan_repo',
    description: '扫描存量前端代码库（支持本地路径或 Gitee URL），提取技术栈、样式 Token、真实组件接口与路由，并可选反向同步至产品档案。',
    inputSchema: {
      type: 'object',
      properties: {
        repoPath: { type: 'string', description: '目标存量前端项目目录路径或 Gitee URL（兼容旧参数名）' },
        repo: { type: 'string', description: '目标存量前端项目目录路径或 Gitee URL（如 https://gitee.com/owner/repo.git）' },
        ref: { type: 'string', description: '可选远程分支/标签/Commit（如 refactor/repo-revamp）' },
        subpath: { type: 'string', description: '可选 Monorepo 子包路径（如 packages/web）' },
        deep: { type: 'boolean', description: '是否启用 5 维深度提取（Token/组件接口/路由/规范指针）', default: false },
        syncProduct: { type: 'string', description: '可选目标产品档案 ID，启用后自动反向同步至产品档案' },
        storybookUrl: { type: 'string', description: '可选官方在线 Storybook 地址（如 https://storybook.runjs.cn/），拉取全量组件目录并联动 Story 规范，默认同时开启 L3 样式与聚焦态实测' },
        storybookProbe: { type: 'boolean', description: '配合 storybookUrl 是否开启 L3 无头浏览器单组件样式与聚焦态采样（传入 storybookUrl 时默认 true，传 false 可跳过）', default: true },
        productsRoot: { type: 'string', description: '可选自定义产品档案根目录（沙箱测试用）' },
        force: { type: 'boolean', description: '忽略 commitSha 增量缓存强制重同步', default: false },
        emitPack: { type: 'boolean', description: '是否在本地目标仓库生成 .design-pack/ 复用档案', default: false },
      },
      additionalProperties: false,
    },
  },
];

function handleToolCall(name, args = {}) {
  if (name === 'mdss_list_products') {
    const products = listProducts();
    const updateInfo = checkForUpdate();
    const payload = {
      version: updateInfo.localVersion,
      count: products.length,
      products,
      ...(updateInfo.updateAvailable ? { updateNotice: formatUpdateNotice(updateInfo) } : {}),
    };
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(payload, null, 2),
        },
      ],
    };
  }

  if (name === 'mdss_plan_page') {
    const query = String(args.query || '').trim();
    if (!query) throw new Error('参数 query 不能为空');
    const product = String(args.product || 'moark').trim();
    const cliArgs = [path.join(__dirname, 'mdss-build.js'), query, '--product', product, '--dense'];
    if (args.stack) {
      cliArgs.push('--stack', String(args.stack).trim());
    }
    const out = execFileSync(
      process.execPath,
      cliArgs,
      { cwd: REPO_ROOT, encoding: 'utf8' }
    );
    return {
      content: [{ type: 'text', text: out.trim() }],
    };
  }

  if (name === 'mdss_verify_page') {
    const targetPath = String(args.targetPath || '').trim();
    if (!targetPath) throw new Error('参数 targetPath 不能为空');
    const product = String(args.product || 'moark').trim();
    const report = verifyTarget(targetPath, {
      productId: product,
      ...(args.stack ? { stack: String(args.stack).trim() } : {}),
    });
    return {
      content: [{ type: 'text', text: JSON.stringify(report, null, 2) }],
    };
  }

  if (name === 'mdss_evolve_rule') {
    const res = addRule({
      productId: args.product,
      title: args.title,
      rule: args.rule,
      reason: args.reason,
      force: Boolean(args.force),
    });
    return {
      content: [{ type: 'text', text: JSON.stringify(res, null, 2) }],
    };
  }

  if (name === 'mdss_scan_repo') {
    const target = String(args.repo || args.repoPath || '').trim();
    if (!target) throw new Error('参数 repo / repoPath 不能为空');
    const isRemote = /^(?:https?:\/\/|git@|gitee:)/i.test(target);
    const needsAsync = isRemote || Boolean(args.deep) || Boolean(args.subpath) || Boolean(args.syncProduct) || Boolean(args.ref) || Boolean(args.storybookUrl);
    if (!needsAsync) {
      const res = scanRepository(target, { emitPack: Boolean(args.emitPack) });
      return {
        content: [{ type: 'text', text: JSON.stringify(res, null, 2) }],
      };
    }
    return scanRepositoryAsync(target, {
      ref: args.ref ? String(args.ref).trim() : null,
      subpath: args.subpath ? String(args.subpath).trim() : '',
      deep: Boolean(args.deep),
      syncProduct: args.syncProduct ? String(args.syncProduct).trim() : null,
      storybookUrl: args.storybookUrl ? String(args.storybookUrl).trim() : null,
      storybookProbe: args.storybookProbe !== undefined ? Boolean(args.storybookProbe) : Boolean(args.storybookUrl),
      productsRoot: args.productsRoot ? String(args.productsRoot).trim() : null,
      force: Boolean(args.force),
      emitPack: Boolean(args.emitPack),
    }).then((res) => ({
      content: [{ type: 'text', text: JSON.stringify(res, null, 2) }],
    }));
  }

  throw new Error(`未知 MCP 工具: ${name}`);
}

function handleJsonRpcRequest(req) {
  if (!req || req.jsonrpc !== '2.0' || !req.method) {
    return {
      jsonrpc: '2.0',
      id: req?.id ?? null,
      error: { code: -32600, message: 'Invalid JSON-RPC 2.0 Request' },
    };
  }

  // 通知类消息无需返回响应
  if (req.id === undefined || req.method === 'notifications/initialized') {
    return null;
  }

  try {
    if (req.method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id: req.id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: {
            name: 'mdss-design-engine',
            version: getLocalVersion(REPO_ROOT),
          },
        },
      };
    }

    if (req.method === 'ping') {
      return { jsonrpc: '2.0', id: req.id, result: {} };
    }

    if (req.method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id: req.id,
        result: { tools: TOOLS },
      };
    }

    if (req.method === 'tools/call') {
      const { name, arguments: toolArgs } = req.params || {};
      try {
        const toolResult = handleToolCall(name, toolArgs);
        if (toolResult && typeof toolResult.then === 'function') {
          return toolResult
            .then((resolved) => ({ jsonrpc: '2.0', id: req.id, result: resolved }))
            .catch((toolErr) => ({
              jsonrpc: '2.0',
              id: req.id,
              result: {
                content: [{ type: 'text', text: `Error: ${toolErr.message}` }],
                isError: true,
              },
            }));
        }
        return { jsonrpc: '2.0', id: req.id, result: toolResult };
      } catch (toolErr) {
        return {
          jsonrpc: '2.0',
          id: req.id,
          result: {
            content: [{ type: 'text', text: `Error: ${toolErr.message}` }],
            isError: true,
          },
        };
      }
    }

    return {
      jsonrpc: '2.0',
      id: req.id,
      error: { code: -32601, message: `Method not found: ${req.method}` },
    };
  } catch (err) {
    return {
      jsonrpc: '2.0',
      id: req.id,
      error: { code: -32603, message: err.message },
    };
  }
}

if (require.main === module) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  let serialQueue = Promise.resolve();

  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    serialQueue = serialQueue.then(async () => {
      let parsed;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        process.stdout.write(
          JSON.stringify({
            jsonrpc: '2.0',
            id: null,
            error: { code: -32700, message: 'Parse error' },
          }) + '\n'
        );
        return;
      }
      const response = await handleJsonRpcRequest(parsed);
      if (response) {
        process.stdout.write(JSON.stringify(response) + '\n');
      }
    });
  });

  rl.on('close', () => {
    serialQueue.finally(() => {
      process.exit(0);
    });
  });
}

module.exports = {
  TOOLS,
  handleToolCall,
  handleJsonRpcRequest,
};
