# reference/screens — 访问令牌 (API Keys)

**URL**: `https://moark.com/oschina/dashboard/keys`  
**页面标题**: `API 访问凭证 - 工作台 - 模力方舟（Gitee AI）`  
**状态**: 垂直切片 4 · 选项 B ✅ 真实控制台 1:1 拆解与规范深度对齐 (2026-11-12)  
**主题**: 原生支持深浅双主题 (浅色模式为标准基准，深色模式遵循 `02-semantic/semantic.css`)  

这是一个专为企业级开发者与架构师设计的 **AI 模型接口访问凭证（API Keys / Bearer Tokens）全生命周期治理控制台页面**。
与“可用模型广场”等卡片流导向页面不同，该页面具备极其严格的**信息安全准则**、**最小权限原则（Principle of Least Privilege）**、**高密度开放式表格审阅**以及**复杂模态表单与破坏性操作治理**：
- **单页唯一主按钮**：全局仅页面标头右侧提供 1 个 Primary 实心主按钮「**+ 创建新令牌**」，搜索框、操作栏与空状态严禁滥用 Primary；
- **全屏通透开放式表格（`variant="open"`）**：横向分割线贯通，无卡片厚边框与大圆角；
- **关键列与操作列单行防折行（`whitespace-nowrap`）**：严禁关键字段或操作按钮汉字割裂折行；
- **等宽对齐规范（`font-mono`）**：脱敏密钥、RPM 速率上限、时间戳等严格等宽排布；
- **完整弹窗治理三件套**：
  1. **创建新令牌复杂弹窗**（命名、有效期单选、4 级授权模式分流、自定义权限展开多选 Checkbox 组、RPM 限速、IP 白名单）；
  2. **Secret 仅展示一次高危安全警告弹窗**（琥珀黄 Alert 强预警、Menlo 纯黑代码块、**1.8 秒限时自动复位复制微交互**、安全备份 Checkbox 勾选确认门禁）；
  3. **撤销密钥二次确认弹窗**（Destructive 预警红底白字、明确警示 401 生产服务中断与不可逆性）。

---

## 页面结构 (自上而下)

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│ 1. 全局顶栏 (global-nav) — 严格 60px / 组织: 开源中国 / 主航道绝对水平居中 / 右侧 40px 正圆工具群  │
├──────────────────────┬──────────────────────────────────────────────────────────────────────┤
│ 2. 垂直侧边栏 (sidebar)│ 3. 通栏页面标头 (page-header) — 横向 100% 满宽 / 浅灰底 / 唯一 Primary 按钮 │
│   - 宽度严格 272px    │    [🔑 图标] API 访问凭证                            [ + 创建新令牌 (主) ] │
│   - 单项高度严格锁定   │              管理访问 MoArk 模型与微调接口的身份凭据，请妥善保管私钥      │
│   - 激活「API 访问凭证」├──────────────────────────────────────────────────────────────────┤
│     中性灰底深色加粗字 │ 4. 工具筛选行 (ToolbarRow) — 严格统一 36px (h-9) 高度 / 即时搜索无主按钮     │
│     单行防折行        │    [🔍 搜索令牌名称或前缀... ]  [全部权限状态 ▼]  [共 5 个有效令牌]        │
│                      ├──────────────────────────────────────────────────────────────────┤
│                      │ 5. 开放式密钥数据表格 (Open Data Table) — variant="open"                 │
│                      │    - 编号/名称 (加粗+备注两行)                                           │
│                      │    - 脱敏密钥/前缀 (font-mono + 复制图标带 1.8s 复位)                    │
│                      │    - 权限范围 (语义徽标: 全权限/仅推理/只读/自定义)                       │
│                      │    - 运行状态 (语义角标: 正常生效/即将过期/已禁用)                       │
│                      │    - 调用限速 (严格右对齐 + 等宽 text-right font-mono: 60 RPM)           │
│                      │    - 创建人 (24px 圆形 Avatar + 昵称 + 部门)                             │
│                      │    - 最近活跃 / 过期时间 (font-mono text-xs)                             │
│                      │    - 操作列 (whitespace-nowrap: 编辑 | 禁用 | 撤销(标红))                 │
│                      ├──────────────────────────────────────────────────────────────────┤
│                      │ 6. 空状态容灾分支 (EmptyStateCard) — 严格 Outline 次要按钮，无 Primary   │
└──────────────────────┴──────────────────────────────────────────────────────────────────────┘
│ 7. 复杂弹窗治理族 (ApiKeyDialogModal Suite)                                                 │
│    ├── 7.1 创建新令牌复杂弹窗 (Create Dialog: 有效期Radio + 权限模式 + Checkbox组 + RPM + IP)│
│    ├── 7.2 Secret 仅展示一次安全警告弹窗 (Secret Dialog: Warning Alert + 1.8s 复制 + 确认门禁) │
│    └── 7.3 撤销令牌破坏性二次确认弹窗 (Revoke Dialog: Destructive 红 + 生产中断强提示)        │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 核心业务区块详细分解

### 1. 顶部全局导航条 (Block: global-nav)
- 严格 60px 高度 (`h-[60px]`)，底边线 `border-b border-border`；
- 左侧为 MoArk 品牌 Logo 与组织上下文切换器（当前选中为 `开源中国`）；
- 主航道一级导航序列（`产品`、`模型广场`、`算力市场`、`模型微调`、`PocketClaw`[带红色 HOT 徽标]、`文档`），**在视口中绝对水平居中（`absolute left-1/2 -translate-x-1/2`）**；
- 右侧 40×40px 正圆形（`rounded-full`）工具群：全局快捷搜索 (`⌘K`)、深浅双主题切换（日/夜间图标变换）、异步任务、通知铃铛与用户头像。

### 2. 左侧垂直侧边栏 (Block: sidebar)
- 严格 272px 宽度 (`w-[272px]`)，右边线 `border-r border-border`；
- 组织工作台入口顶置；
- 包含资源、治理、费用、团队与安全 4 个标准业务分组；
- 当前高亮激活项：**团队与安全** 分组下的 **「API 访问凭证」**；
- 样式严格遵循 `AGENTS.md`：**单项高度锁定为 40px (`h-10 px-3 py-2`)**、**中性灰底（`bg-slate-100 dark:bg-slate-800`）+ 深色加粗字（`text-slate-900 font-semibold dark:text-white`）**、**强制单行防折行（`flex-nowrap whitespace-nowrap`）**。

### 3. 通栏页面标头 (Block: page-header)
- **横向 100% 贯通 Main Area 宽度**，浅灰底（`bg-slate-50 dark:bg-slate-900/60`）与底边细线；
- 内部内容水平居中限宽（`max-w-[1440px] mx-auto`）；
- 左侧图标：48×48px 金黄/蓝紫色渐变钥匙矢量图标（`linearGradient` 金黄色至深蓝色）；
- 主标题（H1）：`API 访问凭证`（`text-xl font-bold text-foreground`）；
- 副标题说明：`管理用于安全访问 MoArk 平台推理服务、模型微调与自动化运维的身份令牌。私钥切勿外泄。`；
- 右侧动作区：**页面唯一实心 Primary 按钮「+ 创建新令牌」**（`bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-4`，内置 Key 图标）。

### 4. 工具筛选行 (Block: toolbar-row)
- 限宽 `max-w-[1440px] mx-auto`；
- **所有控件高度绝对齐平（统一 36px / `h-9`）**；
- 左侧包含即时检索框（带放大镜图标与一键清空叉号，**严禁配 Primary 搜索按钮**）与权限状态筛选下拉框；
- 右侧为当前有效凭证统计指示（如 `共 5 个有效令牌`）及辅助的「模拟空状态」切换调试开关。

### 5. 开放式主数据表格 (Block: Open Data Table)
- **表格形态**：**开放式（`variant="open"`）**，无四周封闭的卡片厚框或大圆角，仅保留横向行间分割线（`border-b border-border`），与背景自然通透融为一体；
- **8 列表头规范与对齐原则**：
  1. `令牌名称与用途`：加粗 `font-medium text-foreground`，第二行弱化呈现备注用途或客户端类型；
  2. `脱敏密钥 / 前缀`：**等宽字体（`font-mono text-xs`）**，如 `moark-sk-live-9f8a...3b1c`，末尾紧随内嵌复制微图标，点击后具备 **1.8 秒限时自动复位**反馈；
  3. `权限范围`：语义徽标胶囊（如 `仅推理 (Inference Only)`、`全权限 (Full Access)`、`只读监控 (Read Only)`、`自定义 (Custom)`）；
  4. `状态`：语义运行角标（`正常生效` - 绿底绿字、`即将过期` - 黄底黄字、`已禁用` - 灰底灰字）；
  5. `调用限速 (RPM)`：**严格右对齐 + 等宽字体（`text-right font-mono text-xs font-medium`）**，如 `60 RPM`、`120 RPM`、`无限制`；
  6. `创建人`：24px 圆形 Avatar 头像 + 姓名 + 弱化部门组织括号（如 `曾凯圳 (公有云/基础架构)`）；
  7. `最后活跃 / 到期时间`：等宽紧凑双行时间排布；
  8. `操作`：**强制单行防折行（`whitespace-nowrap`）**，纯文本主色链接流：`编辑`、`禁用 / 启用`、`撤销`（悬浮标红破坏性操作）。

---

## 复杂弹窗治理三件套 (Dialog Suite)

### 1. 创建 API 令牌复杂弹窗 (`ApiKeyCreateDialog`)
- **触发机制**：点击标头唯一 Primary 按钮「+ 创建新令牌」；
- **弹窗宽度**：桌面端 `sm:max-w-xl`（约 576px），支持长表单平滑滚动；
- **表单维度**：
  - **令牌名称**（必填，`Input`，限制 40 字符，做非空校验）；
  - **备注描述**（可选，`Input`，注明用途环境如“生产推理集群网关”）；
  - **有效期设置**（`RadioGroup` 平铺，支持 30天 / 90天 (推荐) / 180天 / 永久有效）；
  - **授权策略模式**（`RadioGroup` 卡片化单选：仅推理调用 [推荐] / 只读审计 / 完全控制 / 自定义）；
  - **自定义权限细粒度展开**（当选择“自定义”时展开凹陷式灰底双列面板，提供 6 项具体权限多选 `Checkbox`：`model.invoke`、`model.finetune`、`serverless.manage`、`billing.read`、`limits.manage`、`tokens.manage`）；
  - **限流与安全网段**：RPM 限速（默认 60）与 IP 白名单（支持 CIDR 网段格式校验）。
- **底部动作**：`取消`（Outline 次要）+ `立即创建令牌`（Primary 实心主按钮）。

### 2. Secret 仅展示一次安全警告与一键复制弹窗 (`ApiKeySecretDialog`)
- **展示时机**：创建成功后直接就地流转呈现；
- **高危安全 Alert（Warning 琥珀黄）**：
  - 标题：`安全警示：Secret 私钥仅展示一次！`
  - 说明：`出于合规安全保护，完整的 API 私钥在关闭本窗口后将永远无法再次查看。如果您丢失了该密钥，将无法找回，只能将其撤销并重新生成。`
- **Secret 呈现框**：
  - 纯黑高对比底色（`bg-slate-900 dark:bg-slate-950 text-slate-100 font-mono text-xs`），支持双击全选；
  - 右侧附带一键复制大按钮，点击后触发系统剪贴板并变为 `<Check> 已复制!`，**1.8 秒后自动平滑复位**；
  - 附带 HTTP 请求头 `Authorization: Bearer <token>` 快速接入说明。
- **强制确认门禁**：
  - 底部配置 `Checkbox`：“`我已将完整的 Secret 密钥安全复制并妥善存储，知晓关闭窗口后无法再次找回。`”；
  - 只有在勾选确认后，底部的「**完成并关闭**」按钮才解除禁用（`disabled={!hasSaved}`），从源头杜绝误触关闭导致私钥遗失。

### 3. 撤销访问令牌破坏性确认弹窗 (`ApiKeyRevokeDialog`)
- **触发机制**：点击表格操作列的「撤销」文本链接；
- **弹窗形态**：`AlertDialog` 居中模态；
- **信息核对**：以结构化浅灰面板展示即将撤销的令牌名称、脱敏前缀以及创建人；
- **破坏性警示**：标红强警告文案：“`⚠️ 撤销后，该令牌将立即失效！所有依赖此凭证的自动化生产服务、在线模型推理、SDK 集成将即刻抛出 401 鉴权拒绝错误。此操作不可逆！`”；
- **底部动作**：`保留该令牌`（次级 Cancel）+ `确认彻底撤销`（**Destructive 红底白字** `bg-destructive text-destructive-foreground hover:bg-destructive/90`）。

---

## 真实视觉规范与 Token 映射

| 视觉维度 | 规范值 / 变量 | Tailwind 映射 | 业务含义 |
|---|---|---|---|
| **页面主背景** | `--background` | `bg-white dark:bg-slate-950` | 纯净通透底色 |
| **标头底色** | `--muted` / `--slate-50` | `bg-slate-50 dark:bg-slate-900/60 border-b border-border` | 100% 满宽通栏横梁 |
| **页面唯一主按钮** | `--primary` | `bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-4` | 页面最高等级动作 |
| **表格边框形态** | **`open`（开放式）** | `variant="open"`，仅 `border-b` | 避免卡片嵌套盒子压迫感 |
| **脱敏密钥与数值** | **Menlo 等宽字体** | `font-mono text-xs text-foreground` | 字符宽度均一，方便对齐 |
| **限速 RPM 数值** | **等宽 Menlo + 严格右对齐** | `text-right font-mono text-xs font-medium` | 数值垂直扫视比对 |
| **关键列防折行** | **强制单行** | `whitespace-nowrap` | 严禁汉字与单位断裂 |
| **状态角标: 正常生效** | 成功绿阶 | `bg-green-50 text-green-700 border border-green-200 dark:bg-green-950/40 dark:text-green-400` | 正常运行状态 |
| **状态角标: 即将过期** | 预警黄阶 | `bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-400` | 7 天内即将过期提示 |
| **状态角标: 已禁用** | 中性灰阶 | `bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400` | 人工冻结停用状态 |
| **行内破坏性操作** | 预警红阶 | `text-destructive hover:underline text-xs font-medium` | 撤销凭据操作链接 |
| **复制反馈自动复位** | **1.8 秒** | `setTimeout(..., 1800)` | 严格遵循 `AGENTS.md` 铁律 |

---

## 依赖与组合的区块 (Blocks)

- [x] **[nav-shell](../../04-blocks/nav-shell.md)**: 顶层控制台骨架（global-nav + sidebar + 通栏 page-header + 主工作区）。
- [x] **[global-nav](../../04-blocks/global-nav.md)**: 全局顶栏（组织选择器切为 `开源中国`，主航道绝对居中，右侧 40px 正圆工具群）。
- [x] **[sidebar](../../04-blocks/sidebar.md)**: 垂直侧边栏（`API 访问凭证` 项高亮，40px 锁定高度，中性灰底深色加粗字）。
- [x] **[page-header](../../04-blocks/page-header.md)**: 通栏页面标头（48px 金黄钥匙渐变图标，右侧页面唯一 Primary 按钮「+ 创建新令牌」）。
- [x] **[toolbar-row](../../04-blocks/toolbar-row.md)**: 检索工具行（36px 绝对齐平，即时搜索无主按钮）。
- [x] **[api-key-dialog-modal](../../04-blocks/api-key-dialog-modal.md)**: 访问令牌弹窗治理族（创建表单 + Secret 仅展示一次 + 撤销二次确认）。
- [x] **[empty-state-card](../../04-blocks/empty-state-card.md)**: 无令牌时的标准空状态容灾分支（严格 Outline 次要重置按钮，不放 Primary）。
- [x] **[floating-action-buttons](../../04-blocks/floating-action-buttons.md)**: 右下角常驻在线客服与反馈悬浮组。

---

## 页面代码与原型产出

- **React TSX 完整实现**：[api-keys.tsx](./api-keys.tsx)
- **免依赖本地双主题高保真交互原型**：[preview-api-keys.html](./preview-api-keys.html)
