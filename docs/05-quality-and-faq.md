# 05. 自动质检与高频问答 (QA & FAQ)

> 本篇说明如何用自动化门禁在交付前拦住 80% 的低级翻车、如何一键体检全仓库健康度，并解答多角色最常遇到的实操疑问。

---

## 一、页面自动质检：读懂红牌 P0 与黄牌 P1

AI 写完任意页面后，运行单文件或目录体检（支持在本地 pre-commit 或 CI 中追加 `--strict`）：

```bash
node scripts/verify-page.js src/pages/ReconcilePage.tsx --product finledger [--strict]
```

| 等级 | 含义 | 典型拦截项 | 处理方式 |
|---|---|---|---|
| **❌ P0 红牌（必须清零）** | 破坏专业质感或核心铁律，直接阻断交付 | • 单页出现 ≥ 2 个 Primary 主按钮<br>• 紫蓝/蓝青等 AI 廉价双色渐变<br>• 用 `🚀✨🔥` Emoji 充当 UI 图标<br>• `Lorem ipsum` / `10x faster` 等假文案<br>• 引用档案中不存在的“幽灵变量”<br>• 无效 Tailwind 类名（如 `py-0.2`、`shadow-2xs`） | **开发 / AI 必须立刻清零**（将报错行号交回 AI，通常 1~2 轮即可自修通过） |
| **⚠️ P1 黄牌（强烈建议清零）** | 影响一键换肤或交互完整度 | • 硬编码 `bg-blue-600` / `text-slate-900` 色阶<br>• 内联裸色值 `#123456`<br>• 数据表格页疑似缺失骨架屏或空状态 | **设计师 / PM 复核**，替换为语义变量或补齐四态 |

**验收关注点速查**：
- **PM / 运营**：确认 P0 假文案清零、营销标签未与系统状态混用、加载骨架屏与空态齐全；
- **设计师**：确认幽灵变量、廉价渐变与硬编码色阶清零，确保后续改色可一键全局生效。

---

## 二、全仓一键健康验收命令

修改文档、产品档案、组件或脚本后，运行以下 3 条命令全绿即代表 100% 健康无漂移：

```bash
# 1. 全仓死链、幽灵 Token、产品档案编译漂移与 docs/index.html 同步校验
python3 MDSS/scripts/validate-mdss.py

# 2. 工作台 TypeScript 全量类型检查
cd MDSS/workbench && npx tsc --noEmit

# 3. 全量自动化测试回归
node MDSS/scripts/test-build.js && node MDSS/scripts/test-init-agent.js && node MDSS/scripts/test-phase1.js && node MDSS/scripts/test-phase2.js && node MDSS/scripts/test-phase3.js
```

---

## 三、高频避坑问答 (FAQ)

### Q1：AI 生成的页面还是乱的，完全没按我的产品档案来？
检查是否已让 AI 加载规则：本地 IDE 优先配置 MCP Server 或运行 `init-agent.js`；网页端聊天窗口请复制 [03. 通用唤醒令](03-build-and-integrate.md) 并附上产品的 `rules.md` 与 `domain.md`。

### Q2：空状态（筛选无结果）下，为什么严禁放高亮的「立即创建」主按钮？
用户此时处于“检索/筛选”心智，首要诉求是重置条件回到列表。高亮主按钮会造成意图冲突并诱导重复创建，空状态只应放 `outline` / `ghost` 次要按钮「重置筛选条件」。

### Q3：复制模板到新项目后报错缺少 `@/blocks/*` 或样式不对？
脚手架导出时必须加上 `--bundle --product <产品ID>`，脚本会自动递归打包全部依赖组件、工具函数、产品专属 `semantic.css` 以及 `bundle-manifest.json` 外部依赖清单（详见 [03. 一键打包](03-build-and-integrate.md)）。

### Q4：AI 总爱编造假指标或反复画错同一个产品细节怎么办？
用 `evolve-pack.js add-term` 把真实名词和状态流转写进 `domain.md`，用 `evolve-pack.js add-rule` 把踩坑经验沉淀进 `rules.md`（详见 [04. 日常沉淀正循环](04-product-lifecycle.md)），并坚持交付前跑 `verify-page.js`。

### Q5：MoArk 单产品特有的双 Figma、40px 侧栏、60px 顶栏和 5 套业务模板文档去哪了？
为保持系统级 `docs/` 纯粹跨产品视角，MoArk 专属文档已归档在 0 号产品档案包内：
- MoArk 专属使用与尺寸规范：[products/moark/docs/moark-playbook.md](../products/moark/docs/moark-playbook.md)
- MoArk 5 大业务模板画廊：[products/moark/docs/templates-gallery.md](../products/moark/docs/templates-gallery.md)
