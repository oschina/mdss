import * as React from "react";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Copy,
  Check,
  AlertTriangle,
  Key,
  ShieldAlert,
  Info,
} from "lucide-react";

/**
 * 权限点定义
 */
export type PermissionScope =
  | "model.invoke"
  | "model.finetune"
  | "serverless.manage"
  | "billing.read"
  | "limits.manage"
  | "tokens.manage";

export interface PermissionDefinition {
  id: PermissionScope;
  label: string;
  description: string;
}

export const AVAILABLE_PERMISSIONS: PermissionDefinition[] = [
  {
    id: "model.invoke",
    label: "模型推理调用 (model:invoke)",
    description: "调用可用模型广场与 Serverless 文本、视觉与多模态推理 API",
  },
  {
    id: "model.finetune",
    label: "模型微调任务 (model:finetune)",
    description: "创建与查询 LoRA / 全参微调训练任务及超参评测",
  },
  {
    id: "serverless.manage",
    label: "算力与服务治理 (serverless:manage)",
    description: "管理专用算力容器、弹性端点与实例生命周期",
  },
  {
    id: "billing.read",
    label: "费用与账单只读 (billing:read)",
    description: "查询组织内 Token 消耗流水、实时扣费记录与月结对账单",
  },
  {
    id: "limits.manage",
    label: "配额与限额设置 (limits:manage)",
    description: "修改单项目每分钟请求上限 (RPM) 与月度消费软硬配额",
  },
  {
    id: "tokens.manage",
    label: "组织凭证管理 (tokens:manage)",
    description: "创建、轮转、冻结与撤销下属成员的 API 访问令牌",
  },
];

/**
 * 表单数据模型
 */
export interface ApiKeyFormData {
  name: string;
  description?: string;
  expiresIn: "7d" | "30d" | "90d" | "180d" | "never";
  permissionMode: "full" | "inference" | "readonly" | "custom";
  customPermissions: PermissionScope[];
  rateLimit: number;
  ipWhitelist?: string;
}

/**
 * 令牌实体完整数据结构
 */
export interface ApiKeyItem {
  id: string;
  name: string;
  prefix: string;
  fullSecret?: string;
  description?: string;
  role: "full" | "inference" | "readonly" | "custom";
  permissions: PermissionScope[];
  status: "active" | "expiring_soon" | "disabled" | "revoked";
  rateLimit: number;
  ipWhitelist?: string;
  creator: string;
  creatorDept?: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
}

/* -------------------------------------------------------------------------- */
/* 1. 创建 API 令牌复杂弹窗 (ApiKeyCreateDialog)                                 */
/* -------------------------------------------------------------------------- */

export interface ApiKeyCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: ApiKeyFormData) => void;
  isSubmitting?: boolean;
}

export function ApiKeyCreateDialog({
  open,
  onOpenChange,
  onSubmit,
  isSubmitting = false,
}: ApiKeyCreateDialogProps) {
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [expiresIn, setExpiresIn] = React.useState<ApiKeyFormData["expiresIn"]>("90d");
  const [permissionMode, setPermissionMode] = React.useState<ApiKeyFormData["permissionMode"]>("inference");
  const [customPermissions, setCustomPermissions] = React.useState<PermissionScope[]>([
    "model.invoke",
  ]);
  const [rateLimit, setRateLimit] = React.useState("60");
  const [ipWhitelist, setIpWhitelist] = React.useState("");
  const [nameError, setNameError] = React.useState<string | null>(null);
  const [customPermError, setCustomPermError] = React.useState<string | null>(null);

  // 重置表单
  React.useEffect(() => {
    if (open) {
      setName("");
      setDescription("");
      setExpiresIn("90d");
      setPermissionMode("inference");
      setCustomPermissions(["model.invoke"]);
      setRateLimit("60");
      setIpWhitelist("");
      setNameError(null);
      setCustomPermError(null);
    }
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setNameError("请输入令牌名称");
      return;
    }
    if (trimmedName.length > 40) {
      setNameError("令牌名称长度不能超过 40 个字符");
      return;
    }
    setNameError(null);

    if (permissionMode === "custom" && customPermissions.length === 0) {
      setCustomPermError("请至少勾选一项自定义权限");
      return;
    }
    setCustomPermError(null);

    const rawLimit = parseInt(rateLimit, 10);
    const parsedRateLimit = isNaN(rawLimit) || rawLimit < 1 ? 60 : Math.min(rawLimit, 10000);

    onSubmit({
      name: trimmedName,
      description: description.trim(),
      expiresIn,
      permissionMode,
      customPermissions:
        permissionMode === "custom"
          ? customPermissions
          : permissionMode === "full"
          ? AVAILABLE_PERMISSIONS.map((p) => p.id)
          : permissionMode === "inference"
          ? ["model.invoke"]
          : ["billing.read"],
      rateLimit: parsedRateLimit,
      ipWhitelist: ipWhitelist.trim(),
    });
  };

  const toggleCustomPermission = (permId: PermissionScope) => {
    setCustomPermissions((prev) => {
      const next = prev.includes(permId)
        ? prev.filter((id) => id !== permId)
        : [...prev, permId];
      if (next.length > 0) setCustomPermError(null);
      return next;
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-primary">
              <Key className="w-4 h-4" />
            </div>
            <div>
              <DialogTitle className="text-lg font-semibold text-foreground">
                创建 API 访问令牌
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                生成用于访问 MoArk 平台推理服务与管理接口的身份凭据
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2 text-sm">
          {/* 1. 令牌名称 */}
          <div className="space-y-1.5">
            <Label htmlFor="token-name" className="text-xs font-medium">
              令牌名称 <span className="text-destructive">*</span>
            </Label>
            <Input
              id="token-name"
              placeholder="例如: prod-agent-gateway-v1"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (nameError) setNameError(null);
              }}
              className={cn("h-9", nameError && "border-destructive")}
            />
            {nameError ? (
              <p className="text-xs text-destructive">{nameError}</p>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                建议标注调用服务或应用环境，用于审计与辨识
              </p>
            )}
          </div>

          {/* 2. 用途描述 (可选) */}
          <div className="space-y-1.5">
            <Label htmlFor="token-desc" className="text-xs font-medium">
              备注描述 <span className="text-muted-foreground font-normal">(可选)</span>
            </Label>
            <Input
              id="token-desc"
              placeholder="例如: 用于北京核心集群流水线调用 DeepSeek-V3"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="h-9"
            />
          </div>

          {/* 3. 有效期设定 */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">有效期设置</Label>
            <RadioGroup
              value={expiresIn}
              onValueChange={(val) => setExpiresIn(val as ApiKeyFormData["expiresIn"])}
              className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1"
            >
              {[
                { value: "30d", label: "30 天" },
                { value: "90d", label: "90 天 (推荐)" },
                { value: "180d", label: "180 天" },
                { value: "never", label: "永久有效" },
              ].map((item) => (
                <label
                  key={item.value}
                  htmlFor={`expire-${item.value}`}
                  className={cn(
                    "flex items-center gap-2 border rounded-md px-3 py-2 cursor-pointer transition-colors text-xs font-normal",
                    expiresIn === item.value
                      ? "border-primary bg-blue-50/50 dark:bg-blue-950/20 text-foreground"
                      : "border-border hover:bg-muted/40 text-muted-foreground"
                  )}
                >
                  <RadioGroupItem value={item.value} id={`expire-${item.value}`} />
                  <span>{item.label}</span>
                </label>
              ))}
            </RadioGroup>
          </div>

          {/* 4. 权限策略模式 */}
          <div className="space-y-2">
            <Label className="text-xs font-medium">授权范围与策略</Label>
            <RadioGroup
              value={permissionMode}
              onValueChange={(val) => setPermissionMode(val as ApiKeyFormData["permissionMode"])}
              className="space-y-2"
            >
              <label
                htmlFor="mode-inference"
                className={cn(
                  "flex items-start gap-3 border rounded-md p-3 cursor-pointer transition-colors text-xs",
                  permissionMode === "inference"
                    ? "border-primary bg-blue-50/40 dark:bg-blue-950/20"
                    : "border-border hover:bg-muted/30"
                )}
              >
                <RadioGroupItem value="inference" id="mode-inference" className="mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-medium text-foreground flex items-center gap-2">
                    仅推理调用 (Inference Only)
                    <span className="px-1.5 py-0.2 rounded text-[10px] bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 font-medium">
                      推荐
                    </span>
                  </div>
                  <p className="text-muted-foreground text-[11px]">
                    仅允许调用已购买的 Token 资源包与大模型推理端点，无法访问管理和账单接口
                  </p>
                </div>
              </label>

              <label
                htmlFor="mode-readonly"
                className={cn(
                  "flex items-start gap-3 border rounded-md p-3 cursor-pointer transition-colors text-xs",
                  permissionMode === "readonly"
                    ? "border-primary bg-blue-50/40 dark:bg-blue-950/20"
                    : "border-border hover:bg-muted/30"
                )}
              >
                <RadioGroupItem value="readonly" id="mode-readonly" className="mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-medium text-foreground">只读监控与审计 (Read Only)</div>
                  <p className="text-muted-foreground text-[11px]">
                    仅允许读取组织用量报表、调用日志与审计数据，无法发起大模型推理或更改配置
                  </p>
                </div>
              </label>

              <label
                htmlFor="mode-full"
                className={cn(
                  "flex items-start gap-3 border rounded-md p-3 cursor-pointer transition-colors text-xs",
                  permissionMode === "full"
                    ? "border-primary bg-blue-50/40 dark:bg-blue-950/20"
                    : "border-border hover:bg-muted/30"
                )}
              >
                <RadioGroupItem value="full" id="mode-full" className="mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-medium text-foreground">组织完全控制 (Full Access)</div>
                  <p className="text-muted-foreground text-[11px]">
                    拥有组织下所有资源、模型训练、算力调度与子令牌创建的管理权限（谨慎分配）
                  </p>
                </div>
              </label>

              <label
                htmlFor="mode-custom"
                className={cn(
                  "flex items-start gap-3 border rounded-md p-3 cursor-pointer transition-colors text-xs",
                  permissionMode === "custom"
                    ? "border-primary bg-blue-50/40 dark:bg-blue-950/20"
                    : "border-border hover:bg-muted/30"
                )}
              >
                <RadioGroupItem value="custom" id="mode-custom" className="mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-medium text-foreground">自定义权限范围 (Custom Scopes)</div>
                  <p className="text-muted-foreground text-[11px]">
                    精细化按 API 模块勾选授予特定权限点
                  </p>
                </div>
              </label>
            </RadioGroup>

            {/* 当选择自定义权限时展开多选 Checkbox 组 */}
            {permissionMode === "custom" && (
              <div className="mt-2.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-3 space-y-2.5 transition-all">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="text-slate-700 dark:text-slate-300">
                    选择具体权限条目 ({customPermissions.length} / {AVAILABLE_PERMISSIONS.length})
                  </span>
                  {customPermError && (
                    <span className="text-destructive text-xs">{customPermError}</span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {AVAILABLE_PERMISSIONS.map((perm) => {
                    const isChecked = customPermissions.includes(perm.id);
                    return (
                      <label
                        key={perm.id}
                        className={cn(
                          "flex items-start gap-2 p-2 rounded border bg-background text-xs cursor-pointer transition-colors",
                          isChecked
                            ? "border-blue-400/80 bg-blue-50/30 dark:bg-blue-950/30"
                            : "border-border hover:border-slate-300 dark:hover:border-slate-700"
                        )}
                      >
                        <Checkbox
                          checked={isChecked}
                          onCheckedChange={() => toggleCustomPermission(perm.id)}
                          className="mt-0.5"
                        />
                        <div className="space-y-0.5">
                          <span className="font-medium text-foreground text-[11px] block">
                            {perm.label}
                          </span>
                          <span className="text-[10px] text-muted-foreground line-clamp-1 block">
                            {perm.description}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 5. 速率限制与 IP 白名单 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1.5">
              <Label htmlFor="token-rpm" className="text-xs font-medium">
                速率上限 (RPM)
              </Label>
              <Input
                id="token-rpm"
                type="number"
                min="1"
                max="10000"
                value={rateLimit}
                onChange={(e) => setRateLimit(e.target.value)}
                className="h-9 font-mono text-xs"
              />
              <p className="text-[10px] text-muted-foreground">每分钟最大请求数，默认 60 RPM</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="token-ips" className="text-xs font-medium">
                IP 白名单限制 <span className="text-muted-foreground font-normal">(可选)</span>
              </Label>
              <Input
                id="token-ips"
                placeholder="例如: 192.168.1.0/24"
                value={ipWhitelist}
                onChange={(e) => setIpWhitelist(e.target.value)}
                className="h-9 font-mono text-xs"
              />
              <p className="text-[10px] text-muted-foreground">多网段可用逗号隔开，留空即不限制</p>
            </div>
          </div>

          <DialogFooter className="pt-3 border-t border-border gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-9 text-xs"
            >
              取消
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-9 text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isSubmitting ? "生成中..." : "立即创建令牌"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Secret 仅展示一次安全警告与一键复制弹窗 (ApiKeySecretDialog)                   */
/* -------------------------------------------------------------------------- */

export interface ApiKeySecretDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  keyName: string;
  secretKey: string;
  onFinished?: () => void;
}

export function ApiKeySecretDialog({
  open,
  onOpenChange,
  keyName,
  secretKey,
  onFinished,
}: ApiKeySecretDialogProps) {
  const [copied, setCopied] = React.useState(false);
  const [hasSaved, setHasSaved] = React.useState(false);
  const timerRef = React.useRef<NodeJS.Timeout | null>(null);

  React.useEffect(() => {
    if (open) {
      setCopied(false);
      setHasSaved(false);
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [open]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(secretKey);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      // 严格遵守 AGENTS.md 铁律：微交互临时反馈限时 1.8 秒自动复位
      timerRef.current = setTimeout(() => {
        setCopied(false);
      }, 1800);
    } catch {
      // 降级兜底
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleClose = () => {
    onOpenChange(false);
    onFinished?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <Check className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div>
              <DialogTitle className="text-lg font-semibold text-foreground">
                访问令牌创建成功
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                凭证「{keyName}」已激活并已分配权限
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2 text-sm">
          {/* 安全警示 Alert (amber 警示) */}
          <Alert variant="warning" className="border-amber-200/90 bg-amber-50/70 dark:bg-amber-950/30">
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <AlertTitle className="text-xs font-semibold text-amber-900 dark:text-amber-200">
              安全警示：Secret 私钥仅展示一次！
            </AlertTitle>
            <AlertDescription className="text-xs text-amber-800/90 dark:text-amber-300/80 leading-relaxed mt-1">
              出于严格的数据安全与合规保护，该完整 API 密钥在关闭本窗口后将<strong>永远无法再次查看</strong>。请立即复制并妥善存放至您应用的环境变量或密钥托管中心。
            </AlertDescription>
          </Alert>

          {/* 密钥展示与复制区块 */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium text-foreground">
                API Secret Key
              </Label>
              <span className="text-[11px] text-muted-foreground font-mono">
                Bearer Token
              </span>
            </div>

            <div className="relative flex items-center rounded-md border border-slate-700 bg-slate-900 p-2.5 dark:bg-slate-950 shadow-inner">
              <code className="flex-1 font-mono text-xs text-slate-100 select-all break-all pr-2 tracking-tight">
                {secretKey}
              </code>
              <Button
                type="button"
                size="sm"
                variant="subtle"
                onClick={handleCopy}
                className={cn(
                  "shrink-0 h-8 px-3 text-xs gap-1.5 font-medium transition-colors select-none",
                  copied
                    ? "bg-emerald-600 text-white hover:bg-emerald-700"
                    : "bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white"
                )}
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    已复制!
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    一键复制
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* 快速调用示例微提示 */}
          <div className="rounded bg-muted/50 p-2.5 text-[11px] text-muted-foreground flex items-start gap-2">
            <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
            <span>
              使用示例：在 HTTP 请求头中添加{" "}
              <code className="font-mono text-foreground font-semibold">
                Authorization: Bearer {secretKey.slice(0, 16)}...
              </code>
            </span>
          </div>

          {/* 安全确认 Checkbox 门禁 */}
          <div className="pt-2 border-t border-border">
            <label
              htmlFor="saved-checkbox"
              className="flex items-start gap-2.5 cursor-pointer select-none"
            >
              <Checkbox
                id="saved-checkbox"
                checked={hasSaved}
                onCheckedChange={(checked) => setHasSaved(!!checked)}
                className="mt-0.5"
              />
              <div className="text-xs text-foreground leading-snug">
                我已将完整的 Secret 密钥安全复制并妥善存储，知晓关闭窗口后无法再次找回。
              </div>
            </label>
          </div>
        </div>

        <DialogFooter className="pt-2 border-t border-border">
          <Button
            type="button"
            disabled={!hasSaved}
            onClick={handleClose}
            className={cn(
              "w-full sm:w-auto h-9 text-xs font-medium transition-all",
              hasSaved
                ? "bg-primary text-primary-foreground hover:bg-primary/90"
                : "opacity-50 cursor-not-allowed"
            )}
          >
            完成并关闭
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. 撤销密钥二次确认破坏性弹窗 (ApiKeyRevokeDialog)                               */
/* -------------------------------------------------------------------------- */

export interface ApiKeyRevokeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  apiKey: ApiKeyItem | null;
  onConfirm: (keyId: string) => void;
  isRevoking?: boolean;
}

export function ApiKeyRevokeDialog({
  open,
  onOpenChange,
  apiKey,
  onConfirm,
  isRevoking = false,
}: ApiKeyRevokeDialogProps) {
  if (!apiKey) return null;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-red-100 dark:bg-red-950/50 flex items-center justify-center text-destructive shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <AlertDialogTitle className="text-base font-semibold text-foreground">
                确认彻底撤销此访问令牌？
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs text-muted-foreground mt-0.5">
                此操作具有不可逆的生产破坏性，请审慎核实
              </AlertDialogDescription>
            </div>
          </div>
        </AlertDialogHeader>

        <div className="py-2 space-y-3 text-xs">
          <div className="rounded-md border border-border bg-muted/40 p-3 space-y-1.5">
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">目标令牌名称:</span>
              <span className="font-semibold text-foreground">{apiKey.name}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">令牌标识前缀:</span>
              <span className="font-mono text-foreground">{apiKey.prefix}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">创建人:</span>
              <span className="text-foreground">
                {apiKey.creator} {apiKey.creatorDept}
              </span>
            </div>
          </div>

          <p className="text-destructive font-medium leading-relaxed">
            ⚠️ 撤销后，该令牌将立即永久失效！所有依赖此凭证的自动化生产服务、在线模型推理、SDK 集成将即刻抛出 401 鉴权拒绝错误。
          </p>
        </div>

        <AlertDialogFooter className="gap-2 sm:gap-0">
          <AlertDialogCancel className="h-9 text-xs">保留该令牌</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              onConfirm(apiKey.id);
            }}
            disabled={isRevoking}
            className="h-9 text-xs font-medium bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isRevoking ? "撤销中..." : "确认彻底撤销"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. 复合型多态对话框调度器 (ApiKeyDialogModal)                                  */
/* -------------------------------------------------------------------------- */

export interface ApiKeyDialogModalProps {
  mode?: "create" | "secret" | "revoke" | "none";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  // Create props
  onCreateSubmit?: (data: ApiKeyFormData) => void;
  isSubmitting?: boolean;
  // Secret props
  createdKeyName?: string;
  createdSecretKey?: string;
  onSecretFinished?: () => void;
  // Revoke props
  revokeTargetKey?: ApiKeyItem | null;
  onRevokeConfirm?: (keyId: string) => void;
  isRevoking?: boolean;
}

export function ApiKeyDialogModal({
  mode = "none",
  open = false,
  onOpenChange = () => {},
  onCreateSubmit,
  isSubmitting,
  createdKeyName = "",
  createdSecretKey = "",
  onSecretFinished,
  revokeTargetKey = null,
  onRevokeConfirm,
  isRevoking,
}: ApiKeyDialogModalProps) {
  if (!open || mode === "none") return null;

  if (mode === "create") {
    return (
      <ApiKeyCreateDialog
        open={open}
        onOpenChange={onOpenChange}
        onSubmit={(data) => onCreateSubmit?.(data)}
        isSubmitting={isSubmitting}
      />
    );
  }

  if (mode === "secret") {
    return (
      <ApiKeySecretDialog
        open={open}
        onOpenChange={onOpenChange}
        keyName={createdKeyName}
        secretKey={createdSecretKey}
        onFinished={onSecretFinished}
      />
    );
  }

  if (mode === "revoke") {
    return (
      <ApiKeyRevokeDialog
        open={open}
        onOpenChange={onOpenChange}
        apiKey={revokeTargetKey}
        onConfirm={(id) => onRevokeConfirm?.(id)}
        isRevoking={isRevoking}
      />
    );
  }

  return null;
}

export default ApiKeyDialogModal;
