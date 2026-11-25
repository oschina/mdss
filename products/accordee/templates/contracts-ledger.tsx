import * as React from "react";
import {
  Sparkles,
  Home,
  Inbox,
  Users,
  FileText,
  Receipt,
  Workflow,
  Settings,
  Plus,
  Download,
  RefreshCw,
  Search,
  ChevronRight,
  ChevronDown,
  Copy,
  Check,
  ArrowUpDown,
  Bot,
  FileX2,
} from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import {
  AccordeeButton,
  AccordeeBadge,
  AccordeeAvatar,
  type AccordeeStatusTone,
} from "../components/compact-primitives";
import {
  CompactSidebarShell,
  type CompactNavGroup,
} from "../blocks/compact-sidebar-shell";
import { CompactPageToolbar } from "../blocks/compact-page-toolbar";
import { CompactMetricStrip } from "../blocks/compact-metric-strip";

export type ContractStatus = "active" | "renewal" | "pending" | "draft" | "terminated";

export interface BillingMilestone {
  invoiceId: string;
  dueDate: string;
  amountUsd: number;
  status: "paid" | "pending" | "overdue";
  agentNote: string;
}

export interface ContractRecord {
  id: string;
  customer: string;
  plan: string;
  status: ContractStatus;
  arrUsd: number;
  renewalDate: string;
  owner: string;
  ownerInitials: string;
  autoRenew: boolean;
  billingCycle: "Annual" | "Quarterly";
  milestones: BillingMilestone[];
}

const STATUS_META: Record<ContractStatus, { label: string; tone: AccordeeStatusTone }> = {
  active: { label: "生效中", tone: "success" },
  renewal: { label: "30天待续约", tone: "warning" },
  pending: { label: "审批中", tone: "info" },
  draft: { label: "草稿", tone: "neutral" },
  terminated: { label: "已终止", tone: "danger" },
};

const INVOICE_META: Record<BillingMilestone["status"], { label: string; tone: AccordeeStatusTone }> = {
  paid: { label: "已收款", tone: "success" },
  pending: { label: "待支付", tone: "warning" },
  overdue: { label: "已逾期", tone: "danger" },
};

const MOCK_CONTRACTS: ContractRecord[] = [
  {
    id: "CT-1021",
    customer: "Northstar Logistics Inc.",
    plan: "Enterprise AI Suite · 250 Seats",
    status: "active",
    arrUsd: 128400,
    renewalDate: "2027-03-15",
    owner: "Elena Vance",
    ownerInitials: "EV",
    autoRenew: true,
    billingCycle: "Annual",
    milestones: [
      {
        invoiceId: "INV-8812",
        dueDate: "2026-03-15",
        amountUsd: 128400,
        status: "paid",
        agentNote: "Rune Billing Agent 已自动对账并归档电汇回单",
      },
      {
        invoiceId: "INV-9041",
        dueDate: "2026-12-01",
        amountUsd: 14200,
        status: "pending",
        agentNote: "增购 30 席位补充账单，已推送至客户 AP 邮箱",
      },
    ],
  },
  {
    id: "CT-1029",
    customer: "Vanguard Robotics GmbH",
    plan: "Enterprise AI Suite · 120 Seats",
    status: "pending",
    arrUsd: 96000,
    renewalDate: "2027-05-01",
    owner: "Sofia Lindqvist",
    ownerInitials: "SL",
    autoRenew: true,
    billingCycle: "Annual",
    milestones: [
      {
        invoiceId: "INV-9102",
        dueDate: "2026-12-10",
        amountUsd: 96000,
        status: "pending",
        agentNote: "法务 Agent 已完成 GDPR 附件比对，等待 VP 终签",
      },
    ],
  },
  {
    id: "CT-1031",
    customer: "Helios BioLabs",
    plan: "Growth CRM + Compliance Pack",
    status: "renewal",
    arrUsd: 64800,
    renewalDate: "2026-12-18",
    owner: "Marcus Chen",
    ownerInitials: "MC",
    autoRenew: false,
    billingCycle: "Annual",
    milestones: [
      {
        invoiceId: "INV-7940",
        dueDate: "2025-12-18",
        amountUsd: 64800,
        status: "paid",
        agentNote: "续约 Agent 已起草 2027 续约报价单（含 8% 增购折扣）",
      },
    ],
  },
  {
    id: "CT-1052",
    customer: "Kestrel FinTech Holdings",
    plan: "Enterprise Custom · 80 Seats",
    status: "draft",
    arrUsd: 42000,
    renewalDate: "2027-01-01",
    owner: "Elena Vance",
    ownerInitials: "EV",
    autoRenew: true,
    billingCycle: "Quarterly",
    milestones: [
      {
        invoiceId: "INV-9118",
        dueDate: "2027-01-05",
        amountUsd: 10500,
        status: "pending",
        agentNote: "首期季度账单草稿已生成，待客户确认 PO 编号",
      },
    ],
  },
  {
    id: "CT-1054",
    customer: "Meridian Retail Group",
    plan: "Starter CRM · 30 Seats",
    status: "terminated",
    arrUsd: 18600,
    renewalDate: "2026-09-30",
    owner: "David Park",
    ownerInitials: "DP",
    autoRenew: false,
    billingCycle: "Quarterly",
    milestones: [
      {
        invoiceId: "INV-7104",
        dueDate: "2026-07-01",
        amountUsd: 4650,
        status: "overdue",
        agentNote: "尾款已发送 2 次自动催缴提醒，待财务核销",
      },
    ],
  },
];

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function AccordeeContractsLedgerPage() {
  const [activeNav, setActiveNav] = React.useState("contracts");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [sortBy, setSortBy] = React.useState<"arr_desc" | "renewal_asc">("arr_desc");
  const [expandedId, setExpandedId] = React.useState<string | null>("CT-1021");
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);

  const handleCopyId = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(id).catch(() => {});
    }
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((cur) => (cur === id ? null : cur));
    }, 1800);
  };

  const filteredContracts = React.useMemo(() => {
    const kw = searchQuery.trim().toLowerCase();
    const list = MOCK_CONTRACTS.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!kw) return true;
      return (
        item.id.toLowerCase().includes(kw) ||
        item.customer.toLowerCase().includes(kw) ||
        item.plan.toLowerCase().includes(kw) ||
        item.owner.toLowerCase().includes(kw)
      );
    });
    return [...list].sort((a, b) =>
      sortBy === "arr_desc"
        ? b.arrUsd - a.arrUsd
        : a.renewalDate.localeCompare(b.renewalDate)
    );
  }, [statusFilter, searchQuery, sortBy]);

  const navGroups: CompactNavGroup[] = [
    {
      items: [
        { id: "rune", label: "Ask Rune", icon: <Sparkles className="h-3.5 w-3.5" />, active: activeNav === "rune", onClick: () => setActiveNav("rune") },
        { id: "home", label: "Dashboard", icon: <Home className="h-3.5 w-3.5" />, active: activeNav === "home", onClick: () => setActiveNav("home") },
        { id: "inbox", label: "Inbox", icon: <Inbox className="h-3.5 w-3.5" />, badge: 4, active: activeNav === "inbox", onClick: () => setActiveNav("inbox") },
      ],
    },
    {
      title: "CRM",
      items: [
        { id: "customers", label: "Customers", icon: <Users className="h-3.5 w-3.5" />, badge: 48, active: activeNav === "customers", onClick: () => setActiveNav("customers") },
        { id: "contracts", label: "Contracts", icon: <FileText className="h-3.5 w-3.5" />, badge: MOCK_CONTRACTS.length, active: activeNav === "contracts", onClick: () => setActiveNav("contracts") },
      ],
    },
    {
      title: "Billing & Automation",
      items: [
        { id: "invoices", label: "Invoices", icon: <Receipt className="h-3.5 w-3.5" />, badge: 3, active: activeNav === "invoices", onClick: () => setActiveNav("invoices") },
        { id: "workflows", label: "Workflows", icon: <Workflow className="h-3.5 w-3.5" />, active: activeNav === "workflows", onClick: () => setActiveNav("workflows") },
      ],
    },
  ];

  const filterTabs = [
    { id: "all", label: "全部", count: MOCK_CONTRACTS.length },
    { id: "active", label: "生效中", count: MOCK_CONTRACTS.filter((c) => c.status === "active").length },
    { id: "renewal", label: "待续约", count: MOCK_CONTRACTS.filter((c) => c.status === "renewal").length },
    { id: "pending", label: "审批中", count: MOCK_CONTRACTS.filter((c) => c.status === "pending").length },
    { id: "draft", label: "草稿", count: MOCK_CONTRACTS.filter((c) => c.status === "draft").length },
    { id: "terminated", label: "已终止", count: MOCK_CONTRACTS.filter((c) => c.status === "terminated").length },
  ];

  return (
    <CompactSidebarShell
      workspaceName="Locally inc."
      workspaceInitial="A"
      navGroups={navGroups}
      footerItems={[
        { id: "settings", label: "Settings", icon: <Settings className="h-3.5 w-3.5" />, active: activeNav === "settings", onClick: () => setActiveNav("settings") },
      ]}
    >
      {/* 44px 原生顶部单行极简工具栏（全页唯一 Primary 按钮在最右） */}
      <CompactPageToolbar
        icon={<FileText className="h-4 w-4" />}
        title="Contracts · 客户与合同台账"
        countLabel={`${filteredContracts.length}`}
        collaborators={[
          { initials: "EV", name: "Elena Vance · Owner" },
          { initials: "SL", name: "Sofia Lindqvist · Legal" },
        ]}
        onQuickChat={() => {}}
        actions={
          <div className="flex items-center gap-1.5">
            <AccordeeButton
              variant="ghost"
              size="sm"
              onClick={() => setIsLoading((v) => !v)}
            >
              <RefreshCw className={cn("h-3.5 w-3.5", isLoading && "animate-spin")} />
              <span>{isLoading ? "恢复数据" : "骨架屏"}</span>
            </AccordeeButton>
            <AccordeeButton variant="secondary" size="sm">
              <Download className="h-3.5 w-3.5" />
              <span>导出</span>
            </AccordeeButton>
            <AccordeeButton variant="primary">
              <Plus className="h-3.5 w-3.5" />
              <span>新建合同</span>
            </AccordeeButton>
          </div>
        }
      />

      {/* 紧凑单行细线指标条（无厚重卡片堆积） */}
      <CompactMetricStrip
        loading={isLoading}
        items={[
          { label: "生效中 ARR", value: "$193,200.00", delta: "+14.2%", sublabel: "较上季度增长" },
          { label: "30 天内待续约", value: "$64,800.00", delta: "1 份", sublabel: "续约 Agent 已起草报价" },
          { label: "审批中金额", value: "$96,000.00", delta: "1 份", sublabel: "法务附件比对完成" },
          { label: "年度净留存 (NDR)", value: "112.5%", delta: "+3.1%", sublabel: "近 12 个月滚动" },
        ]}
      />

      {/* 单行 40px 筛选 + 搜索 + 排序工具条 */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        <div className="flex flex-wrap items-center gap-1">
          {filterTabs.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={cn(
                  "inline-flex h-[26px] items-center gap-1.5 rounded-[5px] px-2 text-[12.5px] transition-colors",
                  active
                    ? "bg-surface-panel text-foreground font-[440]"
                    : "text-muted-foreground hover:bg-surface-panel/60 hover:text-foreground"
                )}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative flex h-[28px] w-56 items-center">
            <Search className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="筛选编号、客户或经理..."
              className="h-full w-full rounded-md border border-border bg-background pl-7 pr-2 text-[12.5px] text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none"
            />
          </div>
          <AccordeeButton
            variant="secondary"
            size="sm"
            onClick={() => setSortBy((s) => (s === "arr_desc" ? "renewal_asc" : "arr_desc"))}
          >
            <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
            <span>{sortBy === "arr_desc" ? "按 ARR 降序" : "按续约日升序"}</span>
          </AccordeeButton>
        </div>
      </div>

      {/* 主画布可滚动表格区（全列一屏完整呈现，无多余阴影和外框） */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="divide-y divide-border">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex h-[44px] items-center gap-4 px-4">
                <div className="h-3.5 w-16 animate-pulse rounded bg-surface-panel" />
                <div className="h-3.5 w-52 animate-pulse rounded bg-surface-panel" />
                <div className="h-4 w-16 animate-pulse rounded bg-surface-panel" />
                <div className="ml-auto h-3.5 w-24 animate-pulse rounded bg-surface-panel" />
              </div>
            ))}
          </div>
        ) : filteredContracts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-surface-panel text-muted-foreground">
              <FileX2 className="h-4 w-4" />
            </div>
            <div className="mt-3 text-[13.5px] font-[440] text-foreground">
              未找到匹配的合同记录
            </div>
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              尝试切换状态筛选或清空搜索关键词后重新查看。
            </p>
            <div className="mt-4">
              <AccordeeButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  setStatusFilter("all");
                  setSearchQuery("");
                }}
              >
                重置全部筛选
              </AccordeeButton>
            </div>
          </div>
        ) : (
          <table className="w-full table-fixed border-collapse text-[13px]">
            <thead>
              <tr className="h-[34px] border-b border-border bg-sidebar-bg text-[11.5px] font-normal text-muted-foreground">
                <th className="w-[116px] pl-3 pr-2 text-left font-normal">合同编号</th>
                <th className="px-2 text-left font-normal">客户与订阅方案</th>
                <th className="w-[104px] px-2 text-left font-normal">状态</th>
                <th className="w-[120px] px-2 text-right font-normal">年经常性收入</th>
                <th className="w-[126px] px-2 text-left font-normal">客户经理</th>
                <th className="w-[104px] pl-2 pr-3 text-right font-normal">续约日期</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredContracts.map((row) => {
                const isExpanded = expandedId === row.id;
                const statusInfo = STATUS_META[row.status];
                return (
                  <React.Fragment key={row.id}>
                    <tr
                      onClick={() => setExpandedId(isExpanded ? null : row.id)}
                      className={cn(
                        "h-[42px] cursor-pointer transition-colors hover:bg-sidebar-bg",
                        isExpanded && "bg-sidebar-bg/70"
                      )}
                    >
                      <td className="pl-3 pr-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-muted-foreground">
                            {isExpanded ? (
                              <ChevronDown className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <span className="font-mono text-[12px] text-muted-foreground">
                            {row.id}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => handleCopyId(e, row.id)}
                            aria-label={`复制 ${row.id}`}
                            className="rounded p-0.5 text-muted-foreground hover:bg-surface-panel hover:text-foreground"
                          >
                            {copiedId === row.id ? (
                              <Check className="h-3 w-3 text-status-success-fg" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="px-2">
                        <div className="truncate font-[440] text-foreground">{row.customer}</div>
                        <div className="truncate text-[11.5px] text-muted-foreground">{row.plan}</div>
                      </td>
                      <td className="px-2">
                        <AccordeeBadge tone={statusInfo.tone}>{statusInfo.label}</AccordeeBadge>
                      </td>
                      <td className="px-2 text-right font-mono text-[12.5px] font-[440] tabular-nums text-foreground">
                        {formatUsd(row.arrUsd)}
                      </td>
                      <td className="px-2">
                        <div className="flex items-center gap-1.5">
                          <AccordeeAvatar initials={row.ownerInitials} size="xs" />
                          <span className="truncate text-[12.5px] text-muted-foreground">
                            {row.owner}
                          </span>
                        </div>
                      </td>
                      <td className="pl-2 pr-3 text-right font-mono text-[12px] tabular-nums text-muted-foreground">
                        {row.renewalDate}
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-sidebar-bg/40">
                        <td colSpan={6} className="px-8 py-3">
                          <div className="flex items-center justify-between pb-2 text-[11.5px] text-muted-foreground">
                            <span className="flex items-center gap-1.5 font-[440] text-foreground">
                              <Bot className="h-3.5 w-3.5 text-muted-foreground" />
                              账单节点与 Rune AI 跟进记录
                            </span>
                            <span className="font-mono">
                              {row.billingCycle} · {row.autoRenew ? "自动续约开启" : "手动续约"}
                            </span>
                          </div>
                          <div className="overflow-hidden rounded-md border border-border bg-background">
                            <table className="w-full border-collapse text-[12px]">
                              <thead>
                                <tr className="h-[30px] border-b border-border bg-sidebar-bg text-[11px] text-muted-foreground">
                                  <th className="w-[96px] px-3 text-left font-normal">账单号</th>
                                  <th className="w-[100px] px-2 text-left font-normal">到期日</th>
                                  <th className="w-[84px] px-2 text-left font-normal">支付状态</th>
                                  <th className="w-[116px] px-2 text-right font-normal">金额</th>
                                  <th className="px-3 text-left font-normal">AI Agent 自动备注</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border">
                                {row.milestones.map((m) => {
                                  const inv = INVOICE_META[m.status];
                                  return (
                                    <tr key={m.invoiceId} className="h-[34px]">
                                      <td className="px-3 font-mono text-muted-foreground">
                                        {m.invoiceId}
                                      </td>
                                      <td className="px-2 font-mono tabular-nums text-muted-foreground">
                                        {m.dueDate}
                                      </td>
                                      <td className="px-2">
                                        <AccordeeBadge tone={inv.tone} withDot={false}>
                                          {inv.label}
                                        </AccordeeBadge>
                                      </td>
                                      <td className="px-2 text-right font-mono tabular-nums text-foreground">
                                        {formatUsd(m.amountUsd)}
                                      </td>
                                      <td className="px-3 text-muted-foreground">{m.agentNote}</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </CompactSidebarShell>
  );
}

export default AccordeeContractsLedgerPage;
