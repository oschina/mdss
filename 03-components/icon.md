# Icon (图标体系)

MoArk 统一图标使用规范。唯一真相源来自 Figma Design System [`Icons` (Node `4:463`)](https://www.figma.com/design/lSA7p2jnDxwymLKJC2AKX4/MoArk-Design-System?node-id=4-463)。

MoArk 图标体系采用清晰可控的**双轨结构**：
1. **通用线性 UI 图标（884 个）**：完全对应 Figma `icon/*`，代码层统一由 **`lucide-react`** 提供。
2. **MoArk 专属业务图标（40 个）**：覆盖模型、应用、端点、算力、微调、Serverless、财务/账单与品牌标识，从 Figma 原稿精确导出归档于 [`assets/icons/`](../assets/icons/)，代码层由 `@/components/ui/moark-icons` 提供。

---

## 何时用 / 何时不用

- **通用 UI 操作（使用 `lucide-react`）**：
  - 导航箭头、搜索、关闭、复制、筛选、排序、刷新、删除、编辑、日历、通知铃铛、外部链接等一切通用交互图标。
- **MoArk 业务域标识（使用 `@/components/ui/moark-icons`）**：
  - 控制台核心产品线入口（模型 `MoArkModelSolidIcon`、应用 `MoArkAppIcon`、端点 `MoArkEndpointsIcon`、算力 `MoArkComputeIcon`、微调 `MoArkFinetuningSolidIcon`、Serverless `MoArkServerlessIcon`、API 编排 `MoArkApiFlowIcon`、财务/钱包/发票 `MoArkWalletIcon` / `MoArkInvoiceIcon` 等）。
  - 品牌/营销强调符号（`MoArkBrandIcon`、`MoArkFireIcon`、`MoArkDiamondColorIcon`）。
- **不要用于**：
  - **严禁手写裸 `<svg>` 拼凑通用图标**（如手画叉号、箭头、搜索放大镜、复制图标）。
  - **严禁混用其他第三方图标库**（如 Heroicons、Ant Design Icons、FontAwesome、RemixIcon、Material Icons），避免线条粗细与视觉语言断裂。
  - **不要用 Emoji 替代功能性图标**（如用 🔥 🔍 ⚙️ 替代导航或按钮图标）。

---

## 默认变体

- **通用线性图标**：来自 `lucide-react`，默认 `16×16px`（`h-4 w-4 shrink-0`），默认线宽 `strokeWidth={2}`（或精致紧凑场景 `1.75`），颜色继承文本或语义色（侧栏默认 `text-slate-400` / `text-muted-foreground`）。
- **MoArk 专属业务图标**：来自 `@/components/ui/moark-icons`，原稿默认 `16×16px`（`moark` / `fire` / `diamond-color` 为 `24×24px`，`iluvatar` 为 `14×14px`），保留官方多色渐变/实色或 `-gray` 灰度双态。

---

## 真实视觉规范与 Token 映射

### 1. 尺寸阶梯与场景映射

| 档位 | 物理尺寸 | Tailwind 类名 | 典型适用场景 |
|---|---|---|---|
| **xs** | `12px` | `h-3 w-3 shrink-0` | 徽标/微标签内嵌图标、极紧凑下拉小三角 |
| **sm** | `14px` | `h-3.5 w-3.5 shrink-0` | 紧凑卡片行内复制按钮、组织切换器、表格内小操作 |
| **md (默认)** | **`16px`** | **`h-4 w-4 shrink-0`** | **按钮前缀图标、输入框图标、侧边栏菜单图标、顶栏正圆工具按钮** |
| **lg** | `20px` | `h-5 w-5 shrink-0` | Alert 告警提示图标、区块标题前置业务图标、卡片指标图标 |
| **xl** | `24px` | `h-6 w-6 shrink-0` | Empty 空状态容器内图符、大尺寸功能入口 |

> **关键约束**：位于 Flex 容器（按钮、侧边栏、表格单元格）内的图标**必须携带 `shrink-0`**，防止长文本挤压图标变形。

### 2. 语义配色规范（仅针对单色线性图标）

| 语义角色 | 规范 Token / Tailwind | 使用场景 |
|---|---|---|
| **默认/次要图标** | `--muted-foreground` (`text-slate-400` / `text-muted-foreground`) | 侧栏未激活项、输入框前缀搜索图标、表格次要操作 |
| **高对比/激活图标** | `--foreground` (`text-slate-900 dark:text-slate-100`) | 侧栏激活项、Hover 后高亮按钮图标 |
| **主色强调图标** | `--primary` (`text-primary`) | 选中态开关/胶囊、主操作高亮提示 |
| **状态图标** | `--status-running-fg` / `--status-pending-fg` / `--status-error-fg` | 仅在表达成功/警告/错误状态时使用；微交互临时成功绿态必须在 `1.5~2s` 后复位 |

### 3. 通用图标命名映射（Figma `icon/*` → `lucide-react`）

Figma `Icons` 页面中的 `icon/<kebab-case>` 与 `lucide-react` 导出的 `PascalCase` 组件一一对应：
- `icon/search` → `Search`
- `icon/bell` → `Bell`
- `icon/copy` → `Copy`
- `icon/check` → `Check`
- `icon/chevron-down` → `ChevronDown`
- `icon/alert-triangle` → `AlertTriangle`
- `icon/external-link` → `ExternalLink`
- `icon/plus` → `Plus`

### 4. MoArk 专属业务图标全量清单（40 个，Figma Node `4:463`）

导出时统一规范为标准 `kebab-case` 文件名与 `MoArk*Icon` React 组件名，保留 Figma 原始节点名以便溯源：

| 业务分组 | 规范 Slug (`assets/icons/`) | React 组件 (`@/components/ui/moark-icons`) | Figma 原名 (Node ID) | 态/配色说明 |
|---|---|---|---|---|
| **品牌与营销** | `moark` | `MoArkBrandIcon` | `icon/moark` (`18401:694`) | 24px 单色品牌标（跟随 `currentColor`） |
| | `fire` | `MoArkFireIcon` | `icon/fire` (`196:2339`) | 24px 彩色火焰（热门/HOT 场景） |
| | `diamond-color` | `MoArkDiamondColorIcon` | `icon/diamond` (`204:2566`) | 24px 彩色钻石（VIP/付费特权） |
| **模型与数据** | `model-solid` | `MoArkModelSolidIcon` | `model-solid` (`3246:78495`) | 16px 彩色实底（模型广场/模型资产） |
| | `dataset-solid` | `MoArkDatasetSolidIcon` | `dataset-solid` (`3246:78466`) | 16px 彩色实底（数据集） |
| | `database` / `database-gray` | `MoArkDatabaseIcon` / `MoArkDatabaseGrayIcon` | `database` (`3246:78448`) / `database-gray` (`3246:78457`) | 16px 彩色 / 灰度双态 |
| | `finetuning-solid` / `finetuning-gray` | `MoArkFinetuningSolidIcon` / `MoArkFinetuningGrayIcon` | `finetuning-solid` (`11432:26093`) / `finetuning-gray` (`11432:26112`) | 16px 模型微调彩色 / 灰度双态 |
| **应用与端点** | `app-solid` / `app` / `app-gray` | `MoArkAppSolidIcon` / `MoArkAppIcon` / `MoArkAppGrayIcon` | `app-solid` (`3246:78474`) / `app` (`3246:78483`) / `app-gray` (`3246:78489`) | 16px 应用实底 / 线色 / 灰度三态 |
| | `app-engine-solid` / `app-engine-gray` | `MoArkAppEngineSolidIcon` / `MoArkAppEngineGrayIcon` | `appengine_solid` (`5397:3684`) / `appengine-gray` (`5397:3685`) | 16px 应用引擎彩色 / 灰度双态 |
| | `endpoints-solid` / `endpoints` / `endpoints-gray` | `MoArkEndpointsSolidIcon` / `MoArkEndpointsIcon` / `MoArkEndpointsGrayIcon` | `endpoints-solid` (`3246:78380`) / `endpoints` (`3246:78402`) / `endpoints-gray` (`3246:78425`) | 16px 推理端点三态 |
| | `api-flow` / `api-flow-gray` | `MoArkApiFlowIcon` / `MoArkApiFlowGrayIcon` | `api-flow` (`17368:29331`) / `api-flow-gray` (`18008:71`) | 16px API 流/编排双态 |
| **算力与容器** | `compute` / `compute-gray` | `MoArkComputeIcon` / `MoArkComputeGrayIcon` | `compute` (`8754:16164`) / `compute-gray` (`18099:15`) | 16px 算力中心双态 |
| | `serverless` / `serverless-gray` | `MoArkServerlessIcon` / `MoArkServerlessGrayIcon` | `serverless` (`6969:9232`) / `serverless-gray` (`5605:9417`) | 16px Serverless API 双态 |
| | `cube` / `cube-gray` | `MoArkCubeIcon` / `MoArkCubeGrayIcon` | `cube` (`3246:78503`) / `cube-gray` (`3246:78509`) | 16px 容器/镜像双态 |
| | `computing-network` | `MoArkComputingNetworkIcon` | `computing network` (`6969:9102`) | 16px 算力网络 |
| | `iluvatar` | `MoArkIluvatarIcon` | `iluvatar` (`4037:11133`) | 14px 天数智芯算力标识 |
| **组织与成员** | `organization-solid` / `organization` / `organization-gray` | `MoArkOrganizationSolidIcon` / `MoArkOrganizationIcon` / `MoArkOrganizationGrayIcon` | `orgnization-solid` (`3246:78348`) / `orgnization` (`3246:78356`) / `orgnization-gray` (`3246:78368`) | 16px 组织管理三态 |
| | `users` | `MoArkUsersIcon` | `users` (`18479:684`) | 16px 成员/用户组 |
| | `persona` | `MoArkPersonaIcon` | `persona` (`18510:707`) | 16px 个人/角色 |
| | `safe` | `MoArkSafeIcon` | `safe` (`18535:751`) | 16px 安全/密钥治理 |
| **财务与统计** | `wallet` | `MoArkWalletIcon` | `wallet` (`8022:8930`) | 16px 钱包余额 |
| | `order` | `MoArkOrderIcon` | `order` (`8023:8938`) | 16px 订单记录 |
| | `cash` | `MoArkCashIcon` | `cash` (`8786:14810`) | 16px 充值/资金 |
| | `invoice` | `MoArkInvoiceIcon` | `invoice` (`8023:8951`) | 16px 发票管理 |
| | `statistic` | `MoArkStatisticIcon` | `statistic` (`8023:8979`) | 16px 统计报表 |
| **系统通用** | `setting` | `MoArkSettingIcon` | `setting` (`8025:9005`) | 16px 系统设置 |
| | `crosshair` | `MoArkCrosshairIcon` | `crosshair` (`18509:822`) | 16px 定位/精准匹配 |

> **彩色态 vs `-gray` 灰度态使用规则**：产品菜单激活态、功能卡片入口或高亮引导优先使用彩色版（如 `MoArkModelSolidIcon`、`MoArkServerlessIcon`）；未激活、禁用态或高密度次要列表行内使用对应的 `-gray` 灰度版（如 `MoArkServerlessGrayIcon`）。

---

## 好例子

```tsx
import { Search, Copy, Check } from "lucide-react";
import { MoArkModelSolidIcon, MoArkServerlessIcon } from "@/components/ui/moark-icons";
import { Button } from "@/components/ui/button";

// ✅ 通用动作使用 lucide-react，业务模块使用 MoArk 专属业务图标，均带 shrink-0 与规范尺寸
export function NavAndActionDemo({ copied }: { copied: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
        <MoArkModelSolidIcon className="h-4 w-4 shrink-0" />
        模型广场
      </span>
      <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
        <MoArkServerlessIcon className="h-4 w-4 shrink-0" />
        Serverless API
      </span>
      <Button variant="outline" size="sm">
        <Search className="h-4 w-4 shrink-0 mr-1.5" />
        快速检索
      </Button>
      <Button variant="ghost" size="icon" aria-label="复制">
        {copied ? (
          <Check className="h-4 w-4 text-green-600 shrink-0" />
        ) : (
          <Copy className="h-4 w-4 text-muted-foreground shrink-0" />
        )}
      </Button>
    </div>
  );
}
```

---

## 坏例子

```tsx
// ❌ 反模式 1：手写裸 <svg> 拼凑通用图标，线条粗细与视觉语言完全失控
<button>
  <svg width="15" height="15" viewBox="0 0 20 20">
    <path d="M4 4L16 16M16 4L4 16" stroke="#333" strokeWidth="1.2" />
  </svg>
</button>

// ❌ 反模式 2：使用 Emoji 替代界面功能图标，或忘记加 shrink-0 导致被挤压变形
<div className="flex items-center gap-2 w-24">
  <span>🔍</span>
  <Search className="h-4 w-4" />
  <span>很长的业务菜单名称</span>
</div>
```

---

## 状态

| 状态 | 通用线性图标 (`lucide-react`) | MoArk 专属业务图标 (`moark-icons`) |
|---|---|---|
| **Default (默认)** | `text-slate-400` / `text-muted-foreground` | 导航/高亮入口用彩色版，低干扰列表用 `-gray` 灰度版 |
| **Hover / Active** | `text-foreground` 或 `text-primary` | 灰度版切换为彩色版，或保持彩色版高亮 |
| **Disabled (禁用)** | `opacity-50 pointer-events-none` | 使用 `-gray` 灰度版并叠加 `opacity-50` |
| **纯图标按钮无障碍** | 必须为父级 `<button>` 提供 `aria-label` 与 `Tooltip`，图标本身加 `aria-hidden="true"` | 同左 |
