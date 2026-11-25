---
name: onboard-product
description: 接手任意新产品时，根据用户手头的零散资料（线上网址、Figma、文档、截图或一句话）建立或增量更新该产品的专属档案包（products/<id>/）。
---

# 新产品建档与增量更新技能 (`onboard-product`)

## 何时使用
- 第一次接手一个非 MoArk 的新产品，需要为它建立配色、字体、业务词典与专属规矩；
- 产品后续补交了新资料（如原先只有网址，现在补了 Figma 或 PRD），或品牌改版换了主色，需要**增量更新但不丢失人工拍板配置**。

## 执行步骤
1. **收集手头物料（不挑食）**：哪怕只有一个线上网址、几张截图或一段产品描述都能开工。
2. **先程序化提取，绝不凭空瞎猜**：
   - 新建档案运行：
     ```bash
     node scripts/onboard-product.js --id <product-id> --name "<产品名>" --preset <预设> [--url <网址>] [--primary <#主色>]
     ```
   - 补交新资料增量更新运行：
     ```bash
     node scripts/onboard-product.js --id <product-id> --update [--url <新网址>] [--figma <链接>] [--primary <#新主色>] [--trust official|human]
     ```
3. **核对确认单与冲突单**：
   - 若生成了 `products/<id>/OPEN-QUESTIONS.md`，向产品经理或设计师列出简短待确认清单（标注哪些是实测、哪些是临时推断）；
   - 若增量更新触发了 `products/<id>/CONFLICT-REVIEW.md`（新资料与人工拍板项冲突），**绝不偷偷覆盖**，展示对比单让用户拍板后再决定是否加 `--force-override`。
4. **补充业务词典**：将真实的业务概念、核心字段、状态流转填入 `products/<id>/domain.md`，避免后续画页面编造假数据。
