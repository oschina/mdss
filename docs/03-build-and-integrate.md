# 03. 日常做页、老项目复用与 AI 接入

> 涵盖日常使用 MDSS 的完整落地路径：**接入 AI 工具 → 提需求出蓝图 → 选骨架/打包（新项目）或扫描复用（老项目）**。  
> *（MoArk 0 号产品专属像素尺寸与 5 大模板画廊见 `products/moark/docs/`。）*

---

## 一、让 AI 认识你的产品档案（3 种接入方式）

### 方式 A：静态规则挂载（推荐 · Cursor / Claude Code / Antigravity / Windsurf）
在目标业务仓库中运行一次，自动生成 `AGENTS.md`、`.cursor/rules/mdss.mdc` 与 `.agents/skills/mdss/SKILL.md`（不写入本机绝对路径，团队拉取即用）：

```bash
node /path/to/MDSS/scripts/init-agent.js --agent modern --product <产品ID> --target ./
```

### 方式 B：MCP Server 动态接入（零第三方依赖 · 1 分钟配置）
在 AI 客户端的 MCP 配置中加入 `scripts/mcp-server.js`（替换为本机绝对路径）：

```json
{
  "mcpServers": {
    "mdss-design-engine": {
      "command": "node",
      "args": ["/你的本机路径/MDSS/scripts/mcp-server.js"]
    }
  }
}
```

接入后 AI 自动获得 **5 个内置工具**：`mdss_list_products`（查产品列表）、`mdss_plan_page`（匹配模板/骨架）、`mdss_verify_page`（红黄牌自动质检）、`mdss_evolve_rule`（沉淀新规矩）、`mdss_scan_repo`（扫描老项目）。

### 方式 C：网页端 AI / 纯聊天窗口（临时出图唤醒令）
复制以下提示词发给 AI，替换 `<产品名>` 与 `<主色>` 即可：

```text
你是遵循 MDSS 通用 B 端规范的界面专家，请为「<产品名>」设计页面并严守底线：
1. 单页唯一 Primary 主按钮，搜索栏与空状态严禁放主按钮；
2. 金额与数值列等宽右对齐（font-mono text-right whitespace-nowrap）；
3. 严禁紫蓝渐变、Emoji 充当图标及 Lorem/假指标；
4. 数据视图补齐正常态、1:1 骨架屏、带次要重置按钮的空状态及窄屏自适应；
5. 全部使用语义变量（主色：<主色>），不硬写色阶。
请先输出简短「页面小蓝图」（骨架、唯一主按钮、真实字段、四态策略），确认后再写代码。
```

---

## 二、先对小蓝图，再写代码（需求公式）

产品经理或开发提需求时，先让 AI 检索档案并输出小蓝图，避免返工：

```text
请基于产品档案 <产品ID>，先用 mdss-build.js 匹配骨架并输出页面小蓝图：
1. 页面目标：【例如：企业财务对账审批列表页】
2. 唯一主按钮：【例如：发起月度对账】
3. 真实业务字段：【例如：对账批次号、所属主体、账单总额、审批状态、创建时间】
4. 边界状态：加载骨架屏、筛选无结果空状态、窄屏横向滚动。
```

命令行检索示例：

```bash
node scripts/mdss-build.js --list-products
node scripts/mdss-build.js "财务对账审批列表页" --product finledger --dense
```

- 档案下有高匹配切片时直接推荐切片；
- 无现成切片时自动切入 **`dynamic-skeleton` 动态骨架模式**，从 5 套通用骨架中择优匹配，并按需附上对应的 `core/craft/` 诀窍卡。

---

## 三、5 套跨产品 B 端通用骨架与一键打包（新项目）

| 骨架 ID | 名称 | 典型场景 | 核心区域拓扑 |
|---|---|---|---|
| `console-overview` | **控制台总览大盘** | 系统首页、KPI 监控 | 页头 + 3~4 列指标卡 + 2:1 趋势/配额看板 + 开放式近期主表 |
| `list-detail` | **数据列表与主从详情** | 对账、工单、审批、凭据 | 页头 + 筛选胶囊 + 齐平工具栏 + 主从折叠表 |
| `multi-step-form` | **多步配置向导** | 资源开通、入驻、发布 | 页头 + 步骤条 (`Stepper`) + 分步限宽表单 + 吸底操作栏 |
| `workspace-split` | **多栏协作工作台** | 看板、文档、代码编辑器 | 左侧目录树 + 顶部上下文栏 + 主画布 + 右侧属性/评论抽屉 |
| `ai-chat-workbench` | **AI 对话流式工作台** | 知识库问答、Copilot | 左侧会话历史 + 顶部模型条 + 流式对话区 + 吸底输入框 |

需要提取纯净骨架或把模板连同递归依赖一次性带走时：

```bash
# 1. 仅提取纯净空间骨架（喂给 AI 填充真实字段）
node scripts/mdss-build.js template console-overview --skeleton

# 2. 模板 + 全量递归依赖（Blocks / UI 组件 / utils）+ 产品主题 CSS 一键打包
node scripts/mdss-build.js template billing-invoices \
  --scaffold ../my-finledger-app/src/demo \
  --bundle \
  --product finledger
```

打包产物包含入口页面、全部依赖组件、编译好的产品 `semantic.css` 及 `bundle-manifest.json`（附一条可直接复制的 `npm install` 命令）。写完页面后运行 [05. 自动质检](05-quality-and-faq.md) 过门禁。

---

## 四、存量老项目接入：复用优先，绝不强塞组件库

对于已运行的 **Vue + Element Plus**、**React + Ant Design**、**Next.js + MUI** 或自研组件库老仓库，MDSS 严禁强塞外部组件库，而是先扫描老项目资产，让 AI **复用原有组件 + 遵守 MDSS 通用 B 端手艺**：

```bash
# 1. 扫描老项目并在目标根目录生成 .design-pack/ 复用档案（不加 --emit-pack 仅预览报告）
node scripts/scan-repo.js --repo ../your-existing-app --emit-pack

# 2. 挂载现代 AI 规则文件
node scripts/init-agent.js --agent modern --target ../your-existing-app
```

生成的 `.design-pack/` 包含 3 个文件：
1. `repo-profile.json`：自动识别的框架、UI 库、样式方案与 CSS 变量统计（设计师可核对品牌一致性）；
2. `host-components.md`：既有业务组件路径清单（引导 AI 优先复用）；
3. `rules.md`：老项目专属增量建页规矩（后续纠错直接追加于此）。
