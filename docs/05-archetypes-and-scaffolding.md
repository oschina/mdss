# 05. 通用 B 端页面骨架与一键打包带走 (Archetypes & Scaffolding)

> 面对任意一个新产品，90% 的 B 端业务页面都可以归类到以下 **5 套通用页面骨架** 中。  
> 先选对骨架、按小蓝图对齐真实业务字段，再用产品档案包上色，既能保证结构专业严密，又不会千篇一律。  
> *（如需查看 MoArk 0 号产品基于这批能力沉淀的 5 套具体业务模板，请移步 `products/moark/docs/templates-gallery.md`。）*

---

## 🏛️ 5 套跨产品 B 端通用页面骨架 (`core/archetypes/`)

| 骨架 ID | 中文名称 | 典型适用场景 | 核心区域拓扑 |
|---|---|---|---|
| `console-overview` | **控制台总览大盘** | 系统首页、部门工作台、KPI 监控 | 通栏页头 + 3~4 列指标卡 + 2:1 趋势/配额看板 + 近期动态开放式主表 |
| `list-detail` | **数据列表与主从详情** | 财务对账、工单台账、审批列表、凭据管理 | 通栏页头 + 多行筛选胶囊 + 36px 齐平工具栏 + 主从折叠表 (`GenericExpandableTable`) |
| `multi-step-form` | **多步配置与向导表单** | 资源开通、企业入驻、复杂规则发布 | 通栏页头 + 步骤条 (`Stepper`) + 分步限宽表单 + 主视口吸底操作栏 |
| `workspace-split` | **多栏协作工作台** | 协作文档、项目看板、配置/代码编辑器 | 左侧可折叠目录树 + 顶部上下文栏 + 中间主画布 + 右侧按需属性/评论抽屉 |
| `ai-chat-workbench` | **AI 对话与流式工作台** | 知识库问答、Copilot 助手、Prompt 调试 | 左侧会话历史 + 顶部模型/上下文条 + 居中流式对话区 + 底部吸底输入框 |

---

## 🧭 怎么让工具帮你自动选骨架？

只需把你的中文或英文页面需求丢给 `mdss-build.js` 并带上 `--product <产品ID>`：

```bash
# 例 1：给财务产品 finledger 规划对账列表页
node scripts/mdss-build.js "财务对账审批列表页" --product finledger --dense

# 例 2：给研发产品 linear-ops 规划看板编辑器
node scripts/mdss-build.js "研发项目看板编辑器" --product linear-ops --dense
```

- 如果当前产品档案下有现成高匹配切片，直接推荐对应切片；
- 如果没有，工具会**老实切入 `dynamic-skeleton` 动态骨架模式**，自动匹配上面 5 套骨架中最合适的一套，并附上按需加载的 `core/craft/` 做页诀窍卡与 `core/schemas/blueprint.schema.json` 小蓝图模板。

---

## 📦 一键打包带走 (`--scaffold --bundle`)

对于从零起步的新项目或高保真原型，除了可以提取纯净空间骨架（`--skeleton`），还可以把参考模板连同它递归依赖的所有 Blocks、原子组件、工具函数以及**指定产品编译好的语义配色 CSS** 一次性打包带走：

```bash
# 1. 仅提取纯净空间骨架（适合喂给 AI 填充你的真实字段）
node scripts/mdss-build.js template console-overview --skeleton

# 2. 模板 + 全量递归依赖 + 指定产品主题色一键打包到目标目录
node scripts/mdss-build.js template billing-invoices \
  --scaffold ../my-finledger-app/src/demo \
  --bundle \
  --product finledger
```

打包完成后，目标目录下会自动生成：
- 入口页面 TSX + 完整 `blocks/`、`components/ui/`、`lib/utils.ts`；
- `styles/primitives.css`、`styles/semantic.css`（对应产品的品牌色）、`styles/mdss-theme.css`；
- `bundle-manifest.json`（清晰列出外部 npm 依赖包与一条可直接复制的 `npm install ...` 命令）。
