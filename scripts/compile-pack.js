#!/usr/bin/env node

/**
 * MDSS Product Pack Compiler — 唯一源头编译器
 * ============================================================
 * 纯原生 Node.js（零第三方依赖）。
 * 读取 products/<id>/manifest.json 与 tokens.json，结合通用底座
 * core/defaults/tokens-defaults.json 执行四层样式合并，自动生成：
 *   1. products/<id>/generated/semantic.css
 *   2. products/<id>/generated/tokens-index.json
 *   3. products/<id>/generated/check-manifest.json
 */

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..');
const PRODUCTS_DIR = path.join(REPO_ROOT, 'products');
const DEFAULTS_PATH = path.join(REPO_ROOT, 'core', 'defaults', 'tokens-defaults.json');

const VALID_TRUST_LEVELS = new Set(['human', 'official', 'measured', 'inferred']);
const VALID_CATEGORIES = new Set(['b2b-console', 'saas', 'ai-tool', 'dev-platform', 'data-platform', 'other']);
const VALID_STATUS = new Set(['draft', 'verified', 'production']);
const REQUIRED_LIGHT_TOKENS = ['--background', '--foreground', '--primary', '--primary-foreground'];
const REQUIRED_FONT_TOKENS = ['--font-sans'];

function readJson(filePath) {
  let raw;
  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch (err) {
    throw new Error(`无法读取文件 ${filePath}: ${err.message}`);
  }
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`JSON 格式损坏 (${filePath}): ${err.message}`);
  }
}

function listProducts(productsDir = PRODUCTS_DIR) {
  if (!fs.existsSync(productsDir)) return [];
  return fs
    .readdirSync(productsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .filter((id) => fs.existsSync(path.join(productsDir, id, 'manifest.json')))
    .sort();
}

function validateManifest(manifest, expectedId) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object') {
    return ['manifest.json 必须是合法 JSON 对象'];
  }

  const requiredFields = ['schemaVersion', 'id', 'name', 'category', 'status', 'updatedAt', 'sources', 'provenance'];
  for (const field of requiredFields) {
    if (manifest[field] === undefined || manifest[field] === null || manifest[field] === '') {
      errors.push(`manifest.json 缺少必填字段: ${field}`);
    }
  }

  if (manifest.id && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(manifest.id)) {
    errors.push(`manifest.json 的 id 必须为 kebab-case 小写英文: "${manifest.id}"`);
  }
  if (expectedId && manifest.id && manifest.id !== expectedId) {
    errors.push(`manifest.json 的 id ("${manifest.id}") 与目录名 ("${expectedId}") 不一致`);
  }
  if (manifest.category && !VALID_CATEGORIES.has(manifest.category)) {
    errors.push(`manifest.json 的 category 非法: "${manifest.category}"`);
  }
  if (manifest.status && !VALID_STATUS.has(manifest.status)) {
    errors.push(`manifest.json 的 status 非法: "${manifest.status}"`);
  }
  if (!Array.isArray(manifest.sources) || manifest.sources.length === 0) {
    errors.push('manifest.json 的 sources 至少包含 1 个资料来源');
  } else {
    manifest.sources.forEach((src, idx) => {
      if (!src.type || !src.label || !VALID_TRUST_LEVELS.has(src.trustLevel)) {
        errors.push(`manifest.json sources[${idx}] 缺少 type/label 或 trustLevel 非法`);
      }
    });
  }

  if (manifest.provenance && typeof manifest.provenance === 'object') {
    for (const [key, level] of Object.entries(manifest.provenance)) {
      if (!VALID_TRUST_LEVELS.has(level)) {
        errors.push(`manifest.json provenance["${key}"] 可信度非法: "${level}"`);
      }
    }
  }

  return errors;
}

function validateTokenMap(mapObj, label, errors) {
  if (!mapObj) return;
  if (typeof mapObj !== 'object' || Array.isArray(mapObj)) {
    errors.push(`${label} 必须是键值对象`);
    return;
  }
  for (const [key, val] of Object.entries(mapObj)) {
    if (!key.startsWith('--')) {
      errors.push(`${label} 中的键 "${key}" 必须以 "--" 开头`);
    }
    if (typeof val !== 'string' || val.trim() === '') {
      errors.push(`${label}["${key}"] 的值必须是非空字符串`);
    }
  }
}

function validateTokens(tokens, expectedId) {
  const errors = [];
  if (!tokens || typeof tokens !== 'object') {
    return ['tokens.json 必须是合法 JSON 对象'];
  }
  if (tokens.schemaVersion !== '1.0.0') {
    errors.push(`tokens.json schemaVersion 必须为 "1.0.0"，当前为 "${tokens.schemaVersion}"`);
  }
  if (expectedId && tokens.productId !== expectedId) {
    errors.push(`tokens.json productId ("${tokens.productId}") 与目录名 ("${expectedId}") 不一致`);
  }
  if (!tokens.required || typeof tokens.required !== 'object') {
    errors.push('tokens.json 缺少第一层 required（必填招牌层）');
    return errors;
  }

  const reqLight = tokens.required.light || {};
  for (const tok of REQUIRED_LIGHT_TOKENS) {
    if (typeof reqLight[tok] !== 'string' || reqLight[tok].trim() === '') {
      errors.push(`tokens.json required.light 缺少必填招牌色: ${tok}`);
    }
  }

  const reqFonts = tokens.required.fonts || {};
  for (const tok of REQUIRED_FONT_TOKENS) {
    if (typeof reqFonts[tok] !== 'string' || reqFonts[tok].trim() === '') {
      errors.push(`tokens.json required.fonts 缺少必填字体: ${tok}`);
    }
  }

  validateTokenMap(tokens.required.light, 'required.light', errors);
  validateTokenMap(tokens.required.dark, 'required.dark', errors);
  validateTokenMap(tokens.required.fonts, 'required.fonts', errors);
  if (tokens.defaults) {
    validateTokenMap(tokens.defaults.light, 'defaults.light', errors);
    validateTokenMap(tokens.defaults.dark, 'defaults.dark', errors);
    validateTokenMap(tokens.defaults.layout, 'defaults.layout', errors);
  }
  if (tokens.optional) {
    validateTokenMap(tokens.optional.light, 'optional.light', errors);
    validateTokenMap(tokens.optional.dark, 'optional.dark', errors);
  }
  if (tokens.extensions) {
    validateTokenMap(tokens.extensions.light, 'extensions.light', errors);
    validateTokenMap(tokens.extensions.dark, 'extensions.dark', errors);
  }

  if (tokens.provenance && typeof tokens.provenance === 'object') {
    for (const [key, level] of Object.entries(tokens.provenance)) {
      if (!VALID_TRUST_LEVELS.has(level)) {
        errors.push(`tokens.json provenance["${key}"] 可信度非法: "${level}"`);
      }
    }
  }

  return errors;
}

function mergeFourLayers(tokens, baseDefaults, manifest = null) {
  const light = {};
  const dark = {};
  const meta = {};
  const provenance = tokens.provenance || {};
  const defaultProductTrust =
    (tokens.defaultTrustLevel && VALID_TRUST_LEVELS.has(tokens.defaultTrustLevel) && tokens.defaultTrustLevel) ||
    (manifest && manifest.status === 'production' ? 'official' : 'inferred');

  const applyLayer = (targetMap, sourceMap, layerName, mode) => {
    if (!sourceMap) return;
    const isBaseLayer = layerName === 'defaults-base' || layerName === 'optional-fallback';
    for (const [k, v] of Object.entries(sourceMap)) {
      targetMap[k] = v;
      const resolvedTrust = provenance[k] || (isBaseLayer ? 'official' : defaultProductTrust);
      if (!meta[k]) {
        meta[k] = { layer: layerName, trustLevel: resolvedTrust };
      } else {
        meta[k].layer = layerName;
        meta[k].trustLevel = resolvedTrust;
      }
      meta[k][mode] = v;
    }
  };

  // 1) 通用默认底座（defaults + optional 回退）
  applyLayer(light, baseDefaults.optionalFallbacks.light, 'optional-fallback', 'light');
  applyLayer(light, baseDefaults.defaults.light, 'defaults-base', 'light');
  applyLayer(light, baseDefaults.fonts, 'defaults-base', 'light');
  applyLayer(light, baseDefaults.defaults.layout, 'defaults-base', 'light');

  // 2) 产品覆盖 defaults / optional / required / extensions
  applyLayer(light, tokens.defaults && tokens.defaults.light, 'defaults', 'light');
  applyLayer(light, tokens.defaults && tokens.defaults.layout, 'defaults', 'light');
  applyLayer(light, tokens.optional && tokens.optional.light, 'optional', 'light');
  applyLayer(light, tokens.required.light, 'required', 'light');
  applyLayer(light, tokens.required.fonts, 'required', 'light');
  applyLayer(light, tokens.extensions && tokens.extensions.light, 'extensions', 'light');

  const hasDark =
    Boolean(tokens.required.dark && Object.keys(tokens.required.dark).length > 0) ||
    Boolean(tokens.defaults && tokens.defaults.dark && Object.keys(tokens.defaults.dark).length > 0) ||
    Boolean(tokens.optional && tokens.optional.dark && Object.keys(tokens.optional.dark).length > 0) ||
    Boolean(tokens.extensions && tokens.extensions.dark && Object.keys(tokens.extensions.dark).length > 0);

  if (hasDark) {
    applyLayer(dark, baseDefaults.optionalFallbacks.dark, 'optional-fallback', 'dark');
    applyLayer(dark, baseDefaults.defaults.dark, 'defaults-base', 'dark');
    applyLayer(dark, tokens.defaults && tokens.defaults.dark, 'defaults', 'dark');
    applyLayer(dark, tokens.optional && tokens.optional.dark, 'optional', 'dark');
    applyLayer(dark, tokens.required.dark, 'required', 'dark');
    applyLayer(dark, tokens.extensions && tokens.extensions.dark, 'extensions', 'dark');
  }

  return { light, dark, hasDark, meta };
}

function renderSemanticCss(manifest, merged) {
  const lines = [];
  lines.push('/* ============================================================');
  lines.push(`   [AUTO-GENERATED] ${manifest.name} (${manifest.id}) Semantic Tokens`);
  lines.push(`   唯一源头: products/${manifest.id}/tokens.json + core/defaults/tokens-defaults.json`);
  lines.push(`   编译命令: node scripts/compile-pack.js --product ${manifest.id}`);
  lines.push('   请勿手动编辑本产物，修改样式请改 tokens.json 后重新编译。');
  lines.push('   ============================================================ */');
  lines.push('');
  lines.push(':root {');
  lines.push('  color-scheme: light;');
  for (const [key, val] of Object.entries(merged.light)) {
    lines.push(`  ${key}: ${val};`);
  }
  lines.push('}');

  if (merged.hasDark) {
    lines.push('');
    lines.push('.dark {');
    lines.push('  color-scheme: dark;');
    for (const [key, val] of Object.entries(merged.dark)) {
      lines.push(`  ${key}: ${val};`);
    }
    lines.push('}');
  }

  lines.push('');
  return lines.join('\n');
}

function compileProductPack(productId, options = {}) {
  const productsDir = options.productsDir || PRODUCTS_DIR;
  const defaultsPath = options.defaultsPath || DEFAULTS_PATH;
  const checkOnly = Boolean(options.checkOnly);

  const packDir = path.join(productsDir, productId);
  const manifestPath = path.join(packDir, 'manifest.json');
  const tokensPath = path.join(packDir, 'tokens.json');

  if (!fs.existsSync(manifestPath)) {
    throw new Error(`找不到产品档案身份证: ${manifestPath}`);
  }
  if (!fs.existsSync(tokensPath)) {
    throw new Error(`找不到产品样式源头: ${tokensPath}`);
  }

  const manifest = readJson(manifestPath);
  const tokens = readJson(tokensPath);
  const baseDefaults = readJson(defaultsPath);

  const errors = [
    ...validateManifest(manifest, productId),
    ...validateTokens(tokens, productId)
  ];

  if (errors.length > 0) {
    const err = new Error(`产品档案 "${productId}" 校验失败:\n- ${errors.join('\n- ')}`);
    err.validationErrors = errors;
    throw err;
  }

  const merged = mergeFourLayers(tokens, baseDefaults, manifest);
  const semanticCss = renderSemanticCss(manifest, merged);

  const allTokenNames = Array.from(
    new Set([...Object.keys(merged.light), ...Object.keys(merged.dark)])
  ).sort();

  const tokensIndex = {
    schemaVersion: '1.0.0',
    productId: manifest.id,
    productName: manifest.name,
    hasDarkTheme: merged.hasDark,
    tokenCount: allTokenNames.length,
    tokens: merged.meta
  };

  const trustSummary = { human: 0, official: 0, measured: 0, inferred: 0 };
  for (const info of Object.values(merged.meta)) {
    if (trustSummary[info.trustLevel] !== undefined) {
      trustSummary[info.trustLevel]++;
    }
  }

  const checkManifest = {
    schemaVersion: '1.0.0',
    productId: manifest.id,
    productName: manifest.name,
    status: manifest.status,
    rulesFile: `products/${manifest.id}/${(manifest.files && manifest.files.rules) || 'rules.md'}`,
    domainFile: `products/${manifest.id}/${(manifest.files && manifest.files.domain) || 'domain.md'}`,
    allowedSemanticTokens: allTokenNames,
    trustSummary
  };

  const generatedDir = path.join(packDir, 'generated');
  const outCssPath = path.join(generatedDir, 'semantic.css');
  const outIndexPath = path.join(generatedDir, 'tokens-index.json');
  const outCheckPath = path.join(generatedDir, 'check-manifest.json');
  const outIndexContent = JSON.stringify(tokensIndex, null, 2) + '\n';
  const outCheckContent = JSON.stringify(checkManifest, null, 2) + '\n';

  if (checkOnly) {
    // 若磁盘上已存在编译产物，则顺带检测源头与产物是否漂移
    if (fs.existsSync(outCssPath)) {
      const existingCss = fs.readFileSync(outCssPath, 'utf8');
      if (existingCss !== semanticCss) {
        throw new Error(
          `产物漂移: products/${manifest.id}/generated/semantic.css 与 tokens.json 不一致，请运行 node scripts/compile-pack.js --product ${manifest.id} 重新编译`
        );
      }
    }
    if (fs.existsSync(outIndexPath)) {
      const existingIndex = fs.readFileSync(outIndexPath, 'utf8');
      if (existingIndex !== outIndexContent) {
        throw new Error(
          `产物漂移: products/${manifest.id}/generated/tokens-index.json 已过期，请运行 node scripts/compile-pack.js --product ${manifest.id} 重新编译`
        );
      }
    }
    if (fs.existsSync(outCheckPath)) {
      const existingCheck = fs.readFileSync(outCheckPath, 'utf8');
      if (existingCheck !== outCheckContent) {
        throw new Error(
          `产物漂移: products/${manifest.id}/generated/check-manifest.json 已过期，请运行 node scripts/compile-pack.js --product ${manifest.id} 重新编译`
        );
      }
    }
  } else {
    fs.mkdirSync(generatedDir, { recursive: true });
    fs.writeFileSync(outCssPath, semanticCss, 'utf8');
    fs.writeFileSync(outIndexPath, outIndexContent, 'utf8');
    fs.writeFileSync(outCheckPath, outCheckContent, 'utf8');
  }

  return {
    productId: manifest.id,
    productName: manifest.name,
    tokenCount: allTokenNames.length,
    hasDarkTheme: merged.hasDark,
    checkOnly,
    outputs: {
      semanticCss: outCssPath,
      tokensIndex: outIndexPath,
      checkManifest: outCheckPath
    },
    tokensIndex,
    checkManifest
  };
}

function parseArgs(argv) {
  const args = argv.slice(2);
  const opts = {
    product: null,
    all: false,
    checkOnly: false,
    help: false
  };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--all') {
      opts.all = true;
    } else if (arg === '--check') {
      opts.checkOnly = true;
    } else if (arg === '--product' || arg === '-p') {
      const next = args[i + 1];
      if (!next || next.startsWith('-')) {
        throw new Error(`参数 ${arg} 缺少产品 ID（例如: --product moark）`);
      }
      opts.product = args[++i];
    } else if (arg.startsWith('--product=')) {
      const val = arg.split('=')[1];
      if (!val) {
        throw new Error('参数 --product 缺少产品 ID（例如: --product moark）');
      }
      opts.product = val;
    } else {
      throw new Error(`未知参数: ${arg}`);
    }
  }
  return opts;
}

function printHelp() {
  console.log(`
🛠️  MDSS Product Pack Compiler — 产品档案唯一源头编译器

用法:
  node scripts/compile-pack.js --product <产品ID> [--check]
  node scripts/compile-pack.js --all [--check]

选项:
  -p, --product <id>   编译指定产品档案包（如 moark）
  --all                编译 products/ 下全部产品档案包
  --check              仅校验格式与四层合并，不写入磁盘
  -h, --help           显示帮助信息
`);
}

if (require.main === module) {
  try {
    const opts = parseArgs(process.argv);
    if (opts.help || (!opts.product && !opts.all)) {
      printHelp();
      process.exit(0);
    }

    const targets = opts.all ? listProducts() : [opts.product];
    if (targets.length === 0) {
      console.error('❌ products/ 目录下未发现任何产品档案包。');
      process.exit(1);
    }

    for (const pid of targets) {
      const res = compileProductPack(pid, { checkOnly: opts.checkOnly });
      const modeTag = res.checkOnly ? '[CHECK ONLY]' : '[COMPILED]';
      console.log(
        `✅ ${modeTag} ${res.productName} (${res.productId}) — 共 ${res.tokenCount} 个语义 Token` +
          (res.hasDarkTheme ? '（含浅/深双主题）' : '（浅色主题）')
      );
      if (!res.checkOnly) {
        console.log(`   ├─ ${path.relative(REPO_ROOT, res.outputs.semanticCss)}`);
        console.log(`   ├─ ${path.relative(REPO_ROOT, res.outputs.tokensIndex)}`);
        console.log(`   └─ ${path.relative(REPO_ROOT, res.outputs.checkManifest)}`);
      }
    }
  } catch (err) {
    console.error(`❌ 编译失败: ${err.message}`);
    process.exit(1);
  }
}

module.exports = {
  listProducts,
  validateManifest,
  validateTokens,
  mergeFourLayers,
  compileProductPack
};
