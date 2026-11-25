#!/usr/bin/env node

/**
 * MDSS 68-Component Stories Generator — 对标 Astryx 的完整 68 组件独立 Storybook 生成器
 * ============================================================
 * 纯原生 Node.js（零第三方依赖）。
 * 为 core/catalog/standard-catalog.json 中的全部 68 个顶层核心组件生成各自独立的
 * stories/components/<Name>.stories.tsx，并按 8 大功能分组呈现于 Storybook 侧栏。
 */

function escapeTs(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, ' ');
}

function makeProvenanceBanner(auditItem) {
  const isExtracted = auditItem && auditItem.status === 'extracted';
  const routes =
    auditItem && auditItem.matchedRoutes && auditItem.matchedRoutes.length > 0
      ? auditItem.matchedRoutes.slice(0, 3).join(', ')
      : '';
  const badgeText = isExtracted ? 'Extracted from site' : 'Synthesized in site style';
  const tone = isExtracted ? 'success' : 'info';
  return `<div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="${tone}">${badgeText}</ProductBadge>${
    routes
      ? `<span className="font-mono">命中: ${escapeTs(routes)}</span>`
      : '<span>按目标站 Foundations 令牌自动补齐</span>'
  }</div>`;
}

function makeStory(group, name, id, auditMap, imports, bodyJsx, stateHook = '') {
  const banner = makeProvenanceBanner(auditMap[id]);
  return `import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { ProductBadge } from "../../components/data-display";
${imports}

const meta: Meta = {
  title: "Components/${group}/${name}",
  parameters: { layout: "centered" },
};
export default meta;

export const Default: StoryObj = {
  render: () => {
    ${stateHook}
    return (
      <div className="w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        ${banner}
        ${bodyJsx}
      </div>
    );
  },
};
`;
}

function generateAllComponentStories(catalogAudit) {
  const auditMap = {};
  for (const item of (catalogAudit && catalogAudit.components) || []) {
    auditMap[item.id] = item;
  }

  const S = (group, name, id, imports, body, state = '') => [
    `stories/components/${name}.stories.tsx`,
    makeStory(group, name, id, auditMap, imports, body, state),
  ];

  const entries = [
    // 1. Actions (5)
    S('Actions', 'Button', 'button', `import { Plus, Download } from "lucide-react";\nimport { ProductButton } from "../../components/actions";`,
      `<div className="space-y-3"><div className="flex flex-wrap gap-2"><ProductButton variant="primary"><Plus className="h-3.5 w-3.5" />主按钮</ProductButton><ProductButton variant="secondary"><Download className="h-3.5 w-3.5" />次按钮</ProductButton><ProductButton variant="ghost">轻量</ProductButton><ProductButton variant="destructive">删除</ProductButton></div><div className="flex flex-wrap gap-2"><ProductButton variant="primary" disabled>禁用主按钮</ProductButton><ProductButton variant="secondary" disabled>禁用次按钮</ProductButton><ProductButton variant="primary" loading>提交中</ProductButton></div></div>`),
    S('Actions', 'IconButton', 'icon-button', `import { Search, Settings, Plus } from "lucide-react";\nimport { ProductIconButton } from "../../components/actions";`,
      `<div className="flex items-center gap-2"><ProductIconButton label="搜索" variant="secondary"><Search className="h-3.5 w-3.5" /></ProductIconButton><ProductIconButton label="新建" variant="secondary"><Plus className="h-3.5 w-3.5" /></ProductIconButton><ProductIconButton label="设置"><Settings className="h-3.5 w-3.5" /></ProductIconButton><ProductIconButton label="禁用" variant="secondary" disabled><Settings className="h-3.5 w-3.5" /></ProductIconButton></div>`),
    S('Actions', 'ButtonGroup', 'button-group', `import { ProductButtonGroup } from "../../components/actions";`,
      `<ProductButtonGroup><button type="button" className="h-control px-2.5 text-label hover:bg-surface-panel">Quick Chat</button><button type="button" className="h-control px-2 text-label text-muted-foreground hover:bg-surface-panel">▾</button></ProductButtonGroup>`),
    S('Actions', 'ToggleButton', 'toggle-button', `import { Star } from "lucide-react";\nimport { ProductToggleButton } from "../../components/actions";`,
      `<div className="flex items-center gap-2"><ProductToggleButton pressed={on} onPressedChange={setOn}><Star className="h-3.5 w-3.5" />{on ? "已收藏" : "收藏"}</ProductToggleButton><ProductToggleButton pressed={false} onPressedChange={() => {}} disabled>已禁用</ProductToggleButton></div>`,
      `const [on, setOn] = React.useState(true);`),
    S('Actions', 'ToggleButtonGroup', 'toggle-button-group', `import { ProductToggleButtonGroup } from "../../components/actions";`,
      `<ProductToggleButtonGroup value={v} onChange={setV} options={[{ id: "day", label: "按日" }, { id: "week", label: "按周" }, { id: "month", label: "按月" }]} />`,
      `const [v, setV] = React.useState("week");`),

    // 2. Navigation (9)
    S('Navigation', 'Breadcrumbs', 'breadcrumbs', `import { ProductBreadcrumbs } from "../../components/navigation";`,
      `<ProductBreadcrumbs items={[{ label: "Workspace" }, { label: "Contracts" }, { label: "CT-1021" }]} />`),
    S('Navigation', 'Tabs', 'tabs', `import { ProductTabs } from "../../components/navigation";`,
      `<ProductTabs value={v} onChange={setV} tabs={[{ id: "overview", label: "概览" }, { id: "billing", label: "账单", count: 3 }, { id: "audit", label: "审计", disabled: true }]} />`,
      `const [v, setV] = React.useState("overview");`),
    S('Navigation', 'SegmentedControl', 'segmented-control', `import { ProductSegmentedControl } from "../../components/navigation";`,
      `<ProductSegmentedControl value={v} onChange={setV} options={[{ id: "list", label: "列表" }, { id: "board", label: "看板" }, { id: "calendar", label: "日历" }]} />`,
      `const [v, setV] = React.useState("list");`),
    S('Navigation', 'Pagination', 'pagination', `import { ProductPagination } from "../../components/navigation";`,
      `<ProductPagination page={p} totalPages={8} onChange={setP} />`,
      `const [p, setP] = React.useState(2);`),
    S('Navigation', 'Collapsible', 'collapsible', `import { ProductCollapsible } from "../../components/navigation";`,
      `<div className="space-y-2"><ProductCollapsible title="Company"><div className="rounded-control px-2 py-1 hover:bg-surface-panel">Leads</div><div className="rounded-control px-2 py-1 hover:bg-surface-panel">Customers</div><div className="rounded-control px-2 py-1 hover:bg-surface-panel">Contracts</div></ProductCollapsible><ProductCollapsible title="Locked (Disabled)" disabled><div className="px-2 py-1 text-caption">不可展开</div></ProductCollapsible></div>`),
    S('Navigation', 'Accordion', 'accordion', `import { ProductAccordion } from "../../components/navigation";`,
      `<ProductAccordion items={[{ id: "1", title: "如何开启自动续约提醒？", content: "在工作区设置中打开自动对账与续约提醒开关即可。" }, { id: "2", title: "支持哪些货币结算？", content: "支持 USD / EUR / CNY 多币种台账自动汇总。" }]} />`),
    S('Navigation', 'Stepper', 'stepper', `import { ProductStepper } from "../../components/navigation";`,
      `<ProductStepper steps={["填写标的", "比价核验", "终审下单"]} currentStep={1} />`),
    S('Navigation', 'Link', 'link', `import { ProductLink } from "../../components/navigation";`,
      `<div className="flex items-center gap-4"><ProductLink href="#doc">查看合同条款</ProductLink><ProductLink href="https://example.com" external>打开外部文档</ProductLink></div>`),
    S('Navigation', 'Outline', 'outline', `import { ProductOutline } from "../../components/navigation";`,
      `<ProductOutline activeId={id} onSelect={setId} items={[{ id: "s1", label: "1. 概览" }, { id: "s2", label: "2. 费用明细", depth: 1 }, { id: "s3", label: "3. 合规附件" }]} />`,
      `const [id, setId] = React.useState("s1");`),

    // 3. Forms (14)
    S('Forms', 'TextInput', 'text-input', `import { ProductTextInput } from "../../components/forms";`,
      `<div className="space-y-2"><ProductTextInput placeholder="Default · 悬停与聚焦平滑过渡" /><ProductTextInput aria-invalid="true" defaultValue="非法格式输入 (Error)" /><ProductTextInput disabled defaultValue="Disabled 禁用态" /></div>`),
    S('Forms', 'TextArea', 'text-area', `import { ProductTextArea } from "../../components/forms";`,
      `<div className="space-y-2"><ProductTextArea placeholder="输入补充说明或 AI 指令..." /><ProductTextArea disabled defaultValue="只读禁用多行文本" /></div>`),
    S('Forms', 'NumberInput', 'number-input', `import { ProductNumberInput } from "../../components/forms";`,
      `<div className="flex items-center gap-3"><ProductNumberInput value={n} onChange={setN} /><ProductNumberInput value={10} onChange={() => {}} disabled /></div>`,
      `const [n, setN] = React.useState(25);`),
    S('Forms', 'InputGroup', 'input-group', `import { ProductInputGroup, ProductTextInput } from "../../components/forms";`,
      `<ProductInputGroup prefix="https://" suffix=".app"><ProductTextInput defaultValue="demo.accordee" className="border-0 focus:ring-0" /></ProductInputGroup>`),
    S('Forms', 'Select', 'select', `import { ProductSelect } from "../../components/forms";`,
      `<div className="space-y-2"><ProductSelect value={v} onChange={setV} options={[{ value: "annual", label: "年付 (Annual)" }, { value: "quarterly", label: "季付 (Quarterly)" }]} /><ProductSelect value="annual" onChange={() => {}} disabled options={[{ value: "annual", label: "已锁定周期 (Disabled)" }]} /></div>`,
      `const [v, setV] = React.useState("annual");`),
    S('Forms', 'MultiSelector', 'multi-selector', `import { ProductMultiSelector } from "../../components/forms";`,
      `<ProductMultiSelector values={vals} onChange={setVals} options={[{ value: "crm", label: "CRM" }, { value: "billing", label: "Billing" }, { value: "ai", label: "AI Agents" }, { value: "legal", label: "Legal" }]} />`,
      `const [vals, setVals] = React.useState(["crm", "ai"]);`),
    S('Forms', 'Combobox', 'combobox', `import { ProductCombobox } from "../../components/forms";`,
      `<ProductCombobox value={v} onChange={setV} options={[{ value: "ns", label: "Northstar Logistics Inc." }, { value: "vr", label: "Vanguard Robotics GmbH" }, { value: "hb", label: "Helios BioLabs" }]} />`,
      `const [v, setV] = React.useState("ns");`),
    S('Forms', 'Checkbox', 'checkbox', `import { ProductCheckbox } from "../../components/forms";`,
      `<div className="flex flex-col gap-2.5"><ProductCheckbox checked={c} onChange={setC} label="开启自动续约提醒" /><ProductCheckbox checked={true} onChange={() => {}} disabled label="禁用已选中" /><ProductCheckbox checked={false} onChange={() => {}} disabled label="禁用未选中" /></div>`,
      `const [c, setC] = React.useState(true);`),
    S('Forms', 'Switch', 'switch', `import { ProductSwitch } from "../../components/forms";`,
      `<div className="flex flex-col gap-2.5"><ProductSwitch checked={c} onChange={setC} label="启用 AI 自动对账" /><ProductSwitch checked={true} onChange={() => {}} disabled label="禁用开启态" /><ProductSwitch checked={false} onChange={() => {}} disabled label="禁用关闭态" /></div>`,
      `const [c, setC] = React.useState(true);`),
    S('Forms', 'RadioGroup', 'radio-group', `import { ProductRadioGroup } from "../../components/forms";`,
      `<ProductRadioGroup value={v} onChange={setV} options={[{ value: "modern", label: "Modern Inset", desc: "悬浮圆角白画布" }, { value: "classic", label: "Classic Flush", desc: "传统贴边平铺" }]} />`,
      `const [v, setV] = React.useState("modern");`),
    S('Forms', 'Slider', 'slider', `import { ProductSlider } from "../../components/forms";`,
      `<ProductSlider value={v} onChange={setV} label="自动审批预算阈值 (千美元)" />`,
      `const [v, setV] = React.useState(45);`),
    S('Forms', 'FileInput', 'file-input', `import { ProductFileInput } from "../../components/forms";`,
      `<ProductFileInput accept=".pdf,.csv" />`),
    S('Forms', 'Field', 'field', `import { ProductField, ProductTextInput } from "../../components/forms";`,
      `<div className="space-y-3"><ProductField label="客户名称" hint="填写工商注册全称"><ProductTextInput defaultValue="Northstar Logistics Inc." /></ProductField><ProductField label="预算编码" error="预算编码不能为空"><ProductTextInput aria-invalid="true" placeholder="BUD-Q4-001" /></ProductField></div>`),
    S('Forms', 'CommandSearch', 'command-search', `import { ProductCommandTrigger } from "../../components/forms";`,
      `<div className="w-60"><ProductCommandTrigger /></div>`),

    // 4. DateTime (5)
    S('DateTime', 'DateInput', 'date-input', `import { ProductDateInput } from "../../components/datetime";`,
      `<div className="space-y-2"><ProductDateInput value={d} onChange={setD} /><ProductDateInput value="2026-12-31" onChange={() => {}} disabled /></div>`,
      `const [d, setD] = React.useState("2026-11-25");`),
    S('DateTime', 'DateRangeInput', 'date-range-input', `import { ProductDateRangeInput } from "../../components/datetime";`,
      `<ProductDateRangeInput start={s} end={e} onStartChange={setS} onEndChange={setE} />`,
      `const [s, setS] = React.useState("2026-11-01"); const [e, setE] = React.useState("2026-11-30");`),
    S('DateTime', 'TimeInput', 'time-input', `import { ProductTimeInput } from "../../components/datetime";`,
      `<ProductTimeInput value={t} onChange={setT} />`,
      `const [t, setT] = React.useState("09:30");`),
    S('DateTime', 'Calendar', 'calendar', `import { ProductCalendar } from "../../components/datetime";`,
      `<ProductCalendar selectedDay={d} onSelectDay={setD} />`,
      `const [d, setD] = React.useState(25);`),
    S('DateTime', 'Timestamp', 'timestamp', `import { ProductTimestamp } from "../../components/datetime";`,
      `<div className="flex items-center gap-4"><ProductTimestamp iso="2026-11-25T18:30:00Z" relative="5 分钟前" /><ProductTimestamp iso="2026-11-25 18:30" /></div>`),

    // 5. DataDisplay (13)
    S('DataDisplay', 'Badge', 'badge', ``,
      `<div className="flex flex-wrap gap-1.5"><ProductBadge tone="success" withDot>生效中</ProductBadge><ProductBadge tone="warning" withDot>待审批</ProductBadge><ProductBadge tone="info" withDot>复核中</ProductBadge><ProductBadge tone="neutral">草稿</ProductBadge><ProductBadge tone="danger" withDot>已驳回</ProductBadge></div>`),
    S('DataDisplay', 'StatusDot', 'status-dot', `import { ProductStatusDot } from "../../components/data-display";`,
      `<div className="flex flex-wrap gap-4"><ProductStatusDot tone="success" label="在线" /><ProductStatusDot tone="warning" label="延迟" /><ProductStatusDot tone="danger" label="中断" /><ProductStatusDot tone="neutral" label="离线" /></div>`),
    S('DataDisplay', 'Token', 'token', `import { ProductToken } from "../../components/data-display";`,
      `<div className="flex flex-wrap gap-1.5">{tags.map(t => <ProductToken key={t} label={t} onRemove={() => setTags(prev => prev.filter(x => x !== t))} />)}</div>`,
      `const [tags, setTags] = React.useState(["Enterprise", "Auto-Renew", "Q4 Priority"]);`),
    S('DataDisplay', 'Avatar', 'avatar', `import { ProductAvatar } from "../../components/data-display";`,
      `<div className="flex items-center gap-3"><ProductAvatar initials="EV" size="xs" /><ProductAvatar initials="SL" size="sm" /><ProductAvatar initials="MC" size="md" /></div>`),
    S('DataDisplay', 'AvatarGroup', 'avatar-group', `import { ProductAvatarGroup } from "../../components/data-display";`,
      `<ProductAvatarGroup users={[{ initials: "EV", name: "Elena" }, { initials: "SL", name: "Sofia" }, { initials: "MC", name: "Marcus" }, { initials: "DP", name: "David" }, { initials: "JM", name: "Jane" }]} max={3} />`),
    S('DataDisplay', 'Card', 'card', `import { ProductCard } from "../../components/data-display";`,
      `<ProductCard title="订阅概览" description="Enterprise AI Suite · 250 Seats"><div className="font-mono text-heading tabular-nums">$128,400.00</div></ProductCard>`),
    S('DataDisplay', 'ClickableCard', 'clickable-card', `import { ProductClickableCard } from "../../components/data-display";`,
      `<div className="grid grid-cols-2 gap-2.5"><ProductClickableCard title="Stripe MCP" description="自动同步收款与电汇流水" selected={sel === "a"} onClick={() => setSel("a")} /><ProductClickableCard title="Slack" description="审批事件实时推送至频道" selected={sel === "b"} onClick={() => setSel("b")} /></div>`,
      `const [sel, setSel] = React.useState("a");`),
    S('DataDisplay', 'Table', 'table', `import { ProductTable } from "../../components/data-display";`,
      `<ProductTable headers={[{ label: "编号" }, { label: "客户" }, { label: "金额", align: "right" }]} rows={[["CT-1021", "Northstar Logistics", "$128,400.00"], ["CT-1029", "Vanguard Robotics", "$96,000.00"]]} />`),
    S('DataDisplay', 'List', 'list', `import { ProductList } from "../../components/data-display";`,
      `<ProductList items={[{ id: "1", title: "Northstar Logistics Inc.", meta: "$128,400.00" }, { id: "2", title: "Vanguard Robotics GmbH", meta: "$96,000.00" }]} />`),
    S('DataDisplay', 'TreeList', 'tree-list', `import { ProductTreeList } from "../../components/data-display";`,
      `<ProductTreeList nodes={[{ id: "root", label: "Company", children: [{ id: "c1", label: "Contracts" }, { id: "c2", label: "Customers" }] }, { id: "fin", label: "Finance", children: [{ id: "f1", label: "Invoices" }] }]} />`),
    S('DataDisplay', 'MetadataList', 'metadata-list', `import { ProductMetadataList } from "../../components/data-display";`,
      `<ProductMetadataList items={[{ key: "合同编号", value: "CT-1021" }, { key: "周期", value: "Annual" }, { key: "金额", value: "$128,400.00" }]} />`),
    S('DataDisplay', 'OverflowList', 'overflow-list', `import { ProductOverflowList } from "../../components/data-display";`,
      `<ProductOverflowList items={["CRM", "Contracts", "Billing", "Procurement", "AI Agents"]} maxVisible={3} />`),
    S('DataDisplay', 'Kbd', 'kbd', `import { ProductKbd } from "../../components/data-display";`,
      `<div className="flex items-center gap-1.5">全局搜索：<ProductKbd>⌘</ProductKbd><ProductKbd>K</ProductKbd> · 切换 Agent：<ProductKbd>⌘</ProductKbd><ProductKbd>Y</ProductKbd></div>`),

    // 6. RichContent (7)
    S('RichContent', 'Code', 'code', `import { ProductCode } from "../../components/rich-content";`,
      `<div>运行 <ProductCode>node scripts/onboard-product.js</ProductCode> 启动全站建档。</div>`),
    S('RichContent', 'CodeBlock', 'code-block', `import { ProductCodeBlock } from "../../components/rich-content";`,
      `<ProductCodeBlock label="tokens.json" code='{"--primary": "240 10% 4%", "--radius-composer": "18px"}' />`),
    S('RichContent', 'Blockquote', 'blockquote', `import { ProductBlockquote } from "../../components/rich-content";`,
      `<ProductBlockquote cite="MDSS Design Principle">组件只消费语义令牌，严禁硬编码原始色阶与任意像素。</ProductBlockquote>`),
    S('RichContent', 'Markdown', 'markdown', `import { ProductMarkdown } from "../../components/rich-content";`,
      `<ProductMarkdown title="续约条款摘要" paragraphs={["本合同自生效日起 12 个月自动续期，若提前 30 天未提出书面异议则按原价格执行。"]} />`),
    S('RichContent', 'RichTextEditor', 'rich-text-editor', `import { ProductRichTextEditor } from "../../components/rich-content";`,
      `<ProductRichTextEditor />`),
    S('RichContent', 'AspectRatio', 'aspect-ratio', `import { ProductAspectRatio } from "../../components/rich-content";`,
      `<ProductAspectRatio ratio="16 / 9"><span className="font-mono text-caption text-muted-foreground">16 : 9 Preview Container</span></ProductAspectRatio>`),
    S('RichContent', 'Thumbnail', 'thumbnail', `import { ProductThumbnail } from "../../components/rich-content";`,
      `<ProductThumbnail label="2026-Enterprise-MSA.pdf" meta="PDF · 2.4 MB · 更新于 10 分钟前" />`),

    // 7. AiChat (4)
    S('AiChat', 'ChatMessage', 'chat-message', `import { ProductChatMessage } from "../../components/ai-chat";`,
      `<ProductChatMessage role="assistant" author="Agent" time="刚刚" content="已比对全部 5 份 Q4 采购申请，其中 PR-2026-0418 低于历史均价 6.2%。" />`),
    S('AiChat', 'ChatMessageList', 'chat-message-list', `import { ProductChatMessageList } from "../../components/ai-chat";`,
      `<ProductChatMessageList messages={[{ id: "1", role: "user", author: "Jane", content: "汇总本周待审批采购申请", time: "10:01" }, { id: "2", role: "assistant", author: "Agent", content: "共 2 笔待审批，合计 $120,600.00。", time: "10:01" }]} />`),
    S('AiChat', 'ChatToolCalls', 'chat-tool-calls', `import { ProductChatToolCalls } from "../../components/ai-chat";`,
      `<ProductChatToolCalls calls={[{ id: "1", tool: "query_budget", status: "done", detail: "核验 Q4 部门预算余额" }, { id: "2", tool: "compare_quotes", status: "running", detail: "比对历史供应商成交价" }]} />`),
    S('AiChat', 'Citation', 'citation', `import { ProductCitation } from "../../components/ai-chat";`,
      `<div className="flex flex-wrap gap-1.5"><ProductCitation index={1} source="MSA-2026-Northstar.pdf" /><ProductCitation index={2} source="Q4-Budget-Sheet.xlsx" /></div>`),

    // 8. Feedback & Overlays (11)
    S('Feedback', 'Banner', 'banner', `import { ProductBanner } from "../../components/feedback";`,
      `<div className="space-y-2"><ProductBanner tone="info" title="自动对账已开启" description="每日 02:00 自动同步银行电汇回单。" /><ProductBanner tone="warning" title="1 份合同将在 30 天内到期" /></div>`),
    S('Feedback', 'Toast', 'toast', `import { ProductToast } from "../../components/feedback";`,
      `<ProductToast title="已保存更改" description="工作区配置已同步至所有在线成员。" onClose={() => {}} />`),
    S('Feedback', 'Dialog', 'dialog', `import { ProductButton } from "../../components/actions";\nimport { ProductDialog } from "../../components/feedback";`,
      `<div><ProductButton variant="secondary" onClick={() => setOpen(true)}>打开 Dialog</ProductButton><ProductDialog open={open} title="确认归档" description="归档后仍可检索历史记录。" onClose={() => setOpen(false)} footer={<><ProductButton variant="secondary" onClick={() => setOpen(false)}>取消</ProductButton><ProductButton variant="primary" onClick={() => setOpen(false)}>确认</ProductButton></>}>确认归档记录 CT-1021？</ProductDialog></div>`,
      `const [open, setOpen] = React.useState(false);`),
    S('Feedback', 'AlertDialog', 'alert-dialog', `import { ProductButton } from "../../components/actions";\nimport { ProductAlertDialog } from "../../components/feedback";`,
      `<div><ProductButton variant="destructive" onClick={() => setOpen(true)}>删除记录</ProductButton><ProductAlertDialog open={open} title="永久删除确认" description="删除后不可恢复，关联账单将解除绑定。" onCancel={() => setOpen(false)} onConfirm={() => setOpen(false)} /></div>`,
      `const [open, setOpen] = React.useState(false);`),
    S('Feedback', 'Drawer', 'drawer', `import { ProductButton } from "../../components/actions";\nimport { ProductDrawer } from "../../components/feedback";`,
      `<div><ProductButton variant="secondary" onClick={() => setOpen(true)}>打开侧滑抽屉</ProductButton><ProductDrawer open={open} title="合同详情抽屉" onClose={() => setOpen(false)}>右侧滑出详情面板，支持独立滚动。</ProductDrawer></div>`,
      `const [open, setOpen] = React.useState(false);`),
    S('Feedback', 'Popover', 'popover', `import { ProductPopover } from "../../components/feedback";`,
      `<ProductPopover triggerLabel="筛选条件">支持多维度组合筛选与条件保存。</ProductPopover>`),
    S('Feedback', 'DropdownMenu', 'dropdown-menu', `import { ProductDropdownMenu } from "../../components/feedback";`,
      `<ProductDropdownMenu triggerLabel="更多操作 ▾" items={[{ id: "edit", label: "编辑" }, { id: "dup", label: "复制" }, { id: "del", label: "删除（无权限）", disabled: true }]} />`),
    S('Feedback', 'ContextMenu', 'context-menu', `import { ProductContextMenu } from "../../components/feedback";`,
      `<ProductContextMenu items={[{ id: "open", label: "打开详情" }, { id: "copy", label: "复制链接" }]}><div className="rounded-control border border-dashed border-border p-5 text-center text-caption text-muted-foreground">在此区域右键点击呼出上下文菜单</div></ProductContextMenu>`),
    S('Feedback', 'Tooltip', 'tooltip', `import { ProductButton } from "../../components/actions";\nimport { ProductTooltip } from "../../components/feedback";`,
      `<div className="py-4"><ProductTooltip content="快捷键 ⌘ K 快速检索"><ProductButton variant="secondary">悬停查看 Tooltip</ProductButton></ProductTooltip></div>`),
    S('Feedback', 'ProgressAndSpinner', 'progress-and-spinner', `import { ProductProgress, ProductSpinner } from "../../components/feedback";`,
      `<div className="space-y-4"><ProductProgress value={68} label="Q4 预算执行率" /><ProductSpinner label="正在同步账单流水..." /></div>`),
    S('Feedback', 'SkeletonAndEmpty', 'skeleton-and-empty', `import { ProductSkeleton, ProductEmptyState, ProductDivider } from "../../components/feedback";`,
      `<div className="space-y-3"><div className="space-y-1.5"><ProductSkeleton className="h-3.5 w-32" /><ProductSkeleton className="h-3.5 w-full" /></div><ProductDivider label="Empty State" /><ProductEmptyState title="暂无记录" description="空态仅提供次级操作按钮。" actionLabel="刷新" /></div>`),
  ];

  const out = {};
  for (const [relPath, content] of entries) {
    out[relPath] = content;
  }
  return out;
}

module.exports = { generateAllComponentStories };
