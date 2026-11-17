import React, { useState } from "react";
import { NavShell } from "@/blocks/nav-shell";
import { PageHeader } from "@/blocks/page-header";
import { FloatingActionButtons } from "@/blocks/floating-action-buttons";
import { EmptyStateCard } from "@/blocks/empty-state-card";
import {
  ExpandableDataTable,
  PackageItem,
} from "@/blocks/expandable-data-table";
import { Button } from "@/components/ui/button";
import { Gift, RefreshCw } from "lucide-react";

/**
 * 真实生产环境数据快照 (2026-11-12 抓取自 moark.com/oschina/dashboard/serverless)
 */
const MOCK_PACKAGES: PackageItem[] = [
  {
    id: "D5EAGU5K3S1C",
    name: "全模型 Token 资源包",
    serviceUrl: "/serverless-api/packages/1910",
    status: "expired",
    total: "1,000,000.00 元",
    balance: "978,203.84 元",
    creator: "红薯",
    buyTime: "2026-08-09 16:31",
    logs: [
      {
        id: "log-1",
        caller: "彭文辉",
        callerDept: "(公有云/研发C组)",
        time: "2026-08-11 15:57",
        traceId: "7eee7d2e9c1...ee451f",
        resource: "Claude Opus 4.8 专线",
        api: "文本对话",
        statusCode: 200,
        duration: "35.38s",
        tps: "70.3 tok/s",
        tokens: "136,306 / 2,487",
        cost: "4.138",
      },
      {
        id: "log-2",
        caller: "詹庆生",
        callerDept: "(公有云/研发B组)",
        time: "2026-08-11 15:52",
        traceId: "9a41c0bf12a...78d310",
        resource: "DeepSeek-V4-Flash-0731",
        api: "文本对话",
        statusCode: 200,
        duration: "12.10s",
        tps: "112.5 tok/s",
        tokens: "24,510 / 1,200",
        cost: "0.0438",
      },
      {
        id: "log-3",
        caller: "白洋",
        callerDept: "(OSC 社区)",
        time: "2026-08-11 15:30",
        traceId: "3d22b8ca91f...991ab4",
        resource: "gpt-5.6-luna (号池)",
        api: "文本对话",
        statusCode: 400,
        duration: "0.85s",
        tps: "0 tok/s",
        tokens: "1,024 / 0",
        cost: "0.000",
      },
    ],
  },
  {
    id: "KUKYXDIGSIQC",
    name: "全模型 Token 资源包",
    serviceUrl: "/serverless-api/packages/1910",
    status: "depleted",
    total: "11,300.00 元",
    balance: "0 元",
    creator: "曾凯圳",
    creatorDept: "(公有云/产品)",
    buyTime: "2026-08-07 18:26",
    logs: [
      {
        id: "log-4",
        caller: "曾凯圳",
        callerDept: "(公有云/产品)",
        time: "2026-08-08 10:14",
        traceId: "4f8812ec82a...bc4011",
        resource: "NeoHorse-Jev-4B",
        api: "函数调用",
        statusCode: 200,
        duration: "1.42s",
        tps: "148.0 tok/s",
        tokens: "4,096 / 820",
        cost: "0.0012",
      },
    ],
  },
];

export function ServerlessDashboardPage() {
  const [packages, setPackages] = useState<PackageItem[]>(MOCK_PACKAGES);
  const [isEmptyState, setIsEmptyState] = useState(false);

  // 彩色风车图标 (48x48px 渐变矢量)
  const windmillIcon = (
    <div className="w-12 h-12 rounded-lg bg-gradient-to-tr from-blue-600 via-cyan-500 to-indigo-600 flex items-center justify-center shadow-sm shrink-0">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-6 h-6 animate-pulse"
      >
        <path d="M12 2v20M2 12h20M7 7l10 10M17 7L7 17" />
      </svg>
    </div>
  );

  return (
    <NavShell activePath="/oschina/dashboard/serverless">
      <div className="flex flex-col min-h-full bg-background">
        {/* 1. 通栏页面标头 (横向 100% 贯穿 Main Area，内部限宽 1440px) */}
        <PageHeader
          title="Token 资源包"
          customIcon={windmillIcon}
          maxWidthClass="max-w-[1440px]"
          action={
            <div className="flex items-center gap-3">
              {/* 调试辅助切换 (仅用于查看空状态容灾分支) */}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsEmptyState(!isEmptyState)}
                className="text-xs text-muted-foreground hidden sm:inline-flex"
              >
                <RefreshCw className="mr-1 h-3.5 w-3.5" />
                {isEmptyState ? "恢复数据" : "模拟空状态"}
              </Button>

              {/* 真实生产页面右侧操作：购买 Token 资源包 (次级 Outline 样式，礼盒图标) */}
              <Button
                variant="outline"
                size="default"
                asChild
                className="border-input bg-background hover:bg-accent text-foreground shadow-sm h-9 px-4 gap-2 font-medium"
              >
                <a href="/serverless-api/order?namespace=oschina">
                  <Gift className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  购买 Token 资源包
                </a>
              </Button>
            </div>
          }
        />

        {/* 2. 主内容工作区 (开放式数据表格与折叠流水) */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
          {isEmptyState ? (
            <EmptyStateCard
              title="暂无任何 Token 资源包"
              description="当前组织尚未采购或分配任何 Token 资源包。购买后可统一管理组织内所有模型的调用额度与成员扣费流水。"
              actionLabel="查看全部资源包规格"
              onAction={() => setIsEmptyState(false)}
            />
          ) : (
            <div className="space-y-4">
              {/* 核心主从折叠展开表格区块 (开放式 variant="open") */}
              <ExpandableDataTable
                data={packages}
                defaultExpandedId="D5EAGU5K3S1C"
                onRenew={(pkg) => alert(`跳转续费流程: ${pkg.id}`)}
                onViewOrders={(pkg) => alert(`查看订单明细: ${pkg.id}`)}
              />
            </div>
          )}
        </main>

        {/* 3. 右下角常驻悬浮群 */}
        <FloatingActionButtons />
      </div>
    </NavShell>
  );
}

export default ServerlessDashboardPage;
