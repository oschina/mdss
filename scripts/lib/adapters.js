/**
 * MDSS Multi-Stack Adapter Registry Helper
 * ============================================================
 * 纯原生 Node.js（零第三方依赖）。
 * 统一读取 core/adapters/registry.json，提供栈名归一化、别名解析、
 * 按文件后缀与内容特征自动推断栈等公共能力，供所有脚本共用。
 */

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const REGISTRY_PATH = path.join(REPO_ROOT, 'core', 'adapters', 'registry.json');

let cachedRegistry = null;

function loadRegistry(registryPath = REGISTRY_PATH) {
  if (registryPath === REGISTRY_PATH && cachedRegistry) {
    return cachedRegistry;
  }
  const raw = fs.readFileSync(registryPath, 'utf8');
  const data = JSON.parse(raw);
  if (registryPath === REGISTRY_PATH) {
    cachedRegistry = data;
  }
  return data;
}

function listStacks() {
  return loadRegistry().stacks;
}

function getDefaultStack() {
  const reg = loadRegistry();
  return reg.stacks.find((s) => s.id === reg.defaultStack) || reg.stacks[0];
}

function getValidStackIds() {
  return listStacks().map((s) => s.id);
}

/**
 * 将用户或 CLI 输入的栈名/别名归一化为标准栈对象。
 * - 传入空值/null/undefined 返回 null
 * - 传入非法栈名抛出带友好提示的 Error
 */
function resolveStack(input, options = {}) {
  const { allowNull = true } = options;
  if (input === undefined || input === null || String(input).trim() === '') {
    if (allowNull) return null;
    return getDefaultStack();
  }
  const normalized = String(input).trim().toLowerCase();
  const stacks = listStacks();
  for (const s of stacks) {
    if (s.id === normalized) return s;
    if (Array.isArray(s.aliases) && s.aliases.some((a) => a.toLowerCase() === normalized)) {
      return s;
    }
  }
  const validList = stacks.map((s) => s.id).join(', ');
  throw new Error(`不支持的技术栈 "${input}"。可选标准栈: ${validList}`);
}

/**
 * 尝试解析栈名，不抛错（非法时返回 null）。
 */
function tryResolveStack(input) {
  try {
    return resolveStack(input, { allowNull: true });
  } catch (_) {
    return null;
  }
}

/**
 * 根据文件路径后缀与源码内容特征自动推断技术栈。
 */
function inferStackFromFile(filePath, content = '') {
  const ext = path.extname(String(filePath || '')).toLowerCase();
  const text = String(content || '');

  if (ext === '.html' || ext === '.htm') {
    return resolveStack('html');
  }

  if (ext === '.vue') {
    if (
      /from\s+['"]ant-design-vue['"]/.test(text) ||
      /from\s+['"]@ant-design\/icons-vue['"]/.test(text) ||
      /<a-(?:button|config-provider|layout|table|modal|drawer|form|input|select|tabs|tag|card|empty|skeleton|menu)\b/i.test(text) ||
      /antd-theme\.json/.test(text)
    ) {
      return resolveStack('vue-antd');
    }
    if (
      /from\s+['"]element-plus['"]/.test(text) ||
      /from\s+['"]@element-plus\//.test(text) ||
      /<el-[a-z-]+[\s>]/i.test(text) ||
      /element-plus\.css/.test(text)
    ) {
      return resolveStack('vue-element-plus');
    }
    return resolveStack('vue-tailwind');
  }

  if (ext === '.tsx' || ext === '.jsx' || ext === '.ts' || ext === '.js') {
    if (
      /from\s+['"]antd['"]/.test(text) ||
      /from\s+['"]@ant-design\//.test(text) ||
      /antd-theme\.json/.test(text) ||
      /<ConfigProvider\b/.test(text)
    ) {
      return resolveStack('react-antd');
    }
    if (
      /^\s*['"]use client['"]\s*;?/m.test(text) ||
      /from\s+['"]next\/(?:link|image|navigation|router)['"]/.test(text)
    ) {
      return resolveStack('nextjs');
    }
    return resolveStack('react-tailwind');
  }

  return getDefaultStack();
}

/**
 * 根据目录内文件集合推断技术栈（优先识别目录内的主要页面入口文件）。
 */
function inferStackFromFiles(filePaths) {
  if (!Array.isArray(filePaths) || filePaths.length === 0) {
    return getDefaultStack();
  }
  const priorityOrder = (fp) => {
    const base = path.basename(fp).toLowerCase();
    if (base === 'page.vue' || base.endsWith('.vue')) return 1;
    if (base === 'index.html' || base.endsWith('.html')) return 2;
    if (base === 'page.tsx' || base === 'page.jsx') return 3;
    return 4;
  };
  const sorted = [...filePaths].sort((a, b) => priorityOrder(a) - priorityOrder(b));
  for (const fp of sorted) {
    try {
      const content = fs.existsSync(fp) ? fs.readFileSync(fp, 'utf8') : '';
      return inferStackFromFile(fp, content);
    } catch (_) {
      // continue
    }
  }
  return getDefaultStack();
}

function getPreviewDriver(stackOrId) {
  const stack = typeof stackOrId === 'string' ? resolveStack(stackOrId) : stackOrId;
  if (!stack) return 'builtin-vite-react';
  if (stack.previewDriver) return stack.previewDriver;
  if (stack.id === 'html') return 'builtin-static-html';
  return 'builtin-vite-react';
}

function getPreviewRuntime(stackOrId) {
  const stack = typeof stackOrId === 'string' ? resolveStack(stackOrId) : stackOrId;
  return (stack && stack.previewRuntime) || null;
}

module.exports = {
  REGISTRY_PATH,
  loadRegistry,
  listStacks,
  getDefaultStack,
  getValidStackIds,
  resolveStack,
  tryResolveStack,
  inferStackFromFile,
  inferStackFromFiles,
  getPreviewDriver,
  getPreviewRuntime,
};
