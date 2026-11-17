# 5 大生产级模板画廊与装配指南 (Templates & Scaffolding)

> 很多团队以为“有了组件库，UI 就搞定了”。
> 事实并非如此——即使给你上百个优秀的乐高零件，如果图纸画得乱七八糟，搭出来的依然是违章建筑。
> **MDSS 的核心底牌不是组件，而是模板 (Templates)**。

这 5 套全页面模板全部直接取材于 MoArk 线上真实业务原稿（Figma FileKey: `6AExmD4DmJ0I8gHjfvQDri`），自带完备的布局、状态流与容灾保底。

---

## 🏛️ 5 大模板全景画廊

### 1. 工作台全局总览 (`console-overview`)
* **业务定位**：登录云平台后的控制台第一站，核心业务运行总看板。
* **聚合的核心区块**：
  * `NavShell`（60px 顶栏 + 40px 锁定侧栏）
  * `OverviewMetricGrid`（4 列关键指标卡，含上升/下降状态语义色）
  * `UsageTrendChart`（24 小时集群调用吞吐时序图）
  * `QuotaUsageCard`（GPU 配额与预算消耗进度卡）
  * `DataTableShell`（近期运行实例开放式流水表格）
* **全屏体验**：左侧侧边栏直达 `Templates / ConsoleOverview`。
* **一键复制命令**：
  ```bash
  node scripts/mdss-build.js template console-overview --scaffold src/pages/dashboard
  ```

---

### 2. 算力与模型资源市场 (`resource-market`)
* **业务定位**：AI 算力与模型检索发现广场，支持多维分类过滤与卡片流展示。
* **聚合的核心区块**：
  * `HeroBanner`（通栏沉浸式推荐横幅）
  * `FilterChipGroup`（18 维分类胶囊，28px 锁定自然平铺）
  * `ToolbarRow`（36px 绝对齐平工具栏：搜索、排序下拉、视图模式切换）
  * `ModelCard`（响应式卡片流，右上角贴角营销挂标）
  * `FloatingActionButtons`（客服与反馈悬浮工具）
* **全屏体验**：左侧侧边栏直达 `Templates / ResourceMarket`。
* **一键复制命令**：
  ```bash
  node scripts/mdss-build.js template resource-market --scaffold src/pages/market
  ```

---

### 3. API 密钥与凭据治理 (`credential-management`)
* **业务定位**：高敏感度访问凭证的全生命周期管理页面。
* **聚合的核心区块**：
  * `DataTableShell`（开放式密钥列表：掩码展示、权限胶囊、创建时间）
  * `ApiKeyDialogModal`（创建弹窗族、Secret 仅展示一次高危警示、人类 Checkbox 勾选门禁）
  * `CodeSnippetBox`（cURL / Python / Node.js 多语言调用示例）
* **全屏体验**：左侧侧边栏直达 `Templates / CredentialManagement`。
* **一键复制命令**：
  ```bash
  node scripts/mdss-build.js template credential-management --scaffold src/pages/credentials
  ```

---

### 4. 财务开票与计费中心 (`billing-invoices`)
* **业务定位**：企业级费用结算、开票申请与发票下载流水页面。
* **聚合的核心区块**：
  * `InvoiceSummaryBanner`（32px 大字号金额横幅、可开票对比、全页唯一主按钮）
  * `DateRangePicker`（时间区间快速选择与联动）
  * `DataTableShell`（开票历史明细、状态指示、电子发票下载）
* **全屏体验**：左侧侧边栏直达 `Templates / BillingInvoices`。
* **一键复制命令**：
  ```bash
  node scripts/mdss-build.js template billing-invoices --scaffold src/pages/billing
  ```

---

### 5. 算力选配与部署向导 (`provisioning-wizard`)
* **业务定位**：多步骤线性配置与实例一键启动向导。
* **聚合的核心区块**：
  * `Stepper`（4 阶段步骤条向导，支持步骤跳转与状态标记）
  * `ConfigSpecSelector`（卡片网格单选、硬件参数矩阵、时长 [1, 8760] 实时联动）
  * `Upload`（拖拽上传自定义模型权重或配置文件）
  * 固定底部吸底操作栏（上一步 + 唯一 Primary 确认并启动）
* **全屏体验**：左侧侧边栏直达 `Templates / ProvisioningWizard`。
* **一键复制命令**：
  ```bash
  node scripts/mdss-build.js template provisioning-wizard --scaffold src/pages/wizard
  ```

---

## ⚡ 为什么 Astryx 的 `--skeleton` 是写给 AI 的终极杀手锏？

如果你直接给 AI Agent 一大堆包含几千行业务假数据的代码，AI 会迷失在琐碎的数据字段中，甚至把你的假数据当成必须保留的固定逻辑。

**Astryx 发明了 `--skeleton`（空间骨架提取）模式**：
它把所有假数据全部抽空，只保留**页面空间框架与插槽注释 (Slots)**，并附带不可妥协的铁律：

```bash
node scripts/mdss-build.js template console-overview --skeleton
```

### 骨架输出效果（极其精炼，仅几十行）：
```tsx
// [MDSS Template Skeleton] console-overview
// 1. 单页唯一 Primary 按钮
// 2. 侧栏单项高度严格锁定 40px
// 3. 表格金额单价严格等宽靠右对齐

<NavShell activePath="/overview">
  <PageHeader title="工作台总览" actions={<Button variant="default">部署新实例</Button>} />
  {/* Zone 1: 核心业务指标网格 */}
  <OverviewMetricGrid items={/* Slot: [指标1, 指标2, 指标3] */} />
  {/* Zone 2: 主看板 (2/3 时序图 + 1/3 配额卡) */}
  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
    <div className="lg:col-span-2"><UsageTrendChart data={/* Slot */} /></div>
    <div className="lg:col-span-1"><QuotaUsageCard /></div>
  </div>
  {/* Zone 3: 开放式表格 */}
  <DataTableShell>{/* Slot: Table */}</DataTableShell>
</NavShell>
```

把这段纯净骨架作为 Prompt 喂给 AI，告诉它：“把里面的 Slot 换成我的业务真实字段”，AI 产出的代码绝对 100% 结构严密，绝不走样！
