import * as React from "react";
import { Plus, RefreshCw } from "lucide-react";
import { ProductButton } from "../components/actions-nav";
import { ProductAppShell, DEFAULT_NAV_ITEMS } from "../blocks/app-shell";
import {
  ProductPageToolbar,
  ProductMetricStrip,
  ProductDataTableBlock,
  ProductActivityTimeline,
  type DataTableRecord,
} from "../blocks/core-blocks";

const ROWS: DataTableRecord[] = [
  {
    "code": "REC-1021",
    "route": "/",
    "title": "The Agent Skills Directory",
    "category": "dashboard",
    "status": "review",
    "amount": 18400,
    "owner": "Elena Vance",
    "updatedAt": "2026-11-10"
  },
  {
    "code": "REC-1022",
    "route": "/packs",
    "title": "The Agent Skills Directory",
    "category": "workspace",
    "status": "review",
    "amount": 36800,
    "owner": "Marcus Chen",
    "updatedAt": "2026-11-11"
  },
  {
    "code": "REC-1023",
    "route": "/topic",
    "title": "Topics — Browse skills by domain",
    "category": "workspace",
    "status": "review",
    "amount": 55200,
    "owner": "Sofia Lindqvist",
    "updatedAt": "2026-11-12"
  },
  {
    "code": "REC-1024",
    "route": "/official",
    "title": "Official Skills from Technology Makers",
    "category": "workspace",
    "status": "review",
    "amount": 73600,
    "owner": "David Park",
    "updatedAt": "2026-11-13"
  },
  {
    "code": "REC-1025",
    "route": "/audits",
    "title": "Security Audits",
    "category": "workspace",
    "status": "review",
    "amount": 92000,
    "owner": "Elena Vance",
    "updatedAt": "2026-11-14"
  },
  {
    "code": "REC-1026",
    "route": "/docs",
    "title": "Documentation",
    "category": "workspace",
    "status": "review",
    "amount": 110400,
    "owner": "Marcus Chen",
    "updatedAt": "2026-11-15"
  },
  {
    "code": "REC-1027",
    "route": "/trending",
    "title": "Trending AI Agent Skills — This Week",
    "category": "workspace",
    "status": "review",
    "amount": 128800,
    "owner": "Sofia Lindqvist",
    "updatedAt": "2026-11-16"
  },
  {
    "code": "REC-1028",
    "route": "/hot",
    "title": "Hot AI Agent Skills — Right Now",
    "category": "workspace",
    "status": "review",
    "amount": 147200,
    "owner": "David Park",
    "updatedAt": "2026-11-17"
  }
];

export function DashboardOverviewPage() {
  const [activeNav, setActiveNav] = React.useState((DEFAULT_NAV_ITEMS[0] && DEFAULT_NAV_ITEMS[0].id) || "/home");
  const [loading, setLoading] = React.useState(false);

  return (
    <ProductAppShell workspaceName="Skills.sh" activeNavId={activeNav} onSelectNav={setActiveNav}>
      <ProductPageToolbar
        title="Skills.sh · Dashboard 总览"
        countLabel={String(ROWS.length)}
        actions={
          <div className="flex items-center gap-1.5">
            <ProductButton variant="ghost" size="sm" onClick={() => setLoading((v) => !v)}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{loading ? "恢复" : "骨架屏"}</span>
            </ProductButton>
            <ProductButton variant="primary">
              <Plus className="h-3.5 w-3.5" />
              <span>新建条目</span>
            </ProductButton>
          </div>
        }
      />
      <ProductMetricStrip
        loading={loading}
        items={[
          { label: "核心业务总额", value: "$216,400.00", delta: "+12.4%", hint: "近 30 天滚动" },
          { label: "活跃记录数", value: String(ROWS.length), delta: "+3", hint: "整站扫描基线" },
          { label: "待审批事项", value: "2", delta: "今日到期", hint: "Agent 已预检" },
          { label: "自动完成率", value: "94.2%", delta: "+1.8%", hint: "AI 协同效率" },
        ]}
      />
      <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-3">
        <div className="overflow-hidden rounded-control border border-border lg:col-span-2">
          <ProductDataTableBlock rows={ROWS.slice(0, 5)} loading={loading} />
        </div>
        <div className="space-y-2.5">
          <div className="text-label font-emphasis text-foreground">AI Agent 最新跟进</div>
          <ProductActivityTimeline
            events={[
              { id: "1", actor: "Billing Agent", time: "10 分钟前", summary: "已完成本月 3 笔核心客户自动对账并归档回单。" },
              { id: "2", actor: "Renewal Agent", time: "2 小时前", summary: "已起草下月到期合同续约报价单，等待客户经理确认。" },
            ]}
          />
        </div>
      </div>
    </ProductAppShell>
  );
}
export default DashboardOverviewPage;
