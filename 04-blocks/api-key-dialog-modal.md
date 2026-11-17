# api-key-dialog-modal

访问令牌与凭证管理弹窗族（API Key Dialog Modal Suite）是 MoArk 控制台用于安全治理「**API 访问凭证 / 服务接入密钥**」的复合级 Block。它涵盖了从**创建多维授权策略令牌**、**Secret 私钥仅展示一次高危安全警示与一键复制**、到**破坏性撤销二次确认**的完整生命周期交互。

---

## 用途

出现在 API 访问凭据管理页（`/oschina/dashboard/keys`）与开发者中心安全设置中，解决传统密钥管理在**权限粒度粗放**、**密钥二次泄露风险**以及**误撤销生产中断**等痛点：

1. **结构化精细授权（创建阶段）**：支持令牌命名、有效期选择（30天/90天/180天/永久）、权限模式分流（推荐仅推理 / 只读审计 / 完全控制 / 自定义勾选细粒度权限）以及速率上限（RPM）和 IP 白名单；
2. **高安全 Secret 单次呈现与备份门禁（创建成功阶段）**：严格遵循安全合规，私钥仅展示一次，以醒目的琥珀黄 Warning Alert 警告用户离开后无法找回；提供等宽 Menlo 代码块与一键复制；严格遵守 `AGENTS.md` 铁律，复制反馈在 1.8 秒内自动复位；强制用户勾选“我已妥善保存”复选框后方可激活关闭按钮；
3. **破坏性撤销二次确认（撤销阶段）**：使用 Destructive 标红二次确认弹窗，明确展示待注销令牌名称、前缀及创建人，警示 401 生产不可逆中断风险，防止误触。

---

## 依赖的组件 (Components)

- **[`dialog`](../03-components/dialog.md)**：创建令牌与 Secret 安全展示弹窗。
- **[`alert-dialog`](../03-components/alert-dialog.md)**：撤销密钥高危二次确认对话框。
- **[`alert`](../03-components/alert.md)**：Secret 仅展示一次的 Warning 警示横幅。
- **[`radio-group`](../03-components/radio-group.md)**：有效期与授权模式单选。
- **[`checkbox`](../03-components/checkbox.md)**：自定义权限项多选与安全保存确认门禁。
- **[`input`](../03-components/input.md)**：令牌名称、速率上限与 IP 白名单单行录入。
- **[`button`](../03-components/button.md)**：底部主提交（Primary）、取消（Outline）与破坏性确认（Destructive）。

---

## 真实视觉规范与 Token 映射

| 区域 / 元素 | 规范值 / Token | Tailwind 对应 | 业务含义 |
|---|---|---|---|
| **弹窗遮罩** | 50% 黑色遮罩 + 轻微模糊 | `bg-black/50 backdrop-blur-sm fixed inset-0 z-50` | 阻断底层主页面交互 |
| **弹窗卡片宽度** | 桌面端最大 576px (`sm:max-w-xl`) | `sm:max-w-xl max-h-[90vh] overflow-y-auto` | 兼顾复杂表单垂直呼吸空间 |
| **单选授权卡片** | 边框浅色背景与选中高亮 | `border-border hover:bg-muted/30`，选中 `border-primary bg-blue-50/40 dark:bg-blue-950/20` | 清晰区分 4 类权限模式 |
| **权限多选展开区** | 凹陷式浅灰面板，双列网格 | `rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-3` | 自定义权限细粒度管理 |
| **Secret 代码框** | 纯黑高对比底色 + 等宽字体 | `bg-slate-900 dark:bg-slate-950 text-slate-100 font-mono text-xs select-all break-all` | 极客专业感与防误读 |
| **微交互复制反馈** | **严格限时 1.8 秒自动复位** | `bg-emerald-600 text-white`，`setTimeout(..., 1800)` | 严格遵循 `AGENTS.md` 铁律 |
| **安全确认门禁** | 联动复选框控制提交按钮禁用 | `Checkbox` 选中前 `Button disabled` 且透明度弱化 | 杜绝未备份直接误关弹窗 |
| **撤销危险操作** | 预警红底白字 Destructive | `bg-destructive text-destructive-foreground hover:bg-destructive/90` | 强提示不可逆破坏性后果 |

---

## 结构解构 (ASCII Diagram)

### 1. 创建 API 令牌复杂弹窗 (Create Dialog)
```
┌──────────────────────────────────────────────────────────────┐
│ [🔑] 创建 API 访问令牌                                [ ✕ ]  │
│      生成用于访问 MoArk 平台推理服务与管理接口的身份凭据     │
├──────────────────────────────────────────────────────────────┤
│ 令牌名称 * [ prod-agent-gateway-v1                         ] │
│ 备注描述   [ 可选：用于北京核心集群流水线调用 DeepSeek-V3   ] │
│                                                              │
│ 有效期设置                                                   │
│ ( ) 30天    (•) 90天 (推荐)    ( ) 180天    ( ) 永久有效     │
│                                                              │
│ 授权范围与策略                                               │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ (•) 仅推理调用 (Inference Only) [推荐]                   │ │
│ │     仅允许调用已购买的模型资源包与推理端点               │ │
│ ├──────────────────────────────────────────────────────────┤ │
│ │ ( ) 自定义权限范围 (Custom Scopes)                       │ │
│ │   ┌──────────────────────────┬─────────────────────────┐ │ │
│ │   │ [✓] 模型推理 (invoke)    │ [✓] 费用账单 (billing)  │ │ │
│ │   │ [ ] 模型微调 (finetune)  │ [ ] 凭证管理 (tokens)   │ │ │
│ │   └──────────────────────────┴─────────────────────────┘ │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                                              │
│ 速率上限 (RPM) [ 60        ]  IP 白名单 [ 192.168.1.0/24   ] │
├──────────────────────────────────────────────────────────────┤
│                                  [ 取消 ]  [ 立即创建令牌 ] │ ← 唯一主按钮
└──────────────────────────────────────────────────────────────┘
```

### 2. Secret 仅展示一次安全警告与一键复制弹窗 (Secret Dialog)
```
┌──────────────────────────────────────────────────────────────┐
│ [✓] 访问令牌创建成功                                  [ ✕ ]  │
│     凭证「prod-agent-gateway-v1」已激活并已分配权限          │
├──────────────────────────────────────────────────────────────┤
│ ┌ ⚠️ 安全警示：Secret 私钥仅展示一次！ ────────────────────┐ │
│ │ 出于合规安全保护，该密钥在关闭本窗口后将永远无法再次查看。 │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                                              │
│ API Secret Key                                               │
│ ┌──────────────────────────────────────────────┬───────────┐ │
│ │ moark-sk-live-9f8a3c2e7b1a0d4c8e5f2a1b9c3d4e │ [一键复制]│ │
│ └──────────────────────────────────────────────┴───────────┘ │
│                                          (点击后1.8s复位)    │
│ ℹ️ 使用示例：Authorization: Bearer moark-sk-live-...         │
│                                                              │
│ [✓] 我已将完整的 Secret 密钥安全复制并妥善存储，知晓关闭窗口 │
│     后无法再次找回。                                         │
├──────────────────────────────────────────────────────────────┤
│                                             [ 完成并关闭 ]  │ ← 勾选后激活
└──────────────────────────────────────────────────────────────┘
```

### 3. 撤销访问令牌破坏性确认弹窗 (Revoke Dialog)
```
┌──────────────────────────────────────────────────────────────┐
│ [🛡️] 确认彻底撤销此访问令牌？                                │
│      此操作具有不可逆的生产破坏性，请审慎核实                │
├──────────────────────────────────────────────────────────────┤
│ ┌ 目标令牌名称: prod-agent-gateway-v1                      ┐ │
│ │ 令牌标识前缀: moark-sk-live-9f8a...                      │ │
│ │ 创建人:       曾凯圳 (公有云/基础架构)                   │ │
│ └──────────────────────────────────────────────────────────┘ │
│ ⚠️ 撤销后，该令牌将立即失效！所有依赖此凭证的自动化生产服务   │
│ 将即刻抛出 401 鉴权拒绝错误。                                │
├──────────────────────────────────────────────────────────────┤
│                                  [ 保留该令牌 ] [ 确认彻底撤销 ] │
└──────────────────────────────────────────────────────────────┘
                                                 (Destructive 红)
```

---

## 代码示例 (TSX)

```tsx
import React, { useState } from "react";
import {
  ApiKeyCreateDialog,
  ApiKeySecretDialog,
  ApiKeyRevokeDialog,
  ApiKeyFormData,
  ApiKeyItem,
} from "@/blocks/api-key-dialog-modal";
import { Button } from "@/components/ui/button";

export function ApiKeyManagementDemo() {
  const [createOpen, setCreateOpen] = useState(false);
  const [secretOpen, setSecretOpen] = useState(false);
  const [createdKey, setCreatedKey] = useState({ name: "", secret: "" });

  const handleCreateSubmit = (formData: ApiKeyFormData) => {
    // 模拟服务端返回全量私钥
    setCreatedKey({
      name: formData.name,
      secret: "moark-sk-live-9823f0ab71824c",
    });
    setCreateOpen(false);
    setSecretOpen(true);
  };

  return (
    <>
      <Button onClick={() => setCreateOpen(true)}>+ 创建新令牌</Button>

      {/* 1. 复杂表单创建弹窗 */}
      <ApiKeyCreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSubmit={handleCreateSubmit}
      />

      {/* 2. Secret 仅展示一次安全警告与一键复制 */}
      <ApiKeySecretDialog
        open={secretOpen}
        onOpenChange={setSecretOpen}
        keyName={createdKey.name}
        secretKey={createdKey.secret}
        onFinished={() => console.log("秘钥安全备份完成")}
      />
    </>
  );
}
```

---

## 严禁的反模式 (Anti-patterns)

1. **❌ 严禁在列表主页面对密钥明文直接全量显示**：
   数据库与网络接口仅下发脱敏前缀（如 `moark-sk-live-9f8a...3b1c`），全量 Secret 只能在创建阶段的单次安全弹窗中由用户主动复制；
2. **❌ 严禁复制反馈长时间保持绿色状态不复位**：
   必须严格遵循 `AGENTS.md` 铁律，在 1.5~2 秒内（ MDSS 统一标准 1.8 秒）恢复为初始态，避免被用户误读为常驻在线运行状态；
3. **❌ 严禁允许用户在未确认备份的情况下静默关闭 Secret 弹窗**：
   必须设置“我已安全保存”强制勾选确认复选框门禁，防止误关闭导致私钥永久丢失；
4. **❌ 严禁撤销破坏性操作使用常规蓝色主按钮**：
   撤销 API 密钥是不可逆的高危行为，确认按钮必须标红（`variant="destructive"`），并在文案中明确指出 401 生产服务中断后果。
