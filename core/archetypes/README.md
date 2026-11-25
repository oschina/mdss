# B 端常见页面骨架库 (`core/archetypes/`)

> 当产品档案里没有现成 1:1 对应的页面模板时，Agent 先从这 5 套经过实战验证的 B 端骨架中选出最匹配的一套，再按 `core/schemas/blueprint.schema.json` 输出页面小蓝图、经确认后组装页面。

| 骨架 ID | 中文名称 | 适用典型场景 | 必配诀窍卡 (`core/craft/`) |
|---|---|---|---|
| `console-overview` | [控制台总览大盘](./console-overview.md) | 首页总览、核心 KPI 指标、趋势图与待办动态 | `b2b-density`, `async-states`, `anti-ai-slop` |
| `list-detail` | [数据列表与主从详情](./list-detail.md) | 工单台账、账单流水、审批列表、资产与日志展开 | `data-tables`, `b2b-density`, `async-states` |
| `multi-step-form` | [多步配置与向导表单](./multi-step-form.md) | 资源部署、企业入驻、复杂规则配置与发布向导 | `forms-and-validation`, `accessibility-basics`, `async-states` |
| `workspace-split` | [多栏协作工作台](./workspace-split.md) | 协作文档、项目看板、代码/配置编辑器、审批工作区 | `b2b-density`, `async-states`, `anti-ai-slop` |
| `ai-chat-workbench` | [AI 对话与流式工作台](./ai-chat-workbench.md) | 智能问答、Agent 助手、Prompt 调试、知识库检索 | `async-states`, `accessibility-basics`, `anti-ai-slop` |
