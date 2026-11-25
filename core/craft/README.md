# 通用底座做页诀窍卡片 (`core/craft/`)

> **定位**：所有 B 端后台 / SaaS / AI 工具类产品都通用的手艺清单，**不绑定任何单一产品品牌**。
> **怎么用**：不要每次把所有卡片全塞给 AI 浪费上下文，根据当前要画的页面类型，**按需拿取 2~3 张最相关的卡片**即可。

## 按场景拿卡索引

| 卡片文件 | 一句话内容 | 什么时候必读 |
|---|---|---|
| [b2b-density.md](./b2b-density.md) | 信息密度、排版节奏、主次按钮层级与窄屏自适应 | **所有 B 端页面** |
| [data-tables.md](./data-tables.md) | 开放式表格、数值等宽右对齐、主从展开与防折行 | 列表页、账单页、审批表、流水页 |
| [forms-and-validation.md](./forms-and-validation.md) | 表单分组、实时校验、危险操作二次确认与向导步骤 | 新建页、配置页、弹窗表单、权限设置 |
| [async-states.md](./async-states.md) | 正常 / 加载骨架屏 / 空状态 / 报错 4 态闭环与临时反馈复位 | 任何有异步数据或操作反馈的页面 |
| [anti-ai-slop.md](./anti-ai-slop.md) | 防“AI 廉价塑料感”红线清单（配色、图标、文案、布局） | **所有 AI 生成页面** |
| [accessibility-basics.md](./accessibility-basics.md) | 对比度、键盘聚焦、语义标签与表单关联 | 交付评审与上线前自查 |
