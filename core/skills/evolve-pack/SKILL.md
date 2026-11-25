---
name: evolve-pack
description: 在日常画页面、验收纠错、沉淀好模块与定期维护过程中，让产品档案包“越用越成熟、越用越稳”。
---

# 产品档案越用越成熟技能 (`evolve-pack`)

## 四条日常正循环
1. **踩坑变规矩（纠错沉淀）**：
   - 当用户指出页面某处不符合产品习惯并完成修复后，主动询问：“这条要求以后做这个产品的其他页面也要一直遵守吗？”
   - 用户确认后运行：
     ```bash
     node scripts/evolve-pack.js add-rule --product <id> --title "<简短标题>" --rule "<一句话规矩>" --reason "<原因>"
     ```
2. **好模块进积木箱（积木沉淀）**：
   - 用户验收满意的专属业务区块，运行以下命令收藏进产品积木箱并更新索引：
     ```bash
     node scripts/evolve-pack.js add-block --product <id> --name <block-id> --source <tsx文件路径> --summary "<用途说明>"
     ```
3. **业务词典越养越准（语境沉淀）**：
   - 遇到新的核心业务概念或状态流转，运行：
     ```bash
     node scripts/evolve-pack.js add-term --product <id> --term "<术语>" --meaning "<含义与样例>"
     ```
4. **定期一键体检与跨产品晋升**：
   - 运行 `node scripts/evolve-pack.js audit --all`，检查未确认项、冲突单、重复规则，并查看哪些在 ≥ 2 个产品中重复出现的私有样式槽位可以提拔到通用底座 `core/`。
