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
4. **用户确认后再生成代码（严格产出物隔离 + 复用官方壳层 + 零门槛预览）**：
   - 若产品档案已提供 `products/<id>/blocks/app-shell.tsx`（`ProductAppShell`），页面必须直接复用 `<ProductAppShell navGroups={...} />`；需要新增左侧导航入口时直接通过 `navGroups` 传参注入，**严禁为了加菜单项而绕过 `ProductAppShell` 手拼 `<aside>` 或自行添加原站不存在的分隔线**；
   - 新生成的页面必须写入 `output/<product-id>/<page-slug>/page.tsx`（或用户指定的业务工程目录），**严禁未经用户审核直接写入 `products/<id>/templates/`、`stories/` 或修改 `products/<id>/blocks/`**；
   - 生成完代码后，自动运行：
     ```bash
     node scripts/verify-page.js output/<product-id>/<page-slug>/page.tsx --product <product-id> --strict
     node scripts/preview-page.js output/<product-id>/<page-slug>/page.tsx --product <product-id> --build
     ```
   - 将源码路径与可直接打开的静态预览页 `output/<product-id>/<page-slug>/preview/index.html` 一并交付给用户；
   - **验收后沉淀**：仅当用户验收满意并明确确认时，才通过 `node scripts/evolve-pack.js promote-template|promote-block|promote-component [--update]` 正式沉淀进 `products/<id>/` 官方档案库。
   - 若复用现成模板，优先用 `--scaffold <dir> --bundle --product <id>` 一键带走全部依赖组件与产品配色。
