#!/usr/bin/env node

/**
 * MDSS Product Storybook Runner — 产品级 Storybook 统一启动与构建器
 * ============================================================
 * 每个产品的 Components / Blocks / Templates Stories 归属各自
 * products/<id>/.storybook/ 目录，共享 workbench/node_modules 依赖基座。
 *
 * 用法：
 *   node MDSS/scripts/storybook-product.js dev moark [--port 6006]
 *   node MDSS/scripts/storybook-product.js dev accordee [--port 6007]
 *   node MDSS/scripts/storybook-product.js build accordee [-o /tmp/out]
 *   node MDSS/scripts/storybook-product.js list
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const PRODUCTS_DIR = path.join(REPO_ROOT, 'products');
const WORKBENCH_DIR = path.join(REPO_ROOT, 'workbench');

function listStorybookProducts() {
  if (!fs.existsSync(PRODUCTS_DIR)) return [];
  return fs
    .readdirSync(PRODUCTS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
    .map((d) => d.name)
    .filter((id) => fs.existsSync(path.join(PRODUCTS_DIR, id, '.storybook', 'main.ts')))
    .sort();
}

function main() {
  const args = process.argv.slice(2);
  const cmd = args[0] || 'list';

  if (cmd === 'list' || cmd === '--list') {
    const list = listStorybookProducts();
    console.log('\n📚 已配置专属 Storybook 的产品列表：');
    if (list.length === 0) {
      console.log('  （暂无）');
    } else {
      for (const id of list) {
        console.log(`  - ${id}  (products/${id}/.storybook/)`);
      }
    }
    console.log('\n示例：node MDSS/scripts/storybook-product.js dev accordee --port 6006\n');
    return;
  }

  if (cmd !== 'dev' && cmd !== 'build') {
    console.error(`❌ 不支持的命令: ${cmd}（请使用 dev | build | list）`);
    process.exit(1);
  }

  const productId = args[1];
  if (!productId) {
    console.error('❌ 请指定产品 ID，例如：node MDSS/scripts/storybook-product.js dev accordee');
    process.exit(1);
  }

  const configDir = path.join(PRODUCTS_DIR, productId, '.storybook');
  if (!fs.existsSync(path.join(configDir, 'main.ts'))) {
    console.error(`❌ 未找到产品 "${productId}" 的专属 Storybook 配置: ${configDir}`);
    console.error(`   可用产品: ${listStorybookProducts().join(', ') || '无'}`);
    process.exit(1);
  }

  const extraArgs = args.slice(2);
  const sbArgs =
    cmd === 'dev'
      ? ['storybook', 'dev', '-c', configDir, '--no-open', ...extraArgs]
      : ['storybook', 'build', '-c', configDir, ...extraArgs];

  const nodePath = [
    path.join(WORKBENCH_DIR, 'node_modules'),
    process.env.NODE_PATH,
  ]
    .filter(Boolean)
    .join(path.delimiter);

  console.log(`\n🚀 [${productId}] 启动产品级 Storybook (${cmd}) -> ${path.relative(REPO_ROOT, configDir)}\n`);
  const res = spawnSync('npx', sbArgs, {
    cwd: WORKBENCH_DIR,
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_PATH: nodePath,
      STORYBOOK_DISABLE_TELEMETRY: '1',
    },
  });

  process.exit(res.status === null ? 1 : res.status);
}

if (require.main === module) {
  main();
}

module.exports = { listStorybookProducts };
