---
name: plan-page
description: 在写任何业务页面代码之前，先检索产品档案与通用骨架，输出一份清晰的「页面小蓝图」与用户对齐，再动工组装页面。
---

# 画页面先出小蓝图技能 (`plan-page`)

## 核心原则
**先对方案，再写代码。** 避免一口气写完 500 行才发现骨架选错、字段编造或漏了空状态。

## 执行步骤
1. **调用单入口检索**：
   ```bash
   node scripts/mdss-build.js "<页面需求>" --product <product-id> --dense
   ```
2. **读取产品上下文与诀窍卡**：
   - 读取 `products/<id>/domain.md`（真实业务术语与字段）与 `products/<id>/rules.md`（专属规矩）；
   - 读取工具推荐的 `core/craft/*.md` 做页诀窍卡；
   - 若返回 `dynamic-skeleton`，同时阅读对应的 `core/archetypes/<id>.md` 骨架规范。
3. **按 `core/schemas/blueprint.schema.json` 输出精简页面小蓝图**：
   - 页面目标与选用的页面骨架；
   - 页面唯一主按钮（Primary）是什么、放在哪；
   - 核心业务区域与真实字段清单；
   - 四态与窄屏策略（正常 / 加载骨架屏 / 空状态 / 报错重试 / `< lg` 窄屏表现）。
4. **用户确认后再生成代码**；若复用现成模板，优先用 `--scaffold <dir> --bundle --product <id>` 一键带走全部依赖组件与产品配色。
