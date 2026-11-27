#!/usr/bin/env node

/**
 * MDSS 阶段 3 全量自动化测试套件 (test-phase3.js)
 * ============================================================
 * 覆盖：
 *   1. verify-page.js：全部 6 类 P0 红牌精准拦截 + 3 类 P1 黄牌检测 + 合规页面 PASS + CLI 退出码验证；
 *   2. scan-repo.js：模拟 Vue+ElementPlus 与 React+AntD 存量仓库精准识别技术栈/CSS变量/组件并产出 .design-pack/；
 *   3. mcp-server.js：真实子进程 stdio JSON-RPC 2.0 握手、tools/list 与 tools/call 端到端协议验证。
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const { verifyPageContent, verifyTarget } = require('./verify-page.js');
const { scanRepository } = require('./scan-repo.js');

const REPO_ROOT = path.resolve(__dirname, '..');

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
console.log('🚀 开始执行 MDSS 阶段 3 全量自动化测试');
console.log('====================================================\n');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdss-phase3-test-'));

try {
  // ----------------------------------------------------
  // 1. 测试 verify-page.js（P0 红牌 + P1 黄牌 + 合规页）
  // ----------------------------------------------------
  console.log('[1/3] 测试页面级自动质检员 verify-page.js...');

  const badPage = `
import { Button } from "@/components/ui/button";
import { Table } from "@/components/ui/table";

export function SlopDemoPage() {
  return (
    <div className="bg-gradient-to-r from-indigo-500 to-cyan-500 p-4 py-0.2">
      <h1>🚀 企业数据看板</h1>
      <p>Lorem ipsum dolor sit amet, 10x faster than before!</p>
      <div style={{ color: "var(--ghost-color-xyz)", background: "#123456" }} className="bg-slate-100 text-blue-600">
        <Button variant="default">新建</Button>
        <Button variant="default">导出</Button>
      </div>
      <Table />
    </div>
  );
}
`;

  const badReport = verifyPageContent(badPage, { filePath: 'slop-demo.tsx', productId: 'finledger' });
  const ruleIds = new Set(badReport.findings.map((f) => f.rule));
  assert(badReport.verdict === 'BLOCKED', '烂页面被准确判定为 BLOCKED');
  assert(ruleIds.has('ai-slop-gradient'), '拦截 P0: AI 廉价双色渐变');
  assert(ruleIds.has('ai-slop-emoji-icon'), '拦截 P0: Emoji 充当标题/按钮图标');
  assert(ruleIds.has('ai-slop-fake-copy'), '拦截 P0: Lorem 占位词与 10x faster 假指标');
  assert(ruleIds.has('ghost-css-var'), '拦截 P0: 幽灵 CSS 变量 var(--ghost-color-xyz)');
  assert(ruleIds.has('invalid-tailwind-class'), '拦截 P0: 错版类名 py-0.2');
  assert(ruleIds.has('multi-primary-button'), '拦截 P0: 单页多个 Primary 主按钮');
  assert(ruleIds.has('hardcoded-tailwind-color'), '捕获 P1: 硬编码 Tailwind 原始色阶');
  assert(ruleIds.has('raw-hex-color'), '捕获 P1: 内联裸十六进制色值');
  assert(ruleIds.has('missing-async-states'), '捕获 P1: 数据表格页缺少骨架屏与空状态');

  // 合规页面测试
  const goodPage = `
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyStateCard } from "@/blocks/empty-state-card";
import { Table } from "@/components/ui/table";

export function CleanFinancePage({ isLoading, items }: { isLoading: boolean; items: string[] }) {
  if (isLoading) return <Skeleton className="h-24 w-full" />;
  return (
    <div className="bg-background text-foreground p-6" style={{ borderColor: "var(--border)" }}>
      <div className="flex justify-between">
        <h1 className="text-xl font-semibold">财务对账台账</h1>
        <Button variant="default">发起对账</Button>
        <Button variant="outline">导出报表</Button>
      </div>
      {items.length === 0 ? <EmptyStateCard title="暂无对账单" description="请切换筛选条件" /> : <Table variant="open" />}
    </div>
  );
}
`;
  const goodReport = verifyPageContent(goodPage, { filePath: 'clean-finance.tsx', productId: 'finledger' });
  assert(goodReport.verdict === 'PASS' && goodReport.p0Count === 0 && goodReport.p1Count === 0, '规范页面 0 P0 / 0 P1，判定为 PASS');

  // 交互活性与浮层定位质检测试（静态死 Tab/按钮、非悬浮下拉菜单、缺失过渡/Hover）
  const deadInteractionPage = `
export function BrokenInteractionsPage() {
  return (
    <header className="sticky top-0">
      <div role="menu" className="border-t border-border bg-background p-4">
        <a href="/docs">Docs</a>
      </div>
      <nav role="tablist">
        <button type="button" role="tab" aria-selected={true} className="rounded-full bg-primary px-4 py-2 text-primary-foreground">
          Tab A
        </button>
        <button type="button" aria-pressed={false} className="rounded-full border border-border px-4 py-2">
          Toggle B
        </button>
      </nav>
    </header>
  );
}
`;
  const deadInteractionReport = verifyPageContent(deadInteractionPage, { filePath: 'broken-interactions.tsx', productId: 'finledger' });
  const deadRuleIds = new Set(deadInteractionReport.findings.map((f) => f.rule));
  assert(deadInteractionReport.verdict === 'BLOCKED', '静态死交互与非悬浮菜单页面被拦截为 BLOCKED');
  assert(deadRuleIds.has('dead-interactive-control'), '拦截 P0: 无事件处理器的死 role="tab" / aria-pressed 按钮');
  assert(deadRuleIds.has('non-floating-dropdown-menu'), '拦截 P0: 未脱离文档流（缺 absolute/fixed）的 role="menu" 下拉层');
  assert(deadRuleIds.has('missing-interactive-transition'), '捕获 P1: 交互按钮/CTA 缺失 transition-* 或 hover:* 反馈');

  const liveInteractionPage = `
import * as React from "react";
export function LiveInteractionsPage() {
  const [tab, setTab] = React.useState(0);
  return (
    <header className="sticky top-0">
      <div role="menu" className="absolute left-0 right-0 top-full z-50 border-b border-border bg-background p-4 transition-all duration-normal ease-smooth">
        <a href="/docs">Docs</a>
      </div>
      <nav role="tablist">
        <button type="button" role="tab" aria-selected={tab === 0} onClick={() => setTab(0)} className="rounded-full bg-primary px-4 py-2 text-primary-foreground transition-colors duration-fast ease-smooth hover:bg-primary-hover">
          Tab A
        </button>
      </nav>
    </header>
  );
}
`;
  const liveInteractionReport = verifyPageContent(liveInteractionPage, { filePath: 'live-interactions.tsx', productId: 'finledger' });
  assert(
    liveInteractionReport.verdict === 'PASS' && liveInteractionReport.p0Count === 0 && liveInteractionReport.p1Count === 0,
    '具备真实事件、悬浮定位与过渡动效的交互页面判定为 PASS'
  );

  // 边界测试：比较运算符 a<b 不应吞掉后续 JSX 标签；字符串字面量中的标签不应误报
  const edgeScannerPage = `
import * as React from "react";
export function EdgeScannerPage({ a, b }: { a: number; b: number }) {
  const hint = '<button role="tab" aria-selected="true">fake</button>';
  if (a<b) {
    return (
      <div role="tablist">
        <div role="tab" aria-selected={true} className="px-3 py-1">{hint}</div>
      </div>
    );
  }
  return <p>{hint}</p>;
}
`;
  const edgeScannerReport = verifyPageContent(edgeScannerPage, { filePath: 'edge-scanner.tsx', productId: 'finledger' });
  const edgeDeadFindings = edgeScannerReport.findings.filter((f) => f.rule === 'dead-interactive-control');
  assert(
    edgeDeadFindings.length === 1 && edgeDeadFindings[0].snippet.includes('<div role="tab"'),
    'JSX 扫描器正确跳过比较运算符 a<b 与字符串字面量，仅精准拦截真实死 role="tab"'
  );

  // CLI 退出码验证（P0 阻断应返回非 0）
  const badFilePath = path.join(tmpDir, 'bad-page.tsx');
  fs.writeFileSync(badFilePath, badPage, 'utf8');
  const cliBad = spawnSync(process.execPath, [path.join(__dirname, 'verify-page.js'), badFilePath, '--product', 'finledger'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  assert(cliBad.status === 1, 'CLI 检出 P0 红牌时以退出码 1 阻断');

  const goodFilePath = path.join(tmpDir, 'good-page.tsx');
  fs.writeFileSync(goodFilePath, goodPage, 'utf8');
  const cliGood = spawnSync(process.execPath, [path.join(__dirname, 'verify-page.js'), goodFilePath, '--product', 'finledger', '--strict'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  assert(cliGood.status === 0, 'CLI 合规页面在 --strict 模式下以退出码 0 通过');

  // ----------------------------------------------------
  // 2. 测试 scan-repo.js（模拟 Vue+ElementPlus 与 React+AntD 存量仓库）
  // ----------------------------------------------------
  console.log('\n[2/3] 测试存量前端仓库扫描器 scan-repo.js...');

  const vueRepo = path.join(tmpDir, 'legacy-vue-erp');
  fs.mkdirSync(path.join(vueRepo, 'src', 'components', 'common'), { recursive: true });
  fs.mkdirSync(path.join(vueRepo, 'src', 'styles'), { recursive: true });
  fs.writeFileSync(
    path.join(vueRepo, 'package.json'),
    JSON.stringify({
      name: 'legacy-vue-erp',
      dependencies: { vue: '^3.4.0', 'element-plus': '^2.7.0', '@element-plus/icons-vue': '^2.3.0' },
      devDependencies: { sass: '^1.70.0' },
    }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(vueRepo, 'src', 'styles', 'theme.scss'),
    ':root { --el-color-primary: #1677ff; --erp-header-bg: #f5f7fa; }\n',
    'utf8'
  );
  fs.writeFileSync(path.join(vueRepo, 'src', 'components', 'common', 'OrderStatusTag.vue'), '<template></template>\n', 'utf8');
  fs.writeFileSync(path.join(vueRepo, 'src', 'components', 'common', 'ApprovalDrawer.vue'), '<template></template>\n', 'utf8');

  const vueScan = scanRepository(vueRepo, { emitPack: true });
  assert(vueScan.profile.stack.frameworks.includes('Vue'), '精准识别 Vue 框架');
  assert(vueScan.profile.stack.uiLibraries.includes('Element Plus / UI'), '精准识别 Element Plus UI 库');
  assert(vueScan.profile.stack.styling.includes('Sass/SCSS'), '精准识别 Sass/SCSS 样式方案');
  assert(vueScan.profile.css.cssVariablesCount >= 2, '精准提取存量仓库 CSS 自定义变量');
  assert(vueScan.profile.existingComponentsCount === 2, '精准扫描既有 Vue 组件清单');
  assert(fs.existsSync(path.join(vueRepo, '.design-pack', 'host-components.md')), '--emit-pack 生成 .design-pack/host-components.md');
  assert(fs.existsSync(path.join(vueRepo, '.design-pack', 'rules.md')), '--emit-pack 生成 .design-pack/rules.md');

  const reactRepo = path.join(tmpDir, 'legacy-react-crm');
  fs.mkdirSync(path.join(reactRepo, 'src', 'components'), { recursive: true });
  fs.writeFileSync(
    path.join(reactRepo, 'package.json'),
    JSON.stringify({
      name: 'legacy-react-crm',
      dependencies: { react: '^18.2.0', antd: '^5.16.0', tailwindcss: '^3.4.0' },
    }),
    'utf8'
  );
  fs.writeFileSync(path.join(reactRepo, 'src', 'components', 'CustomerCard.tsx'), 'export const CustomerCard = () => null;\n', 'utf8');
  const reactScan = scanRepository(reactRepo, { emitPack: false });
  assert(reactScan.profile.stack.frameworks.includes('React') && reactScan.profile.stack.uiLibraries.includes('Ant Design'), '精准识别 React + Ant Design 存量栈');

  // ----------------------------------------------------
  // 3. 测试 mcp-server.js（真实 stdio JSON-RPC 2.0 端到端握手与工具调用）
  // ----------------------------------------------------
  console.log('\n[3/3] 测试零依赖标准 MCP Server (stdio JSON-RPC 2.0)...');

  const rpcPayload = [
    JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', clientInfo: { name: 'test-client', version: '1.0' } } }),
    JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
    JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'mdss_list_products', arguments: {} } }),
    JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'mdss_plan_page', arguments: { query: '研发项目看板编辑器', product: 'linear-ops' } } }),
    JSON.stringify({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'mdss_verify_page', arguments: { targetPath: goodFilePath, product: 'finledger' } } }),
    JSON.stringify({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'mdss_scan_repo', arguments: { repoPath: reactRepo, emitPack: false } } }),
  ].join('\n') + '\n';

  const mcpProc = spawnSync(process.execPath, [path.join(__dirname, 'mcp-server.js')], {
    cwd: REPO_ROOT,
    input: rpcPayload,
    encoding: 'utf8',
  });

  assert(mcpProc.status === 0, 'MCP Server 子进程正常退出 (exit 0)');
  const responses = mcpProc.stdout
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));

  assert(responses.length === 6, `收到 6 条标准 JSON-RPC 响应（notifications/initialized 正确静默不回复，实际: ${responses.length}）`);
  assert(responses[0].id === 1 && responses[0].result.serverInfo.name === 'mdss-design-engine', 'initialize 握手协议返回标准 serverInfo');
  assert(responses[1].id === 2 && responses[1].result.tools.length === 5, 'tools/list 正确暴露 5 个标准 MCP 工具');

  const listProductsPayload = JSON.parse(responses[2].result.content[0].text);
  assert(listProductsPayload.products.includes('moark') && listProductsPayload.products.includes('finledger'), 'mdss_list_products 返回完整产品列表');

  const planText = responses[3].result.content[0].text;
  assert(planText.includes('Product: linear-ops') && planText.includes('dynamic-skeleton'), 'mdss_plan_page 准确返回 linear-ops 动态骨架方案');

  const verifyPayload = JSON.parse(responses[4].result.content[0].text);
  assert(verifyPayload.verdict === 'PASS' && verifyPayload.totalP0 === 0, 'mdss_verify_page 准确返回合规页面 PASS 报告');

  const scanPayload = JSON.parse(responses[5].result.content[0].text);
  assert(scanPayload.profile.stack.uiLibraries.includes('Ant Design'), 'mdss_scan_repo 准确识别目标仓库 Ant Design');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log('\n====================================================');
console.log(`🏁 阶段 3 测试结果: ${passCount} 通过, ${failCount} 失败`);
console.log('====================================================');
if (failCount > 0) process.exit(1);
