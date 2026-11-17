#!/usr/bin/env node

/**
 * MDSS Init-Agent 自动化集成测试套件
 * ========================================================
 * 覆盖多 Agent 接入标准化、标记隔离技术 (Marker Isolation)、
 * 人类私有规则防破坏、严格幂等性、各 Agent 独立参数与跨工程挂载能力。
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');
const {
  START_MARKER,
  END_MARKER,
  generateRulesContent,
  injectRulesToFile,
  initAgent
} = require('./init-agent.js');

let passCount = 0;
let failCount = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passCount++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failCount++;
  }
}

console.log('====================================================');
console.log('🚀 开始执行 MDSS init-agent.js 标记隔离与接入测试');
console.log('====================================================\n');

// 创建临时沙箱测试目录
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-init-test-'));

try {
  // ----------------------------------------------------
  // 1. 测试规则生成内容完整性 (Rule Content Contract)
  // ----------------------------------------------------
  console.log('[1/5] 测试规则内容合同与铁律契约...');
  const rules = generateRulesContent();

  assert(rules.includes('node scripts/mdss-build.js "<需求描述>"'), '包含单入口 mdss-build.js 命令指引');
  assert(rules.includes('--dense'), '包含紧凑输出模式 --dense 指引');
  assert(rules.includes('01-primitives/primitives.css'), '包含基元取值铁律');
  assert(rules.includes('02-semantic/semantic.css'), '包含语义 Token 取值铁律');
  assert(rules.includes('全页唯一 Primary 主按钮'), '包含全页唯一 Primary 铁律');
  assert(rules.includes('40px') && rules.includes('h-10'), '包含控制台侧栏严格 40px 锁定铁律');
  assert(rules.includes('60px') && rules.includes('40×40px 正圆形'), '包含顶栏 60px 与居中正圆按钮铁律');
  assert(rules.includes('text-right font-mono'), '包含表格金额等宽右对齐铁律');
  assert(rules.includes('variant="open"'), '包含数据表格优先开放式无边框');
  assert(rules.includes('严禁裸写基础标签') && rules.includes('<div>'), '包含反模式：严禁裸写基础标签');
  assert(rules.includes('Skeleton 骨架屏'), '包含反模式：必须配套 Skeleton 骨架屏');
  assert(rules.includes('1.5~2.0 秒'), '包含反模式：微交互状态必须 1.5~2s 限时自动复位');
  assert(rules.includes('lSA7p2jnDxwymLKJC2AKX4'), '包含基准设计系统 Figma FileKey (lSA7p2jnDxwymLKJC2AKX4)');
  assert(rules.includes('6AExmD4DmJ0I8gHjfvQDri'), '包含生产业务设计稿 Figma FileKey (6AExmD4DmJ0I8gHjfvQDri)');

  // 测试外部工程目录规则生成时包含资产源路径指引
  const externalRules = generateRulesContent('/path/to/my-external-project');
  assert(externalRules.includes('MDSS 规范资产库路径'), '外部工程规则包含 MDSS 资产源库路径指引');

  // ----------------------------------------------------
  // 2. 测试标记隔离技术 (Marker Isolation) 与人类私有规则保护
  // ----------------------------------------------------
  console.log('\n[2/5] 测试标记隔离技术与人类私有规则防破坏...');

  const testFile = path.join(tmpDir, 'test-human-rules.md');
  const humanHeader = '# Human Private Config\n\n- Do not delete my secret keys\n- Custom prompt here\n';
  const humanFooter = '\n\n# User Footer Section\n\n- Keep this contact info: test@example.com\n';

  // 场景 A: 首次向已有文件追加
  fs.writeFileSync(testFile, humanHeader, 'utf8');
  const res1 = injectRulesToFile(testFile, rules);
  assert(res1.status === 'updated', '首次注入已有文件返回 updated 状态');

  const contentAfterFirst = fs.readFileSync(testFile, 'utf8');
  assert(contentAfterFirst.startsWith(humanHeader), '人类前置私有规则完全保留，原封不动');
  assert(contentAfterFirst.includes(START_MARKER) && contentAfterFirst.includes(END_MARKER), '成功包裹隔离标记');

  // 场景 B: 幂等性测试 (第二次执行，内容不变)
  const res2 = injectRulesToFile(testFile, rules);
  assert(res2.status === 'unchanged', '第二次注入相同内容返回 unchanged 状态 (严格幂等)');
  const contentAfterSecond = fs.readFileSync(testFile, 'utf8');
  assert(contentAfterSecond === contentAfterFirst, '二次注入前后文件完全一致，未产生多余换行或重复标记');

  // 场景 C: 标记区间更新测试 (修改规则正文，前置和后置人类私有规则不受影响)
  fs.writeFileSync(testFile, humanHeader + `\n${START_MARKER}\nOld Outdated Rule\n${END_MARKER}` + humanFooter, 'utf8');
  const res3 = injectRulesToFile(testFile, rules);
  assert(res3.status === 'updated', '更新已有标记区间返回 updated 状态');

  const contentAfterThird = fs.readFileSync(testFile, 'utf8');
  assert(contentAfterThird.startsWith(humanHeader), '更新后人类前置私有规则完全保留');
  assert(contentAfterThird.endsWith(humanFooter), '更新后人类后置私有规则完全保留');
  assert(!contentAfterThird.includes('Old Outdated Rule'), '旧规则已被干净替换');
  assert(contentAfterThird.includes('node scripts/mdss-build.js'), '新规则成功替换入标记区间内');

  // 场景 D: 全新文件创建测试
  const brandNewFile = path.join(tmpDir, 'brand-new.md');
  const resNew = injectRulesToFile(brandNewFile, rules);
  assert(resNew.status === 'created', '目标不存在时返回 created 状态');
  assert(fs.existsSync(brandNewFile), '全新文件物理创建成功');
  const brandNewContent = fs.readFileSync(brandNewFile, 'utf8');
  assert(brandNewContent.startsWith(START_MARKER), '新建文件以 START_MARKER 开头');
  assert(brandNewContent.trimEnd().endsWith(END_MARKER), '新建文件以 END_MARKER 结尾');

  // 场景 E: 损坏单边未闭合标记测试（防吞噬人类私有规则）
  const brokenFile = path.join(tmpDir, 'broken-marker.md');
  const humanImportant = '# CRITICAL HUMAN RULE: KEEP THIS SAFE\n\n';
  fs.writeFileSync(brokenFile, humanImportant + `${START_MARKER}\nBroken incomplete rules without end marker\n`, 'utf8');
  const resBroken1 = injectRulesToFile(brokenFile, rules);
  assert(resBroken1.status === 'updated', '单边未闭合标记成功安全修复并更新');
  const brokenContent1 = fs.readFileSync(brokenFile, 'utf8');
  assert(brokenContent1.startsWith(humanImportant), '单边未闭合标记修复后人类私有规则保留');
  assert(brokenContent1.split(START_MARKER).length - 1 === 1, '修复后仅存在唯一一个 START_MARKER，无双重标记嵌套');
  // 二次执行，验证不再吞噬
  const resBroken2 = injectRulesToFile(brokenFile, rules);
  assert(resBroken2.status === 'unchanged', '修复后二次执行保持严格幂等');
  const brokenContent2 = fs.readFileSync(brokenFile, 'utf8');
  assert(brokenContent2.includes('CRITICAL HUMAN RULE'), '二次执行后人类私有规则绝对未被抹杀');

  // 场景 F: 前置残留孤立 END_MARKER 干扰测试
  const noiseFile = path.join(tmpDir, 'noise-marker.md');
  fs.writeFileSync(noiseFile, `# Note mentioning ${END_MARKER}\n\n` + `${START_MARKER}\nold rules\n${END_MARKER}\n`, 'utf8');
  const resNoise = injectRulesToFile(noiseFile, rules);
  assert(resNoise.status === 'updated', '存在前置残留 END 标记时能精准定位成对标记并更新');
  const noiseContent = fs.readFileSync(noiseFile, 'utf8');
  assert(noiseContent.split(START_MARKER).length - 1 === 1, '未误判导致末尾追加，保持单组 START_MARKER');

  // 场景 G: Windows CRLF 换行符严格幂等性测试
  const crlfFile = path.join(tmpDir, 'crlf-rules.md');
  const crlfContent = '# Windows Human Config\r\n\r\n' + START_MARKER + '\r\n' + rules.trim().replace(/\n/g, '\r\n') + '\r\n' + END_MARKER + '\r\n';
  fs.writeFileSync(crlfFile, crlfContent, 'utf8');
  const resCrlf = injectRulesToFile(crlfFile, rules);
  assert(resCrlf.status === 'unchanged', '原生 Windows CRLF 换行符文件执行保持严格幂等 (unchanged)');

  // ----------------------------------------------------
  // 3. 测试多 Agent 独立与批量注入 (initAgent API)
  // ----------------------------------------------------
  console.log('\n[3/5] 测试多 Agent 类型与批量接入...');

  const sandboxTarget = path.join(tmpDir, 'mock-project');
  fs.mkdirSync(sandboxTarget, { recursive: true });

  // 单独测试 cursor
  const cursorRes = initAgent({ agent: 'cursor', targetDir: sandboxTarget });
  assert(cursorRes.length === 1, 'cursor 模式仅处理 1 个文件');
  assert(cursorRes[0].relativePath === '.cursorrules', 'cursor 对应 .cursorrules');
  assert(fs.existsSync(path.join(sandboxTarget, '.cursorrules')), '.cursorrules 物理生成成功');

  // 单独测试 claude
  const claudeRes = initAgent({ agent: 'claude', targetDir: sandboxTarget });
  assert(claudeRes.length === 1, 'claude 模式仅处理 1 个文件');
  assert(claudeRes[0].relativePath === 'CLAUDE.md', 'claude 对应 CLAUDE.md');
  assert(fs.existsSync(path.join(sandboxTarget, 'CLAUDE.md')), 'CLAUDE.md 物理生成成功');

  // 单独测试 copilot
  const copilotRes = initAgent({ agent: 'copilot', targetDir: sandboxTarget });
  assert(copilotRes.length === 1, 'copilot 模式仅处理 1 个文件');
  assert(copilotRes[0].relativePath === '.github/copilot-instructions.md', 'copilot 对应 .github/copilot-instructions.md');
  assert(fs.existsSync(path.join(sandboxTarget, '.github', 'copilot-instructions.md')), '.github/copilot-instructions.md 物理生成成功');

  // 单独测试 windsurf
  const windsurfRes = initAgent({ agent: 'windsurf', targetDir: sandboxTarget });
  assert(windsurfRes.length === 1, 'windsurf 模式仅处理 1 个文件');
  assert(windsurfRes[0].relativePath === '.windsurfrules', 'windsurf 对应 .windsurfrules');
  assert(fs.existsSync(path.join(sandboxTarget, '.windsurfrules')), '.windsurfrules 物理生成成功');

  // 测试 all 模式 (再次运行，全部 4 个标准文件应全部幂等 unchanged)
  const allRes = initAgent({ agent: 'all', targetDir: sandboxTarget });
  assert(allRes.length === 4, 'all 模式全量处理 4 个文件 (cursor, claude, copilot, windsurf)');
  for (const item of allRes) {
    assert(item.result.status === 'unchanged', `all 模式下已存在的 ${item.relativePath} 保持 unchanged (幂等)`);
  }

  // 测试异常处理：非法 agent 类型
  let caughtError = false;
  try {
    initAgent({ agent: 'invalid-agent', targetDir: sandboxTarget });
  } catch (err) {
    caughtError = true;
  }
  assert(caughtError, '传入不支持的 agent 类型时准确抛出错误提示');

  // ----------------------------------------------------
  // 4. 测试 CLI 命令行调用集成与参数交互
  // ----------------------------------------------------
  console.log('\n[4/5] 测试 CLI 命令行调用集成与参数交互...');

  const SCRIPT_PATH = path.resolve(__dirname, 'init-agent.js');

  // CLI: --help (退出码 0)
  const helpOutput = execSync(`node "${SCRIPT_PATH}" --help`, { encoding: 'utf8' });
  assert(helpOutput.includes('MDSS 多 Agent 接入标准化与标记隔离工具'), 'CLI --help 正确输出帮助信息');
  assert(helpOutput.includes('--agent'), 'CLI --help 包含 --agent 参数说明');
  assert(helpOutput.includes('--target'), 'CLI --help 包含 --target 参数说明');
  assert(helpOutput.includes('windsurf'), 'CLI --help 包含 windsurf 说明');

  // CLI: --dry-run
  const dryProject = path.join(tmpDir, 'dry-project');
  const dryOutput = execSync(`node "${SCRIPT_PATH}" --agent cursor --target "${dryProject}" --dry-run`, { encoding: 'utf8' });
  assert(dryOutput.includes('DRY-RUN 演练模式'), 'CLI --dry-run 显示演练提示');
  assert(!fs.existsSync(path.join(dryProject, '.cursorrules')), 'CLI --dry-run 不向磁盘写入物理文件');

  // CLI: 真实外部挂载 (全量 4 个文件)
  const cliProject = path.join(tmpDir, 'cli-project');
  const runOutput = execSync(`node "${SCRIPT_PATH}" --agent all --target "${cliProject}"`, { encoding: 'utf8' });
  assert(runOutput.includes('处理完成！新建: 4, 更新: 0, 保持不变: 0'), 'CLI --agent all 成功新建 4 个配置文件');
  assert(fs.existsSync(path.join(cliProject, '.cursorrules')), 'CLI 成功创建 .cursorrules');
  assert(fs.existsSync(path.join(cliProject, 'CLAUDE.md')), 'CLI 成功创建 CLAUDE.md');
  assert(fs.existsSync(path.join(cliProject, '.github', 'copilot-instructions.md')), 'CLI 成功创建 copilot-instructions.md');
  assert(fs.existsSync(path.join(cliProject, '.windsurfrules')), 'CLI 成功创建 .windsurfrules');

  // CLI: 二次执行幂等性验证
  const repeatOutput = execSync(`node "${SCRIPT_PATH}" --agent all --target "${cliProject}"`, { encoding: 'utf8' });
  assert(repeatOutput.includes('新建: 0, 更新: 0, 保持不变: 4'), 'CLI 重复执行严格保持不变 (幂等)');

  // CLI: 未知参数必须以非零状态码退出
  let unknownParamFailed = false;
  try {
    execSync(`node "${SCRIPT_PATH}" --invalid-flag`, { encoding: 'utf8', stdio: 'pipe' });
  } catch (err) {
    unknownParamFailed = err.status !== 0;
  }
  assert(unknownParamFailed, 'CLI 传入未知参数时非零退出码失败拦截');

  // CLI: 参数缺少取值时必须以非零状态码退出
  let missingParamFailed = false;
  try {
    execSync(`node "${SCRIPT_PATH}" --agent`, { encoding: 'utf8', stdio: 'pipe' });
  } catch (err) {
    missingParamFailed = err.status !== 0;
  }
  assert(missingParamFailed, 'CLI --agent 缺少取值时非零退出码失败拦截');

  // ----------------------------------------------------
  // 5. 测试零第三方依赖纯净度
  // ----------------------------------------------------
  console.log('\n[5/5] 验证 zero-dependency 纯净度...');
  const scriptContent = fs.readFileSync(SCRIPT_PATH, 'utf8');
  const requireRegex = /require\(['"]([^'"]+)['"]\)/g;
  let match;
  const importedModules = [];
  while ((match = requireRegex.exec(scriptContent)) !== null) {
    importedModules.push(match[1]);
  }
  const allowedBuiltins = ['fs', 'path', 'os', 'child_process', 'process'];
  const nonBuiltins = importedModules.filter(mod => !allowedBuiltins.includes(mod) && !mod.startsWith('.'));
  assert(nonBuiltins.length === 0, `仅依赖 Node.js 原生模块 (${importedModules.join(', ')}), 零第三方依赖`);

} finally {
  // 清理临时测试沙箱
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch (e) {
    // ignore
  }
}

console.log('\n====================================================');
console.log(`🏁 init-agent 测试结果: ${passCount} 通过, ${failCount} 失败`);
console.log('====================================================');

if (failCount > 0) {
  process.exit(1);
}
