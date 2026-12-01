---
name: evolve-pack
description: 在日常画页面、验收纠错、沉淀好模块与定期维护过程中，让产品档案包“越用越成熟、越用越稳”。
---

# 产品档案越用越成熟技能 (`evolve-pack`)

## 五条日常正循环（新增与更新三层资产均带防误覆盖保护）
1. **满意页面 / 区块 / 组件审核入库（支持新增与 `--update` 更新现有）**：
   - 日常出页先落在 `output/<productId>/<slug>/page.tsx` 并生成静态预览 `preview/index.html`，**绝不未经审核直接改官方库**；
   - 用户预览或微调满意并明确同意沉淀时，按颗粒度执行对应晋升命令（同名文件已存在时需显式传 `--update` 防误覆盖，模板晋升前自动过 `verify-page.js --strict` 门禁；若该组件/区块存在 `source/snapshots/<id>/` 基准，沉淀前应同步运行 `verify-render.js` 核验并在描述中关联 Snapshot ID）：
     ```bash
     # 整页新增/更新为官方模板（自动重写路径 + 生成 Story + 登记 README）
     node scripts/evolve-pack.js promote-template --product <id> --name <slug> --file output/<id>/<slug>/page.tsx --desc "<用途>" [--update]
     # 新增/更新官方业务区块
     node scripts/evolve-pack.js promote-block --product <id> --name <block-id> --file <block.tsx> --desc "<用途>" [--update]
     # 新增/更新官方原子组件
     node scripts/evolve-pack.js promote-component --product <id> --name <comp-id> --file <comp.tsx> --desc "<用途>" [--update]
     ```
2. **踩坑变规矩（纠错沉淀）**：
   - 当用户指出页面某处不符合产品习惯并完成修复后，主动询问：“这条要求以后做这个产品的其他页面也要一直遵守吗？”
   - 用户确认后运行：
     ```bash
     node scripts/evolve-pack.js add-rule --product <id> --title "<简短标题>" --rule "<一句话规矩>" --reason "<原因>"
     ```
3. **业务词典越养越准（语境沉淀）**：
   - 遇到新的核心业务概念或状态流转，运行：
     ```bash
     node scripts/evolve-pack.js add-term --product <id> --term "<术语>" --meaning "<含义与样例>"
     ```
4. **定期一键体检与跨产品晋升**：
   - 运行 `node scripts/evolve-pack.js audit --all`，检查未确认项、冲突单、重复规则，并查看哪些在 ≥ 2 个产品中重复出现的私有样式槽位可以提拔到通用底座 `core/`。
5. **版本追踪、一键回退与团队提案分支（防误操作与权限管控）**：
   - 每次写入类操作前都会自动保存本地快照（`products/<id>/.history/`，不污染 Git）并自动递增 `manifest.json` 版本号；
   - 若用户对刚入库的修改不满意或手滑覆盖，直接运行：
     ```bash
     # 查看版本历史与可回退快照
     node scripts/evolve-pack.js history --product <id>
     # 一键回退到上一次快照（回退前也会自动备份，回退本身可反悔）
     node scripts/evolve-pack.js rollback --product <id> [--to <snapshotId>]
     ```
   - 团队多人协作且仓库开启了分支保护 / `CODEOWNERS` 时，在任意入库命令后加上 `--propose`，自动切出 `evolve/<product>/<action>` 提案分支，再发起 PR 交由产品档案 Owner 审批合入。
