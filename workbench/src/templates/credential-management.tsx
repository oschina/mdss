import { useState, useRef } from "react";
import { NavShell } from "@/blocks/nav-shell";
import { PageHeader } from "@/blocks/page-header";
import { FloatingActionButtons } from "@/blocks/floating-action-buttons";
import { EmptyStateCard } from "@/blocks/empty-state-card";
import {
  ApiKeyCreateDialog,
  ApiKeySecretDialog,
  ApiKeyRevokeDialog,
  ApiKeyItem,
  ApiKeyFormData,
} from "@/blocks/api-key-dialog-modal";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Key,
  Plus,
  RefreshCw,
  Search,
  Copy,
  Check,
  Clock,
} from "lucide-react";

/**
 * 真实生产级别 Mock 数据
 */
const INITIAL_API_KEYS: ApiKeyItem[] = [
  {
    id: "key-prod-01",
    name: "生产环境-推理网关-北京01",
    prefix: "moark-sk-live-9f8a...3b1c",
    description: "用于北京核心机房 Kubernetes 集群调用 DeepSeek-V3 与 Qwen2.5",
    role: "inference",
    permissions: ["model.invoke"],
    status: "active",
    rateLimit: 300,
    ipWhitelist: "10.240.0.0/16",
    creator: "曾凯圳",
    creatorDept: "(公有云/基础架构)",
    createdAt: "2026-10-15 14:20",
    lastUsedAt: "刚刚",
    expiresAt: "2027-10-15 14:20",
  },
  {
    id: "key-pipe-02",
    name: "自动化微调与评测流水线",
    prefix: "moark-sk-live-4b2e...9a8f",
    description: "GitLab CI 持续集成自动评测任务，含全参训练与日志采集",
    role: "custom",
    permissions: ["model.invoke", "model.finetune", "billing.read"],
    status: "active",
    rateLimit: 120,
    ipWhitelist: "172.16.80.0/20",
    creator: "彭文辉",
    creatorDept: "(公有云/研发C组)",
    createdAt: "2026-09-01 10:15",
    lastUsedAt: "12分钟前",
    expiresAt: "2026-12-01 10:15",
  },
  {
    id: "key-audit-03",
    name: "财务与计量对账-监控专线",
    prefix: "moark-sk-live-1c7d...8e2a",
    description: "用于 Prometheus 导出月度 Token 资源消耗及部门分摊流水",
    role: "readonly",
    permissions: ["billing.read"],
    status: "expiring_soon",
    rateLimit: 60,
    ipWhitelist: "",
    creator: "白洋",
    creatorDept: "(OSC 社区研发部)",
    createdAt: "2026-08-20 16:30",
    lastUsedAt: "2小时前",
    expiresAt: "2026-11-18 16:30",
  },
  {
    id: "key-dev-04",
    name: "内部开发测试-Agent-Sandbox",
    prefix: "moark-sk-test-7a9b...4e1d",
    description: "本地调试沙盒环境，拥有微调训练与容器治理测试权限",
    role: "full",
    permissions: [
      "model.invoke",
      "model.finetune",
      "serverless.manage",
      "billing.read",
      "limits.manage",
      "tokens.manage",
    ],
    status: "disabled",
    rateLimit: 60,
    creator: "詹庆生",
    creatorDept: "(公有云/研发B组)",
    createdAt: "2026-07-10 11:00",
    lastUsedAt: "3天前",
    expiresAt: "永久有效",
  },
  {
    id: "key-ci-05",
    name: "CI/CD-自动化模型校验-临时",
    prefix: "moark-sk-test-3f2d...6c8e",
    description: "验证开源模型权重格式及微调兼容性的短期临时凭证",
    role: "inference",
    permissions: ["model.invoke"],
    status: "active",
    rateLimit: 60,
    creator: "红薯",
    creatorDept: "(开源中国)",
    createdAt: "2026-11-01 09:00",
    lastUsedAt: "1天前",
    expiresAt: "2026-12-01 09:00",
  },
];

export function ApiKeysDashboardPage() {
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>(INITIAL_API_KEYS);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isEmptyState, setIsEmptyState] = useState(false);

  // 弹窗状态管理
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [secretDialogOpen, setSecretDialogOpen] = useState(false);
  const [createdKeyInfo, setCreatedKeyInfo] = useState({ name: "", secret: "" });

  const [revokeDialogOpen, setRevokeDialogOpen] = useState(false);
  const [targetRevokeKey, setTargetRevokeKey] = useState<ApiKeyItem | null>(null);

  // 表格行内复制反馈状态 (遵守 AGENTS.md 1.8 秒自动复位铁律)
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);
  const copyTimerRef = useRef<NodeJS.Timeout | null>(null);

  const handleCopyPrefix = (keyItem: ApiKeyItem) => {
    // 复制脱敏凭证标识到剪贴板
    const textToCopy = keyItem.prefix;
    navigator.clipboard?.writeText(textToCopy);
    setCopiedKeyId(keyItem.id);

    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopiedKeyId(null);
    }, 1800);
  };

  // 提交创建新令牌
  const handleCreateSubmit = (formData: ApiKeyFormData) => {
    const rawSecret = `moark-sk-live-${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}`;
    const newPrefix = `${rawSecret.slice(0, 16)}...${rawSecret.slice(-4)}`;

    const newKeyItem: ApiKeyItem = {
      id: `key-${Date.now()}`,
      name: formData.name,
      prefix: newPrefix,
      description: formData.description || "无额外备注",
      role: formData.permissionMode,
      permissions: formData.customPermissions,
      status: "active",
      rateLimit: formData.rateLimit,
      ipWhitelist: formData.ipWhitelist,
      creator: "当前用户 (开源中国)",
      createdAt: "刚刚",
      lastUsedAt: "从未使用",
      expiresAt:
        formData.expiresIn === "never"
          ? "永久有效"
          : formData.expiresIn === "30d"
          ? "30天后到期"
          : formData.expiresIn === "90d"
          ? "90天后到期"
          : "180天后到期",
    };

    // 暂存全量私钥供单次展示弹窗使用
    setCreatedKeyInfo({
      name: formData.name,
      secret: rawSecret,
    });

    // 追加到列表首行
    setApiKeys((prev) => [newKeyItem, ...prev]);
    setCreateDialogOpen(false);
    setSecretDialogOpen(true);
  };

  // 撤销目标令牌
  const handleRevokeConfirm = (keyId: string) => {
    setApiKeys((prev) => prev.filter((k) => k.id !== keyId));
    setRevokeDialogOpen(false);
    setTargetRevokeKey(null);
  };

  // 切换禁用/启用状态
  const toggleKeyStatus = (keyItem: ApiKeyItem) => {
    setApiKeys((prev) =>
      prev.map((k) => {
        if (k.id === keyItem.id) {
          const newStatus = k.status === "disabled" ? "active" : "disabled";
          return { ...k, status: newStatus };
        }
        return k;
      })
    );
  };

  // 过滤列表
  const filteredKeys = apiKeys.filter((item) => {
    if (isEmptyState) return false;
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.prefix.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesRole = roleFilter === "all" || item.role === roleFilter;
    const matchesStatus = statusFilter === "all" || item.status === statusFilter;

    return matchesSearch && matchesRole && matchesStatus;
  });

  // 48x48px 金黄/蓝紫色钥匙渐变矢量图标
  const keyHeaderIcon = (
    <div className="w-12 h-12 rounded-lg bg-gradient-to-tr from-amber-500 via-blue-600 to-indigo-600 flex items-center justify-center shadow-sm shrink-0">
      <Key className="w-6 h-6 text-white" />
    </div>
  );

  return (
    <NavShell sidebarProps={{ currentPath: "/keys" }}>
      <div className="flex flex-col min-h-full bg-background">
        {/* ==================================================================== */}
        {/* 1. 通栏页面标头 (Page Header) - 100% 撑满 Main Area / 浅灰底 / 唯一实心主按钮 */}
        {/* ==================================================================== */}
        <PageHeader
          title="API 访问凭证"
          customIcon={keyHeaderIcon}
          description="管理用于安全访问 MoArk 平台推理服务、模型微调与自动化运维的身份令牌。私钥切勿外泄。"
          maxWidthClass="max-w-[1440px]"
          actions={
            <div className="flex items-center gap-3">
              {/* 调试辅助切换 (查看空状态容灾分支) */}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsEmptyState(!isEmptyState)}
                className="text-xs text-muted-foreground hidden sm:inline-flex"
              >
                <RefreshCw className="mr-1 h-3.5 w-3.5" />
                {isEmptyState ? "恢复数据" : "模拟空状态"}
              </Button>

              {/* 页面唯一实心 Primary 按钮：创建新令牌 */}
              <Button
                size="default"
                onClick={() => setCreateDialogOpen(true)}
                className="bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-4 gap-2 font-medium shadow-sm select-none"
              >
                <Plus className="h-4 w-4" />
                创建新令牌
              </Button>
            </div>
          }
        />

        {/* ==================================================================== */}
        {/* 2. 主内容工作区 (工具筛选行 + 开放式数据表格) */}
        {/* ==================================================================== */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-4">
          {isEmptyState || filteredKeys.length === 0 && apiKeys.length === 0 ? (
            <EmptyStateCard
              title="暂无任何 API 访问凭证"
              description="当前组织尚未创建任何用于程序调用的访问凭证。创建后可通过 SDK、cURL 或 OpenAI 兼容客户端调用大模型推理与任务微调。"
              actionLabel="重置空状态视图"
              onAction={() => setIsEmptyState(false)}
            />
          ) : (
            <div className="space-y-4">
              {/* 工具筛选行 (ToolbarRow: 统一 36px / h-9 齐平，即时搜索无 Primary 按钮) */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1">
                  {/* 搜索框 */}
                  <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="搜索令牌名称、用途或前缀..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9 h-9 text-xs"
                    />
                  </div>

                  {/* 权限类型过滤 */}
                  <Select value={roleFilter} onValueChange={setRoleFilter}>
                    <SelectTrigger className="h-9 w-36 text-xs bg-background">
                      <SelectValue placeholder="全部权限类型" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">全部权限类型</SelectItem>
                      <SelectItem value="inference">仅推理调用</SelectItem>
                      <SelectItem value="readonly">只读审计</SelectItem>
                      <SelectItem value="full">完全控制</SelectItem>
                      <SelectItem value="custom">自定义范围</SelectItem>
                    </SelectContent>
                  </Select>

                  {/* 状态过滤 */}
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="h-9 w-32 text-xs bg-background">
                      <SelectValue placeholder="全部状态" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">全部状态</SelectItem>
                      <SelectItem value="active">正常生效</SelectItem>
                      <SelectItem value="expiring_soon">即将过期</SelectItem>
                      <SelectItem value="disabled">已禁用</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="text-xs text-muted-foreground select-none flex items-center gap-2 self-end sm:self-center font-mono">
                  共 <span className="text-foreground font-semibold">{filteredKeys.length}</span> 个凭证
                </div>
              </div>

              {/* 开放式数据表格 (Open Data Table: variant="open", 8 列, 严禁四周卡片封闭厚边框) */}
              <div className="border-t border-border">
                <Table variant="open">
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-[240px]">令牌名称与用途</TableHead>
                      <TableHead className="w-[230px]">脱敏密钥 / 标识</TableHead>
                      <TableHead className="w-[140px]">权限范围</TableHead>
                      <TableHead className="w-[100px]">状态</TableHead>
                      <TableHead className="w-[110px] text-right">限速 (RPM)</TableHead>
                      <TableHead className="w-[180px]">创建人</TableHead>
                      <TableHead className="w-[170px]">活跃 / 到期时间</TableHead>
                      <TableHead className="w-[140px] text-right whitespace-nowrap">操作</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredKeys.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-12 text-muted-foreground text-xs">
                          没有匹配的访问令牌，尝试修改搜索或筛选条件
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredKeys.map((item) => {
                        const isCopied = copiedKeyId === item.id;
                        return (
                          <TableRow key={item.id} className="transition-colors">
                            {/* 1. 令牌名称与用途 */}
                            <TableCell className="align-middle py-3.5">
                              <div className="space-y-0.5">
                                <div className="font-semibold text-foreground text-sm flex items-center gap-2">
                                  {item.name}
                                </div>
                                <div className="text-xs text-muted-foreground line-clamp-1">
                                  {item.description || "无备注"}
                                </div>
                              </div>
                            </TableCell>

                            {/* 2. 脱敏密钥 / 前缀 (等宽字体 + 一键复制 1.8s 复位) */}
                            <TableCell className="align-middle py-3.5">
                              <div className="flex items-center gap-2 font-mono text-xs">
                                <span className="bg-muted/70 px-2 py-1 rounded text-foreground select-all">
                                  {item.prefix}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopyPrefix(item)}
                                  className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted transition-colors"
                                  title="复制令牌标识"
                                >
                                  {isCopied ? (
                                    <span className="flex items-center gap-1 text-[11px] text-emerald-600 font-sans font-medium">
                                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                                      已复制
                                    </span>
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                            </TableCell>

                            {/* 3. 权限范围徽标 */}
                            <TableCell className="align-middle py-3.5">
                              {item.role === "inference" && (
                                <Badge variant="outline" className="text-[11px] bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800">
                                  仅推理调用
                                </Badge>
                              )}
                              {item.role === "readonly" && (
                                <Badge variant="secondary" className="text-[11px]">
                                  只读审计
                                </Badge>
                              )}
                              {item.role === "full" && (
                                <Badge variant="default" className="text-[11px]">
                                  完全控制
                                </Badge>
                              )}
                              {item.role === "custom" && (
                                <Badge variant="outline" className="text-[11px] border-blue-300 text-blue-600 dark:border-blue-800 dark:text-blue-400">
                                  自定义 ({item.permissions.length} 项)
                                </Badge>
                              )}
                            </TableCell>

                            {/* 4. 运行状态角标 */}
                            <TableCell className="align-middle py-3.5">
                              {item.status === "active" && (
                                <Badge variant="running" className="text-[11px]">
                                  正常生效
                                </Badge>
                              )}
                              {item.status === "expiring_soon" && (
                                <Badge variant="pending" className="text-[11px]">
                                  即将过期
                                </Badge>
                              )}
                              {item.status === "disabled" && (
                                <Badge variant="secondary" className="text-[11px]">
                                  已禁用
                                </Badge>
                              )}
                            </TableCell>

                            {/* 5. 调用限速 (严格右对齐 + 等宽字体) */}
                            <TableCell className="align-middle py-3.5 text-right font-mono text-xs font-medium text-foreground whitespace-nowrap">
                              {item.rateLimit > 0 ? `${item.rateLimit} RPM` : "无限制"}
                            </TableCell>

                            {/* 6. 创建人 (圆形 Avatar + 昵称 + 部门) */}
                            <TableCell className="align-middle py-3.5">
                              <div className="flex items-center gap-2">
                                <Avatar className="h-6 w-6 text-[10px]">
                                  <AvatarFallback className="bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium">
                                    {item.creator.slice(0, 2)}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="text-xs">
                                  <span className="font-medium text-foreground">{item.creator}</span>
                                  {item.creatorDept && (
                                    <span className="text-muted-foreground ml-1">{item.creatorDept}</span>
                                  )}
                                </div>
                              </div>
                            </TableCell>

                            {/* 7. 活跃与到期时间 (等宽) */}
                            <TableCell className="align-middle py-3.5">
                              <div className="text-xs space-y-0.5 font-mono">
                                <div className="text-foreground flex items-center gap-1">
                                  <Clock className="w-3 h-3 text-muted-foreground shrink-0 font-sans" />
                                  <span>活跃: {item.lastUsedAt}</span>
                                </div>
                                <div className="text-muted-foreground text-[11px]">
                                  到期: {item.expiresAt}
                                </div>
                              </div>
                            </TableCell>

                            {/* 8. 行内操作列 (单行防折行 whitespace-nowrap, 纯文本链接) */}
                            <TableCell className="align-middle py-3.5 text-right whitespace-nowrap font-medium text-xs space-x-3 select-none">
                              <button
                                type="button"
                                onClick={() => toggleKeyStatus(item)}
                                className="text-primary hover:underline"
                              >
                                {item.status === "disabled" ? "启用" : "禁用"}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setTargetRevokeKey(item);
                                  setRevokeDialogOpen(true);
                                }}
                                className="text-destructive hover:underline"
                              >
                                撤销
                              </button>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </main>

        {/* ==================================================================== */}
        {/* 3. 复杂弹窗治理三件套 */}
        {/* ==================================================================== */}

        {/* 3.1 创建新令牌复杂弹窗 */}
        <ApiKeyCreateDialog
          open={createDialogOpen}
          onOpenChange={setCreateDialogOpen}
          onSubmit={handleCreateSubmit}
        />

        {/* 3.2 Secret 仅展示一次安全警告与一键复制 */}
        <ApiKeySecretDialog
          open={secretDialogOpen}
          onOpenChange={setSecretDialogOpen}
          keyName={createdKeyInfo.name}
          secretKey={createdKeyInfo.secret}
          onFinished={() => setSecretDialogOpen(false)}
        />

        {/* 3.3 撤销密钥二次确认破坏性弹窗 */}
        <ApiKeyRevokeDialog
          open={revokeDialogOpen}
          onOpenChange={setRevokeDialogOpen}
          apiKey={targetRevokeKey}
          onConfirm={handleRevokeConfirm}
        />

        {/* ==================================================================== */}
        {/* 4. 右下角常驻悬浮群 */}
        {/* ==================================================================== */}
        <FloatingActionButtons />
      </div>
    </NavShell>
  );
}

export default ApiKeysDashboardPage;

export const CredentialManagement = ApiKeysDashboardPage;
