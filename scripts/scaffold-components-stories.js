#!/usr/bin/env node

/**
 * MDSS 68-Component Stories Generator — 对标 Astryx 的完整 68 组件独立 Storybook 生成器
 * ============================================================
 * 纯原生 Node.js（零第三方依赖）。
 * 为 core/catalog/standard-catalog.json 中的全部 68 个顶层核心组件生成各自独立的
 * stories/components/<Name>.stories.tsx，并按 8 大功能分组呈现于 Storybook 侧栏。
 * 自动适配 manifest.defaultLocale（英文产品输出纯英文，中文产品输出纯中文，零脏数据）。
 */

function escapeTs(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, ' ');
}

function makeProvenanceBanner(auditItem, isEn = false) {
  const isExtracted = auditItem && auditItem.status === 'extracted';
  const routes =
    auditItem && auditItem.matchedRoutes && auditItem.matchedRoutes.length > 0
      ? auditItem.matchedRoutes.slice(0, 3).join(', ')
      : '';
  const badgeText = isExtracted ? 'Extracted from site' : 'Synthesized in site style';
  const tone = isExtracted ? 'success' : 'info';
  const routePrefix = isEn ? 'Matched:' : '命中:';
  const synthHint = isEn
    ? 'Synthesized from measured Foundations tokens'
    : '按目标站 Foundations 令牌自动补齐';
  return `<div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-2.5 text-caption text-muted-foreground"><ProductBadge tone="${tone}">${badgeText}</ProductBadge>${
    routes
      ? `<span className="font-mono">${routePrefix} ${escapeTs(routes)}</span>`
      : `<span>${synthHint}</span>`
  }</div>`;
}

function makeStory(group, name, id, auditMap, imports, bodyJsx, stateHook = '', isEn = false, extraStories = '') {
  const banner = makeProvenanceBanner(auditMap[id], isEn);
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
${extraStories}`;
}

function generateAllComponentStories(catalogAudit, manifest = {}) {
  const auditMap = {};
  for (const item of (catalogAudit && catalogAudit.components) || []) {
    auditMap[item.id] = item;
  }
  const isEn = /^en\b/i.test(manifest.defaultLocale || '');
  const slug = escapeTs((manifest.id || 'workspace').replace(/[^a-z0-9-]/gi, ''));

  const S = (group, name, id, imports, body, state = '', extraStories = '') => [
    `stories/components/${name}.stories.tsx`,
    makeStory(group, name, id, auditMap, imports, body, state, isEn, extraStories),
  ];

  const t = isEn
    ? {
        primaryBtn: 'Primary', secondaryBtn: 'Secondary', ghostBtn: 'Ghost', deleteBtn: 'Delete',
        disabledPrimary: 'Disabled Primary', disabledSecondary: 'Disabled Secondary', submitting: 'Saving...',
        search: 'Search', create: 'Create', settings: 'Settings', disabled: 'Disabled',
        starred: 'Starred', star: 'Star', day: 'Day', week: 'Week', month: 'Month',
        overview: 'Overview', billing: 'Usage', audit: 'Audit',
        list: 'List', board: 'Board', calendar: 'Calendar', locked: 'Locked',
        acc1Q: 'How do automated alerts work?', acc1A: 'Enable automated notifications in workspace settings.',
        acc2Q: 'Which currencies are supported?', acc2A: 'USD, EUR, and multi-region billing are supported.',
        step1: 'Configure', step2: 'Verify', step3: 'Publish',
        viewDocs: 'View documentation', extDocs: 'External guide',
        out1: '1. Overview', out2: '2. Usage details', out3: '3. Compliance',
        inpDefault: 'Default · smooth hover & focus transition', inpFocus: 'Focus · 0-offset tight ring', inpError: 'Invalid value (Error)', inpDisabled: 'Disabled state',
        taPlaceholder: 'Add notes or workflow instructions...', taFocus: 'Focus · 0-offset tight ring', taError: 'Description exceeds 500 characters', taDisabled: 'Read-only disabled text area',
        annual: 'Annual', quarterly: 'Quarterly', monthly: 'Monthly', lockedCycle: 'Locked cycle (Disabled)',
        btnFocusPrimary: 'Focus (Keyboard)', btnFocusSecondary: 'Secondary Focus',
        fldFocus: 'Workspace Slug (Focus)', fldFocusHint: 'Zero-offset control focus ring', fldDisabled: 'Organization ID (Disabled)',
        chkLabel: 'Enable scheduled reminders', chkDisOn: 'Disabled Checked', chkDisOff: 'Disabled Unchecked',
        swLabel: 'Enable automated sync', swDisOn: 'Disabled On', swDisOff: 'Disabled Off',
        radModern: 'Floating rounded canvas', radClassic: 'Edge-to-edge layout',
        sliderLabel: 'Auto-approval threshold ($K)',
        fld1: 'Organization Name', fld1Hint: 'Enter legal entity name', fld2: 'Project Code', fld2Err: 'Project code is required',
        relTime: '5m ago',
        stActive: 'Active', stPending: 'Pending', stReview: 'In Review', stDraft: 'Draft', stRejected: 'Rejected',
        dotOn: 'Online', dotDelay: 'Degraded', dotDown: 'Outage', dotOff: 'Offline',
        cardTitle: 'Plan Overview', cardDesc: 'Enterprise Suite · 250 Seats',
        clk1: 'Automated billing & webhook sync', clk2: 'Real-time alert delivery to channels',
        thId: 'ID', thName: 'Account', thAmt: 'Amount',
        metaId: 'Record ID', metaCycle: 'Cycle', metaAmt: 'Amount',
        kbdGlobal: 'Global Search:', kbdSwitch: 'Switch View:',
        codePrefix: 'Run', codeSuffix: 'to onboard a product pack.',
        bqText: 'Components consume semantic tokens exclusively without hardcoded raw palettes.',
        mdTitle: 'Policy Summary', mdBody: 'Standard workspace terms renew annually unless updated 30 days prior to the renewal date.',
        thumbMeta: 'PDF · 2.4 MB · Updated 10m ago',
        chatNow: 'Just now', chatMsg: 'Compared 5 active workspace configurations; 2 items are ready for review.',
        chatUserMsg: 'Summarize pending workspace items', chatBotMsg: '2 items pending approval totaling $120,600.00.',
        tool1: 'Verify workspace quota', tool2: 'Compare usage metrics',
        ban1Title: 'Automated sync enabled', ban1Desc: 'Records synchronize daily at 02:00 UTC.',
        ban2Title: '1 item requires review within 30 days',
        toastTitle: 'Changes saved', toastDesc: 'Workspace settings synced across active sessions.',
        openDialog: 'Open Dialog', dlgTitle: 'Archive Record', dlgDesc: 'Archived records remain searchable in history.',
        cancel: 'Cancel', confirm: 'Confirm', dlgBody: 'Archive record REC-1021?',
        delRec: 'Delete Record', adTitle: 'Confirm Permanent Deletion', adDesc: 'This action cannot be undone.',
        openDrawer: 'Open Drawer', drwTitle: 'Record Details', drwBody: 'Slide-over detail panel with independent scrolling.',
        popTrigger: 'Filters', popBody: 'Combine multi-dimensional filters and save views.',
        ddTrigger: 'Actions ▾', ddEdit: 'Edit', ddDup: 'Duplicate', ddDel: 'Delete (No Access)',
        ctxOpen: 'Open Details', ctxCopy: 'Copy Link', ctxHint: 'Right-click in this area to open context menu',
        ttContent: 'Shortcut ⌘K for quick search', ttBtn: 'Hover for Tooltip',
        progLabel: 'Quarterly quota usage', spinLabel: 'Syncing workspace data...',
        emptyTitle: 'No records yet', emptyDesc: 'Empty states expose a secondary action.', refresh: 'Refresh',
      }
    : {
        primaryBtn: '主按钮', secondaryBtn: '次按钮', ghostBtn: '轻量', deleteBtn: '删除',
        disabledPrimary: '禁用主按钮', disabledSecondary: '禁用次按钮', submitting: '提交中',
        search: '搜索', create: '新建', settings: '设置', disabled: '禁用',
        starred: '已收藏', star: '收藏', day: '按日', week: '按周', month: '按月',
        overview: '概览', billing: '用量', audit: '审计',
        list: '列表', board: '看板', calendar: '日历', locked: '不可展开',
        acc1Q: '如何开启自动提醒？', acc1A: '在工作区设置中打开自动同步与提醒开关即可。',
        acc2Q: '支持哪些货币结算？', acc2A: '支持 USD / EUR / CNY 多币种台账自动汇总。',
        step1: '基础配置', step2: '核验确认', step3: '正式发布',
        viewDocs: '查看规范文档', extDocs: '打开外部指南',
        out1: '1. 概览', out2: '2. 用量明细', out3: '3. 合规附件',
        inpDefault: 'Default · 悬停与聚焦平滑过渡', inpFocus: 'Focus · 0 间距紧贴焦点环', inpError: '非法格式输入 (Error)', inpDisabled: 'Disabled 禁用态',
        taPlaceholder: '输入补充说明或工作流指令...', taFocus: 'Focus · 0 间距紧贴焦点环', taError: '备注长度超过限制 (Error)', taDisabled: '只读禁用多行文本',
        annual: '年付 (Annual)', quarterly: '季付 (Quarterly)', monthly: '月付 (Monthly)', lockedCycle: '已锁定周期 (Disabled)',
        btnFocusPrimary: 'Focus (Keyboard)', btnFocusSecondary: '次按钮键盘焦点',
        fldFocus: '工作区标识 (Focus)', fldFocusHint: '0 间距紧贴柔和焦点环', fldDisabled: '组织编号 (Disabled)',
        chkLabel: '开启定时提醒', chkDisOn: '禁用已选中', chkDisOff: '禁用未选中',
        swLabel: '启用自动同步', swDisOn: '禁用开启态', swDisOff: '禁用关闭态',
        radModern: '悬浮圆角白画布', radClassic: '传统贴边平铺',
        sliderLabel: '自动审批阈值 (千美元)',
        fld1: '组织名称', fld1Hint: '填写注册全称', fld2: '项目编码', fld2Err: '项目编码不能为空',
        relTime: '5 分钟前',
        stActive: '生效中', stPending: '待审批', stReview: '复核中', stDraft: '草稿', stRejected: '已驳回',
        dotOn: '在线', dotDelay: '延迟', dotDown: '中断', dotOff: '离线',
        cardTitle: '方案概览', cardDesc: 'Enterprise Suite · 250 Seats',
        clk1: '自动同步收款与事件流水', clk2: '审批事件实时推送至频道',
        thId: '编号', thName: '主体', thAmt: '金额',
        metaId: '记录编号', metaCycle: '周期', metaAmt: '金额',
        kbdGlobal: '全局搜索：', kbdSwitch: '切换视图：',
        codePrefix: '运行', codeSuffix: '启动全站建档。',
        bqText: '组件只消费语义令牌，严禁硬编码原始色阶与任意像素。',
        mdTitle: '条款摘要', mdBody: '标准工作区配置按年度自动延续，如需调整请在到期前 30 天内更新。',
        thumbMeta: 'PDF · 2.4 MB · 更新于 10 分钟前',
        chatNow: '刚刚', chatMsg: '已比对 5 条活跃工作区配置，其中 2 项已就绪待复核。',
        chatUserMsg: '汇总本周待审批事项', chatBotMsg: '共 2 笔待审批，合计 $120,600.00。',
        tool1: '核验部门预算余额', tool2: '比对历史用量指标',
        ban1Title: '自动同步已开启', ban1Desc: '系统将在每日 02:00 自动同步最新记录。',
        ban2Title: '1 项记录将在 30 天内到期',
        toastTitle: '已保存更改', toastDesc: '工作区配置已同步至所有在线成员。',
        openDialog: '打开 Dialog', dlgTitle: '确认归档', dlgDesc: '归档后仍可检索历史记录。',
        cancel: '取消', confirm: '确认', dlgBody: '确认归档记录 REC-1021？',
        delRec: '删除记录', adTitle: '永久删除确认', adDesc: '删除后不可恢复，关联记录将解除绑定。',
        openDrawer: '打开侧滑抽屉', drwTitle: '记录详情抽屉', drwBody: '右侧滑出详情面板，支持独立滚动。',
        popTrigger: '筛选条件', popBody: '支持多维度组合筛选与条件保存。',
        ddTrigger: '更多操作 ▾', ddEdit: '编辑', ddDup: '复制', ddDel: '删除（无权限）',
        ctxOpen: '打开详情', ctxCopy: '复制链接', ctxHint: '在此区域右键点击呼出上下文菜单',
        ttContent: '快捷键 ⌘ K 快速检索', ttBtn: '悬停查看 Tooltip',
        progLabel: 'Q4 配额执行率', spinLabel: '正在同步工作区数据...',
        emptyTitle: '暂无记录', emptyDesc: '空态仅提供次级操作按钮。', refresh: '刷新',
      };

  const entries = [
    // 1. Actions (5)
    S('Actions', 'Button', 'button', `import { Plus, Download } from "lucide-react";\nimport { ProductButton } from "../../components/actions";`,
      `<div className="space-y-3"><div className="flex flex-wrap gap-2"><ProductButton variant="primary"><Plus className="h-3.5 w-3.5" />${t.primaryBtn}</ProductButton><ProductButton variant="secondary"><Download className="h-3.5 w-3.5" />${t.secondaryBtn}</ProductButton><ProductButton variant="ghost">${t.ghostBtn}</ProductButton><ProductButton variant="destructive">${t.deleteBtn}</ProductButton></div><div className="flex flex-wrap gap-2"><ProductButton variant="primary" data-force-focus="true">${t.btnFocusPrimary}</ProductButton><ProductButton variant="secondary" data-force-focus="true">${t.btnFocusSecondary}</ProductButton></div><div className="flex flex-wrap gap-2"><ProductButton variant="primary" disabled>${t.disabledPrimary}</ProductButton><ProductButton variant="secondary" disabled>${t.disabledSecondary}</ProductButton><ProductButton variant="primary" loading>${t.submitting}</ProductButton></div></div>`),
    S('Actions', 'IconButton', 'icon-button', `import { Search, Settings, Plus } from "lucide-react";\nimport { ProductIconButton } from "../../components/actions";`,
      `<div className="flex items-center gap-2"><ProductIconButton label="${t.search}" variant="secondary"><Search className="h-3.5 w-3.5" /></ProductIconButton><ProductIconButton label="${t.create}" variant="secondary"><Plus className="h-3.5 w-3.5" /></ProductIconButton><ProductIconButton label="${t.settings}"><Settings className="h-3.5 w-3.5" /></ProductIconButton><ProductIconButton label="${t.disabled}" variant="secondary" disabled><Settings className="h-3.5 w-3.5" /></ProductIconButton></div>`),
    S('Actions', 'ButtonGroup', 'button-group', `import { ProductButtonGroup } from "../../components/actions";`,
      `<ProductButtonGroup><button type="button" className="h-control px-2.5 text-label hover:bg-surface-panel">Quick Action</button><button type="button" className="h-control px-2 text-label text-muted-foreground hover:bg-surface-panel">▾</button></ProductButtonGroup>`),
    S('Actions', 'ToggleButton', 'toggle-button', `import { Star } from "lucide-react";\nimport { ProductToggleButton } from "../../components/actions";`,
      `<div className="flex items-center gap-2"><ProductToggleButton pressed={on} onPressedChange={setOn}><Star className="h-3.5 w-3.5" />{on ? "${t.starred}" : "${t.star}"}</ProductToggleButton><ProductToggleButton pressed={false} onPressedChange={() => {}} disabled>${t.disabled}</ProductToggleButton></div>`,
      `const [on, setOn] = React.useState(true);`),
    S('Actions', 'ToggleButtonGroup', 'toggle-button-group', `import { ProductToggleButtonGroup } from "../../components/actions";`,
      `<ProductToggleButtonGroup value={v} onChange={setV} options={[{ id: "day", label: "${t.day}" }, { id: "week", label: "${t.week}" }, { id: "month", label: "${t.month}" }]} />`,
      `const [v, setV] = React.useState("week");`),

    // 2. Navigation (9)
    S('Navigation', 'Breadcrumbs', 'breadcrumbs', `import { ProductBreadcrumbs } from "../../components/navigation";`,
      `<ProductBreadcrumbs items={[{ label: "Workspace" }, { label: "Records" }, { label: "REC-1021" }]} />`),
    S('Navigation', 'Tabs', 'tabs', `import { ProductTabs } from "../../components/navigation";`,
      `<ProductTabs value={v} onChange={setV} tabs={[{ id: "overview", label: "${t.overview}" }, { id: "billing", label: "${t.billing}", count: 3 }, { id: "audit", label: "${t.audit}", disabled: true }]} />`,
      `const [v, setV] = React.useState("overview");`),
    S('Navigation', 'SegmentedControl', 'segmented-control', `import { ProductSegmentedControl } from "../../components/navigation";`,
      `<ProductSegmentedControl value={v} onChange={setV} options={[{ id: "list", label: "${t.list}" }, { id: "board", label: "${t.board}" }, { id: "calendar", label: "${t.calendar}" }]} />`,
      `const [v, setV] = React.useState("list");`),
    S('Navigation', 'Pagination', 'pagination', `import { ProductPagination } from "../../components/navigation";`,
      `<ProductPagination page={p} totalPages={8} onChange={setP} />`,
      `const [p, setP] = React.useState(2);`),
    S('Navigation', 'Collapsible', 'collapsible', `import { ProductCollapsible } from "../../components/navigation";`,
      `<div className="space-y-2"><ProductCollapsible title="Workspace"><div className="rounded-control px-2 py-1 hover:bg-surface-panel">Overview</div><div className="rounded-control px-2 py-1 hover:bg-surface-panel">Records</div><div className="rounded-control px-2 py-1 hover:bg-surface-panel">Settings</div></ProductCollapsible><ProductCollapsible title="Locked (Disabled)" disabled><div className="px-2 py-1 text-caption">${t.locked}</div></ProductCollapsible></div>`),
    S('Navigation', 'Accordion', 'accordion', `import { ProductAccordion } from "../../components/navigation";`,
      `<ProductAccordion items={[{ id: "1", title: "${t.acc1Q}", content: "${t.acc1A}" }, { id: "2", title: "${t.acc2Q}", content: "${t.acc2A}" }]} />`),
    S('Navigation', 'Stepper', 'stepper', `import { ProductStepper } from "../../components/navigation";`,
      `<ProductStepper steps={["${t.step1}", "${t.step2}", "${t.step3}"]} currentStep={1} />`),
    S('Navigation', 'Link', 'link', `import { ProductLink } from "../../components/navigation";`,
      `<div className="flex items-center gap-4"><ProductLink href="#doc">${t.viewDocs}</ProductLink><ProductLink href="https://example.com" external>${t.extDocs}</ProductLink></div>`),
    S('Navigation', 'Outline', 'outline', `import { ProductOutline } from "../../components/navigation";`,
      `<ProductOutline activeId={id} onSelect={setId} items={[{ id: "s1", label: "${t.out1}" }, { id: "s2", label: "${t.out2}", depth: 1 }, { id: "s3", label: "${t.out3}" }]} />`,
      `const [id, setId] = React.useState("s1");`),

    // 3. Forms (14)
    S('Forms', 'TextInput', 'text-input', `import { ProductTextInput } from "../../components/forms";`,
      `<div className="space-y-2.5"><ProductTextInput placeholder="${t.inpDefault}" /><ProductTextInput data-force-focus="true" defaultValue="${t.inpFocus}" /><ProductTextInput aria-invalid="true" defaultValue="${t.inpError}" /><ProductTextInput disabled defaultValue="${t.inpDisabled}" /></div>`),
    S('Forms', 'TextArea', 'text-area', `import { ProductTextArea } from "../../components/forms";`,
      `<div className="space-y-2.5"><ProductTextArea placeholder="${t.taPlaceholder}" /><ProductTextArea data-force-focus="true" defaultValue="${t.taFocus}" /><ProductTextArea aria-invalid="true" defaultValue="${t.taError}" /><ProductTextArea disabled defaultValue="${t.taDisabled}" /></div>`),
    S('Forms', 'NumberInput', 'number-input', `import { ProductNumberInput } from "../../components/forms";`,
      `<div className="flex items-center gap-3"><ProductNumberInput value={n} onChange={setN} /><ProductNumberInput value={10} onChange={() => {}} disabled /></div>`,
      `const [n, setN] = React.useState(25);`),
    S('Forms', 'InputGroup', 'input-group', `import { ProductInputGroup, ProductTextInput } from "../../components/forms";`,
      `<ProductInputGroup prefix="https://" suffix=".app"><ProductTextInput defaultValue="${slug}" className="border-0 focus:ring-0" /></ProductInputGroup>`),
    S('Forms', 'Select', 'select', `import { ProductSelect } from "../../components/forms";`,
      `<div className="space-y-2.5"><ProductSelect value={v} onChange={setV} options={[{ value: "annual", label: "${t.annual}" }, { value: "quarterly", label: "${t.quarterly}" }, { value: "monthly", label: "${t.monthly}" }]} /><ProductSelect value={v} onChange={setV} data-force-focus="true" options={[{ value: "annual", label: "${t.annual}" }, { value: "quarterly", label: "${t.quarterly}" }, { value: "monthly", label: "${t.monthly}" }]} /><ProductSelect value="annual" onChange={() => {}} disabled options={[{ value: "annual", label: "${t.lockedCycle}" }]} /></div>`,
      `const [v, setV] = React.useState("annual");`,
      `
export const OpenMenu: StoryObj = {
  render: () => {
    const [v, setV] = React.useState("annual");
    return (
      <div className="min-h-[240px] w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        ${makeProvenanceBanner(auditMap['select'], isEn)}
        <ProductSelect
          defaultOpen
          value={v}
          onChange={setV}
          options={[
            { value: "annual", label: "${t.annual}" },
            { value: "quarterly", label: "${t.quarterly}" },
            { value: "monthly", label: "${t.monthly}" },
          ]}
        />
      </div>
    );
  },
};
`),
    S('Forms', 'MultiSelector', 'multi-selector', `import { ProductMultiSelector } from "../../components/forms";`,
      `<ProductMultiSelector values={vals} onChange={setVals} options={[{ value: "core", label: "Core" }, { value: "billing", label: "Billing" }, { value: "ai", label: "AI" }, { value: "security", label: "Security" }]} />`,
      `const [vals, setVals] = React.useState(["core", "ai"]);`),
    S('Forms', 'Combobox', 'combobox', `import { ProductCombobox } from "../../components/forms";`,
      `<div className="space-y-2.5"><ProductCombobox value={v} onChange={setV} options={[{ value: "ns", label: "Northstar Logistics Inc." }, { value: "vr", label: "Vanguard Robotics GmbH" }, { value: "hb", label: "Helios BioLabs" }]} /><ProductCombobox value={v} onChange={setV} data-force-focus="true" options={[{ value: "ns", label: "Northstar Logistics Inc." }, { value: "vr", label: "Vanguard Robotics GmbH" }, { value: "hb", label: "Helios BioLabs" }]} /><ProductCombobox value="ns" onChange={() => {}} disabled options={[{ value: "ns", label: "Northstar Logistics Inc." }]} /></div>`,
      `const [v, setV] = React.useState("ns");`,
      `
export const OpenMenu: StoryObj = {
  render: () => {
    const [v, setV] = React.useState("ns");
    return (
      <div className="min-h-[240px] w-[460px] rounded-card border border-border bg-background p-5 text-label text-foreground">
        ${makeProvenanceBanner(auditMap['combobox'], isEn)}
        <ProductCombobox
          defaultOpen
          data-force-focus="true"
          value={v}
          onChange={setV}
          options={[
            { value: "ns", label: "Northstar Logistics Inc." },
            { value: "vr", label: "Vanguard Robotics GmbH" },
            { value: "hb", label: "Helios BioLabs" },
          ]}
        />
      </div>
    );
  },
};
`),
    S('Forms', 'Checkbox', 'checkbox', `import { ProductCheckbox } from "../../components/forms";`,
      `<div className="flex flex-col gap-2.5"><ProductCheckbox checked={c} onChange={setC} label="${t.chkLabel}" /><ProductCheckbox checked={true} onChange={() => {}} disabled label="${t.chkDisOn}" /><ProductCheckbox checked={false} onChange={() => {}} disabled label="${t.chkDisOff}" /></div>`,
      `const [c, setC] = React.useState(true);`),
    S('Forms', 'Switch', 'switch', `import { ProductSwitch } from "../../components/forms";`,
      `<div className="flex flex-col gap-2.5"><ProductSwitch checked={c} onChange={setC} label="${t.swLabel}" /><ProductSwitch checked={true} onChange={() => {}} disabled label="${t.swDisOn}" /><ProductSwitch checked={false} onChange={() => {}} disabled label="${t.swDisOff}" /></div>`,
      `const [c, setC] = React.useState(true);`),
    S('Forms', 'RadioGroup', 'radio-group', `import { ProductRadioGroup } from "../../components/forms";`,
      `<ProductRadioGroup value={v} onChange={setV} options={[{ value: "modern", label: "Modern Inset", desc: "${t.radModern}" }, { value: "classic", label: "Classic Flush", desc: "${t.radClassic}" }]} />`,
      `const [v, setV] = React.useState("modern");`),
    S('Forms', 'Slider', 'slider', `import { ProductSlider } from "../../components/forms";`,
      `<ProductSlider value={v} onChange={setV} label="${t.sliderLabel}" />`,
      `const [v, setV] = React.useState(45);`),
    S('Forms', 'FileInput', 'file-input', `import { ProductFileInput } from "../../components/forms";`,
      `<ProductFileInput accept=".pdf,.csv" />`),
    S('Forms', 'Field', 'field', `import { ProductField, ProductTextInput } from "../../components/forms";`,
      `<div className="space-y-3"><ProductField label="${t.fld1}" hint="${t.fld1Hint}"><ProductTextInput defaultValue="Northstar Logistics Inc." /></ProductField><ProductField label="${t.fldFocus}" hint="${t.fldFocusHint}"><ProductTextInput data-force-focus="true" defaultValue="${slug}" /></ProductField><ProductField label="${t.fld2}" error="${t.fld2Err}"><ProductTextInput aria-invalid="true" placeholder="PRJ-Q4-001" /></ProductField><ProductField label="${t.fldDisabled}"><ProductTextInput disabled defaultValue="ORG-2026-001" /></ProductField></div>`),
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
      `<div className="flex items-center gap-4"><ProductTimestamp iso="2026-11-25T18:30:00Z" relative="${t.relTime}" /><ProductTimestamp iso="2026-11-25 18:30" /></div>`),

    // 5. DataDisplay (13)
    S('DataDisplay', 'Badge', 'badge', ``,
      `<div className="flex flex-wrap gap-1.5"><ProductBadge tone="success" withDot>${t.stActive}</ProductBadge><ProductBadge tone="warning" withDot>${t.stPending}</ProductBadge><ProductBadge tone="info" withDot>${t.stReview}</ProductBadge><ProductBadge tone="neutral">${t.stDraft}</ProductBadge><ProductBadge tone="danger" withDot>${t.stRejected}</ProductBadge></div>`),
    S('DataDisplay', 'StatusDot', 'status-dot', `import { ProductStatusDot } from "../../components/data-display";`,
      `<div className="flex flex-wrap gap-4"><ProductStatusDot tone="success" label="${t.dotOn}" /><ProductStatusDot tone="warning" label="${t.dotDelay}" /><ProductStatusDot tone="danger" label="${t.dotDown}" /><ProductStatusDot tone="neutral" label="${t.dotOff}" /></div>`),
    S('DataDisplay', 'Token', 'token', `import { ProductToken } from "../../components/data-display";`,
      `<div className="flex flex-wrap gap-1.5">{tags.map(tag => <ProductToken key={tag} label={tag} onRemove={() => setTags(prev => prev.filter(x => x !== tag))} />)}</div>`,
      `const [tags, setTags] = React.useState(["Enterprise", "Auto-Sync", "Q4 Priority"]);`),
    S('DataDisplay', 'Avatar', 'avatar', `import { ProductAvatar } from "../../components/data-display";`,
      `<div className="flex items-center gap-3"><ProductAvatar initials="EV" size="xs" /><ProductAvatar initials="SL" size="sm" /><ProductAvatar initials="MC" size="md" /></div>`),
    S('DataDisplay', 'AvatarGroup', 'avatar-group', `import { ProductAvatarGroup } from "../../components/data-display";`,
      `<ProductAvatarGroup users={[{ initials: "EV", name: "Elena" }, { initials: "SL", name: "Sofia" }, { initials: "MC", name: "Marcus" }, { initials: "DP", name: "David" }, { initials: "JM", name: "Jane" }]} max={3} />`),
    S('DataDisplay', 'Card', 'card', `import { ProductCard } from "../../components/data-display";`,
      `<ProductCard title="${t.cardTitle}" description="${t.cardDesc}"><div className="font-mono text-heading tabular-nums">$128,400.00</div></ProductCard>`),
    S('DataDisplay', 'ClickableCard', 'clickable-card', `import { ProductClickableCard } from "../../components/data-display";`,
      `<div className="grid grid-cols-2 gap-2.5"><ProductClickableCard title="Stripe" description="${t.clk1}" selected={sel === "a"} onClick={() => setSel("a")} /><ProductClickableCard title="Slack" description="${t.clk2}" selected={sel === "b"} onClick={() => setSel("b")} /></div>`,
      `const [sel, setSel] = React.useState("a");`),
    S('DataDisplay', 'Table', 'table', `import { ProductTable } from "../../components/data-display";`,
      `<ProductTable headers={[{ label: "${t.thId}" }, { label: "${t.thName}" }, { label: "${t.thAmt}", align: "right" }]} rows={[["REC-1021", "Northstar Logistics", "$128,400.00"], ["REC-1029", "Vanguard Robotics", "$96,000.00"]]} />`),
    S('DataDisplay', 'List', 'list', `import { ProductList } from "../../components/data-display";`,
      `<ProductList items={[{ id: "1", title: "Northstar Logistics Inc.", meta: "$128,400.00" }, { id: "2", title: "Vanguard Robotics GmbH", meta: "$96,000.00" }]} />`),
    S('DataDisplay', 'TreeList', 'tree-list', `import { ProductTreeList } from "../../components/data-display";`,
      `<ProductTreeList nodes={[{ id: "root", label: "Workspace", children: [{ id: "c1", label: "Records" }, { id: "c2", label: "Accounts" }] }, { id: "ops", label: "Operations", children: [{ id: "f1", label: "Reports" }] }]} />`),
    S('DataDisplay', 'MetadataList', 'metadata-list', `import { ProductMetadataList } from "../../components/data-display";`,
      `<ProductMetadataList items={[{ key: "${t.metaId}", value: "REC-1021" }, { key: "${t.metaCycle}", value: "Annual" }, { key: "${t.metaAmt}", value: "$128,400.00" }]} />`),
    S('DataDisplay', 'OverflowList', 'overflow-list', `import { ProductOverflowList } from "../../components/data-display";`,
      `<ProductOverflowList items={["Core", "Records", "Billing", "Analytics", "Automation"]} maxVisible={3} />`),
    S('DataDisplay', 'Kbd', 'kbd', `import { ProductKbd } from "../../components/data-display";`,
      `<div className="flex items-center gap-1.5">${t.kbdGlobal}<ProductKbd>⌘</ProductKbd><ProductKbd>K</ProductKbd> · ${t.kbdSwitch}<ProductKbd>⌘</ProductKbd><ProductKbd>Y</ProductKbd></div>`),

    // 6. RichContent (7)
    S('RichContent', 'Code', 'code', `import { ProductCode } from "../../components/rich-content";`,
      `<div>${t.codePrefix} <ProductCode>node scripts/onboard-product.js</ProductCode> ${t.codeSuffix}</div>`),
    S('RichContent', 'CodeBlock', 'code-block', `import { ProductCodeBlock } from "../../components/rich-content";`,
      `<ProductCodeBlock label="tokens.json" code='{"--primary": "17 100% 56%", "--radius-control": "9999px"}' />`),
    S('RichContent', 'Blockquote', 'blockquote', `import { ProductBlockquote } from "../../components/rich-content";`,
      `<ProductBlockquote cite="MDSS Design Principle">${t.bqText}</ProductBlockquote>`),
    S('RichContent', 'Markdown', 'markdown', `import { ProductMarkdown } from "../../components/rich-content";`,
      `<ProductMarkdown title="${t.mdTitle}" paragraphs={["${t.mdBody}"]} />`),
    S('RichContent', 'RichTextEditor', 'rich-text-editor', `import { ProductRichTextEditor } from "../../components/rich-content";`,
      `<ProductRichTextEditor />`),
    S('RichContent', 'AspectRatio', 'aspect-ratio', `import { ProductAspectRatio } from "../../components/rich-content";`,
      `<ProductAspectRatio ratio="16 / 9"><span className="font-mono text-caption text-muted-foreground">16 : 9 Preview Container</span></ProductAspectRatio>`),
    S('RichContent', 'Thumbnail', 'thumbnail', `import { ProductThumbnail } from "../../components/rich-content";`,
      `<ProductThumbnail label="2026-Overview-Report.pdf" meta="${t.thumbMeta}" />`),

    // 7. AiChat (4)
    S('AiChat', 'ChatMessage', 'chat-message', `import { ProductChatMessage } from "../../components/ai-chat";`,
      `<ProductChatMessage role="assistant" author="Assistant" time="${t.chatNow}" content="${t.chatMsg}" />`),
    S('AiChat', 'ChatMessageList', 'chat-message-list', `import { ProductChatMessageList } from "../../components/ai-chat";`,
      `<ProductChatMessageList messages={[{ id: "1", role: "user", author: "Jane", content: "${t.chatUserMsg}", time: "10:01" }, { id: "2", role: "assistant", author: "Assistant", content: "${t.chatBotMsg}", time: "10:01" }]} />`),
    S('AiChat', 'ChatToolCalls', 'chat-tool-calls', `import { ProductChatToolCalls } from "../../components/ai-chat";`,
      `<ProductChatToolCalls calls={[{ id: "1", tool: "query_quota", status: "done", detail: "${t.tool1}" }, { id: "2", tool: "compare_metrics", status: "running", detail: "${t.tool2}" }]} />`),
    S('AiChat', 'Citation', 'citation', `import { ProductCitation } from "../../components/ai-chat";`,
      `<div className="flex flex-wrap gap-1.5"><ProductCitation index={1} source="Overview-2026.pdf" /><ProductCitation index={2} source="Q4-Metrics.xlsx" /></div>`),

    // 8. Feedback & Overlays (11)
    S('Feedback', 'Banner', 'banner', `import { ProductBanner } from "../../components/feedback";`,
      `<div className="space-y-2"><ProductBanner tone="info" title="${t.ban1Title}" description="${t.ban1Desc}" /><ProductBanner tone="warning" title="${t.ban2Title}" /></div>`),
    S('Feedback', 'Toast', 'toast', `import { ProductToast } from "../../components/feedback";`,
      `<ProductToast title="${t.toastTitle}" description="${t.toastDesc}" onClose={() => {}} />`),
    S('Feedback', 'Dialog', 'dialog', `import { ProductButton } from "../../components/actions";\nimport { ProductDialog } from "../../components/feedback";`,
      `<div><ProductButton variant="secondary" onClick={() => setOpen(true)}>${t.openDialog}</ProductButton><ProductDialog open={open} title="${t.dlgTitle}" description="${t.dlgDesc}" onClose={() => setOpen(false)} footer={<><ProductButton variant="secondary" onClick={() => setOpen(false)}>${t.cancel}</ProductButton><ProductButton variant="primary" onClick={() => setOpen(false)}>${t.confirm}</ProductButton></>}>${t.dlgBody}</ProductDialog></div>`,
      `const [open, setOpen] = React.useState(false);`),
    S('Feedback', 'AlertDialog', 'alert-dialog', `import { ProductButton } from "../../components/actions";\nimport { ProductAlertDialog } from "../../components/feedback";`,
      `<div><ProductButton variant="destructive" onClick={() => setOpen(true)}>${t.delRec}</ProductButton><ProductAlertDialog open={open} title="${t.adTitle}" description="${t.adDesc}" onCancel={() => setOpen(false)} onConfirm={() => setOpen(false)} /></div>`,
      `const [open, setOpen] = React.useState(false);`),
    S('Feedback', 'Drawer', 'drawer', `import { ProductButton } from "../../components/actions";\nimport { ProductDrawer } from "../../components/feedback";`,
      `<div><ProductButton variant="secondary" onClick={() => setOpen(true)}>${t.openDrawer}</ProductButton><ProductDrawer open={open} title="${t.drwTitle}" onClose={() => setOpen(false)}>${t.drwBody}</ProductDrawer></div>`,
      `const [open, setOpen] = React.useState(false);`),
    S('Feedback', 'Popover', 'popover', `import { ProductPopover } from "../../components/feedback";`,
      `<ProductPopover triggerLabel="${t.popTrigger}">${t.popBody}</ProductPopover>`),
    S('Feedback', 'DropdownMenu', 'dropdown-menu', `import { ProductDropdownMenu } from "../../components/feedback";`,
      `<ProductDropdownMenu triggerLabel="${t.ddTrigger}" items={[{ id: "edit", label: "${t.ddEdit}" }, { id: "dup", label: "${t.ddDup}" }, { id: "del", label: "${t.ddDel}", disabled: true }]} />`),
    S('Feedback', 'ContextMenu', 'context-menu', `import { ProductContextMenu } from "../../components/feedback";`,
      `<ProductContextMenu items={[{ id: "open", label: "${t.ctxOpen}" }, { id: "copy", label: "${t.ctxCopy}" }]}><div className="rounded-card border border-dashed border-border p-5 text-center text-caption text-muted-foreground">${t.ctxHint}</div></ProductContextMenu>`),
    S('Feedback', 'Tooltip', 'tooltip', `import { ProductButton } from "../../components/actions";\nimport { ProductTooltip } from "../../components/feedback";`,
      `<div className="py-4"><ProductTooltip content="${t.ttContent}"><ProductButton variant="secondary">${t.ttBtn}</ProductButton></ProductTooltip></div>`),
    S('Feedback', 'ProgressAndSpinner', 'progress-and-spinner', `import { ProductProgress, ProductSpinner } from "../../components/feedback";`,
      `<div className="space-y-4"><ProductProgress value={68} label="${t.progLabel}" /><ProductSpinner label="${t.spinLabel}" /></div>`),
    S('Feedback', 'SkeletonAndEmpty', 'skeleton-and-empty', `import { ProductSkeleton, ProductEmptyState, ProductDivider } from "../../components/feedback";`,
      `<div className="space-y-3"><div className="space-y-1.5"><ProductSkeleton className="h-3.5 w-32" /><ProductSkeleton className="h-3.5 w-full" /></div><ProductDivider label="Empty State" /><ProductEmptyState title="${t.emptyTitle}" description="${t.emptyDesc}" actionLabel="${t.refresh}" /></div>`),
  ];

  const out = {};
  for (const [relPath, content] of entries) {
    out[relPath] = content;
  }
  return out;
}

module.exports = { generateAllComponentStories };
