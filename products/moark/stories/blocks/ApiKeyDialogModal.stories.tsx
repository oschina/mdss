import type { Meta, StoryObj } from "@storybook/react";
import * as React from "react";
import {
  ApiKeyDialogModal,
  ApiKeyCreateDialog,
  ApiKeySecretDialog,
  ApiKeyRevokeDialog,
  ApiKeyItem,
  ApiKeyFormData,
} from "@/blocks/api-key-dialog-modal";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Key, Plus, ShieldCheck } from "lucide-react";

/**
 * ## MDSS Agent 规范摘要 (ApiKeyDialogModal)
 *
 * - **核心铁律**：
 *   1. 创建表单遵循单页唯一主按钮（弹窗内唯一 Primary 提交动作，取消为 Outline）。
 *   2. 微交互临时反馈限时 1.8 秒自动复位（复制 Secret Key 反馈）。
 *   3. Secret 私钥仅展示一次，必须配强安全预警（Alert warning 琥珀黄）与安全保存 Checkbox 门禁。
 *   4. 破坏性操作（撤销令牌）使用标红 Destructive 按钮二次确认。
 */
const meta = {
  title: "Blocks/ApiKeyDialogModal",
  component: ApiKeyDialogModal,
  parameters: {
    layout: "centered",
    design: {
      type: "figma",
      url: "https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System",
    },
    docs: {
      description: {
        component: `
### 🤖 写给 Agent 的排他规则与弹窗治理规范
1. **单页唯一主按钮**：弹窗内仅承载唯一实心 Primary 按钮（如「立即创建令牌」或「完成并关闭」），次要动作严格使用 Outline。
2. **Secret 仅展示一次安全门禁**：生成私钥后关闭弹窗便永远无法重新查看。必须以琥珀黄 Alert 强预警，且必须强制用户勾选“我已安全备份”复选框后方可激活关闭按钮。
3. **1.8 秒自动复位微交互**：复制 Secret 按钮触发反馈为绿色 Check，严格在 1.8 秒后自动复位为初始态，严禁常驻为绿。
4. **破坏性撤销确认**：撤销高危凭证直接导致 401 生产事故，必须使用 Destructive 红色二次确认，明确展示待注销对象名称与前缀。
        `,
      },
    },
  },
  tags: ["autodocs"],
} satisfies Meta<typeof ApiKeyDialogModal>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * 1. 完整创建与流转闭环：新建令牌 -> 仅展示一次私钥安全展示 -> 勾选已备份完成
 */
export const FullCreateWorkflow: Story = {
  name: "1. 完整创建与流转闭环 (推荐)",
  render: () => {
    const [createOpen, setCreateOpen] = React.useState(false);
    const [secretOpen, setSecretOpen] = React.useState(false);
    const [createdName, setCreatedName] = React.useState("");
    const [createdSecret, setCreatedSecret] = React.useState("");
    const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

    const handleCreateSubmit = (data: ApiKeyFormData) => {
      setCreatedName(data.name);
      setCreatedSecret(
        `moark-sk-live-${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 12)}`
      );
      setCreateOpen(false);
      setSecretOpen(true);
    };

    return (
      <div className="p-6 flex flex-col items-center gap-4 text-center">
        <div className="flex gap-3">
          <Button onClick={() => setCreateOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            创建新令牌
          </Button>
        </div>

        {statusMessage && (
          <div className="flex items-center gap-2 text-xs text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 rounded border border-emerald-200 dark:border-emerald-800">
            <ShieldCheck className="w-4 h-4" />
            {statusMessage}
          </div>
        )}

        <ApiKeyCreateDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          onSubmit={handleCreateSubmit}
        />

        <ApiKeySecretDialog
          open={secretOpen}
          onOpenChange={setSecretOpen}
          keyName={createdName}
          secretKey={createdSecret}
          onFinished={() => {
            setStatusMessage(`凭证「${createdName}」配置已生效并已入库！`);
          }}
        />
      </div>
    );
  },
};

/**
 * 2. 仅创建令牌弹窗 (4 种授权策略模式与多选 Checkbox 展开)
 */
export const CreateDialogOnly: Story = {
  name: "2. 创建新令牌复杂表单弹窗",
  render: () => {
    const [open, setOpen] = React.useState(true);
    const [lastSubmitted, setLastSubmitted] = React.useState<ApiKeyFormData | null>(null);

    return (
      <div className="p-4 flex flex-col items-center gap-3">
        <Button variant="outline" onClick={() => setOpen(true)} className="gap-2">
          <Key className="w-4 h-4" />
          打开创建弹窗
        </Button>
        {lastSubmitted && (
          <p className="text-xs text-muted-foreground font-mono">
            已提交: {lastSubmitted.name} (模式: {lastSubmitted.permissionMode}, 限速: {lastSubmitted.rateLimit} RPM)
          </p>
        )}
        <ApiKeyCreateDialog
          open={open}
          onOpenChange={setOpen}
          onSubmit={(data) => {
            setLastSubmitted(data);
            setOpen(false);
          }}
        />
      </div>
    );
  },
};

/**
 * 3. Secret 私钥仅展示一次安全警示与一键复制弹窗 (带 1.8s 自动复位与勾选确认门禁)
 */
export const SecretWarningDialog: Story = {
  name: "3. Secret 仅展示一次安全警告弹窗",
  render: () => {
    const [open, setOpen] = React.useState(true);
    return (
      <div className="p-4 flex flex-col items-center gap-3">
        <Button variant="outline" onClick={() => setOpen(true)}>
          重新打开 Secret 警告弹窗
        </Button>
        <ApiKeySecretDialog
          open={open}
          onOpenChange={setOpen}
          keyName="生产环境-Claude4.8-Gateway"
          secretKey="moark-sk-live-9f8a3c2e7b1a0d4c8e5f2a1b9c3d4e5f"
          onFinished={() => setOpen(false)}
        />
      </div>
    );
  },
};

/**
 * 4. 撤销访问令牌高危破坏性二次确认弹窗
 */
export const RevokeConfirmationDialog: Story = {
  name: "4. 撤销访问令牌破坏性确认弹窗",
  render: () => {
    const [open, setOpen] = React.useState(true);
    const [revokedMsg, setRevokedMsg] = React.useState<string | null>(null);

    const mockKey: ApiKeyItem = {
      id: "key-9901",
      name: "内部测试-微调任务临时密钥",
      prefix: "moark-sk-test-8a1c...2f09",
      role: "custom",
      permissions: ["model.finetune", "billing.read"],
      status: "active",
      rateLimit: 120,
      creator: "白洋",
      creatorDept: "(OSC 社区研发部)",
      createdAt: "2026-10-01 10:00",
      lastUsedAt: "10分钟前",
      expiresAt: "2027-10-01 10:00",
    };

    return (
      <div className="p-4 flex flex-col items-center gap-3">
        <Button
          variant="destructive"
          onClick={() => setOpen(true)}
          className="gap-2"
        >
          <AlertTriangle className="w-4 h-4" />
          撤销密钥
        </Button>
        {revokedMsg && (
          <p className="text-xs text-destructive font-medium">{revokedMsg}</p>
        )}
        <ApiKeyRevokeDialog
          open={open}
          onOpenChange={setOpen}
          apiKey={mockKey}
          onConfirm={(id) => {
            setRevokedMsg(`已注销凭证 ID: ${id}`);
            setOpen(false);
          }}
        />
      </div>
    );
  },
};
