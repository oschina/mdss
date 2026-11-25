import * as React from "react";
import {
  Plus,
  Download,
  RefreshCw,
  ChevronRight,
  ChevronDown,
  Copy,
  Check,
  Bot,
} from "lucide-react";
import { cn } from "../../../workbench/src/lib/utils";
import { ProductButton } from "../components/actions-nav";
import {
  ProductField,
  ProductTextInput,
  ProductSelect,
  ProductTextArea,
} from "../components/forms";
import {
  ProductBadge,
  ProductAvatar,
  type ProductBadgeTone,
} from "../components/data-display";
import {
  ProductDialog,
  ProductEmptyState,
  ProductSkeleton,
} from "../components/feedback";
import { ProductAppShell, DEFAULT_NAV_ITEMS } from "../blocks/app-shell";
import {
  ProductPageToolbar,
  ProductMetricStrip,
  ProductFilterToolbar,
} from "../blocks/core-blocks";

export type PurchaseStatus = "pending" | "reviewing" | "approved" | "rejected" | "draft";

export interface PurchaseLineItem {
  sku: string;
  name: string;
  qty: number;
  unitPriceUsd: number;
}

export interface PurchaseRequestRecord {
  id: string;
  title: string;
  supplier: string;
  department: string;
  requester: string;
  requesterInitials: string;
  status: PurchaseStatus;
  totalUsd: number;
  deliveryDate: string;
  budgetCode: string;
  agentAuditNote: string;
  items: PurchaseLineItem[];
}

const STATUS_META: Record<PurchaseStatus, { label: string; tone: ProductBadgeTone }> = {
  pending: { label: "待审批", tone: "warning" },
  reviewing: { label: "比价复核中", tone: "info" },
  approved: { label: "已批准", tone: "success" },
  rejected: { label: "已驳回", tone: "danger" },
  draft: { label: "草稿", tone: "neutral" },
};

const INITIAL_REQUESTS: PurchaseRequestRecord[] = [
  {
    id: "PR-2026-0418",
    title: "研发集群 GPU 算力节点年度扩容（4× H200）",
    supplier: "CoreWeave Cloud Infrastructure",
    department: "AI 平台研发部",
    requester: "Marcus Chen",
    requesterInitials: "MC",
    status: "pending",
    totalUsd: 86400,
    deliveryDate: "2026-12-05",
    budgetCode: "BUD-ENG-Q4",
    agentAuditNote: "比价 Agent 已核验：较 Q3 历史成交单价低 6.2%，在 AI 平台 Q4 算力预算余额内。",
    items: [
      { sku: "GPU-H200-YR", name: "H200 80GB 托管算力节点（年付）", qty: 4, unitPriceUsd: 21000 },
      { sku: "NET-IB-400G", name: "400G InfiniBand 互联端口服务", qty: 4, unitPriceUsd: 600 },
    ],
  },
  {
    id: "PR-2026-0421",
    title: "全球销售团队 CRM 语音转写与合规归档席位",
    supplier: "Gong Revenue Intelligence",
    department: "商业化与销售部",
    requester: "Elena Vance",
    requesterInitials: "EV",
    status: "reviewing",
    totalUsd: 34200,
    deliveryDate: "2026-12-10",
    budgetCode: "BUD-GTM-Q4",
    agentAuditNote: "法务 Agent 正在比对 SOC2 Type II 与 GDPR 数据留存附录，预计 2 小时内完成。",
    items: [
      { sku: "GONG-ENT-SEAT", name: "Enterprise Revenue 席位（年付）", qty: 45, unitPriceUsd: 760 },
    ],
  },
  {
    id: "PR-2026-0412",
    title: "新入职工程师 MacBook Pro M4 Max 办公设备批次",
    supplier: "Apple Business Direct",
    department: "IT 运维与资产部",
    requester: "David Park",
    requesterInitials: "DP",
    status: "approved",
    totalUsd: 42800,
    deliveryDate: "2026-12-01",
    budgetCode: "BUD-IT-HW",
    agentAuditNote: "已通过 CFO 终审并自动生成 PO-2026-0891，供应商确认 48 小时内发货。",
    items: [
      { sku: "MBP-16-M4MAX", name: "MacBook Pro 16\" M4 Max 64GB / 2TB", qty: 10, unitPriceUsd: 4100 },
      { sku: "AC-PLUS-3Y", name: "AppleCare+ 企业 3 年延保", qty: 10, unitPriceUsd: 180 },
    ],
  },
  {
    id: "PR-2026-0425",
    title: "年度企业安全渗透测试与红蓝对抗演练服务",
    supplier: "Bishop Fox Security",
    department: "信息安全部",
    requester: "Sofia Lindqvist",
    requesterInitials: "SL",
    status: "draft",
    totalUsd: 28500,
    deliveryDate: "2027-01-15",
    budgetCode: "BUD-SEC-27",
    agentAuditNote: "草稿已自动关联 2026 安全审计范围说明书，待补充目标测试域名清单。",
    items: [
      { sku: "SEC-PENTEST-Q1", name: "全栈 Web + API 渗透测试项目", qty: 1, unitPriceUsd: 28500 },
    ],
  },
  {
    id: "PR-2026-0409",
    title: "北美行业峰会展台搭建与周边物料制作",
    supplier: "Apex Expo Fabrication",
    department: "市场增长部",
    requester: "Jane Moore",
    requesterInitials: "JM",
    status: "rejected",
    totalUsd: 19600,
    deliveryDate: "2026-12-12",
    budgetCode: "BUD-MKT-EV",
    agentAuditNote: "驳回原因：报价高于同规格框架协议供应商 18%，建议改用白名单供应商重新提报。",
    items: [
      { sku: "EXPO-BOOTH-20", name: "20×20ft 定制展台搭建与灯光", qty: 1, unitPriceUsd: 16800 },
      { sku: "SWAG-KIT-500", name: "品牌礼盒套装（500 份）", qty: 1, unitPriceUsd: 2800 },
    ],
  },
];

function formatUsd(val: number): string {
  return `$${val.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function PurchaseRequestsPage() {
  const [requests, setRequests] = React.useState<PurchaseRequestRecord[]>(INITIAL_REQUESTS);
  const [activeNav, setActiveNav] = React.useState(
    (DEFAULT_NAV_ITEMS.find((n) => n.id.includes("invoice") || n.id.includes("contract"))?.id) ||
      (DEFAULT_NAV_ITEMS[0] && DEFAULT_NAV_ITEMS[0].id) ||
      "/home"
  );
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [query, setQuery] = React.useState("");
  const [sortDesc, setSortDesc] = React.useState(true);
  const [expandedId, setExpandedId] = React.useState<string | null>("PR-2026-0418");
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  // 新建采购申请弹窗状态
  const [createOpen, setCreateOpen] = React.useState(false);
  const [newTitle, setNewTitle] = React.useState("");
  const [newSupplier, setNewSupplier] = React.useState("");
  const [newDept, setNewDept] = React.useState("AI 平台研发部");
  const [newAmount, setNewAmount] = React.useState("");
  const [newNote, setNewNote] = React.useState("");

  const handleCopy = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(id).catch(() => {});
    }
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((cur) => (cur === id ? null : cur));
    }, 1800);
  };

  const handleCreateSubmit = () => {
    const parsedAmount = parseFloat(newAmount) || 0;
    if (!newTitle.trim() || parsedAmount <= 0) return;
    const nextNum = 426 + requests.length;
    const created: PurchaseRequestRecord = {
      id: `PR-2026-0${nextNum}`,
      title: newTitle.trim(),
      supplier: newSupplier.trim() || "待比价确定供应商",
      department: newDept,
      requester: "Jane Moore",
      requesterInitials: "JM",
      status: "pending",
      totalUsd: parsedAmount,
      deliveryDate: "2026-12-20",
      budgetCode: "BUD-Q4-OPEX",
      agentAuditNote: newNote.trim() || "采购 Agent 已收到申请，正在自动比对历史成交价与预算余额。",
      items: [{ sku: "CUSTOM-01", name: newTitle.trim(), qty: 1, unitPriceUsd: parsedAmount }],
    };
    setRequests((prev) => [created, ...prev]);
    setExpandedId(created.id);
    setCreateOpen(false);
    setNewTitle("");
    setNewSupplier("");
    setNewAmount("");
    setNewNote("");
  };

  const filtered = React.useMemo(() => {
    const kw = query.trim().toLowerCase();
    return requests
      .filter((r) => {
        if (statusFilter !== "all" && r.status !== statusFilter) return false;
        if (!kw) return true;
        return (
          r.id.toLowerCase().includes(kw) ||
          r.title.toLowerCase().includes(kw) ||
          r.supplier.toLowerCase().includes(kw) ||
          r.department.toLowerCase().includes(kw) ||
          r.requester.toLowerCase().includes(kw)
        );
      })
      .sort((a, b) => (sortDesc ? b.totalUsd - a.totalUsd : a.totalUsd - b.totalUsd));
  }, [requests, statusFilter, query, sortDesc]);

  const totalPendingUsd = requests
    .filter((r) => r.status === "pending" || r.status === "reviewing")
    .reduce((sum, r) => sum + r.totalUsd, 0);
  const totalApprovedUsd = requests
    .filter((r) => r.status === "approved")
    .reduce((sum, r) => sum + r.totalUsd, 0);
  const totalAllUsd = requests.reduce((sum, r) => sum + r.totalUsd, 0);

  return (
    <ProductAppShell
      workspaceName="Accordee"
      activeNavId={activeNav}
      onSelectNav={setActiveNav}
    >
      {/* 顶部单行极简工具栏（全页唯一 Primary 主按钮） */}
      <ProductPageToolbar
        title="Procurement · 采购申请列表"
        countLabel={`${filtered.length}`}
        actions={
          <div className="flex items-center gap-1.5">
            <ProductButton variant="ghost" size="sm" onClick={() => setLoading((v) => !v)}>
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
              <span>{loading ? "恢复数据" : "骨架屏"}</span>
            </ProductButton>
            <ProductButton variant="secondary" size="sm">
              <Download className="h-3.5 w-3.5" />
              <span>导出台账</span>
            </ProductButton>
            <ProductButton variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              <span>新建采购申请</span>
            </ProductButton>
          </div>
        }
      />

      {/* 单行细线紧凑指标条 */}
      <ProductMetricStrip
        loading={loading}
        items={[
          { label: "本月申请总额", value: formatUsd(totalAllUsd), delta: `${requests.length} 单`, hint: "含全部采购申请" },
          { label: "审批中总额", value: formatUsd(totalPendingUsd), delta: `${requests.filter((r) => r.status === "pending" || r.status === "reviewing").length} 单`, hint: "比价 Agent 已预检" },
          { label: "已批准待下单", value: formatUsd(totalApprovedUsd), delta: "已出 PO", hint: "48 小时内发货" },
          { label: "Q4 预算执行率", value: "68.4%", delta: "健康", hint: "剩余可用 $142,000.00" },
        ]}
      />

      {/* 状态筛选 + 搜索 + 排序工具条 */}
      <ProductFilterToolbar
        filters={[
          { id: "all", label: "全部申请", count: requests.length },
          { id: "pending", label: "待审批", count: requests.filter((r) => r.status === "pending").length },
          { id: "reviewing", label: "比价复核", count: requests.filter((r) => r.status === "reviewing").length },
          { id: "approved", label: "已批准", count: requests.filter((r) => r.status === "approved").length },
          { id: "draft", label: "草稿", count: requests.filter((r) => r.status === "draft").length },
          { id: "rejected", label: "已驳回", count: requests.filter((r) => r.status === "rejected").length },
        ]}
        activeFilter={statusFilter}
        onFilterChange={setStatusFilter}
        query={query}
        onQueryChange={setQuery}
        sortLabel={sortDesc ? "金额由高到低" : "金额由低到高"}
        onToggleSort={() => setSortDesc((v) => !v)}
      />

      {/* 主表格区（支持骨架屏、空态与行展开查看采购明细及 AI 比价建议） */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="divide-y divide-border">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex h-button items-center gap-4 px-4 py-3">
                <ProductSkeleton className="h-3.5 w-24" />
                <ProductSkeleton className="h-3.5 w-60" />
                <ProductSkeleton className="h-4 w-16" />
                <ProductSkeleton className="ml-auto h-3.5 w-24" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8">
            <ProductEmptyState
              title="未找到匹配的采购申请"
              description="尝试切换状态筛选或清空搜索关键词后重新查看。"
              actionLabel="重置全部筛选"
              onAction={() => {
                setStatusFilter("all");
                setQuery("");
              }}
            />
          </div>
        ) : (
          <table className="w-full table-fixed border-collapse text-label">
            <thead>
              <tr className="h-control border-b border-border bg-sidebar-bg text-caption text-muted-foreground">
                <th className="w-[132px] pl-3.5 pr-2 text-left font-normal">申请单号</th>
                <th className="px-2 text-left font-normal">采购标的与供应商</th>
                <th className="w-[126px] px-2 text-left font-normal">部门与申请人</th>
                <th className="w-[104px] px-2 text-left font-normal">审批状态</th>
                <th className="w-[118px] px-2 text-right font-normal">预估总额</th>
                <th className="w-[100px] pl-2 pr-3.5 text-right font-normal">期望交付</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((row) => {
                const isExpanded = expandedId === row.id;
                const st = STATUS_META[row.status];
                return (
                  <React.Fragment key={row.id}>
                    <tr
                      onClick={() => setExpandedId(isExpanded ? null : row.id)}
                      className={cn(
                        "cursor-pointer transition-colors duration-fast ease-smooth hover:bg-sidebar-bg",
                        isExpanded && "bg-sidebar-bg/70"
                      )}
                    >
                      <td className="py-2.5 pl-3.5 pr-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-muted-foreground">
                            {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                          </span>
                          <span className="font-mono text-caption text-muted-foreground">{row.id}</span>
                          <button
                            type="button"
                            onClick={(e) => handleCopy(e, row.id)}
                            aria-label={`复制 ${row.id}`}
                            className="rounded-chip p-0.5 text-muted-foreground transition-colors duration-fast hover:bg-surface-panel hover:text-foreground"
                          >
                            {copiedId === row.id ? (
                              <Check className="h-3 w-3 text-status-success-fg" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="px-2 py-2.5">
                        <div className="truncate font-emphasis text-foreground">{row.title}</div>
                        <div className="truncate text-caption text-muted-foreground">{row.supplier}</div>
                      </td>
                      <td className="px-2 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <ProductAvatar initials={row.requesterInitials} title={row.requester} size="xs" />
                          <div className="min-w-0">
                            <div className="truncate text-caption text-foreground">{row.requester}</div>
                            <div className="truncate text-micro text-muted-foreground">{row.department}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-2.5">
                        <ProductBadge tone={st.tone} withDot>{st.label}</ProductBadge>
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-label font-emphasis tabular-nums text-foreground">
                        {formatUsd(row.totalUsd)}
                      </td>
                      <td className="py-2.5 pl-2 pr-3.5 text-right font-mono text-caption tabular-nums text-muted-foreground">
                        {row.deliveryDate}
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-sidebar-bg/40">
                        <td colSpan={6} className="px-8 py-3">
                          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-caption">
                            <div className="flex items-center gap-1.5 text-foreground">
                              <Bot className="h-3.5 w-3.5 text-muted-foreground" />
                              <span className="font-emphasis">AI 采购比价与预算核验：</span>
                              <span className="text-muted-foreground">{row.agentAuditNote}</span>
                            </div>
                            <span className="font-mono text-micro text-muted-foreground">预算科目: {row.budgetCode}</span>
                          </div>

                          <div className="overflow-hidden rounded-control border border-border bg-background">
                            <table className="w-full border-collapse text-caption">
                              <thead>
                                <tr className="h-control border-b border-border bg-sidebar-bg text-micro text-muted-foreground">
                                  <th className="w-[120px] px-3 text-left font-normal">SKU / 编码</th>
                                  <th className="px-3 text-left font-normal">采购明细项</th>
                                  <th className="w-[72px] px-2 text-right font-normal">数量</th>
                                  <th className="w-[110px] px-2 text-right font-normal">单价</th>
                                  <th className="w-[116px] px-3 text-right font-normal">小计</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border">
                                {row.items.map((item) => (
                                  <tr key={item.sku} className="h-control">
                                    <td className="px-3 font-mono text-muted-foreground">{item.sku}</td>
                                    <td className="px-3 text-foreground">{item.name}</td>
                                    <td className="px-2 text-right font-mono tabular-nums text-muted-foreground">{item.qty}</td>
                                    <td className="px-2 text-right font-mono tabular-nums text-muted-foreground">
                                      {formatUsd(item.unitPriceUsd)}
                                    </td>
                                    <td className="px-3 text-right font-mono font-emphasis tabular-nums text-foreground">
                                      {formatUsd(item.qty * item.unitPriceUsd)}
                                    </td>
                                  </tr>
                                ))}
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

      {/* 新建采购申请弹窗 */}
      <ProductDialog
        open={createOpen}
        title="新建采购申请"
        description="提交后采购比价 Agent 将自动校验部门预算并路由至对应审批人。"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <ProductButton variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
              取消
            </ProductButton>
            <ProductButton
              variant="secondary"
              size="sm"
              disabled={!newTitle.trim() || !(parseFloat(newAmount) > 0)}
              onClick={handleCreateSubmit}
            >
              提交申请
            </ProductButton>
          </>
        }
      >
        <div className="space-y-3">
          <ProductField label="采购标的" hint="简述需要采购的服务、软件席位或硬件设备">
            <ProductTextInput
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="例如：数据仓库年度存储扩容包"
            />
          </ProductField>
          <div className="grid grid-cols-2 gap-3">
            <ProductField label="需求部门">
              <ProductSelect
                value={newDept}
                onChange={setNewDept}
                options={[
                  { value: "AI 平台研发部", label: "AI 平台研发部" },
                  { value: "商业化与销售部", label: "商业化与销售部" },
                  { value: "IT 运维与资产部", label: "IT 运维与资产部" },
                  { value: "信息安全部", label: "信息安全部" },
                ]}
              />
            </ProductField>
            <ProductField label="预估金额 (USD)">
              <ProductTextInput
                type="number"
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                placeholder="12000"
              />
            </ProductField>
          </div>
          <ProductField label="建议供应商（可选）">
            <ProductTextInput
              value={newSupplier}
              onChange={(e) => setNewSupplier(e.target.value)}
              placeholder="留空则由比价 Agent 推荐框架协议供应商"
            />
          </ProductField>
          <ProductField label="业务背景说明">
            <ProductTextArea
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="说明本次采购的紧迫性与预期收益..."
            />
          </ProductField>
        </div>
      </ProductDialog>
    </ProductAppShell>
  );
}

export default PurchaseRequestsPage;
