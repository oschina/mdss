'use strict';

/**
 * MDSS Verify Receipts — 壳层渲染态三联对比验收凭证签发与硬门禁校验
 * ============================================================
 * 单一真源工具，供 verify-render.js / verify-page.js / mdss-build.js / preview-page.js 共用：
 *   1. 对通过校验（passed === true && l1P0 === 0 && l2P0 === 0 && auditP0 === 0）的快照签发带 SHA-256 哈希的验收凭证；
 *   2. 任意修改目标 TSX 或同产品 components/brand-logo.tsx 后，凭证因哈希失配自动失效，强制重验；
 *   3. 对存在必验壳层快照（requiredForGate === true 或 app-shell/footer 且存在 spec.json）的产品执行 P0 硬门禁校验。
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_PRODUCTS_DIR = process.env.MDSS_PRODUCTS_DIR
  ? path.resolve(process.env.MDSS_PRODUCTS_DIR)
  : path.join(REPO_ROOT, 'products');

const DEFAULT_GATE_SNAPSHOT_IDS = new Set(['app-shell', 'footer']);

function toPosix(p) {
  return String(p || '').replace(/\\/g, '/');
}

function computeFileSha256(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) return null;
    const buf = fs.readFileSync(filePath);
    return crypto.createHash('sha256').update(buf).digest('hex');
  } catch {
    return null;
  }
}

function getReceiptsPath(packDir) {
  return path.join(packDir, 'source', 'snapshots', 'verify-receipts.json');
}

function readVerifyReceipts(packDir) {
  const receiptsPath = getReceiptsPath(packDir);
  if (!fs.existsSync(receiptsPath)) {
    return { schemaVersion: '1.0.0', receipts: {} };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(receiptsPath, 'utf8'));
    if (raw && typeof raw === 'object') {
      const receipts =
        raw.receipts && typeof raw.receipts === 'object' && !Array.isArray(raw.receipts)
          ? raw.receipts
          : {};
      return {
        schemaVersion: raw.schemaVersion || '1.0.0',
        product: raw.product || null,
        updatedAt: raw.updatedAt || null,
        receipts,
      };
    }
  } catch {
    // 损坏文件视作无有效凭证
  }
  return { schemaVersion: '1.0.0', receipts: {} };
}

function resolveDefaultSnapshotTarget(packDir, snapshotId, productId) {
  const blocksDir = path.join(packDir, 'blocks');
  const directBlock = path.join(blocksDir, `${snapshotId}.tsx`);
  if (fs.existsSync(directBlock)) {
    return {
      absPath: directBlock,
      displayPath: `products/${productId}/blocks/${snapshotId}.tsx`,
      exportName: null,
    };
  }
  const appShellBlock = path.join(blocksDir, 'app-shell.tsx');
  if (snapshotId === 'footer' && fs.existsSync(appShellBlock)) {
    let hasProductFooter = false;
    try {
      const content = fs.readFileSync(appShellBlock, 'utf8');
      hasProductFooter = /\bexport\s+function\s+ProductFooter\b/.test(content);
    } catch {
      hasProductFooter = false;
    }
    return {
      absPath: appShellBlock,
      displayPath: `products/${productId}/blocks/app-shell.tsx`,
      exportName: hasProductFooter ? 'ProductFooter' : null,
    };
  }
  return {
    absPath: null,
    displayPath: `products/${productId}/blocks/${snapshotId}.tsx`,
    exportName: null,
  };
}

function resolveSnapshotRequiredStates(packDir, snapshotId, fallbackStates = null) {
  const specPath = path.join(packDir, 'source', 'snapshots', snapshotId, 'spec.json');
  if (fs.existsSync(specPath)) {
    try {
      const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
      const keys = spec && spec.states && typeof spec.states === 'object' ? Object.keys(spec.states) : [];
      if (keys.length > 0) return keys;
    } catch {
      // ignore malformed spec.json and fall back
    }
  }
  if (Array.isArray(fallbackStates) && fallbackStates.length > 0) {
    return fallbackStates.filter(Boolean);
  }
  return ['rest'];
}

function isPathInsideDir(targetPath, parentDir) {
  if (!targetPath || !parentDir) return false;
  const resolvedTarget = path.resolve(targetPath);
  const resolvedParent = path.resolve(parentDir);
  return resolvedTarget === resolvedParent || resolvedTarget.startsWith(resolvedParent + path.sep);
}

/**
 * 检测 products/<id>/blocks/ 中是否存在除 app-shell.tsx 以外的业务 Block 源码文件。
 */
function listNonShellBusinessBlockFiles(packDir) {
  const blocksDir = path.join(packDir, 'blocks');
  if (!fs.existsSync(blocksDir)) return [];
  try {
    return fs
      .readdirSync(blocksDir)
      .filter((name) => {
        if (!/\.(?:tsx|jsx|ts|js)$/i.test(name)) return false;
        const lower = name.toLowerCase();
        if (lower === 'app-shell.tsx' || lower === 'app-shell.jsx' || lower === 'index.ts' || lower === 'index.tsx') {
          return false;
        }
        return true;
      })
      .map((name) => path.join(blocksDir, name));
  } catch {
    return [];
  }
}

function hasNonShellBusinessBlocks(packDir) {
  return listNonShellBusinessBlockFiles(packDir).length > 0;
}

function stripJsCommentsPreserveStrings(src) {
  return String(src || '').replace(
    /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
    (m) => {
      if (m.startsWith('/*') || m.startsWith('//')) {
        return m.replace(/[^\n]/g, ' ');
      }
      return m;
    }
  );
}

/**
 * 检测目标业务页源码是否 import 了当前产品的非 app-shell 业务 Block（位于 products/<id>/blocks/）。
 */
function targetImportsBusinessBlock(targetFileAbs, productId) {
  if (!targetFileAbs || !fs.existsSync(targetFileAbs)) return false;
  try {
    const stat = fs.statSync(targetFileAbs);
    if (!stat.isFile()) return false;
    const content = stripJsCommentsPreserveStrings(fs.readFileSync(targetFileAbs, 'utf8'));
    const escapedPid = String(productId || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(
      `(?:from\\s+|require\\s*\\(\\s*|import\\s*\\(\\s*)['"\`][^'"\`\\n]*(?:products\\/${escapedPid}\\/blocks\\/|\\.\\.\\/blocks\\/)([^'"\`\\n]+)['"\`]`,
      'gi'
    );
    let m;
    while ((m = regex.exec(content)) !== null) {
      const mod = String(m[1] || '').replace(/\.(?:tsx|jsx|ts|js)$/i, '').replace(/\/index$/i, '').toLowerCase();
      if (mod && mod !== 'app-shell' && mod !== 'index') {
        return true;
      }
    }
  } catch {
    // ignore read failure
  }
  return false;
}

/**
 * 解析某产品所有必验壳层及已激活条件的业务 Block 快照清单。
 * 老产品无 source/snapshots/index.json 时直接返回空数组，保证 100% 零回归。
 * - gatePolicy: "always"（app-shell / footer）：无条件必验
 * - gatePolicy: "when-block-present"（如 page-header-tabs）：当 products/<id>/blocks/ 存在非 app-shell.tsx 业务 Block 或目标页 import 了业务 Block 时自动激活必验
 */
function resolveRequiredGateSnapshots(packDir, productId = null, options = {}) {
  const idxPath = path.join(packDir, 'source', 'snapshots', 'index.json');
  if (!fs.existsSync(idxPath)) return [];
  let idx;
  try {
    idx = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
  } catch {
    return [];
  }
  const entries = Array.isArray(idx && idx.snapshots) ? idx.snapshots : [];
  const pid = productId || path.basename(packDir);
  const nonShellBlocks = listNonShellBusinessBlockFiles(packDir);
  const blockPresent =
    nonShellBlocks.length > 0 ||
    targetImportsBusinessBlock(options.targetFileAbs || null, pid);

  const required = [];

  for (const entry of entries) {
    if (!entry || !entry.id) continue;
    if (entry.requiredForGate === false) continue;
    const specRel = entry.spec || `source/snapshots/${entry.id}/spec.json`;
    const specAbs = path.join(packDir, specRel);
    const hasSpec = fs.existsSync(specAbs);
    if (!hasSpec) continue;

    const gatePolicy =
      entry.gatePolicy ||
      (entry.requiredForGate === true || DEFAULT_GATE_SNAPSHOT_IDS.has(entry.id)
        ? 'always'
        : null);

    const isAlwaysRequired =
      gatePolicy === 'always' ||
      entry.requiredForGate === true ||
      DEFAULT_GATE_SNAPSHOT_IDS.has(entry.id);
    const isConditionalActivated = gatePolicy === 'when-block-present' && blockPresent;

    if (!isAlwaysRequired && !isConditionalActivated) continue;

    const isBusinessBlock = !DEFAULT_GATE_SNAPSHOT_IDS.has(entry.id);
    const targetInfo = resolveDefaultSnapshotTarget(packDir, entry.id, pid);
    // 对已激活的业务 Block 若未命名为 blocks/<id>.tsx，引导默认指向首个业务 Block 文件
    if (isBusinessBlock && !targetInfo.absPath && nonShellBlocks.length > 0) {
      const firstBlock = nonShellBlocks[0];
      targetInfo.displayPath = `products/${pid}/blocks/${path.basename(firstBlock)}`;
    }
    const states = resolveSnapshotRequiredStates(packDir, entry.id, entry.states);
    required.push({
      id: entry.id,
      kind: entry.kind || 'block',
      gatePolicy: gatePolicy || 'always',
      isBusinessBlock,
      spec: specRel,
      states,
      targetAbsPath: targetInfo.absPath,
      targetDisplayPath: targetInfo.displayPath,
      exportName: targetInfo.exportName,
    });
  }

  return required;
}

function buildVerifyRenderCommand({ productId, snapshotId, targetDisplayPath, exportName = null }) {
  const target = targetDisplayPath || `products/${productId}/blocks/${snapshotId}.tsx`;
  const exportFlag = exportName ? ` --export ${exportName}` : '';
  return `node scripts/verify-render.js ${target} --product ${productId} --snapshot ${snapshotId}${exportFlag} --all-states`;
}

function normalizeStoredTargetPath(absTargetPath, { packDir, repoRoot = REPO_ROOT }) {
  if (!absTargetPath) return null;
  const resolvedTarget = path.resolve(absTargetPath);
  const resolvedRepo = path.resolve(repoRoot);
  const resolvedPack = path.resolve(packDir);

  if (
    resolvedTarget === resolvedRepo ||
    resolvedTarget.startsWith(resolvedRepo + path.sep)
  ) {
    return toPosix(path.relative(resolvedRepo, resolvedTarget));
  }
  if (
    resolvedTarget === resolvedPack ||
    resolvedTarget.startsWith(resolvedPack + path.sep)
  ) {
    return toPosix(path.relative(resolvedPack, resolvedTarget));
  }
  return toPosix(resolvedTarget);
}

function resolveStoredTargetPath(storedTargetFile, { packDir, repoRoot = REPO_ROOT }) {
  if (!storedTargetFile || typeof storedTargetFile !== 'string') return null;
  if (path.isAbsolute(storedTargetFile)) {
    return fs.existsSync(storedTargetFile) ? storedTargetFile : null;
  }
  const candidates = [
    path.resolve(repoRoot, storedTargetFile),
    path.resolve(packDir, storedTargetFile),
    path.resolve(process.cwd(), storedTargetFile),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function normalizeStoredArtifactPath(artifactPath, { packDir, repoRoot = REPO_ROOT }) {
  if (!artifactPath) return null;
  return normalizeStoredTargetPath(artifactPath, { packDir, repoRoot });
}

/**
 * 写入/更新 verify-receipts.json。
 * 仅当 passed === true && l1P0 === 0 && l2P0 === 0 && auditP0 === 0 且覆盖该快照全部必验状态时签发 passed: true 凭证；
 * 若单态通过但尚缺其他状态，则以 passed: false / verdict: PARTIAL 记录已通过状态子集，凑齐全部状态前门禁不放行；
 * 若本次校验未通过且该快照已有旧凭证，则覆写为 passed: false 防止陈旧假绿。
 */
function writeVerifyReceipt({
  packDir,
  product,
  snapshot,
  targetFile,
  exportName = null,
  verdict,
  passed,
  l1P0 = 0,
  l2P0 = 0,
  auditP0 = 0,
  verifiedStates = null,
  requiredStates = null,
  l3ForegroundDiffPercent = null,
  sideBySidePng = null,
  repoRoot = REPO_ROOT,
}) {
  if (!packDir || !snapshot) return { written: false, passed: false, reason: 'missing-args' };
  const snapRoot = path.join(packDir, 'source', 'snapshots');
  if (!fs.existsSync(snapRoot)) {
    fs.mkdirSync(snapRoot, { recursive: true });
  }

  const absTarget = targetFile ? path.resolve(process.cwd(), targetFile) : null;
  const normalizedTarget = absTarget ? normalizeStoredTargetPath(absTarget, { packDir, repoRoot }) : null;
  const fileHash = absTarget ? computeFileSha256(absTarget) : null;
  const brandLogoPath = path.join(packDir, 'components', 'brand-logo.tsx');
  const brandLogoHash = computeFileSha256(brandLogoPath);

  const isEligiblePass =
    passed === true &&
    Number(l1P0 || 0) === 0 &&
    Number(l2P0 || 0) === 0 &&
    Number(auditP0 || 0) === 0;

  const existing = readVerifyReceipts(packDir);
  const prevEntry = existing.receipts && existing.receipts[snapshot];

  const resolvedRequiredStates =
    Array.isArray(requiredStates) && requiredStates.length > 0
      ? requiredStates.filter(Boolean)
      : resolveSnapshotRequiredStates(packDir, snapshot);

  const incomingStates = Array.isArray(verifiedStates)
    ? Array.from(new Set(verifiedStates.filter(Boolean)))
    : null;

  let mergedVerifiedStates = [];
  if (isEligiblePass) {
    if (incomingStates && incomingStates.length > 0) {
      const canMergePrev =
        prevEntry &&
        Array.isArray(prevEntry.verifiedStates) &&
        prevEntry.fileHash === fileHash &&
        prevEntry.brandLogoHash === brandLogoHash &&
        prevEntry.targetFile === normalizedTarget &&
        (prevEntry.exportName || null) === (exportName || null);
      const baseStates = canMergePrev ? prevEntry.verifiedStates : [];
      mergedVerifiedStates = Array.from(new Set([...baseStates, ...incomingStates]));
    } else {
      mergedVerifiedStates = resolvedRequiredStates.slice();
    }
  } else {
    mergedVerifiedStates = [];
  }

  const missingStates = resolvedRequiredStates.filter((s) => !mergedVerifiedStates.includes(s));
  const isFullPass = isEligiblePass && missingStates.length === 0;

  if (!isEligiblePass && !prevEntry) {
    return { written: false, passed: false, reason: 'not-passed', missingStates };
  }

  const verifiedAt = new Date().toISOString();
  const effectiveVerdict = isFullPass
    ? verdict || 'PASS'
    : isEligiblePass && missingStates.length > 0
      ? 'PARTIAL'
      : verdict || 'BLOCKED';
  const entry = {
    passed: isFullPass,
    verifiedAt,
    targetFile: normalizedTarget,
    ...(exportName ? { exportName } : {}),
    fileHash,
    brandLogoHash,
    verdict: effectiveVerdict,
    verifiedStates: mergedVerifiedStates,
    ...(missingStates.length > 0 ? { missingStates } : {}),
    l3ForegroundDiffPercent: l3ForegroundDiffPercent || '-',
    sideBySidePng: normalizeStoredArtifactPath(sideBySidePng, { packDir, repoRoot }),
  };

  const payload = {
    schemaVersion: '1.0.0',
    product: product || existing.product || path.basename(packDir),
    updatedAt: verifiedAt,
    receipts: {
      ...(existing.receipts || {}),
      [snapshot]: entry,
    },
  };

  const receiptsPath = getReceiptsPath(packDir);
  fs.writeFileSync(receiptsPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  return { written: true, passed: isFullPass, missingStates, receiptsPath, entry };
}

function isProductBlockFile(targetFilePath, productId, productsDir = DEFAULT_PRODUCTS_DIR) {
  if (!targetFilePath || !productId) return false;
  const normalizedPosix = toPosix(targetFilePath);
  const blockPattern = new RegExp(`(?:^|/)products/${productId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/blocks(?:/|$)`);
  if (blockPattern.test(normalizedPosix)) return true;
  try {
    const blocksDir = path.resolve(productsDir, productId, 'blocks');
    const resolvedTarget = path.resolve(targetFilePath);
    if (resolvedTarget === blocksDir || resolvedTarget.startsWith(blocksDir + path.sep)) {
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

/**
 * 校验某产品的必验壳层快照是否全部具备有效且哈希匹配的通过凭证。
 */
function checkShellSnapshotGate({
  productId,
  productsDir = DEFAULT_PRODUCTS_DIR,
  repoRoot = REPO_ROOT,
  targetFileAbs = null,
  targetFilePath = null,
} = {}) {
  if (!productId) {
    return { passed: true, skipped: true, reason: 'no-product', required: [], failures: [], commands: [] };
  }

  const checkPath = targetFileAbs || targetFilePath;
  if (checkPath && isProductBlockFile(checkPath, productId, productsDir)) {
    return {
      passed: true,
      skipped: true,
      reason: 'target-is-product-block',
      required: [],
      failures: [],
      commands: [],
    };
  }

  const packDir = path.join(productsDir, productId);
  if (!fs.existsSync(packDir)) {
    return { passed: true, skipped: true, reason: 'pack-not-found', required: [], failures: [], commands: [] };
  }

  const required = resolveRequiredGateSnapshots(packDir, productId, {
    targetFileAbs: checkPath ? path.resolve(checkPath) : null,
  });
  if (required.length === 0) {
    return { passed: true, skipped: false, reason: 'no-required-snapshots', required: [], failures: [], commands: [] };
  }

  const store = readVerifyReceipts(packDir);
  const receipts = store.receipts || {};
  const brandLogoPath = path.join(packDir, 'components', 'brand-logo.tsx');
  const currentBrandLogoHash = computeFileSha256(brandLogoPath);
  const blocksDir = path.join(packDir, 'blocks');

  const failures = [];
  for (const snap of required) {
    const receipt = receipts[snap.id];
    const cmd = buildVerifyRenderCommand({
      productId,
      snapshotId: snap.id,
      targetDisplayPath: snap.targetDisplayPath,
      exportName: (receipt && receipt.exportName) || snap.exportName,
    });
    const sideBySideRel = `products/${productId}/source/snapshots/${snap.id}/verify-output/rest/side-by-side.png`;
    const snapKindLabel = snap.isBusinessBlock ? '业务 Block 快照' : '壳层快照';

    if (!receipt || typeof receipt !== 'object') {
      failures.push({
        snapshotId: snap.id,
        reason: 'missing-receipt',
        detail: `${snapKindLabel} "${snap.id}" 尚未完成 verify-render.js 三联对比验收（缺少 verify-receipts.json 凭证）`,
        command: cmd,
        sideBySideHint: sideBySideRel,
      });
      continue;
    }

    if (receipt.passed !== true) {
      const missingHint =
        Array.isArray(receipt.missingStates) && receipt.missingStates.length > 0
          ? `，缺失未验状态: ${receipt.missingStates.join(', ')}`
          : '';
      failures.push({
        snapshotId: snap.id,
        reason: receipt.verdict === 'PARTIAL' ? 'missing-states' : 'not-passed',
        detail: `${snapKindLabel} "${snap.id}" 上次渲染校验未通过（verdict=${receipt.verdict || 'UNKNOWN'}${missingHint}）`,
        command: cmd,
        sideBySideHint: receipt.sideBySidePng || sideBySideRel,
      });
      continue;
    }

    const reqStates = Array.isArray(snap.states) && snap.states.length > 0 ? snap.states : ['rest'];
    if (Array.isArray(receipt.verifiedStates) || reqStates.length > 1) {
      const verifiedSet = new Set(Array.isArray(receipt.verifiedStates) ? receipt.verifiedStates : []);
      const missingStates = reqStates.filter((s) => !verifiedSet.has(s));
      if (missingStates.length > 0) {
        failures.push({
          snapshotId: snap.id,
          reason: 'missing-states',
          detail: `${snapKindLabel} "${snap.id}" 仅校验了部分状态，尚缺必验状态: ${missingStates.join(', ')}（必须运行 --all-states 全状态验收）`,
          command: cmd,
          sideBySideHint: receipt.sideBySidePng || sideBySideRel,
        });
        continue;
      }
    }

    const resolvedTarget = resolveStoredTargetPath(receipt.targetFile, { packDir, repoRoot });
    if (!resolvedTarget || !isPathInsideDir(resolvedTarget, packDir)) {
      failures.push({
        snapshotId: snap.id,
        reason: 'target-file-mismatch',
        detail: `${snapKindLabel} "${snap.id}" 凭证指向非当前产品目录内的文件 (${receipt.targetFile || '空'})，拒绝放行`,
        command: cmd,
        sideBySideHint: receipt.sideBySidePng || sideBySideRel,
      });
      continue;
    }
    // 业务 Block 快照凭证目标文件严格收敛在 products/<id>/blocks/ 内，且禁止拿 app-shell.tsx / index.ts 顶包
    const resolvedBaseLower = path.basename(resolvedTarget).toLowerCase();
    const isShellFileMasqueradingAsBizBlock =
      snap.isBusinessBlock &&
      (resolvedBaseLower === 'app-shell.tsx' ||
        resolvedBaseLower === 'app-shell.jsx' ||
        resolvedBaseLower === 'index.ts' ||
        resolvedBaseLower === 'index.tsx');
    if (snap.isBusinessBlock && (!isPathInsideDir(resolvedTarget, blocksDir) || isShellFileMasqueradingAsBizBlock)) {
      failures.push({
        snapshotId: snap.id,
        reason: 'target-file-mismatch',
        detail: isShellFileMasqueradingAsBizBlock
          ? `业务 Block 快照 "${snap.id}" 禁止使用 ${receipt.targetFile} 顶包放行，请针对真实的业务 Block 文件运行 verify-render.js`
          : `业务 Block 快照 "${snap.id}" 凭证目标文件 (${receipt.targetFile}) 必须位于 products/${productId}/blocks/ 目录内，拒绝顶包放行`,
        command: cmd,
        sideBySideHint: receipt.sideBySidePng || sideBySideRel,
      });
      continue;
    }
    if (snap.targetAbsPath && path.resolve(resolvedTarget) !== path.resolve(snap.targetAbsPath)) {
      failures.push({
        snapshotId: snap.id,
        reason: 'target-file-mismatch',
        detail: `${snapKindLabel} "${snap.id}" 凭证目标文件 (${receipt.targetFile}) 与产品真实文件 (${snap.targetDisplayPath}) 不一致，请针对真实文件重验`,
        command: cmd,
        sideBySideHint: receipt.sideBySidePng || sideBySideRel,
      });
      continue;
    }
    if (snap.isBusinessBlock && receipt.exportName) {
      try {
        const blockSrc = fs.readFileSync(resolvedTarget, 'utf8');
        const escExp = String(receipt.exportName).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const hasExport = new RegExp(`\\bexport\\s+(?:function\\s+|const\\s+|class\\s+|let\\s+|var\\s+|\\{[^}]*\\b)${escExp}\\b`).test(blockSrc);
        if (!hasExport) {
          failures.push({
            snapshotId: snap.id,
            reason: 'export-name-missing',
            detail: `业务 Block 快照 "${snap.id}" 凭证记录的导出符号 "${receipt.exportName}" 在 ${receipt.targetFile} 中已不存在，请重新验收`,
            command: cmd,
            sideBySideHint: receipt.sideBySidePng || sideBySideRel,
          });
          continue;
        }
      } catch {
        // ignore read error; hash check below handles missing file
      }
    }

    const currentFileHash = computeFileSha256(resolvedTarget);
    if (!receipt.fileHash || currentFileHash !== receipt.fileHash) {
      failures.push({
        snapshotId: snap.id,
        reason: 'file-hash-mismatch',
        detail: `壳层快照 "${snap.id}" 对应目标文件 (${receipt.targetFile || snap.targetDisplayPath}) 已被修改或缺失，验收凭证已自动失效`,
        command: cmd,
        sideBySideHint: receipt.sideBySidePng || sideBySideRel,
      });
      continue;
    }

    if (receipt.brandLogoHash !== currentBrandLogoHash) {
      failures.push({
        snapshotId: snap.id,
        reason: 'brand-logo-hash-mismatch',
        detail: `壳层快照 "${snap.id}" 关联的 products/${productId}/components/brand-logo.tsx 已被修改，验收凭证已自动失效`,
        command: cmd,
        sideBySideHint: receipt.sideBySidePng || sideBySideRel,
      });
      continue;
    }
  }

  return {
    passed: failures.length === 0,
    skipped: false,
    receiptsPath: getReceiptsPath(packDir),
    required,
    failures,
    commands: failures.map((f) => f.command),
  };
}

module.exports = {
  computeFileSha256,
  getReceiptsPath,
  readVerifyReceipts,
  resolveSnapshotRequiredStates,
  resolveRequiredGateSnapshots,
  resolveDefaultSnapshotTarget,
  listNonShellBusinessBlockFiles,
  hasNonShellBusinessBlocks,
  targetImportsBusinessBlock,
  buildVerifyRenderCommand,
  writeVerifyReceipt,
  isProductBlockFile,
  checkShellSnapshotGate,
};
