# MDSS 生产级页面模板库 (06-templates)

> **核心理念**：与其让 LLM 面对 41 个原子组件从零“自由拼装”产生结构走样的界面，不如提供经过真实业务检验的生产级全页面模板（Templates）与纯净空间骨架（`--skeleton`）。
> 开发者与 AI Coding Agent 可直接通过 `mdss-build.js template <id> --scaffold <dir> --bundle --product <product-id>` 一键连同依赖组件和产品配色打包带走，或通过 `--skeleton` 提取带空间排版注释的纯净骨架。

---

## 5 大核心业务模板矩阵

| 模板 ID | 模板名称与业务场景 | 聚合的核心 Blocks | 预置不可妥协铁律 |
|---|---|---|---|
| **`console-overview`** | **工作台全局总览**<br/>监控指标、时序趋势图、配额用量、近期动态 | `overview-metric-grid`<br/>`usage-trend-chart`<br/>`quota-usage-card`<br/>`data-table-shell` | 单页唯一 Primary、侧栏锁定 40px、指标正负语义色 |
| **`resource-market`** | **算力与模型资源市场**<br/>Hero 横幅、多维分类胶囊、卡片流、工具栏 | `hero-banner`<br/>`filter-chip-group`<br/>`model-card`<br/>`toolbar-row` | 右上角营销挂标绝对贴角、分类胶囊 28px、即时搜索严禁 Primary |
| **`credential-management`** | **API 密钥与凭证治理**<br/>凭据管理弹窗、开放式表格、代码调用块 | `api-key-dialog-modal`<br/>`data-table-shell`<br/>`code-snippet-box` | Secret 单次展示与二次勾选门禁、微交互 1.8s 自动复位 |
| **`billing-invoices`** | **财务开票与计费中心**<br/>汇总横幅、日期区间筛选、开票流水明细 | `invoice-summary-banner`<br/>`data-table-shell`<br/>`date-range-picker` | 金额严格等宽靠右对齐、大额千分位清洗、0 元自动禁用 |
| **`provisioning-wizard`** | **算力选配与部署发布向导**<br/>多步步骤条、规格选配、镜像上传、费用汇总 | `stepper`<br/>`config-spec-selector`<br/>`upload`<br/>`card` | 阶梯时长 [1, 8760] 钳制、向导单步主操作推进、空态事件隔离 |

---

## 模板标准组织规范

每个模板目录包含标准的**四件套**交付物：
1. `template.md`：模板技术规格、包含区块清单、Props 契约、响应式断点与 3 条核心铁律；
2. `template.tsx`：基于 React + Tailwind CSS + shadcn/ui 的高保真页面组装代码；
3. `preview.html`：本地独立可交互 HTML 文件（双击即可在本地离线查看深浅双主题与全套微交互）；
4. `template.stories.tsx`：Storybook 全屏 Page 展台，支持在组件工作台中全屏把玩。

---

## CLI 脚手架调用示例

```bash
# 1. 浏览模板清单
node MDSS/scripts/mdss-build.js template --list

# 2. 一键脚手架复制模板至业务项目（追加 --bundle 可连同依赖组件与产品配色一起打包带走）
node MDSS/scripts/mdss-build.js template console-overview --scaffold src/pages/dashboard --bundle --product moark

# 3. 为 AI Agent 生成极简空间骨架 (Prompt 注入模式)
node MDSS/scripts/mdss-build.js template console-overview --skeleton
```
