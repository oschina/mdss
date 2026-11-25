# 06. 常见问题与避坑秘籍 (FAQ & Troubleshooting)

> 收集了产品经理、UI/UX 设计师、业务运营与前端开发在**多产品使用 MDSS 全流程**中最常遇到的 10 个高频问题。

---

### Q1 (所有人): “我跟 AI 对话时，AI 根本不知道 MDSS 或我的产品档案，生成的页面还是乱的怎么办？”
* **答**：这是因为 AI 还没加载你的规则或 MCP 工具。
  * **本地编程工具（Cursor / Claude Code / Antigravity / Windsurf）**：推荐在 MCP 配置中接入 `MDSS/scripts/mcp-server.js`（见第 10 篇），或在项目目录跑一次 `node /path/to/MDSS/scripts/init-agent.js --agent modern --product <产品ID> --target ./`；
  * **网页端聊天窗口**：复制第 02 篇顶部的【通用唤醒令】发给 AI，并贴入你的 `products/<产品ID>/rules.md` 与 `domain.md`。

---

### Q2 (产品经理): “接手一个全新产品，但目前只有一个官网网址或一句话，也能建档吗？”
* **答**：**完全可以，不挑食。** 运行 `node scripts/onboard-product.js --id <产品ID> --url "<网址>"`（或选一套 B 端预设 `--preset enterprise-neutral`），5 分钟就能建出可编译的产品档案。缺的项会自动记入 `OPEN-QUESTIONS.md`，不影响马上开始画页面，后面资料齐了随时用 `--update` 补进去。

---

### Q3 (设计师): “建档后我们改版换了主色，或者补交了 Figma，重新更新会不会把我之前手工调好的配置冲掉？”
* **答**：**绝对不会偷偷覆盖。** 增量更新引擎采用 4 级可信度保护（`人工拍板 human > 官方 official > 网页实测 measured > 临时推断 inferred`）。新资料与你手工拍板锁定的项目冲突时，系统会保留你的旧配置并生成 `CONFLICT-REVIEW.md` 对比确认单，只有你确认后加上 `--force-override` 才会更新。

---

### Q4 (产品 / 运营): “AI 画出来的页面经常乱编假数据（比如‘提速 10 倍’、‘Lorem ipsum’）怎么办？”
* **答**：两招彻底根治：
  1. 用 `node scripts/evolve-pack.js add-term --product <产品ID> --term "..." --meaning "..."` 把真实业务术语、状态流转与真实数据样例补进 `domain.md`；
  2. 写完页面必跑 `node scripts/verify-page.js <文件> --product <产品ID>`，内置 P0 红牌门禁会自动拦截 `Lorem ipsum`、`10x faster` 等假文案。

---

### Q5 (全员): “验收页面时发现 AI 某个细节总画不对，怎么让它以后永远记住？”
* **答**：修完当前页面后，跑一句 `node scripts/evolve-pack.js add-rule --product <产品ID> --title "..." --rule "..." --reason "..."`，把踩坑经验沉淀为永久规矩（自动查重、自动预警是否与旧规矩打架）。

---

### Q6 (产品经理): “空状态（筛选无结果）下，为什么不能放一个高亮的‘立即创建’主按钮？”
* **答**：用户此时在做“检索/筛选”，最迫切的是“重置条件回到列表”。放高亮主按钮会造成意图冲突并诱导重复创建；空状态只应放 `outline` / `ghost` 次要按钮「重置筛选条件」。

---

### Q7 (前端开发): “公司老项目用的是 Vue + Element Plus 或 React + Ant Design，还能用 MDSS 吗？”
* **答**：**可以，而且严禁强塞陌生组件库！** 对老项目先跑 `node scripts/scan-repo.js --repo ../your-app --emit-pack`，它会自动扫描老项目的框架、UI 库、CSS 变量与已有组件清单，在目标仓库生成 `.design-pack/`，引导 AI 优先复用老项目现成组件，同时继续遵守 MDSS 的 B 端通用手艺与质检门禁。

---

### Q8 (前端开发): “复制模板到新项目后报缺少 `@/blocks/*` 或样式不对怎么办？”
* **答**：脚手架复制时加上 `--bundle --product <产品ID>`（如 `node scripts/mdss-build.js template billing-invoices --scaffold ./src/demo --bundle --product finledger`），工具会自动递归打包所有依赖区块、UI 组件、工具函数、产品专属配色 CSS 以及外部 npm 依赖清单。

---

### Q9 (开发 / 设计师): “怎么一键确认全仓库的文档、产品档案、Storybook 和代码全部健康无漂移？”
* **答**：运行以下 3 条命令全绿即代表 100% 健康：
  ```bash
  # 1. 全仓文档死链、幽灵变量、产品档案编译漂移与 Storybook 同步校验
  python3 MDSS/scripts/validate-mdss.py
  # 2. 全量 TypeScript 类型编译检查
  cd MDSS/workbench && npx tsc --noEmit
  # 3. 5 套自动化测试套件全量回归（477 项断言）
  node MDSS/scripts/test-build.js && node MDSS/scripts/test-init-agent.js && node MDSS/scripts/test-phase1.js && node MDSS/scripts/test-phase2.js && node MDSS/scripts/test-phase3.js
  ```

---

### Q10 (全员): “MoArk 单产品特有的双 Figma、40px 侧栏、60px 顶栏和 5 套业务模板文档去哪了？”
* **答**：为了让通用 `docs/` 保持纯粹跨产品视角，MoArk 专属文档已正式归档到 0 号产品档案包内：
  * MoArk 专属使用与尺寸规范：`products/moark/docs/moark-playbook.md`
  * MoArk 5 大业务模板画廊：`products/moark/docs/templates-gallery.md`
